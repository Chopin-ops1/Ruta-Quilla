/**
 * ============================================
 * RutaQuilla - Controlador de Rutas
 * ============================================
 * 
 * Controlador MVC que maneja la lógica de negocio
 * para las rutas de transporte. Incluye:
 * 
 * - Captura de rutas GPS (crowdsourcing)
 * - Búsqueda radial geoespacial ($geoNear)
 * - Listado y filtrado de rutas
 * - Detalle de ruta individual
 */

const Route = require('../models/RouteModel');
const CapturedRoute = require('../models/CapturedRouteModel');
const { getSystemConfig } = require('../models/SystemConfigModel');
const { logAdminAction } = require('../models/AdminLogModel');
const { mergeSegment } = require('../services/mergeService');
const { isValidCoord } = require('../middleware/security');
const { recordNavigationTelemetry, recordRouteViewTelemetry } = require('../middleware/trafficTracker');
const {
  getOfficialStopsForRoute,
  findNearestOfficialStop,
} = require('../services/transmetroStopsService');
const {
  getTodayBarranquillaFare,
  getEffectiveRouteFare,
} = require('../utils/colombiaFare');
const {
  lineStringLength,
  fetchCandidateRoutes,
  planTrips,
} = require('../services/tripPlannerService');

function getDefaultFare() {
  return getTodayBarranquillaFare().fare;
}

/**
 * POST /api/routes/capture
 * 
 * Captures a GPS route from a user riding a bus.
 * Saves to the CapturedRoute collection (separate from official routes)
 * for admin review and verification.
 * 
 * Body esperado:
 * {
 *   routeName: "C20 - Cra 38",
 *   company: "Sobrusa",
 *   direction: "ida" | "vuelta",
 *   coordinates: [[lng, lat], [lng, lat], ...],
 *   averageAccuracy: 12.5,
 *   durationSeconds: 1800
 * }
 */
