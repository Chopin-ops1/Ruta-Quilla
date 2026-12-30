/**
 * ============================================
 * RutaQuilla - Servicio de Paraderos Transmetro
 * ============================================
 *
 * Carga e indexa el catálogo oficial "Paraderos del Sistema"
 * (datos.gov.co · conjunto hxy3-94yh, corte 2020-09-28):
 * - Secuencia ordenada de paraderos por ruta / variante (byRouteKey)
 * - Directorio deduplicado de paraderos físicos (physicalStops)
 * - Búsqueda del paradero oficial más cercano a un punto de abordaje/descenso
 */

const fs = require('fs');
const path = require('path');

const DATA_PATH = path.join(__dirname, '..', 'data', 'paraderos_transmetro.json');
const SOURCE_CITATION = 'Datos Abiertos Colombia (datos.gov.co · hxy3-94yh · 2020)';
const SHORT_CITATION = 'datos.gov.co (hxy3-94yh · 2020)';

/**
 * Catálogo oficial de los 2 portales y 15 estaciones troncales de Transmetro.
 * Coordenadas = centroides verificados de `paraderos_transmetro.json` (dispersión 19–64 m).
 * `rutas` incluye tanto asignaciones oficiales del JSON como enlaces verificados
 * de rutas alimentadoras/especiales activas en BD (ej. A4-1, VM, A1-x, A3-1, A5-1/2).
 * Importante: en troncales expresas (R10, S10, R40, S40) solo se listan sus paradas oficiales.
 */
