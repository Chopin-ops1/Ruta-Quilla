/**
 * ============================================
 * RutaQuilla - Planificador Inteligente de Viajes
 * ============================================
 *
 * Calcula y ordena opciones de viaje directas y con 1 transbordo usando
 * tiempo generalizado (caminata ponderada + tiempo en bus + penalización de abordaje/transbordo),
 * filtros anti-basura y manejo de rutas circulares/bidireccionales.
 */

const {
  findOfficialTransferStationsForRoutes,
  findNearestTrunkStation,
} = require('./transmetroStopsService');

const SEARCH_RADIUS = 1200;
const GEO_LIMIT = 150;
const MAX_ACCESS_WALK = 1000;
const MAX_EGRESS_WALK = 1000;
const MAX_TOTAL_WALK = 1500;
const MAX_TRANSFER_WALK = 350;
const STATION_MATCH_RADIUS_M = 280; // tolerancia GPS alrededor de una estación/portal oficial
const MIN_BUS_DIST = 500;
const WALK_SPEED = 80; // m/min
const BUS_SPEED = 250; // m/min
const TRUNK_BUS_SPEED = 340; // m/min (~20.4 km/h para troncales Transmetro en carril exclusivo)
const WALK_WEIGHT = 2;
const BOARD_PENALTY = 5;
const TRANSFER_PENALTY = 8;
const INTEGRATED_TRANSFER_PENALTY = 4; // transbordo en estación/portal Transmetro (1 pasaje)
const EXTRA_FARE_PENALTY = 14; // penalización por doble pasaje e imprevisibilidad de bus urbano
const MIN_TRANSFER_TIME_SAVING_MIN = 10; // ahorro mínimo real para que un transbordo de 2 pasajes supere una directa
const DIRECT_EXCESSIVE_WALK_M = 850; // umbral de caminata excesiva en una ruta directa
const TRANSFER_DENSIFY_STEP_M = 150; // longitud máx. de segmento al densificar polilíneas para transbordos
const INTERMUNICIPAL_PENALTY = 6;
const MAX_INTEGRATED_TRANSFERS = 2;
const MAX_NON_INTEGRATED_TRANSFERS = 2;
const MAX_RESULTS = 25;

const DEG_TO_RAD = Math.PI / 180;
const EARTH_RADIUS_M = 6371000;

/** Distancia Haversine exacta en metros */
function haversineM(lat1, lon1, lat2, lon2) {
  const dLat = (lat2 - lat1) * DEG_TO_RAD;
  const dLon = (lon2 - lon1) * DEG_TO_RAD;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * DEG_TO_RAD) *
      Math.cos(lat2 * DEG_TO_RAD) *
      Math.sin(dLon / 2) ** 2;
  return EARTH_RADIUS_M * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Distancia equirectangular rápida en metros (suficiente a escala urbana <5km) */
function fastDistanceM(lat1, lon1, lat2, lon2, cosMeanLat) {
  const dLat = (lat2 - lat1) * DEG_TO_RAD;
  const dLon = (lon2 - lon1) * DEG_TO_RAD * cosMeanLat;
  return EARTH_RADIUS_M * Math.sqrt(dLat * dLat + dLon * dLon);
}

/** Longitudes acumuladas en metros para cada vértice de una polilínea [lng, lat] */
function cumulativeLengths(coords) {
  const cum = new Array(coords.length);
  cum[0] = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    cum[i + 1] =
      cum[i] +
      haversineM(coords[i][1], coords[i][0], coords[i + 1][1], coords[i + 1][0]);
  }
  return cum;
}

/** Posición exacta en metros a lo largo de la polilínea para una proyección */
function positionAlong(cum, coords, proj) {
  const seg = proj.segmentIndex;
  if (seg >= coords.length - 1) return cum[coords.length - 1];
  const segLen = cum[seg + 1] - cum[seg];
  return cum[seg] + proj.fraction * segLen;
}

/** Longitud total de una polilínea en metros */
function lineStringLength(coords) {
  if (!Array.isArray(coords) || coords.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    total += haversineM(coords[i][1], coords[i][0], coords[i + 1][1], coords[i + 1][0]);
  }
  return total;
}

/**
 * Proyecta `point` [lng, lat] sobre el rango de segmentos [fromSeg, toSeg].
 * En `fromSeg` exige `t >= minFraction`; en `toSeg` (cuando se pasa `maxFraction < 1`) exige `t <= maxFraction`.
 */