async function captureRoute(req, res) {
  try {
    const { routeName, company, direction, coordinates, averageAccuracy, durationSeconds } = req.body;

    // Require authentication
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Debes iniciar sesión para capturar rutas',
      });
    }

    const sysConfig = await getSystemConfig();
    if (!sysConfig.capturesEnabled && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        code: 'CAPTURES_DISABLED',
        message: 'La captura comunitaria GPS está pausada temporalmente por el administrador.',
      });
    }

    // Validate required fields & input bounds
    if (typeof routeName !== 'string' || typeof company !== 'string' || !direction || !coordinates) {
      return res.status(400).json({
        success: false,
        message: 'Campos requeridos: routeName, company, direction, coordinates',
      });
    }

    const cleanRouteName = routeName.trim();
    const cleanCompany = company.trim();
    if (!cleanRouteName || cleanRouteName.length > 100 || !cleanCompany || cleanCompany.length > 100) {
      return res.status(400).json({
        success: false,
        message: 'routeName y company deben tener entre 1 y 100 caracteres',
      });
    }

    if (!['ida', 'vuelta'].includes(direction)) {
      return res.status(400).json({
        success: false,
        message: 'direction debe ser "ida" o "vuelta"',
      });
    }

    if (!Array.isArray(coordinates) || coordinates.length < 2 || coordinates.length > 5000) {
      return res.status(400).json({
        success: false,
        message: 'Se requieren entre 2 y 5000 coordenadas para trazar una ruta',
      });
    }

    // Validate coordinate format [lng, lat] within Barranquilla / Atlántico metro area
    const validCoordinates = coordinates.filter(coord => {
      return Array.isArray(coord) &&
             coord.length === 2 &&
             isValidCoord(coord[1], coord[0], true);
    });

    if (validCoordinates.length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Coordenadas inválidas o fuera del área metropolitana de Barranquilla / Atlántico.',
      });
    }

    // Clean coordinates to 6 decimal places (~0.11m precision)
    const cleanedCoordinates = validCoordinates.map(coord => [
      Math.round(coord[0] * 1e6) / 1e6,
      Math.round(coord[1] * 1e6) / 1e6,
    ]);

    const rawAccuracy = Number(averageAccuracy);
    const safeAccuracy = Number.isFinite(rawAccuracy) && rawAccuracy >= 1 && rawAccuracy <= 500
      ? Math.round(rawAccuracy * 10) / 10
      : 50;

    const rawDuration = Number(durationSeconds);
    const safeDuration = Number.isFinite(rawDuration) && rawDuration >= 0 && rawDuration <= 86400
      ? Math.round(rawDuration)
      : 0;

    // First coordinate = boarding point
    const boardingCoord = cleanedCoordinates[0];

    const capture = new CapturedRoute({
      routeName: cleanRouteName,
      company: cleanCompany,
      direction,
      boardingPoint: {
        type: 'Point',
        coordinates: boardingCoord,
      },
      geometry: {
        type: 'LineString',
        coordinates: cleanedCoordinates,
      },
      pointCount: cleanedCoordinates.length,
      averageAccuracy: safeAccuracy,
      durationSeconds: safeDuration,
      userId: req.user._id,
      userName: req.user.name,
      status: 'pending',
    });

    await capture.save();

    // ---- Collaborative Merge ----
    // Fusionar este segmento con el CompositeRoute correspondiente
    let mergeResult = null;
    try {
      mergeResult = await mergeSegment({
        routeName: cleanRouteName,
        company: cleanCompany,
        direction,
        coordinates: cleanedCoordinates,
        captureId: capture._id,
        userId: req.user._id,
        userName: req.user.name,
        averageAccuracy: safeAccuracy,
        pointCount: cleanedCoordinates.length,
      });

      // Vincular la captura con su composite
      capture.compositeRouteId = mergeResult.composite._id;
      await capture.save();
    } catch (mergeErr) {
      // El merge es best-effort: si falla, la captura individual ya está guardada
      console.error('⚠️ Error en merge colaborativo (captura guardada igualmente):', mergeErr.message);
    }

    res.status(201).json({
      success: true,
      message: 'Ruta capturada exitosamente. Un administrador la revisará pronto.',
      data: {
        id: capture._id,
        status: capture.status,
        // Collaborative merge feedback
        collaborative: mergeResult ? {
          compositeId: mergeResult.composite._id,
          mergeType: mergeResult.mergeType,
          contributionPercent: mergeResult.contributionPercent,
          totalContributors: mergeResult.composite.contributorCount,
          routeCompletion: mergeResult.composite.completionEstimate,
          compositeStatus: mergeResult.composite.status,
          totalSegments: mergeResult.composite.segments.length,
        } : null,
      },
    });
  } catch (error) {
    console.error('Error al capturar ruta:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno al guardar la ruta',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
}

/**
 * GET /api/routes/nearby?lat=x&lng=y&radius=500
 * 
 * Búsqueda radial geoespacial: Encuentra rutas de bus
 * que pasen cerca de la ubicación del usuario.
 * 
 * Utiliza el pipeline de agregación $geoNear de MongoDB,
 * que requiere un índice 2dsphere en el campo geometry.
 * 
 * $geoNear calcula la distancia en metros desde el punto
 * dado hasta el punto más cercano del LineString de cada ruta.
 * Los resultados se devuelven ordenados por distancia ascendente.
 * 
 * Parámetros de query:
 * - lat: Latitud del punto de búsqueda (requerido)
 * - lng: Longitud del punto de búsqueda (requerido)
 * - radius: Radio de búsqueda en metros (default: 500)
 * - limit: Máximo de resultados (default: 10)
 */
async function getNearbyRoutes(req, res) {
  try {
    const { lat, lng, radius = 500, limit = 10, includeGeometry = 'false' } = req.query;

    // Validar parámetros requeridos
    if (lat === undefined || lng === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Parámetros requeridos: lat (latitud), lng (longitud)',
      });
    }

    const isAdminViewer = req.user?.role === 'admin';
    const maxRadiusLimit = isAdminViewer ? 5000 : 1500;
    const maxResultsLimit = isAdminViewer ? 50 : 25;

    const latitude = parseFloat(lat);
    const longitude = parseFloat(lng);
    const searchRadius = Math.min(Math.max(parseInt(radius, 10) || 500, 50), maxRadiusLimit);
    const maxResults = Math.min(Math.max(parseInt(limit, 10) || 10, 1), maxResultsLimit);

    // Validar rangos
    if (!isValidCoord(latitude, longitude)) {
      return res.status(400).json({
        success: false,
        message: 'Coordenadas fuera de rango. Lat: -90 a 90, Lng: -180 a 180',
      });
    }

    const projectFields = {
      externalId: 1,
      nombre: 1,
      codigo: 1,
      descripcion: 1,
      operador: 1,
      sistema: 1,
      esIntermunicipal: 1,
      distanciaKm: 1,
      tieneRegreso: 1,
      tieneParadas: 1,
      origen: 1,
      destino: 1,
      horarios: 1,
      metodosPago: 1,
      color: 1,
      type: 1,
      fare: 1,
      busPhotoUrl: 1,
      busPhotoScope: 1,
      busPhotoCredit: 1,
      distance: { $round: ['$distance', 0] },
    };

    if (isAdminViewer && includeGeometry === 'true') {
      projectFields.ida = 1;
      projectFields.regreso = 1;
    }

    const [nearIda, nearRegreso] = await Promise.all([
      Route.aggregate([
        {
          $geoNear: {
            near: {
              type: 'Point',
              coordinates: [longitude, latitude], // GeoJSON: [lng, lat]
            },
            distanceField: 'distance',
            maxDistance: searchRadius,
            spherical: true,
            key: 'ida.trazado',
            query: { activa: true },
          },
        },
        { $limit: maxResults },
        { $project: projectFields },
      ]),
      Route.aggregate([
        {
          $geoNear: {
            near: {
              type: 'Point',
              coordinates: [longitude, latitude],
            },
            distanceField: 'distance',
            maxDistance: searchRadius,
            spherical: true,
            key: 'regreso.trazado',
            query: { activa: true },
          },
        },
        { $limit: maxResults },
        { $project: projectFields },
      ]),
    ]);

    const byId = new Map();
    for (const r of [...nearIda, ...nearRegreso]) {
      const id = String(r._id);
      const existing = byId.get(id);
      if (!existing || r.distance < existing.distance) {
        byId.set(id, r);
      }
    }

    const routes = [...byId.values()]
      .sort((a, b) => a.distance - b.distance)
      .slice(0, maxResults);

    res.json({
      success: true,
      count: routes.length,
      searchPoint: { lat: latitude, lng: longitude },
      radius: searchRadius,
      data: routes,
    });
  } catch (error) {
    console.error('Error en búsqueda radial:', error);
    res.status(500).json({
      success: false,
      message: 'Error al buscar rutas cercanas',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
}

/**
 * GET /api/routes
 * 
 * Lista todas las rutas con filtros opcionales.
 * 
 * Query params:
 * - type: 'official' | 'community'
 * - operador | company: 'Sobrusa' | 'Coolitoral' | etc.
 * - includeInactive: 'true' para incluir inactivas
 */
async function getAllRoutes(req, res) {
  try {
    const { type, operador, company, includeInactive, sistema, intermunicipal, includeGeometry } = req.query;

    // Construir filtro dinámico (esquema v5 + dataset 2026)
    const filter = {};
    const isAdminViewer = req.user?.role === 'admin';
    if (!isAdminViewer || includeInactive !== 'true') {
      filter.activa = true;
    }
    if (typeof type === 'string' && ['official', 'community'].includes(type)) {
      filter.type = type;
    }
    if (typeof sistema === 'string' && ['urbano', 'masivo'].includes(sistema)) {
      filter.sistema = sistema;
    }
    if (intermunicipal === 'true') {
      filter.esIntermunicipal = true;
    } else if (intermunicipal === 'false') {
      filter.esIntermunicipal = false;
    }
    const rawOperator = typeof operador === 'string' ? operador : (typeof company === 'string' ? company : '');
    const operatorFilter = rawOperator.trim().slice(0, 100);
    if (operatorFilter) {
      filter.operador = operatorFilter;
    }

    const publicFields =
      'externalId nombre codigo descripcion operador sistema tipoVehiculo tipoRecorrido esIntermunicipal ' +
      'distanciaKm tieneRegreso tieneParadas origen destino barriosCubiertos recorridoTextual ' +
      'horarios metodosPago color geometriaOSM activa trazadoIncompleto type fare ' +
      'busPhotoUrl busPhotoScope busPhotoCredit createdAt';

    const baseFields = isAdminViewer
      ? `${publicFields} actualizadoFuente resolucionPdf codigoAMBQ`
      : publicFields;

    const allowGeometry = isAdminViewer && includeGeometry === 'true';
    const selectFields = allowGeometry ? `${baseFields} ida regreso paradas` : baseFields;

    const routes = await Route.find(filter)
      .select(selectFields)
      .sort({ operador: 1, codigo: 1, nombre: 1 })
      .lean();

    res.json({
      success: true,
      count: routes.length,
      data: routes,
    });
  } catch (error) {
    console.error('Error al listar rutas:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener las rutas',
    });
  }
}

/**
 * GET /api/routes/auditoria
 * 
 * Devuelve todas las rutas pendientes de auditoría manual.
 */
async function getRouteAudit(req, res) {
  try {
    const routes = await Route.find({ 'audit.revisadoManualmente': false })
      .select('nombre operador geometriaOSM trazadoIncompleto ida regreso audit')
      .lean();

    // Custom sorting: nominatim first, incomplete next, then by coordinates ascending
    routes.sort((a, b) => {
      if (!a.geometriaOSM && b.geometriaOSM) return -1;
      if (a.geometriaOSM && !b.geometriaOSM) return 1;
      
      if (a.trazadoIncompleto && !b.trazadoIncompleto) return -1;
      if (!a.trazadoIncompleto && b.trazadoIncompleto) return 1;

      const aLen = (a.ida?.trazado?.coordinates?.length || 0) + (a.regreso?.trazado?.coordinates?.length || 0);
      const bLen = (b.ida?.trazado?.coordinates?.length || 0) + (b.regreso?.trazado?.coordinates?.length || 0);
      return aLen - bLen;
    });

    res.json({
      success: true,
      count: routes.length,
      data: routes,
    });
  } catch (error) {
    console.error('Error al obtener auditoría:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener auditoría de rutas',
    });
  }
}

