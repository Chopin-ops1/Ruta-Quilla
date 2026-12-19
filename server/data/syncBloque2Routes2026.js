/**
 * ============================================
 * RutaQuilla - Bloque 2: Sincronización de Rutas 2026 (A/B/C)
 * ============================================
 *
 * 1. Parte 2A: Actualiza las 5 rutas de Conjunto C con cambios recientes (nov–dic 2026),
 *    preservando fare, horarios, paradas, nombre y operador.
 * 2. Parte 2B: Empareja 1-a-1 Conjunto B contra rutas activas de RutaQuilla por clase de servicio:
 *    - Enriquecimiento con `codigoAMBQ` (si falta) y `recorridoTextual.ida` (si falta)
 *    - Mejora de geometría únicamente en rutas antiguas (<= 2025) cuando Conjunto B tiene
 *      `geometryQuality === 'ok'` y >= 15% más puntos de trazado.
 * 3. Parte 2C: Inserta 4 rutas faltantes de alto valor (`VM`, `A4-1`, `A16 Express`, `B9`)
 *    de forma idempotente por `externalId`.
 *
 * Uso:
 *   node data/syncBloque2Routes2026.js --dry-run
 *   node data/syncBloque2Routes2026.js
 *   node data/syncBloque2Routes2026.js --rollback
 */

require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '.env') });
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Route = require('../models/RouteModel');

const DATOS_DIR = path.join('C:', 'Users', 'USER', 'Documents', 'Proyecto predeterminado', 'rutaquilla-datos');
const BACKUP_FILE =
  'C:\\Users\\USER\\.gemini\\antigravity\\brain\\8535ed81-eccd-4b78-ab6b-1657b6b7c68f\\scratch\\backup_routes_pre_bloque2.json';

const INSERTED_EXTERNAL_IDS = [
  'transmetro:VM',
  'conjunto-a:A4-1',
  'JCxg3aTr0F',
  'zpHBlmxpMe',
];

function haversineMeters(lng1, lat1, lng2, lat2) {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLng / 2);
  const a =
    s1 * s1 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * s2 * s2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function polylineLengthKm(coords) {
  if (!Array.isArray(coords) || coords.length < 2) return 0;
  let totalM = 0;
  for (let i = 1; i < coords.length; i += 1) {
    totalM += haversineMeters(coords[i - 1][0], coords[i - 1][1], coords[i][0], coords[i][1]);
  }
  return Math.round((totalM / 1000) * 100) / 100;
}

function sampleCoords(coords, n = 40) {
  if (!Array.isArray(coords) || coords.length === 0) return [];
  if (coords.length <= n) return coords;
  return Array.from({ length: n }, (_, i) => coords[Math.floor((i * (coords.length - 1)) / (n - 1))]);
}

function polyDistM(c1, c2) {
  if (!c1.length || !c2.length) return Infinity;
  const s1 = sampleCoords(c1, 40);
  const s2 = sampleCoords(c2, 40);
  const d12 = s1
    .map(([x1, y1]) => Math.min(...s2.map(([x2, y2]) => haversineMeters(x1, y1, x2, y2))))
    .sort((a, b) => a - b);
  const d21 = s2
    .map(([x2, y2]) => Math.min(...s1.map(([x1, y1]) => haversineMeters(x1, y1, x2, y2))))
    .sort((a, b) => a - b);
  return Math.max(d12[Math.floor(d12.length / 2)], d21[Math.floor(d21.length / 2)]);
}