function closestPointOnLineRange(
  point,
  lineCoords,
  fromSeg = 0,
  toSeg = lineCoords.length - 2,
  minFraction = 0,
  maxFraction = 1
) {
  const start = Math.max(0, fromSeg);
  const end = Math.min(lineCoords.length - 2, toSeg);
  if (start > end) {
    return {
      point: lineCoords[Math.min(start, lineCoords.length - 1)],
      distance: Infinity,
      segmentIndex: start,
      fraction: 0,
    };
  }

  let minDist = Infinity;
  let closestPt = lineCoords[start];
  let bestSegIdx = start;
  let bestFraction = minFraction;

  for (let i = start; i <= end; i++) {
    const a = lineCoords[i];
    const b = lineCoords[i + 1];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const lenSq = dx * dx + dy * dy;

    let t = 0;
    if (lenSq > 0) {
      t = ((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / lenSq;
    }

    const low = i === start ? minFraction : 0;
    const high = i === end ? maxFraction : 1;
    if (low > high) continue;
    t = Math.max(low, Math.min(high, t));

    const proj = [a[0] + t * dx, a[1] + t * dy];
    const d = haversineM(point[1], point[0], proj[1], proj[0]);

    if (d < minDist) {
      minDist = d;
      closestPt = proj;
      bestSegIdx = i;
      bestFraction = t;
    }
  }

  return {
    point: [
      Math.round(closestPt[0] * 1e6) / 1e6,
      Math.round(closestPt[1] * 1e6) / 1e6,
    ],
    distance: minDist,
    segmentIndex: bestSegIdx,
    fraction: bestFraction,
  };
}

/** Encuentra el punto más cercano en toda una polilínea [lng, lat] */
function closestPointOnLine(point, lineCoords) {
  return closestPointOnLineRange(point, lineCoords, 0, lineCoords.length - 2, 0, 1);
}

/** Extrae el sub-tramo de una polilínea entre dos proyecciones */
function sliceLineString(lineCoords, fromProj, toProj) {
  const result = [fromProj.point];
  const startSeg = fromProj.segmentIndex;
  const endSeg = toProj.segmentIndex;

  for (let i = startSeg + 1; i <= endSeg; i++) {
    result.push(lineCoords[i]);
  }
  result.push(toProj.point);
  return result;
}

/** Consulta en paralelo rutas activas cercanas al origen y al destino (ida y regreso) */
async function fetchCandidateRoutes(Route, origin, destination) {
  const originGeo = [origin.lng, origin.lat];
  const destGeo = [destination.lng, destination.lat];

  const makeQuery = (coords, key, field, direction) =>
    Route.aggregate([
      {
        $geoNear: {
          near: { type: 'Point', coordinates: coords },
          distanceField: field,
          maxDistance: SEARCH_RADIUS,
          spherical: true,
          key,
          query: { activa: true },
        },
      },
      { $limit: GEO_LIMIT },
      { $addFields: { matchDirection: direction } },
    ]);

  const [nearOriginIda, nearOriginVuelta, nearDestIda, nearDestVuelta] =
    await Promise.all([
      makeQuery(originGeo, 'ida.trazado', 'distToOrigin', 'ida'),
      makeQuery(originGeo, 'regreso.trazado', 'distToOrigin', 'regreso'),
      makeQuery(destGeo, 'ida.trazado', 'distToDest', 'ida'),
      makeQuery(destGeo, 'regreso.trazado', 'distToDest', 'regreso'),
    ]);

  return {
    nearOrigin: [...nearOriginIda, ...nearOriginVuelta],
    nearDest: [...nearDestIda, ...nearDestVuelta],
  };
}

/** Deduplica documentos de rutas manteniendo el par (rutaId, dirección) único */
function dedupeRouteDirectionLegs(routes) {
  const seen = new Set();
  const unique = [];
  for (const r of routes || []) {
    const dir = r?.matchDirection;
    if (!dir) continue;
    const key = `${r._id}-${dir}`;
    if (seen.has(key)) continue;
    const coords = r[dir]?.trazado?.coordinates;
    if (!Array.isArray(coords) || coords.length < 2) continue;
    seen.add(key);
    unique.push({ route: r, dir, coords });
  }
  return unique;
}

function buildRouteMeta(route, fare) {
  return {
    _id: route._id,
    name: route.nombre,
    codigo: route.codigo || '',
    descripcion: route.descripcion || '',
    company: route.operador,
    color: route.color,
    type: route.type,
    sistema: route.sistema || 'urbano',
    esIntermunicipal: Boolean(route.esIntermunicipal),
    horarios: route.horarios || null,
    metodosPago: route.metodosPago || [],
    busPhotoUrl: route.busPhotoUrl || null,
    busPhotoScope: route.busPhotoScope || null,
    busPhotoCredit: route.busPhotoCredit || null,
    fare,
  };
}

function isTransmetroTrunk(route) {
  return Boolean(
    route &&
      route.sistema === 'masivo' &&
      /^(S|R|B)\d+$/i.test(String(route.codigo || '').trim())
  );
}

function getRouteBusSpeed(route) {
  return isTransmetroTrunk(route) ? TRUNK_BUS_SPEED : BUS_SPEED;
}

function isIntegratedTransferPair(routeA, routeB) {
  return Boolean(
    (routeA?.sistema || 'urbano') === 'masivo' &&
      (routeB?.sistema || 'urbano') === 'masivo'
  );
}

/**
 * Densifica una polilínea [lng, lat] insertando puntos intermedios cuando un
 * segmento supera `maxSegmentM` metros (clave para troncales con pocos vértices).
 */
function densifyPolyline(coords, maxSegmentM = TRANSFER_DENSIFY_STEP_M) {
  if (!Array.isArray(coords) || coords.length < 2) return coords;
  const out = [coords[0]];
  for (let i = 0; i < coords.length - 1; i++) {
    const a = coords[i];
    const b = coords[i + 1];
    const dist = haversineM(a[1], a[0], b[1], b[0]);
    if (dist > maxSegmentM) {
      const steps = Math.ceil(dist / maxSegmentM);
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        out.push([
          Math.round((a[0] + (b[0] - a[0]) * t) * 1e6) / 1e6,
          Math.round((a[1] + (b[1] - a[1]) * t) * 1e6) / 1e6,
        ]);
      }
    }
    out.push(b);
  }
  return out;
}

function computeGeneralizedCost(
  busDist,
  totalWalk,
  boardings,
  isTransfer,
  isIntermunicipal = false,
  options = {}
) {
  const busTerm =
    typeof options.busMinutesOverride === 'number'
      ? options.busMinutesOverride
      : busDist / BUS_SPEED;
  const walkTerm = WALK_WEIGHT * (totalWalk / WALK_SPEED);
  const interTerm = isIntermunicipal ? INTERMUNICIPAL_PENALTY : 0;

  if (!isTransfer) {
    return busTerm + walkTerm + BOARD_PENALTY * boardings + interTerm;
  }
  if (options.isIntegratedTransfer) {
    return (
      busTerm +
      walkTerm +
      BOARD_PENALTY +
      INTEGRATED_TRANSFER_PENALTY +
      interTerm
    );
  }
  return (
    busTerm +
    walkTerm +
    BOARD_PENALTY * boardings +
    TRANSFER_PENALTY +
    EXTRA_FARE_PENALTY +
    interTerm
  );
}

/**
 * Agrupa variantes directas intermunicipales del mismo operador y sentido cuando
 * recorren prácticamente el mismo corredor (evita repetir 4-6 veces la misma empresa).
 */
function groupIntermunicipalVariants(options) {
  const result = [];
  const groupsByKey = new Map();

  for (const opt of options) {
    if (!opt || opt.isTransfer || !opt.route?.esIntermunicipal) {
      result.push(opt);
      continue;
    }

    const companyKey = String(opt.route.company || '').trim().toLowerCase();
    const baseKey = `${companyKey}|${opt.direction}`;
    const reps = groupsByKey.get(baseKey);

    let matchedRep = null;
    if (reps) {
      for (const rep of reps) {
        if (
          Math.abs(opt.totalWalkDistance - rep.totalWalkDistance) <= 120 &&
          Math.abs(opt.totalMinutes - rep.totalMinutes) <= 3
        ) {
          matchedRep = rep;
          break;
        }
      }
    }

    if (matchedRep) {
      const variant = { ...opt };
      delete variant.isOptimal;
      if (!Array.isArray(matchedRep.groupedVariants)) {
        matchedRep.groupedVariants = [];
      }
      matchedRep.groupedVariants.push(variant);
      matchedRep.variantCount = 1 + matchedRep.groupedVariants.length;
    } else {
      const entry = { ...opt };
      result.push(entry);
      if (!reps) {
        groupsByKey.set(baseKey, [entry]);
      } else {
        reps.push(entry);
      }
    }
  }

  return result;
}

function passesQualityFilters(totalWalk, busDist, totalMinutes, directWalkMinutes) {
  if (totalWalk > MAX_TOTAL_WALK) return false;
  if (totalWalk > 600 && totalWalk > 0.6 * busDist) return false;
  if (totalMinutes >= directWalkMinutes) return false;
  return true;
}

/**
 * Busca el mejor punto de transbordo entre legA (después del abordaje) y legB (antes del descenso)
 * minimizando tiempo total de viaje + caminata ponderada.
 */
function findBestTransfer(legA, legB) {
  const { coords: coordsA, boardProj, cum: cumA, boardPos } = legA;
  const { coords: coordsB, alightProj, cum: cumB, alightPos } = legB;

  if (!Array.isArray(coordsA) || !Array.isArray(coordsB)) return null;
  const startA = boardProj.segmentIndex + 1;
  const endA = coordsA.length - 1;
  const startB = 0;
  const endB = Math.min(alightProj.segmentIndex, coordsB.length - 1);
  if (startA > endA || endB < startB) return null;

  const strideA = Math.max(1, Math.ceil((endA - startA + 1) / 150));
  const strideB = Math.max(1, Math.ceil((endB - startB + 1) / 150));
  const cosLat = Math.cos(coordsA[startA][1] * DEG_TO_RAD);
  const speedA = getRouteBusSpeed(legA.route);
  const speedB = getRouteBusSpeed(legB.route);

  let best = null;
  for (let i = startA; i <= endA; i += strideA) {
    const pA = coordsA[i];
    const rideA = cumA[i] - boardPos;
    if (rideA < 300) continue;

    for (let j = startB; j <= endB; j += strideB) {
      const pB = coordsB[j];
      if (Math.abs(pA[1] - pB[1]) > 0.004) continue;

      const rideB = alightPos - cumB[j];
      if (rideB < 300) continue;

      const dist = fastDistanceM(pA[1], pA[0], pB[1], pB[0], cosLat);
      if (dist > MAX_TRANSFER_WALK) continue;

      const objective =
        rideA / speedA + WALK_WEIGHT * (dist / WALK_SPEED) + rideB / speedB;
      if (!best || objective < best.objective) {
        best = {
          idxA: i,
          idxB: j,
          distance: dist,
          pointA: pA,
          pointB: pB,
          rideA,
          rideB,
          objective,
        };
      }
    }
  }
  return best;
}

/**
 * Busca el mejor transbordo integrado en una estación o portal OFICIAL de Transmetro
 * servido por ambas rutas. Nunca permite transbordos integrados en esquinas arbitrarias.
 */
function findBestOfficialStationTransfer(
  legA,
  legB,
  findStationsFn = findOfficialTransferStationsForRoutes
) {
  const { coords: coordsA, boardProj, cum: cumA, boardPos } = legA;
  const { coords: coordsB, alightProj, cum: cumB, alightPos } = legB;

  if (!Array.isArray(coordsA) || !Array.isArray(coordsB)) return null;
  if (typeof findStationsFn !== 'function') return null;

  const candidateStations = findStationsFn(legA.route, legB.route);
  if (!Array.isArray(candidateStations) || candidateStations.length === 0) return null;

  const speedA = getRouteBusSpeed(legA.route);
  const speedB = getRouteBusSpeed(legB.route);
  let best = null;

  for (const st of candidateStations) {
    const stationPt =
      Array.isArray(st.coordinates) && st.coordinates.length === 2
        ? st.coordinates
        : [st.lng, st.lat];
    if (!Number.isFinite(stationPt[0]) || !Number.isFinite(stationPt[1])) continue;

    // Proyectar la estación oficial sobre legA (solo después del abordaje)
    const projA = closestPointOnLineRange(
      stationPt,
      coordsA,
      boardProj.segmentIndex,
      coordsA.length - 2,
      boardProj.fraction,
      1
    );
    if (projA.distance > STATION_MATCH_RADIUS_M) continue;

    const rideA = positionAlong(cumA, coordsA, projA) - boardPos;
    if (rideA < 300) continue;

    // Proyectar la estación oficial sobre legB (solo antes del descenso)
    const projB = closestPointOnLineRange(
      stationPt,
      coordsB,
      0,
      alightProj.segmentIndex,
      0,
      alightProj.fraction
    );
    if (projB.distance > STATION_MATCH_RADIUS_M) continue;

    const rideB = alightPos - positionAlong(cumB, coordsB, projB);
    if (rideB < 300) continue;

    const objective = rideA / speedA + rideB / speedB;
    if (!best || objective < best.objective) {
      best = {
        distance: 0,
        pointA: projA.point,
        pointB: projB.point,
        projA,
        projB,
        rideA,
        rideB,
        stationName: st.nombre,
        stationCoords: [
          Math.round(stationPt[0] * 1e6) / 1e6,
          Math.round(stationPt[1] * 1e6) / 1e6,
        ],
        objective,
      };
    }
  }

  return best;
}

/**
 * Planifica rutas directas y con transbordo (como último recurso) desde candidatos cercanos.
 */
function planTrips({
  origin,
  destination,
  nearOrigin,
  nearDest,
  findNearestOfficialStop,
  getEffectiveRouteFare,
}) {
  const originPt = [origin.lng, origin.lat];
  const destPt = [destination.lng, destination.lat];
  const directWalkM = haversineM(origin.lat, origin.lng, destination.lat, destination.lng) * 1.25;
  const directWalkMinutes = directWalkM / WALK_SPEED;

  const resolveFare = (route) =>
    typeof getEffectiveRouteFare === 'function' ? getEffectiveRouteFare(route) : route.fare;
  const resolveStop = (route, pt) =>
    route.sistema === 'masivo' && typeof findNearestOfficialStop === 'function'
      ? findNearestOfficialStop(route, pt[0], pt[1], 350)
      : null;

  const uniqueOriginEntries = dedupeRouteDirectionLegs(nearOrigin);
  const directOptions = [];

  for (const { route, dir, coords } of uniqueOriginEntries) {
    const cum = cumulativeLengths(coords);
    const candidates = [];

    // Proyección A: mejor abordaje global → mejor descenso posterior
    const boardA = closestPointOnLine(originPt, coords);
    if (boardA.distance <= MAX_ACCESS_WALK) {
      const alightA = closestPointOnLineRange(
        destPt,
        coords,
        boardA.segmentIndex,
        coords.length - 2,
        boardA.fraction,
        1
      );
      candidates.push({ board: boardA, alight: alightA });
    }

    // Proyección B: mejor descenso global → mejor abordaje previo (clave para circulares / lazos)
    const alightB = closestPointOnLine(destPt, coords);
    if (alightB.distance <= MAX_EGRESS_WALK) {
      const boardB = closestPointOnLineRange(
        originPt,
        coords,
        0,
        alightB.segmentIndex,
        0,
        alightB.fraction
      );
      candidates.push({ board: boardB, alight: alightB });
    }

    const routeBusSpeed = getRouteBusSpeed(route);
    let bestPair = null;
    for (const pair of candidates) {
      const { board, alight } = pair;
      if (board.distance > MAX_ACCESS_WALK || alight.distance > MAX_EGRESS_WALK) continue;
      const totalWalk = board.distance + alight.distance;
      if (totalWalk > MAX_TOTAL_WALK) continue;

      const boardPos = positionAlong(cum, coords, board);
      const alightPos = positionAlong(cum, coords, alight);
      if (boardPos >= alightPos) continue;

      const busDist = alightPos - boardPos;
      if (busDist < MIN_BUS_DIST) continue;

      const cost = computeGeneralizedCost(
        busDist,
        totalWalk,
        1,
        false,
        Boolean(route.esIntermunicipal),
        { busMinutesOverride: busDist / routeBusSpeed }
      );
      if (!bestPair || cost < bestPair.cost) {
        bestPair = { board, alight, totalWalk, busDist, cost };
      }
    }

    if (!bestPair) continue;

    let { board, alight, totalWalk, busDist, cost } = bestPair;
    let boardPointCoords = board.point;
    let alightPointCoords = alight.point;
    let boardWalkDist = board.distance;
    let alightWalkDist = alight.distance;
    let boardStop = resolveStop(route, board.point);
    let alightStop = resolveStop(route, alight.point);

    // En troncales Transmetro (carril Solo Bus), ajustar abordaje y descenso a estaciones oficiales
    if (isTransmetroTrunk(route)) {
      const boardStation = findNearestTrunkStation(
        route,
        originPt[0],
        originPt[1],
        MAX_ACCESS_WALK
      );
      const alightStation = findNearestTrunkStation(
        route,
        destPt[0],
        destPt[1],
        MAX_EGRESS_WALK
      );
      if (!boardStation || !alightStation || boardStation.id === alightStation.id) {
        continue;
      }

      const snappedBoardProj = closestPointOnLine(boardStation.coordinates, coords);
      if (snappedBoardProj.distance > STATION_MATCH_RADIUS_M) continue;

      const snappedAlightProj = closestPointOnLineRange(
        alightStation.coordinates,
        coords,
        snappedBoardProj.segmentIndex,
        coords.length - 2,
        snappedBoardProj.fraction,
        1
      );
      if (snappedAlightProj.distance > STATION_MATCH_RADIUS_M) continue;

      const snappedBoardPos = positionAlong(cum, coords, snappedBoardProj);
      const snappedAlightPos = positionAlong(cum, coords, snappedAlightProj);
      const snappedBusDist = snappedAlightPos - snappedBoardPos;
      if (snappedBusDist < MIN_BUS_DIST) continue;

      const snappedBoardWalk = haversineM(
        origin.lat,
        origin.lng,
        boardStation.lat,
        boardStation.lng
      );
      const snappedAlightWalk = haversineM(
        destination.lat,
        destination.lng,
        alightStation.lat,
        alightStation.lng
      );
      const snappedTotalWalk = snappedBoardWalk + snappedAlightWalk;
      if (
        snappedBoardWalk > MAX_ACCESS_WALK ||
        snappedAlightWalk > MAX_EGRESS_WALK ||
        snappedTotalWalk > MAX_TOTAL_WALK
      ) {
        continue;
      }

      board = snappedBoardProj;
      alight = snappedAlightProj;
      boardPointCoords = [
        Math.round(boardStation.lng * 1e6) / 1e6,
        Math.round(boardStation.lat * 1e6) / 1e6,
      ];
      alightPointCoords = [
        Math.round(alightStation.lng * 1e6) / 1e6,
        Math.round(alightStation.lat * 1e6) / 1e6,
      ];
      boardWalkDist = snappedBoardWalk;
      alightWalkDist = snappedAlightWalk;
      totalWalk = snappedTotalWalk;
      busDist = snappedBusDist;
      cost = computeGeneralizedCost(
        busDist,
        totalWalk,
        1,
        false,
        Boolean(route.esIntermunicipal),
        { busMinutesOverride: busDist / routeBusSpeed }
      );
      boardStop = {
        nombre: boardStation.nombre,
        distance: Math.round(snappedBoardWalk),
        lat: boardStation.lat,
        lng: boardStation.lng,
      };
      alightStop = {
        nombre: alightStation.nombre,
        distance: Math.round(snappedAlightWalk),
        lat: alightStation.lat,
        lng: alightStation.lng,
      };
    }

    const walkMinutes = Math.ceil(totalWalk / WALK_SPEED);
    const busMinutes = Math.ceil(busDist / routeBusSpeed);
    const totalMinutes = walkMinutes + busMinutes;

    if (!passesQualityFilters(totalWalk, busDist, totalMinutes, directWalkMinutes)) continue;

    const busSegCoords = sliceLineString(coords, board, alight);

    directOptions.push({
      route: buildRouteMeta(route, resolveFare(route)),
      direction: dir,
      boardPoint: {
        coordinates: boardPointCoords,
        walkDistance: Math.round(boardWalkDist),
        walkMinutes: Math.ceil(boardWalkDist / WALK_SPEED),
        ...(boardStop ? { nearestStop: boardStop } : {}),
      },
      alightPoint: {
        coordinates: alightPointCoords,
        walkDistance: Math.round(alightWalkDist),
        walkMinutes: Math.ceil(alightWalkDist / WALK_SPEED),
        ...(alightStop ? { nearestStop: alightStop } : {}),
      },
      busSegment: busSegCoords,
      totalWalkDistance: Math.round(totalWalk),
      totalWalkMinutes: walkMinutes,
      busDistance: Math.round(busDist),
      busMinutes,
      totalMinutes,
      cost,
      score: cost,
    });
  }

  directOptions.sort((a, b) => a.cost - b.cost);
  const bestDirect = directOptions[0] || null;

  // Transbordos no integrados (2 pasajes): solo si no hay directa o obliga a caminar mucho.
  // Transbordos integrados Transmetro (masivo ↔ masivo, 1 pasaje): buscar siempre que haya cobertura.
  const shouldSearchNonIntegratedTransfers =
    !bestDirect ||
    bestDirect.totalWalkDistance > 700 ||
    bestDirect.alightPoint.walkDistance > 600 ||
    bestDirect.busDistance > directWalkM * 1.8;
  const uniqueDestEntries = dedupeRouteDirectionLegs(nearDest);
  const hasMasivoOrigin = uniqueOriginEntries.some((e) => e.route?.sistema === 'masivo');
  const hasMasivoDest = uniqueDestEntries.some((e) => e.route?.sistema === 'masivo');
  const shouldSearchIntegratedTransfers = hasMasivoOrigin && hasMasivoDest;

  let transferOptions = [];
  if (shouldSearchNonIntegratedTransfers || shouldSearchIntegratedTransfers) {
    const buildTransferLegs = (entries, targetPt, maxWalk, projKey, posKey) => {
      const filtered = shouldSearchNonIntegratedTransfers
        ? entries
        : entries.filter((e) => e.route?.sistema === 'masivo');

      const legs = filtered
        .map(({ route, dir, coords }) => {
          const denseCoords = densifyPolyline(coords, TRANSFER_DENSIFY_STEP_M);
          const proj = closestPointOnLine(targetPt, denseCoords);
          if (proj.distance > maxWalk) return null;
          const cum = cumulativeLengths(denseCoords);
          return {
            route,
            dir,
            coords: denseCoords,
            [projKey]: proj,
            cum,
            [posKey]: positionAlong(cum, denseCoords, proj),
          };
        })
        .filter(Boolean)
        .sort((a, b) => a[projKey].distance - b[projKey].distance);

      const top = legs.slice(0, 35);
      const seen = new Set(top.map((l) => `${l.route._id}-${l.dir}`));
      for (const leg of legs.slice(35)) {
        if (leg.route?.sistema !== 'masivo') continue;
        const key = `${leg.route._id}-${leg.dir}`;
        if (!seen.has(key)) {
          seen.add(key);
          top.push(leg);
        }
      }
      return top;
    };

    const originLegs = buildTransferLegs(
      uniqueOriginEntries,
      originPt,
      MAX_ACCESS_WALK,
      'boardProj',
      'boardPos'
    );
    const destLegs = buildTransferLegs(
      uniqueDestEntries,
      destPt,
      MAX_EGRESS_WALK,
      'alightProj',
      'alightPos'
    );

    const candidates = [];
    for (const legA of originLegs) {
      for (const legB of destLegs) {
        if (String(legA.route._id) === String(legB.route._id)) continue;

        const integrated = isIntegratedTransferPair(legA.route, legB.route);
        if (integrated && !shouldSearchIntegratedTransfers) continue;
        if (!integrated && !shouldSearchNonIntegratedTransfers) continue;

        const transfer = integrated
          ? findBestOfficialStationTransfer(legA, legB)
          : findBestTransfer(legA, legB);
        if (!transfer) continue;

        const boardDist = legA.boardProj.distance;
        const transferWalk = integrated ? 0 : transfer.distance;
        const alightDist = legB.alightProj.distance;
        const totalWalk = boardDist + transferWalk + alightDist;
        const totalBusDist = transfer.rideA + transfer.rideB;

        const speedA = getRouteBusSpeed(legA.route);
        const speedB = getRouteBusSpeed(legB.route);
        const walkMinutes = Math.ceil(totalWalk / WALK_SPEED);
        const bus1Exact = transfer.rideA / speedA;
        const bus2Exact = transfer.rideB / speedB;
        const bus1Min = Math.ceil(bus1Exact);
        const bus2Min = Math.ceil(bus2Exact);
        const totalBusMinutes = bus1Min + bus2Min;
        const transferWaitMin = integrated ? 3 : 6;
        const totalMinutes = walkMinutes + totalBusMinutes + transferWaitMin;

        if (!passesQualityFilters(totalWalk, totalBusDist, totalMinutes, directWalkMinutes)) {
          continue;
        }

        const isInterTransfer = Boolean(
          legA.route.esIntermunicipal || legB.route.esIntermunicipal
        );
        const cost = computeGeneralizedCost(
          totalBusDist,
          totalWalk,
          2,
          true,
          isInterTransfer,
          {
            busMinutesOverride: bus1Exact + bus2Exact,
            isIntegratedTransfer: integrated,
          }
        );

        if (bestDirect) {
          if (integrated) {
            if (cost > bestDirect.cost * 1.45 + 6) continue;
          } else {
            const timeSaved = bestDirect.totalMinutes - totalMinutes;
            const directHasExcessiveWalk =
              bestDirect.totalWalkDistance > DIRECT_EXCESSIVE_WALK_M ||
              bestDirect.alightPoint.walkDistance > 650;
            if (cost >= bestDirect.cost) continue;
            if (!directHasExcessiveWalk && timeSaved < MIN_TRANSFER_TIME_SAVING_MIN) {
              continue;
            }
          }
        }

        const busSeg1 = sliceLineString(
          legA.coords,
          legA.boardProj,
          transfer.projA || {
            point: transfer.pointA,
            segmentIndex: transfer.idxA,
            fraction: 0,
          }
        );
        const busSeg2 = sliceLineString(
          legB.coords,
          transfer.projB || {
            point: transfer.pointB,
            segmentIndex: transfer.idxB,
            fraction: 0,
          },
          legB.alightProj
        );

        const fareA = resolveFare(legA.route);
        const fareB = resolveFare(legB.route);
        const combinedFare = integrated ? Math.max(fareA, fareB) : fareA + fareB;
        const sistemasNoIntegrados = !integrated;
        const transferBoardStop = resolveStop(legA.route, legA.boardProj.point);
        const transferAlightStop = resolveStop(legB.route, legB.alightProj.point);

        candidates.push({
          isTransfer: true,
          route: buildRouteMeta(legA.route, combinedFare),
          direction: legA.dir,
          boardPoint: {
            coordinates: legA.boardProj.point,
            walkDistance: Math.round(boardDist),
            walkMinutes: Math.ceil(boardDist / WALK_SPEED),
            ...(transferBoardStop ? { nearestStop: transferBoardStop } : {}),
          },
          alightPoint: {
            coordinates: legB.alightProj.point,
            walkDistance: Math.round(alightDist),
            walkMinutes: Math.ceil(alightDist / WALK_SPEED),
            ...(transferAlightStop ? { nearestStop: transferAlightStop } : {}),
          },
          busSegment: busSeg1,
          totalWalkDistance: Math.round(totalWalk),
          totalWalkMinutes: walkMinutes,
          busDistance: Math.round(totalBusDist),
          busMinutes: totalBusMinutes,
          totalMinutes,
          cost,
          score: cost,
          transfer: {
            transferPoint: integrated ? transfer.stationCoords : transfer.pointA,
            secondBoardPoint: integrated ? transfer.stationCoords : transfer.pointB,
            walkDistance: integrated ? 0 : Math.round(transferWalk),
            walkMinutes: integrated ? 0 : Math.ceil(transferWalk / WALK_SPEED),
            isIntegrated: integrated,
            sistemasNoIntegrados,
            ...(integrated
              ? {
                  stationName: transfer.stationName,
                  stationCoords: transfer.stationCoords,
                }
              : {}),
            secondRoute: buildRouteMeta(legB.route, fareB),
            secondDirection: legB.dir,
            secondBusSegment: busSeg2,
            secondBusDistance: Math.round(transfer.rideB),
            secondBusMinutes: bus2Min,
          },
        });
      }
    }

    candidates.sort((a, b) => a.cost - b.cost);
    const seenTransfers = new Set();
    let integratedCount = 0;
    let nonIntegratedCount = 0;
    for (const tc of candidates) {
      const key = `${tc.route._id}-${tc.direction}->${tc.transfer.secondRoute._id}-${tc.transfer.secondDirection}`;
      if (seenTransfers.has(key)) continue;
      if (tc.transfer.isIntegrated) {
        if (integratedCount >= MAX_INTEGRATED_TRANSFERS) continue;
        integratedCount++;
      } else {
        if (nonIntegratedCount >= MAX_NON_INTEGRATED_TRANSFERS) continue;
        nonIntegratedCount++;
      }
      seenTransfers.add(key);
      transferOptions.push(tc);
      if (
        integratedCount >= MAX_INTEGRATED_TRANSFERS &&
        nonIntegratedCount >= MAX_NON_INTEGRATED_TRANSFERS
      ) {
        break;
      }
    }
  }

  let finalOptions = [...directOptions, ...transferOptions].sort((a, b) => a.cost - b.cost);
  if (finalOptions.length === 0) return [];

  const bestCost = finalOptions[0].cost;
  const filteredRounded = finalOptions
    .filter((opt) => opt.cost <= bestCost * 1.6 + 8)
    .map((opt) => {
      const roundedCost = Math.round(opt.cost * 10) / 10;
      const out = {
        ...opt,
        cost: roundedCost,
        score: roundedCost,
      };
      delete out.isOptimal;
      return out;
    });

  finalOptions = groupIntermunicipalVariants(filteredRounded)
    .slice(0, MAX_RESULTS)
    .map((opt, idx) => {
      if (idx === 0) {
        return { ...opt, isOptimal: true };
      }
      const out = { ...opt };
      delete out.isOptimal;
      return out;
    });

  return finalOptions;
}

module.exports = {
  SEARCH_RADIUS,
  GEO_LIMIT,
  MAX_ACCESS_WALK,
  MAX_EGRESS_WALK,
  MAX_TOTAL_WALK,
  MAX_TRANSFER_WALK,
  STATION_MATCH_RADIUS_M,
  MIN_BUS_DIST,
  WALK_SPEED,
  BUS_SPEED,
  TRUNK_BUS_SPEED,
  WALK_WEIGHT,
  BOARD_PENALTY,
  TRANSFER_PENALTY,
  INTEGRATED_TRANSFER_PENALTY,
  EXTRA_FARE_PENALTY,
  MIN_TRANSFER_TIME_SAVING_MIN,
  INTERMUNICIPAL_PENALTY,
  MAX_RESULTS,
  haversineM,
  isTransmetroTrunk,
  isIntegratedTransferPair,
  densifyPolyline,
  cumulativeLengths,
  positionAlong,
  closestPointOnLineRange,
  closestPointOnLine,
  sliceLineString,
  lineStringLength,
  findBestTransfer,
  findBestOfficialStationTransfer,
  fetchCandidateRoutes,
  groupIntermunicipalVariants,
  planTrips,
};