/**
 * GET /api/routes/:id
 * 
 * Obtiene el detalle completo de una ruta por su ID.
 */
async function getRouteById(req, res) {
  try {
    const route = await Route.findById(req.params.id).lean();

    if (!route || (route.activa === false && req.user?.role !== 'admin')) {
      return res.status(404).json({
        success: false,
        message: 'Ruta no encontrada',
      });
    }

    if (route.sistema === 'masivo') {
      const official = getOfficialStopsForRoute(route);
      if (official) {
        route.paradasOficiales = official.paradasOficiales;
        if (official.variantesOficiales.length > 1) {
          route.variantesOficiales = official.variantesOficiales;
        }
        route.fuenteParadas = official.fuenteParadas;
      }
    }

    recordRouteViewTelemetry(route);

    if (req.user?.role !== 'admin') {
      delete route.audit;
      delete route.resolucionPdf;
      delete route.codigoAMBQ;
      delete route.actualizadoFuente;
      res.setHeader('Cache-Control', 'private, no-store');
    }

    res.json({
      success: true,
      data: route,
    });
  } catch (error) {
    console.error('Error al obtener ruta:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener la ruta',
    });
  }
}

/**
 * POST /api/routes/navigate
 *
 * Busca las mejores opciones de transporte público entre un
 * origen y un destino.
 *
 * MODELO BARRANQUILLA: Los buses NO tienen paradas fijas.
 * El pasajero sube y baja donde quiera a lo largo de la ruta.
 *
 * Para cada ruta candidata calcula:
 * - Punto más cercano de la ruta al origen (punto de subida dinámico)
 * - Punto más cercano de la ruta al destino (punto de bajada dinámico)
 * - Distancia real a caminar desde/hasta esos puntos
 * - Segmento exacto de la ruta entre board y alight (para dibujar en el mapa)
 *
 * Body esperado:
 * {
 *   origin: { lat: 10.99, lng: -74.78 },
 *   destination: { lat: 10.96, lng: -74.80 }
 * }
 */