const OFFICIAL_TRANSFER_STATIONS = [
  {
    id: 'portal-soledad',
    nombre: 'Portal de Soledad',
    tipo: 'portal',
    lat: 10.907419,
    lng: -74.800415,
    rutas: [
      'A3-2', 'A3-3', 'A3-4', 'A3-5', 'A3-31', 'A4-1',
      'A5-3', 'A5-4', 'A5-5',
      'B1', 'B10', 'R1', 'R10', 'S1', 'S10', 'S2', 'S20', 'S40',
    ],
  },
  {
    id: 'est-pacho-galan',
    nombre: 'Est. Pacho Galán',
    tipo: 'estacion',
    lat: 10.915366,
    lng: -74.799108,
    rutas: ['A5-2', 'B1', 'R1', 'R40', 'S1', 'S2', 'S40'],
  },
  {
    id: 'est-pedro-ramaya',
    nombre: 'Est. Pedro Ramayá',
    tipo: 'estacion',
    lat: 10.9213,
    lng: -74.799195,
    rutas: ['A3-1', 'A5-1', 'B1', 'R1', 'R40', 'S1', 'S2', 'S40'],
  },
  {
    id: 'est-joaquin-barrios-polo',
    nombre: 'Est. Joaquín Barrios Polo',
    tipo: 'estacion',
    lat: 10.933036,
    lng: -74.799245,
    rutas: ['A1-3', 'A2-1', 'A6-6', 'B1', 'B10', 'R1', 'R10', 'S1', 'S10', 'S2', 'S20'],
  },
  {
    id: 'est-buenos-aires',
    nombre: 'Est. Buenos Aires',
    tipo: 'estacion',
    lat: 10.941645,
    lng: -74.799566,
    rutas: ['A1-4', 'A6-5', 'B1', 'R1', 'R40', 'S1', 'S2', 'S40'],
  },
  {
    id: 'est-la-ocho',
    nombre: 'Est. La Ocho',
    tipo: 'estacion',
    lat: 10.946858,
    lng: -74.799748,
    rutas: ['A1-2', 'B1', 'B10', 'R1', 'R10', 'S1', 'S10', 'S2', 'S20'],
  },
  {
    id: 'est-la-catorce',
    nombre: 'Est. La Catorce',
    tipo: 'estacion',
    lat: 10.954838,
    lng: -74.796508,
    rutas: ['B1', 'R1', 'S1', 'S2'],
  },
  {
    id: 'est-la-veintiuna',
    nombre: 'Est. La Veintiuna',
    tipo: 'estacion',
    lat: 10.960374,
    lng: -74.793725,
    rutas: ['B1', 'R1', 'S1', 'S2'],
  },
  {
    id: 'est-atlantico',
    nombre: 'Est. Atlántico',
    tipo: 'estacion',
    lat: 10.968798,
    lng: -74.790266,
    rutas: ['A7-4', 'B1', 'B10', 'R1', 'S1', 'S2', 'S20'],
  },
  {
    id: 'est-chiquinquira',
    nombre: 'Est. Chiquinquirá',
    tipo: 'estacion',
    lat: 10.977079,
    lng: -74.787809,
    rutas: ['B1', 'R1', 'S1', 'S2'],
  },
  {
    id: 'est-la-arenosa',
    nombre: 'Est. La Arenosa',
    tipo: 'estacion',
    lat: 10.982155,
    lng: -74.786404,
    rutas: ['A7-3', 'B1', 'B10', 'R1', 'S1', 'S2', 'S20'],
  },
  {
    id: 'est-parque-cultural',
    nombre: 'Est. Parque Cultural del Caribe',
    tipo: 'estacion',
    lat: 10.985931,
    lng: -74.778297,
    rutas: ['A8-3', 'B1', 'B10', 'B2', 'R2', 'S2', 'S20'],
  },
  {
    id: 'est-barrio-abajo',
    nombre: 'Est. Barrio Abajo',
    tipo: 'estacion',
    lat: 10.987042,
    lng: -74.783862,
    rutas: ['A8-3', 'B1', 'B2', 'R2', 'S2'],
  },
  {
    id: 'est-la-catedral',
    nombre: 'Est. La Catedral',
    tipo: 'estacion',
    lat: 10.988434,
    lng: -74.788698,
    rutas: ['A8-3', 'B2', 'R1', 'R10', 'R2', 'R40', 'S1', 'S10', 'S40'],
  },
  {
    id: 'est-alfredo-correa',
    nombre: 'Est. Alfredo Correa de Andréis',
    tipo: 'estacion',
    lat: 10.990587,
    lng: -74.796299,
    rutas: ['B2', 'R1', 'R10', 'R2', 'R40', 'S1', 'S10', 'S40'],
  },
  {
    id: 'est-esthercita-forero',
    nombre: 'Est. Esthercita Forero',
    tipo: 'estacion',
    lat: 10.992657,
    lng: -74.802672,
    rutas: ['B2', 'R1', 'R10', 'R2', 'R40', 'S1', 'S10', 'S40'],
  },
  {
    id: 'est-joe-arroyo',
    nombre: 'Est. Joe Arroyo',
    tipo: 'portal',
    lat: 10.994765,
    lng: -74.807772,
    rutas: [
      'A7-1', 'A7-3', 'A7-4', 'A8-1', 'A8-2', 'A9-3', 'A9-4',
      'B2', 'Gran Malecón', 'R1', 'R10', 'R2', 'R40',
      'S1', 'S10', 'S40', 'U30', 'VM',
    ],
  },
];

const NORMALIZED_TRANSFER_STATIONS = OFFICIAL_TRANSFER_STATIONS.map((st) => ({
  ...st,
  coordinates: [st.lng, st.lat],
  routeKeys: new Set(st.rutas.map((r) => r.trim().toUpperCase())),
}));

function getRouteCodeKey(route) {
  if (!route) return '';
  if (typeof route === 'string') return route.trim().toUpperCase();
  const code = typeof route.codigo === 'string' ? route.codigo.trim() : '';
  if (code) return code.toUpperCase();
  const name = typeof route.nombre === 'string' ? route.nombre.trim() : '';
  if (name) return name.toUpperCase();
  const altName = typeof route.name === 'string' ? route.name.trim() : '';
  return altName.toUpperCase();
}

function formatPublicTransferStation(st) {
  return {
    id: st.id,
    nombre: st.nombre,
    tipo: st.tipo,
    lat: st.lat,
    lng: st.lng,
    coordinates: [st.lng, st.lat],
    rutas: [...st.rutas],
  };
}