function dedupeLatLngToLngLat(points) {
  const out = [];
  for (const pt of points || []) {
    if (!Array.isArray(pt) || pt.length < 2) continue;
    const lat = Number(pt[0]);
    const lng = Number(pt[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const coord = [Math.round(lng * 1e6) / 1e6, Math.round(lat * 1e6) / 1e6];
    const prev = out[out.length - 1];
    if (!prev || prev[0] !== coord[0] || prev[1] !== coord[1]) {
      out.push(coord);
    }
  }
  return out;
}

function dedupeLngLat(points) {
  const out = [];
  for (const pt of points || []) {
    if (!Array.isArray(pt) || pt.length < 2) continue;
    const lng = Number(pt[0]);
    const lat = Number(pt[1]);
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) continue;
    const coord = [Math.round(lng * 1e6) / 1e6, Math.round(lat * 1e6) / 1e6];
    const prev = out[out.length - 1];
    if (!prev || prev[0] !== coord[0] || prev[1] !== coord[1]) {
      out.push(coord);
    }
  }
  return out;
}

function splitCircularPath(coords) {
  const clean = dedupeLngLat(coords);
  if (clean.length < 20) {
    return { idaCoords: clean, regresoCoords: [] };
  }
  const start = clean[0];
  const end = clean[clean.length - 1];
  const endGapM = haversineMeters(start[0], start[1], end[0], end[1]);
  if (endGapM >= 1500) {
    return { idaCoords: clean, regresoCoords: [] };
  }

  let farthestIdx = 0;
  let maxDist = -1;
  for (let i = 1; i < clean.length - 1; i += 1) {
    const d = haversineMeters(start[0], start[1], clean[i][0], clean[i][1]);
    if (d > maxDist) {
      maxDist = d;
      farthestIdx = i;
    }
  }

  if (farthestIdx >= 2 && farthestIdx < clean.length - 2) {
    const idaCoords = clean.slice(0, farthestIdx + 1);
    const regresoCoords = clean.slice(farthestIdx);
    if (idaCoords.length >= 2 && regresoCoords.length >= 2) {
      return { idaCoords, regresoCoords };
    }
  }
  return { idaCoords: clean, regresoCoords: [] };
}

function buildSegment(coords, startName, endName) {
  return {
    puntoPartida: {
      nombre: startName || 'Inicio',
      coordenadas: { type: 'Point', coordinates: coords[0] },
    },
    puntoFinal: {
      nombre: endName || 'Destino',
      coordenadas: { type: 'Point', coordinates: coords[coords.length - 1] },
    },
    trazado: {
      type: 'LineString',
      coordinates: coords,
    },
  };
}

function getRqCoords(doc) {
  return (doc.ida?.trazado?.coordinates || []).concat(doc.regreso?.trazado?.coordinates || []);
}

function getBAllCoords(br) {
  if (!br?.geometry) return [];
  if (br.geometry.type === 'LineString') return br.geometry.coordinates || [];
  if (br.geometry.type === 'MultiLineString') return (br.geometry.coordinates || []).flat();
  return [];
}

function extractBSegments(br) {
  if (Array.isArray(br.variants) && br.variants.length === 2) {
    const v0 = dedupeLngLat(br.variants[0]?.geometry?.coordinates);
    const v1 = dedupeLngLat(br.variants[1]?.geometry?.coordinates);
    if (v0.length >= 5 && v1.length >= 5) {
      return { idaCoords: v0, regresoCoords: v1 };
    }
  }
  if (br.geometry?.type === 'MultiLineString' && Array.isArray(br.geometry.coordinates)) {
    const lines = br.geometry.coordinates.map(dedupeLngLat).filter((l) => l.length >= 2);
    if (lines.length === 2 && lines[0].length >= 5 && lines[1].length >= 5) {
      return { idaCoords: lines[0], regresoCoords: lines[1] };
    }
    if (lines.length >= 1) {
      return splitCircularPath(lines.flat());
    }
  }
  if (br.geometry?.type === 'LineString') {
    return splitCircularPath(br.geometry.coordinates);
  }
  return { idaCoords: [], regresoCoords: [] };
}

function getBRetrievedDate(br) {
  const dates = (br.variants || [])
    .map((v) => v?.source?.retrievedAt)
    .filter(Boolean)
    .sort();
  const latest = dates[dates.length - 1];
  return latest ? new Date(`${latest}T00:00:00.000Z`) : new Date('2026-11-01T00:00:00.000Z');
}

function getServiceClassFromB(br) {
  if (br.serviceType === 'TRANSMETRO') return 'masivo';
  if (br.serviceType === 'INTERMUNICIPAL') return 'intermunicipal';
  return 'urbano';
}

function getServiceClassFromRQ(doc) {
  if (doc.sistema === 'masivo') return 'masivo';
  if (doc.esIntermunicipal) return 'intermunicipal';
  return 'urbano';
}

function normCode(s) {
  return String(s || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

function parseBarriosFromInfo(info) {
  if (!info) return [];
  const cleaned = String(info)
    .replace(/(Soledad|Barranquilla|Malambo|Galapa|Puerto Colombia)\s*:/gi, ',')
    .replace(/\./g, '');
  return cleaned
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);
}

async function runRollback(dryRun) {
  if (!fs.existsSync(BACKUP_FILE)) {
    throw new Error(`No se encontró archivo de respaldo: ${BACKUP_FILE}`);
  }
  const backupDocs = JSON.parse(fs.readFileSync(BACKUP_FILE, 'utf8'));
  console.log(`${dryRun ? '[DRY-RUN] ' : ''}Rollback desde ${BACKUP_FILE} (${backupDocs.length} rutas)`);
  if (dryRun) return;

  await Route.deleteMany({ externalId: { $in: INSERTED_EXTERNAL_IDS } });
  for (const doc of backupDocs) {
    await Route.replaceOne({ _id: doc._id }, doc, { upsert: true });
  }
  console.log('Rollback completado. Total documentos restaurados:', await Route.countDocuments({}));
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const dryRun = args.has('--dry-run');
  const rollback = args.has('--rollback');

  const uri = process.env.MONGO_URI || process.env.MONGODB_URI || process.env.DATABASE_URL;
  if (!uri) throw new Error('Falta MONGO_URI / MONGODB_URI en .env');

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });

  if (rollback) {
    await runRollback(dryRun);
    await mongoose.disconnect();
    return;
  }

  const arrA = JSON.parse(fs.readFileSync(path.join(DATOS_DIR, 'conjunto-a', 'routes.json'), 'utf8'));
  const listA = Array.isArray(arrA) ? arrA : arrA.routes || arrA.data || [];
  const arrB = JSON.parse(fs.readFileSync(path.join(DATOS_DIR, 'conjunto-b', 'routes.json'), 'utf8'));
  const rawC = JSON.parse(fs.readFileSync(path.join(DATOS_DIR, 'conjunto-c', 'routes-barranquilla.json'), 'utf8'));
  const listC = Array.isArray(rawC) ? rawC : rawC.results || [];
  const recorridosB = JSON.parse(fs.readFileSync(path.join(DATOS_DIR, 'conjunto-b', 'route_recorridos.json'), 'utf8'));

  const cById = new Map(listC.map((x) => [String(x.objectId), x]));
  const recByBId = new Map(recorridosB.map((x) => [x.routeId, x]));

  const rqRoutes = await Route.find({ activa: { $ne: false } }).lean();
  const updatedIn2AIds = new Set();

  // --- PART 2A: Sync 5 materially updated active routes from Conjunto C ---
  console.log('\n=== PARTE 2A: Actualización de rutas recientes de Conjunto C ===');
  let count2A = 0;
  for (const doc of rqRoutes) {
    if (!doc.externalId) continue;
    const cr = cById.get(String(doc.externalId));
    if (!cr || cr.status === false) continue;

    const rqTime = doc.actualizadoFuente ? new Date(doc.actualizadoFuente).getTime() : 0;
    const cTime = cr.updatedAt ? new Date(cr.updatedAt).getTime() : 0;
    if (cTime <= rqTime + 60000) continue;

    const cCoords = dedupeLatLngToLngLat(cr.path);
    if (cCoords.length < 2) continue;

    const oldCoords = getRqCoords(doc);
    const diffM = Math.round(polyDistM(oldCoords, cCoords));
    if (diffM < 50) continue; // Only sync the 5 routes with material geometry changes

    const { idaCoords, regresoCoords } = splitCircularPath(cCoords);
    const hasRegreso = regresoCoords.length >= 2;
    const distKm = Math.round((polylineLengthKm(idaCoords) + polylineLengthKm(regresoCoords)) * 100) / 100;

    const setObj = {
      ida: buildSegment(idaCoords, doc.origen || 'Inicio', doc.destino || 'Destino'),
      tieneRegreso: hasRegreso,
      tipoRecorrido: hasRegreso ? 'circular' : 'lineal',
      distanciaKm: distKm,
      actualizadoFuente: new Date(cr.updatedAt),
    };
    const updateOp = { $set: setObj };
    if (hasRegreso) {
      setObj.regreso = buildSegment(regresoCoords, doc.destino || 'Destino', doc.origen || 'Inicio');
    } else {
      updateOp.$unset = { regreso: '' };
    }

    updatedIn2AIds.add(String(doc._id));
    count2A += 1;
    console.log(
      `  ${dryRun ? '[DRY-RUN]' : '[2A UPDATE]'} ${doc.codigo || doc.nombre} (${doc.operador}) | diff:${diffM}m | pts:${oldCoords.length}->${idaCoords.length + regresoCoords.length} | date:${String(doc.actualizadoFuente).slice(0, 10)}->${String(cr.updatedAt).slice(0, 10)}`
    );
    if (!dryRun) {
      await Route.updateOne({ _id: doc._id }, updateOp);
    }
  }

  // --- PART 2B: Strictly 1-to-1 matching with Conjunto B (enrichment + old geometry upgrades) ---
  console.log('\n=== PARTE 2B: Emparejamiento 1-a-1 con Conjunto B (metadatos y geometrías viejas) ===');
  const matchedRqIds = new Set();
  const matchedBIds = new Set();
  const pairs = [];

  const rqByClass = { masivo: [], intermunicipal: [], urbano: [] };
  for (const doc of rqRoutes) {
    const coords = getRqCoords(doc);
    if (coords.length < 2) continue;
    rqByClass[getServiceClassFromRQ(doc)].push({
      doc,
      coords,
      codeNorm: normCode(doc.codigo || doc.nombre),
    });
  }

  // Pass 1: exact normalized code match (< 300m) within service class
  for (const br of listBWrap(arrB)) {
    const bCoords = getBAllCoords(br);
    if (bCoords.length < 10) continue;
    const bClass = getServiceClassFromB(br);
    const bCodeNorm = normCode(br.code);
    if (!bCodeNorm) continue;

    let best = null;
    let bestD = Infinity;
    for (const item of rqByClass[bClass]) {
      if (matchedRqIds.has(String(item.doc._id))) continue;
      if (item.codeNorm !== bCodeNorm) continue;
      const d = polyDistM(bCoords, item.coords);
      if (d < 300 && d < bestD) {
        bestD = d;
        best = item;
      }
    }
    if (best) {
      matchedRqIds.add(String(best.doc._id));
      matchedBIds.add(br.id);
      pairs.push({ br, rqItem: best, distM: Math.round(bestD), via: 'code' });
    }
  }

  // Pass 2: closest unmatched geometry (< 220m) within service class
  const candidatePairs = [];
  for (const br of arrB) {
    if (matchedBIds.has(br.id)) continue;
    const bCoords = getBAllCoords(br);
    if (bCoords.length < 10) continue;
    const bClass = getServiceClassFromB(br);
    for (const item of rqByClass[bClass]) {
      if (matchedRqIds.has(String(item.doc._id))) continue;
      const d = polyDistM(bCoords, item.coords);
      if (d < 220) {
        candidatePairs.push({ br, rqItem: item, distM: Math.round(d), via: 'geom' });
      }
    }
  }
  candidatePairs.sort((a, b) => a.distM - b.distM);
  for (const cand of candidatePairs) {
    const rId = String(cand.rqItem.doc._id);
    if (matchedBIds.has(cand.br.id) || matchedRqIds.has(rId)) continue;
    matchedBIds.add(cand.br.id);
    matchedRqIds.add(rId);
    pairs.push(cand);
  }

  let countAmbo = 0;
  let countRecorrido = 0;
  let countGeomUpgrade = 0;

  for (const { br, rqItem, distM, via } of pairs) {
    const doc = rqItem.doc;
    const rId = String(doc._id);
    const setObj = {};
    let unsetRegreso = false;

    // 1. codigoAMBQ
    if (br.serviceType === 'TPC' && /-4\d{3}/.test(br.code || '') && !doc.codigoAMBQ) {
      setObj.codigoAMBQ = br.code;
      countAmbo += 1;
    }

    // 2. recorridoTextual.ida
    const rec = recByBId.get(br.id);
    if (rec?.recorrido && !(doc.recorridoTextual?.ida && doc.recorridoTextual.ida.trim())) {
      setObj['recorridoTextual.ida'] = rec.recorrido;
      countRecorrido += 1;
    }

    // 3. Upgrade geometry for older routes (<= 2025) when B is ok & >= 15% denser
    const rqYear = doc.actualizadoFuente ? new Date(doc.actualizadoFuente).getUTCFullYear() : 2019;
    const rqPts = rqItem.coords.length;
    const bPtsAll = getBAllCoords(br).length;

    if (
      !updatedIn2AIds.has(rId) &&
      rqYear <= 2025 &&
      br.geometryQuality === 'ok' &&
      bPtsAll >= Math.ceil(rqPts * 1.15)
    ) {
      const { idaCoords, regresoCoords } = extractBSegments(br);
      if (idaCoords.length >= 2) {
        const hasRegreso = regresoCoords.length >= 2;
        const distKm = Math.round((polylineLengthKm(idaCoords) + polylineLengthKm(regresoCoords)) * 100) / 100;
        setObj.ida = buildSegment(idaCoords, doc.origen || 'Inicio', doc.destino || 'Destino');
        setObj.tieneRegreso = hasRegreso;
        setObj.tipoRecorrido = hasRegreso ? 'circular' : 'lineal';
        setObj.distanciaKm = distKm;
        setObj.actualizadoFuente = getBRetrievedDate(br);
        if (hasRegreso) {
          setObj.regreso = buildSegment(regresoCoords, doc.destino || 'Destino', doc.origen || 'Inicio');
        } else {
          unsetRegreso = true;
        }
        countGeomUpgrade += 1;
        console.log(
          `  ${dryRun ? '[DRY-RUN]' : '[2B GEOM]'} [${via}:${distM}m] ${doc.codigo || doc.nombre} (${doc.operador}, ${rqYear}) | pts:${rqPts}->${idaCoords.length + regresoCoords.length} (${br.code})`
        );
      }
    }

    if (Object.keys(setObj).length > 0 && !dryRun) {
      const op = { $set: setObj };
      if (unsetRegreso) op.$unset = { regreso: '' };
      await Route.updateOne({ _id: doc._id }, op);
    }
  }

  // --- PART 2C: Insert 4 high-value missing routes ---
  console.log('\n=== PARTE 2C: Inserción de 4 rutas nuevas faltantes ===');
  const existingNew = await Route.find({ externalId: { $in: INSERTED_EXTERNAL_IDS } })
    .select('externalId')
    .lean();
  const existingNewSet = new Set(existingNew.map((d) => d.externalId));

  const newDocs = [];

  // 1. Transmetro VM (from B)
  const brVm = arrB.find((x) => x.id === 'transmetro:VM');
  if (brVm && !existingNewSet.has('transmetro:VM')) {
    const { idaCoords, regresoCoords } = extractBSegments(brVm);
    const hasRegreso = regresoCoords.length >= 2;
    const orig = brVm.variants?.[0]?.termini?.origin?.name || 'Estación Joe Arroyo (Transmetro)';
    const dest = brVm.variants?.[0]?.termini?.destination?.name || 'Ventana al Mundo';
    newDocs.push({
      externalId: 'transmetro:VM',
      codigo: 'VM',
      nombre: 'Ruta VM - Ventana al Mundo',
      descripcion: 'Estación Joe Arroyo – Ventana al Mundo',
      operador: 'Transmetro',
      sistema: 'masivo',
      tipoVehiculo: 'bus',
      tipoRecorrido: hasRegreso ? 'circular' : 'lineal',
      esIntermunicipal: false,
      distanciaKm: Math.round((polylineLengthKm(idaCoords) + polylineLengthKm(regresoCoords)) * 100) / 100,
      tieneRegreso: hasRegreso,
      origen: orig,
      destino: dest,
      barriosCubiertos: ['El Prado', 'Riomar', 'Buenavista', 'Las Flores', 'Ventana al Mundo'],
      horarios: null,
      metodosPago: ['Tarjeta Transmetro'],
      paradas: [],
      tieneParadas: true,
      actualizadoFuente: getBRetrievedDate(brVm),
      color: '#0EA5E9',
      geometriaOSM: true,
      ida: buildSegment(idaCoords, orig, dest),
      ...(hasRegreso ? { regreso: buildSegment(regresoCoords, dest, orig) } : {}),
      activa: true,
      trazadoIncompleto: false,
      audit: { revisadoManualmente: true, observaciones: 'Importado Bloque 2 desde Conjunto B' },
      fuente: 'dataset_2026',
      type: 'official',
      fare: 3700,
    });
  }

  // 2. Transmetro A4-1 Malambo (from A)
  const arA41 = listA.find((x) => String(x.code || '').toUpperCase() === 'A4-1');
  if (arA41 && !existingNewSet.has('conjunto-a:A4-1')) {
    const coords = dedupeLatLngToLngLat(arA41.geometry);
    const { idaCoords, regresoCoords } = splitCircularPath(coords);
    const hasRegreso = regresoCoords.length >= 2;
    newDocs.push({
      externalId: 'conjunto-a:A4-1',
      codigo: 'A4-1',
      nombre: 'Malambo',
      descripcion: arA41.description || 'Portal de Soledad – Malambo',
      operador: 'Transmetro',
      sistema: 'masivo',
      tipoVehiculo: 'bus',
      tipoRecorrido: hasRegreso ? 'circular' : 'lineal',
      esIntermunicipal: false,
      distanciaKm: Math.round((polylineLengthKm(idaCoords) + polylineLengthKm(regresoCoords)) * 100) / 100,
      tieneRegreso: hasRegreso,
      origen: 'Portal de Soledad',
      destino: 'Malambo',
      barriosCubiertos: ['Portal de Soledad', 'Malambo'],
      horarios: null,
      metodosPago: ['Tarjeta Transmetro'],
      paradas: [],
      tieneParadas: true,
      actualizadoFuente: arA41.created_at ? new Date(arA41.created_at) : new Date('2026-10-30T00:00:00.000Z'),
      color: '#0EA5E9',
      geometriaOSM: true,
      ida: buildSegment(idaCoords, 'Portal de Soledad', 'Malambo'),
      ...(hasRegreso ? { regreso: buildSegment(regresoCoords, 'Malambo', 'Portal de Soledad') } : {}),
      activa: true,
      trazadoIncompleto: false,
      audit: { revisadoManualmente: true, observaciones: 'Importado Bloque 2 desde Conjunto A' },
      fuente: 'dataset_2026',
      type: 'official',
      fare: 3700,
    });
  }

  // 3. A16 Miramar - Express (from C: JCxg3aTr0F)
  const crA16 = cById.get('JCxg3aTr0F');
  if (crA16 && !existingNewSet.has('JCxg3aTr0F')) {
    const coords = dedupeLatLngToLngLat(crA16.path);
    const { idaCoords, regresoCoords } = splitCircularPath(coords);
    const hasRegreso = regresoCoords.length >= 2;
    newDocs.push({
      externalId: 'JCxg3aTr0F',
      codigo: 'A16',
      nombre: 'Miramar - Express',
      descripcion: crA16.details || 'Miramar - Express',
      operador: 'La Carolina',
      sistema: 'urbano',
      tipoVehiculo: 'bus',
      tipoRecorrido: hasRegreso ? 'circular' : 'lineal',
      esIntermunicipal: false,
      distanciaKm: Math.round((polylineLengthKm(idaCoords) + polylineLengthKm(regresoCoords)) * 100) / 100,
      tieneRegreso: hasRegreso,
      origen: 'Miramar',
      destino: 'Express',
      barriosCubiertos: parseBarriosFromInfo(crA16.info),
      horarios: null,
      metodosPago: ['Efectivo'],
      paradas: [],
      tieneParadas: false,
      actualizadoFuente: crA16.updatedAt ? new Date(crA16.updatedAt) : new Date('2026-11-29T00:00:00.000Z'),
      color: '#818CF8',
      geometriaOSM: true,
      ida: buildSegment(idaCoords, 'Miramar', 'Express'),
      ...(hasRegreso ? { regreso: buildSegment(regresoCoords, 'Express', 'Miramar') } : {}),
      activa: true,
      trazadoIncompleto: false,
      audit: { revisadoManualmente: true, observaciones: 'Importado Bloque 2 desde Conjunto C' },
      fuente: 'dataset_2026',
      type: 'official',
      fare: 3700,
    });
  }

  // 4. B9 Calle 17 Palmas Andes Zoológico (from C: zpHBlmxpMe)
  const crB9 = cById.get('zpHBlmxpMe');
  if (crB9 && !existingNewSet.has('zpHBlmxpMe')) {
    const coords = dedupeLatLngToLngLat(crB9.path);
    const { idaCoords, regresoCoords } = splitCircularPath(coords);
    const hasRegreso = regresoCoords.length >= 2;
    newDocs.push({
      externalId: 'zpHBlmxpMe',
      codigo: 'B9',
      nombre: 'Calle 17 Palmas Andes Zoológico',
      descripcion: crB9.details || 'Calle 17 Palmas Andes Zoológico',
      operador: 'Embusa',
      sistema: 'urbano',
      tipoVehiculo: 'bus',
      tipoRecorrido: hasRegreso ? 'circular' : 'lineal',
      esIntermunicipal: false,
      distanciaKm: Math.round((polylineLengthKm(idaCoords) + polylineLengthKm(regresoCoords)) * 100) / 100,
      tieneRegreso: hasRegreso,
      origen: 'Calle 17',
      destino: 'Zoológico',
      barriosCubiertos: parseBarriosFromInfo(crB9.info),
      horarios: null,
      metodosPago: ['Efectivo'],
      paradas: [],
      tieneParadas: false,
      actualizadoFuente: crB9.updatedAt ? new Date(crB9.updatedAt) : new Date('2026-12-01T00:00:00.000Z'),
      color: '#F472B6',
      geometriaOSM: true,
      ida: buildSegment(idaCoords, 'Calle 17', 'Zoológico'),
      ...(hasRegreso ? { regreso: buildSegment(regresoCoords, 'Zoológico', 'Calle 17') } : {}),
      activa: true,
      trazadoIncompleto: false,
      audit: { revisadoManualmente: true, observaciones: 'Importado Bloque 2 desde Conjunto C' },
      fuente: 'dataset_2026',
      type: 'official',
      fare: 3700,
    });
  }

  for (const nd of newDocs) {
    console.log(
      `  ${dryRun ? '[DRY-RUN]' : '[2C INSERT]'} ${nd.codigo} - ${nd.nombre} (${nd.operador}) | ida:${nd.ida.trazado.coordinates.length} regreso:${nd.regreso?.trazado?.coordinates?.length || 0} | km:${nd.distanciaKm}`
    );
    if (!dryRun) {
      await Route.create(nd);
    }
  }

  console.log('\nResumen Bloque 2:', {
    dryRun,
    part2A_updates: count2A,
    part2B_matchedPairs: pairs.length,
    part2B_codigoAMBQ: countAmbo,
    part2B_recorridoTextual: countRecorrido,
    part2B_geometryUpgrades: countGeomUpgrade,
    part2C_inserted: newDocs.length,
  });

  await mongoose.disconnect();
}

function listBWrap(arr) {
  return Array.isArray(arr) ? arr : [];
}

main().catch(async (err) => {
  console.error('Error en syncBloque2Routes2026:', err);
  try {
    await mongoose.disconnect();
  } catch {
    // Ignorado
  }
  process.exit(1);
});