async function navigateRoute(req, res) {
  try {
    const { origin, destination } = req.body || {};

    const originLat = parseFloat(origin?.lat);
    const originLng = parseFloat(origin?.lng);
    const destLat = parseFloat(destination?.lat);
    const destLng = parseFloat(destination?.lng);

    if (!isValidCoord(originLat, originLng) || !isValidCoord(destLat, destLng)) {
      return res.status(400).json({
        success: false,
        message: 'Se requieren coordenadas válidas en origin { lat, lng } y destination { lat, lng }',
      });
    }

    const originPt = { lat: originLat, lng: originLng };
    const destPt = { lat: destLat, lng: destLng };

    const { nearOrigin, nearDest } = await fetchCandidateRoutes(Route, originPt, destPt);

    const finalOptions = planTrips({
      origin: originPt,
      destination: destPt,
      nearOrigin,
      nearDest,
      findNearestOfficialStop,
      getEffectiveRouteFare,
    });

    recordNavigationTelemetry({
      found: finalOptions.length > 0,
      topRoute: finalOptions[0]?.route || null,
    });

    res.json({
      success: true,
      count: finalOptions.length,
      origin: originPt,
      destination: destPt,
      options: finalOptions,
    });
  } catch (error) {
    console.error('Error en navegación:', error);
    res.status(500).json({
      success: false,
      message: 'Error al calcular rutas de navegación',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
}

// Geometry helpers live in ../services/tripPlannerService.js

/**
 * Asigna un color representativo por empresa de transporte.
 */
function getCompanyColor(company) {
  const colors = {
    'Sobrusa': '#F59E0B',
    'Coolitoral': '#06B6D4',
    'Transmecar': '#10B981',
    'Sobusa': '#EAB308',
    'Cootransnorte': '#8B5CF6',
    'Embusa': '#EC4899',
    'Flota Angulo': '#F97316',
    'Sodis': '#A855F7',
    'Lolaya': '#EF4444',
    'Lucero San Felipe': '#F472B6',
    'Coochofal': '#14B8A6',
    'Cootrasol': '#22D3EE',
    'La Carolina': '#818CF8',
    'Excolcar': '#3B82F6',
    'Otra': '#6B7280',
  };
  return colors[company] || colors['Otra'];
}

const HEX_COLOR_RE = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;

function filterValidLineCoords(coords) {
  if (!Array.isArray(coords)) return [];
  return coords
    .filter((c) => Array.isArray(c) && c.length >= 2 && isValidCoord(Number(c[1]), Number(c[0])))
    .map((c) => [Number(c[0]), Number(c[1])]);
}

/**
 * POST /api/routes/admin/create
 * Create a new official route (admin only).
 */
async function createRoute(req, res) {
  try {
    const {
      nombre, operador, color, ida, regreso, fare, codigo, origen, destino,
      codigoAMBQ, resolucionPdf, sistema, esIntermunicipal, tipoRecorrido, descripcion, activa,
    } = req.body || {};

    const cleanNombre = typeof nombre === 'string' ? nombre.trim() : '';
    const cleanOperador = typeof operador === 'string' ? operador.trim() : '';
    const idaCoords = filterValidLineCoords(ida?.trazado?.coordinates);

    if (!cleanNombre || !cleanOperador || idaCoords.length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Campos requeridos: nombre, operador y al menos 2 coordenadas válidas en ida',
      });
    }

    const regCoords = filterValidLineCoords(regreso?.trazado?.coordinates);
    const safeRecorrido = ['circular', 'lineal'].includes(tipoRecorrido)
      ? tipoRecorrido
      : (regCoords.length >= 2 ? 'circular' : 'lineal');
    const safeColorHex = typeof color === 'string' && HEX_COLOR_RE.test(color.trim())
      ? color.trim()
      : getCompanyColor(cleanOperador);
    const safeFare = Number.isFinite(Number(fare)) && Number(fare) >= 0 && Number(fare) <= 50000
      ? Math.round(Number(fare))
      : getDefaultFare();

    const cleanOrigen = typeof origen === 'string' ? origen.trim().slice(0, 120) : '';
    const cleanDestino = typeof destino === 'string' ? destino.trim().slice(0, 120) : '';
    const distanciaKm = Math.round((lineStringLength(idaCoords) / 1000) * 100) / 100;

    // Build route object
    const routeData = {
      nombre: cleanNombre.slice(0, 100),
      operador: cleanOperador.slice(0, 100),
      color: safeColorHex,
      sistema: ['urbano', 'masivo'].includes(sistema) ? sistema : 'urbano',
      esIntermunicipal: Boolean(esIntermunicipal),
      tipoRecorrido: safeRecorrido,
      descripcion: typeof descripcion === 'string' ? descripcion.trim().slice(0, 300) : '',
      distanciaKm,
      tieneRegreso: regCoords.length >= 2,
      type: 'official',
      fare: safeFare,
      fuente: 'manual',
      activa: activa !== undefined ? Boolean(activa) : true,
      trazadoIncompleto: false,
      geometriaOSM: false,
      audit: { revisadoManualmente: true, observaciones: `Creada por admin ${req.user.email}` },
      ida: {
        puntoPartida: {
          nombre: cleanOrigen || 'Inicio Ida',
          coordenadas: {
            type: 'Point',
            coordinates: idaCoords[0],
          },
        },
        puntoFinal: {
          nombre: cleanDestino || 'Fin Ida',
          coordenadas: {
            type: 'Point',
            coordinates: idaCoords[idaCoords.length - 1],
          },
        },
        trazado: {
          type: 'LineString',
          coordinates: idaCoords,
        },
      },
    };

    if (regCoords.length >= 2) {
      routeData.regreso = {
        puntoPartida: {
          nombre: cleanDestino || 'Inicio Vuelta',
          coordenadas: { type: 'Point', coordinates: regCoords[0] },
        },
        puntoFinal: {
          nombre: cleanOrigen || 'Fin Vuelta',
          coordenadas: { type: 'Point', coordinates: regCoords[regCoords.length - 1] },
        },
        trazado: { type: 'LineString', coordinates: regCoords },
      };
    } else if (safeRecorrido === 'circular') {
      routeData.tieneRegreso = true;
      routeData.regreso = {
        puntoPartida: {
          nombre: cleanDestino || 'Inicio Vuelta',
          coordenadas: { type: 'Point', coordinates: idaCoords[idaCoords.length - 1] },
        },
        puntoFinal: {
          nombre: cleanOrigen || 'Fin Vuelta',
          coordenadas: { type: 'Point', coordinates: idaCoords[0] },
        },
        trazado: { type: 'LineString', coordinates: [...idaCoords].reverse() },
      };
    }

    if (typeof codigo === 'string' && codigo.trim()) routeData.codigo = codigo.trim().slice(0, 30);
    if (cleanOrigen) routeData.origen = cleanOrigen;
    if (cleanDestino) routeData.destino = cleanDestino;
    if (typeof codigoAMBQ === 'string' && codigoAMBQ.trim()) routeData.codigoAMBQ = codigoAMBQ.trim().slice(0, 40);
    if (typeof resolucionPdf === 'string' && resolucionPdf.trim()) routeData.resolucionPdf = resolucionPdf.trim().slice(0, 120);

    const route = new Route(routeData);
    await route.save();

    await logAdminAction({
      req,
      action: 'ROUTE_CREATE',
      category: 'route',
      targetType: 'Route',
      targetId: route._id,
      summary: `Ruta creada: ${route.codigo ? `${route.codigo} — ` : ''}${route.nombre} (${route.operador})`,
    });

    res.status(201).json({
      success: true,
      message: 'Ruta creada exitosamente',
      data: route,
    });
  } catch (error) {
    console.error('Error al crear ruta:', error);
    res.status(500).json({
      success: false,
      message: 'Error al crear la ruta',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
}

/**
 * PUT /api/routes/:id
 * Update an existing route (admin only).
 */
async function updateRoute(req, res) {
  try {
    const route = await Route.findById(req.params.id);
    if (!route) {
      return res.status(404).json({ success: false, message: 'Ruta no encontrada' });
    }

    const updates = req.body || {};

    if (typeof updates.nombre === 'string' && updates.nombre.trim()) {
      route.nombre = updates.nombre.trim().slice(0, 100);
    }
    if (typeof updates.operador === 'string' && updates.operador.trim()) {
      route.operador = updates.operador.trim().slice(0, 100);
    }
    if (typeof updates.color === 'string' && HEX_COLOR_RE.test(updates.color.trim())) {
      route.color = updates.color.trim();
    }
    if (updates.fare !== undefined) {
      const f = Number(updates.fare);
      if (Number.isFinite(f) && f >= 0 && f <= 50000) route.fare = Math.round(f);
    }
    if (typeof updates.codigo === 'string') route.codigo = updates.codigo.trim().slice(0, 30);
    if (typeof updates.descripcion === 'string') route.descripcion = updates.descripcion.trim().slice(0, 300);
    if (typeof updates.sistema === 'string' && ['urbano', 'masivo'].includes(updates.sistema)) {
      route.sistema = updates.sistema;
    }
    if (updates.esIntermunicipal !== undefined) route.esIntermunicipal = Boolean(updates.esIntermunicipal);
    if (typeof updates.tipoRecorrido === 'string' && ['circular', 'lineal'].includes(updates.tipoRecorrido)) {
      route.tipoRecorrido = updates.tipoRecorrido;
    }
    if (typeof updates.origen === 'string') route.origen = updates.origen.trim().slice(0, 120);
    if (typeof updates.destino === 'string') route.destino = updates.destino.trim().slice(0, 120);
    if (updates.activa !== undefined) route.activa = Boolean(updates.activa);
    if (typeof updates.codigoAMBQ === 'string') route.codigoAMBQ = updates.codigoAMBQ.trim().slice(0, 40);
    if (typeof updates.resolucionPdf === 'string') route.resolucionPdf = updates.resolucionPdf.trim().slice(0, 120);
    if (updates.trazadoIncompleto !== undefined) route.trazadoIncompleto = Boolean(updates.trazadoIncompleto);

    // Update ida — auto-generate puntoPartida/puntoFinal from validated coordinates
    if (updates.ida?.trazado?.coordinates !== undefined) {
      const coords = filterValidLineCoords(updates.ida.trazado.coordinates);
      if (coords.length < 2) {
        return res.status(400).json({
          success: false,
          message: 'El trazado de ida requiere al menos 2 coordenadas válidas',
        });
      }
      route.ida = {
        puntoPartida: {
          nombre: route.origen || 'Inicio Ida',
          coordenadas: { type: 'Point', coordinates: coords[0] },
        },
        puntoFinal: {
          nombre: route.destino || 'Fin Ida',
          coordenadas: { type: 'Point', coordinates: coords[coords.length - 1] },
        },
        trazado: { type: 'LineString', coordinates: coords },
      };
      route.distanciaKm = Math.round((lineStringLength(coords) / 1000) * 100) / 100;
    }

    // Update or clear regreso
    if (updates.clearRegreso === true) {
      route.regreso = undefined;
      route.tieneRegreso = false;
    } else if (updates.regreso?.trazado?.coordinates !== undefined) {
      const coords = filterValidLineCoords(updates.regreso.trazado.coordinates);
      if (coords.length < 2) {
        return res.status(400).json({
          success: false,
          message: 'El trazado de regreso requiere al menos 2 coordenadas válidas',
        });
      }
      route.regreso = {
        puntoPartida: {
          nombre: route.destino || 'Inicio Vuelta',
          coordenadas: { type: 'Point', coordinates: coords[0] },
        },
        puntoFinal: {
          nombre: route.origen || 'Fin Vuelta',
          coordenadas: { type: 'Point', coordinates: coords[coords.length - 1] },
        },
        trazado: { type: 'LineString', coordinates: coords },
      };
      route.tieneRegreso = true;
    }

    if (!route.audit) route.audit = {};
    route.audit.revisadoManualmente =
      updates.revisadoManualmente !== undefined ? Boolean(updates.revisadoManualmente) : true;
    route.audit.observaciones =
      typeof updates.auditObservaciones === 'string' && updates.auditObservaciones.trim()
        ? updates.auditObservaciones.trim().slice(0, 300)
        : `Actualizada por admin ${req.user.email} el ${new Date().toISOString()}`;
    route.updatedAt = new Date();

    await route.save();

    await logAdminAction({
      req,
      action: 'ROUTE_UPDATE',
      category: 'route',
      targetType: 'Route',
      targetId: route._id,
      summary: `Ruta actualizada: ${route.codigo ? `${route.codigo} — ` : ''}${route.nombre}`,
    });

    res.json({
      success: true,
      message: 'Ruta actualizada',
      data: route,
    });
  } catch (error) {
    console.error('Error al actualizar ruta:', error);
    res.status(500).json({
      success: false,
      message: 'Error al actualizar la ruta',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
}

/**
 * PATCH /api/routes/:id/toggle-active
 * Alterna o establece rápidamente si una ruta está activa (admin only).
 */
async function toggleRouteActive(req, res) {
  try {
    const route = await Route.findById(req.params.id);
    if (!route) {
      return res.status(404).json({ success: false, message: 'Ruta no encontrada' });
    }

    const nextActive = req.body?.activa !== undefined ? Boolean(req.body.activa) : !route.activa;
    route.activa = nextActive;
    route.updatedAt = new Date();
    await route.save();

    await logAdminAction({
      req,
      action: 'ROUTE_TOGGLE',
      category: 'route',
      targetType: 'Route',
      targetId: route._id,
      summary: `Ruta ${nextActive ? 'activada' : 'pausada'}: ${route.codigo ? `${route.codigo} — ` : ''}${route.nombre}`,
      metadata: { activa: nextActive },
    });

    res.json({
      success: true,
      message: nextActive ? `Ruta "${route.nombre}" activada` : `Ruta "${route.nombre}" pausada`,
      data: {
        _id: route._id,
        nombre: route.nombre,
        codigo: route.codigo,
        activa: route.activa,
      },
    });
  } catch (error) {
    console.error('Error al cambiar estado de ruta:', error);
    res.status(500).json({ success: false, message: 'Error al cambiar el estado de la ruta' });
  }
}

/**
 * DELETE /api/routes/:id
 * Delete a route (admin only).
 */
async function deleteRoute(req, res) {
  try {
    const route = await Route.findByIdAndDelete(req.params.id);
    if (!route) {
      return res.status(404).json({ success: false, message: 'Ruta no encontrada' });
    }

    await logAdminAction({
      req,
      action: 'ROUTE_DELETE',
      category: 'route',
      targetType: 'Route',
      targetId: route._id,
      summary: `Ruta eliminada: ${route.codigo ? `${route.codigo} — ` : ''}${route.nombre} (${route.operador})`,
    });

    res.json({
      success: true,
      message: `Ruta "${route.nombre}" eliminada`,
    });
  } catch (error) {
    console.error('Error al eliminar ruta:', error);
    res.status(500).json({
      success: false,
      message: 'Error al eliminar la ruta',
    });
  }
}

/**
 * DELETE /api/routes/admin/all
 * Delete ALL routes (bloqueado en producción salvo ALLOW_BULK_ROUTE_WIPE=true + confirmación textual).
 */
async function deleteAllRoutes(req, res) {
  try {
    if (process.env.NODE_ENV === 'production' && process.env.ALLOW_BULK_ROUTE_WIPE !== 'true') {
      return res.status(403).json({
        success: false,
        message: 'El borrado masivo de rutas está deshabilitado en producción por seguridad.',
        code: 'BULK_WIPE_DISABLED',
      });
    }

    if (req.body?.confirmPhrase !== 'ELIMINAR TODAS LAS RUTAS') {
      return res.status(400).json({
        success: false,
        message: 'Se requiere frase de confirmación exacta: ELIMINAR TODAS LAS RUTAS',
        code: 'CONFIRMATION_REQUIRED',
      });
    }

    const result = await Route.deleteMany({});

    await logAdminAction({
      req,
      action: 'ROUTE_DELETE_ALL',
      category: 'security',
      targetType: 'Route',
      summary: `Borrado masivo ejecutado (${result.deletedCount} rutas)`,
      metadata: { deletedCount: result.deletedCount },
    });

    res.json({
      success: true,
      message: `${result.deletedCount} rutas eliminadas`,
      deletedCount: result.deletedCount,
    });
  } catch (error) {
    console.error('Error al eliminar todas las rutas:', error);
    res.status(500).json({
      success: false,
      message: 'Error al eliminar las rutas',
    });
  }
}

module.exports = {
  captureRoute,
  getNearbyRoutes,
  getAllRoutes,
  getRouteAudit,
  getRouteById,
  navigateRoute,
  createRoute,
  updateRoute,
  toggleRouteActive,
  deleteRoute,
  deleteAllRoutes,
};