let initialized = false;
const byRouteKey = new Map();
let physicalStops = [];

function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function normalizeStopRow(row) {
  return {
    orden: Number(row.orden) || 0,
    nombre: String(row.parada || '').trim() || 'Paradero Transmetro',
    lat: Number(row.lat),
    lng: Number(row.lng),
    rutaOficial: String(row.ruta_oficial || '').trim(),
    sentido: 'oficial',
  };
}

function loadAndIndexStops() {
  if (initialized) return;
  initialized = true;

  let raw = [];
  try {
    if (!fs.existsSync(DATA_PATH)) {
      console.warn('⚠️ Archivo paraderos_transmetro.json no encontrado:', DATA_PATH);
      return;
    }
    const content = fs.readFileSync(DATA_PATH, 'utf8');
    const parsed = JSON.parse(content);
    if (Array.isArray(parsed)) raw = parsed;
  } catch (err) {
    console.warn('⚠️ Error cargando paraderos_transmetro.json:', err.message);
    return;
  }

  // 1) Agrupar por clave de ruta y variante oficial
  const routeVariantBuckets = new Map();
  const coordBuckets = new Map();

  for (const row of raw) {
    const lat = Number(row?.lat);
    const lng = Number(row?.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    if (lat < 10.5 || lat > 11.3 || lng < -75.2 || lng > -74.5) continue;
    if (!row.ruta) continue; // Ignorar rutas no mapeadas (ruta: null)

    const rutaKey = String(row.ruta).trim();
    const rutaOficial = String(row.ruta_oficial || rutaKey).trim();
    if (!rutaKey) continue;

    if (!routeVariantBuckets.has(rutaKey)) {
      routeVariantBuckets.set(rutaKey, new Map());
    }
    const variantsMap = routeVariantBuckets.get(rutaKey);
    if (!variantsMap.has(rutaOficial)) {
      variantsMap.set(rutaOficial, []);
    }
    variantsMap.get(rutaOficial).push(normalizeStopRow(row));

    // Agrupación física por coordenada (~1 metro)
    const coordKey = `${lat.toFixed(5)},${lng.toFixed(5)}`;
    if (!coordBuckets.has(coordKey)) {
      coordBuckets.set(coordKey, {
        lat,
        lng,
        names: new Set(),
        routesMap: new Map(),
      });
    }
    const bucket = coordBuckets.get(coordKey);
    const stopName = String(row.parada || '').trim();
    if (stopName) bucket.names.add(stopName);

    const routeEntryKey = `${rutaKey}|${rutaOficial}`;
    const existingRouteRef = bucket.routesMap.get(routeEntryKey);
    const orden = Number(row.orden) || 0;
    if (!existingRouteRef || (orden > 0 && orden < existingRouteRef.orden)) {
      bucket.routesMap.set(routeEntryKey, {
        codigo: rutaKey,
        rutaOficial,
        orden,
      });
    }
  }

  for (const [rutaKey, variantsMap] of routeVariantBuckets.entries()) {
    const variants = [];
    for (const [rutaOficial, stopsList] of variantsMap.entries()) {
      stopsList.sort((a, b) => a.orden - b.orden);
      variants.push({
        id: rutaOficial,
        nombre: rutaOficial,
        paradas: stopsList,
      });
    }
    // Priorizar la variante con mayor número de paradas (ej. A5-3 Don Bosco antes de Contingencia)
    variants.sort((a, b) => b.paradas.length - a.paradas.length);
    byRouteKey.set(rutaKey, {
      defaultStops: variants[0]?.paradas || [],
      variants,
    });
  }

  physicalStops = [...coordBuckets.values()].map((bucket, idx) => {
    const names = [...bucket.names];
    // Elegir el nombre más descriptivo disponible en esa ubicación
    names.sort((a, b) => b.length - a.length);
    const primaryName = names[0] || 'Paradero Transmetro';
    const rutas = [...bucket.routesMap.values()].sort((a, b) =>
      a.codigo.localeCompare(b.codigo, 'es')
    );
    return {
      id: `tm-${idx + 1}`,
      nombre: primaryName,
      lat: bucket.lat,
      lng: bucket.lng,
      rutas,
    };
  });
}

function getRouteEntry(route) {
  loadAndIndexStops();
  if (!route) return null;
  const code = typeof route.codigo === 'string' ? route.codigo.trim() : '';
  const name = typeof route.nombre === 'string' ? route.nombre.trim() : '';
  if (code && byRouteKey.has(code)) return byRouteKey.get(code);
  if (name && byRouteKey.has(name)) return byRouteKey.get(name);
  return null;
}

/**
 * Retorna paradas oficiales ordenadas y variantes (si la ruta tiene más de una).
 */
function getOfficialStopsForRoute(route) {
  const entry = getRouteEntry(route);
  if (!entry || !entry.defaultStops.length) return null;
  return {
    paradasOficiales: entry.defaultStops,
    variantesOficiales: entry.variants.length > 1 ? entry.variants : [],
    fuenteParadas: SHORT_CITATION,
  };
}

/**
 * Retorna el listado deduplicado de paraderos físicos Transmetro.
 */
function getAllPhysicalStops() {
  loadAndIndexStops();
  return {
    total: physicalStops.length,
    source: SOURCE_CITATION,
    data: physicalStops,
  };
}

/**
 * Busca el paradero oficial más cercano a [lng, lat] dentro de maxMeters.
 */
function findNearestOfficialStop(route, lng, lat, maxMeters = 350) {
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null;
  const entry = getRouteEntry(route);
  if (!entry || !entry.defaultStops.length) return null;

  let best = null;
  let bestDist = Infinity;
  for (const stop of entry.defaultStops) {
    const d = haversineMeters(lat, lng, stop.lat, stop.lng);
    if (d <= maxMeters && d < bestDist) {
      bestDist = d;
      best = stop;
    }
  }

  if (!best) return null;
  return {
    nombre: best.nombre,
    orden: best.orden,
    distance: Math.round(bestDist),
    rutaOficial: best.rutaOficial,
    lat: best.lat,
    lng: best.lng,
  };
}

/**
 * Retorna el catálogo oficial de los 2 portales y 15 estaciones troncales de Transmetro.
 */
function getOfficialTransferStations() {
  return NORMALIZED_TRANSFER_STATIONS.map(formatPublicTransferStation);
}

/**
 * Retorna las estaciones/portales oficiales donde ambas rutas Transmetro pueden hacer
 * transbordo integrado (ej. Portal de Soledad, Est. Joe Arroyo o estaciones troncales).
 */
function findOfficialTransferStationsForRoutes(routeA, routeB) {
  const keyA = getRouteCodeKey(routeA);
  const keyB = getRouteCodeKey(routeB);
  if (!keyA || !keyB) return [];

  return NORMALIZED_TRANSFER_STATIONS
    .filter((st) => st.routeKeys.has(keyA) && st.routeKeys.has(keyB))
    .map(formatPublicTransferStation);
}

/**
 * Busca la estación/portal oficial más cercano a [lng, lat] servido por la ruta troncal
 * dada dentro de maxMeters.
 */
function findNearestTrunkStation(route, lng, lat, maxMeters = 1000) {
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null;
  const routeKey = getRouteCodeKey(route);
  if (!routeKey) return null;

  let best = null;
  let bestDist = Infinity;
  for (const st of NORMALIZED_TRANSFER_STATIONS) {
    if (!st.routeKeys.has(routeKey)) continue;
    const d = haversineMeters(lat, lng, st.lat, st.lng);
    if (d <= maxMeters && d < bestDist) {
      bestDist = d;
      best = st;
    }
  }

  if (!best) return null;
  return {
    ...formatPublicTransferStation(best),
    distance: Math.round(bestDist),
  };
}

module.exports = {
  getOfficialStopsForRoute,
  getAllPhysicalStops,
  findNearestOfficialStop,
  getOfficialTransferStations,
  findOfficialTransferStationsForRoutes,
  findNearestTrunkStation,
};
