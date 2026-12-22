/**
 * Script de verificación de solo lectura para tripPlannerService.
 * No escribe telemetría ni modifica la base de datos.
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });
const mongoose = require('mongoose');
const Route = require('../models/RouteModel');
const { findNearestOfficialStop } = require('../services/transmetroStopsService');
const { getEffectiveRouteFare } = require('../utils/colombiaFare');
const { fetchCandidateRoutes, planTrips } = require('../services/tripPlannerService');

function printOptions(label, opts, ms) {
  console.log(`\n=== ${label} (${opts.length} opciones, ${ms}ms) ===`);
  if (opts.length === 0) {
    console.log('  (sin opciones; caminar directo es mejor o no hay cobertura)');
    return;
  }
  opts.forEach((o, i) => {
    const tr = o.isTransfer && o.transfer?.secondRoute
      ? ` -> [TRANSBORDO ${o.transfer.walkDistance}m] ${o.transfer.secondRoute.codigo || ''} ${o.transfer.secondRoute.name} (${o.transfer.secondRoute.company}, ${o.transfer.secondDirection})`
      : '';
    const interTag = o.route.esIntermunicipal ? ' [INTER]' : '';
    const variantsTag = Array.isArray(o.groupedVariants) && o.groupedVariants.length > 0
      ? ` (+${o.groupedVariants.length} variantes: ${o.groupedVariants.map((v) => v.route.name).join(', ')})`
      : '';
    console.log(
      `  #${i + 1}${o.isOptimal ? ' [ÓPTIMA]' : ''}${interTag}: [${o.route.codigo || '-'}] ${o.route.name} (${o.route.company}) dir=${o.direction} | caminata=${o.boardPoint.walkDistance}+${o.isTransfer ? o.transfer.walkDistance + '+' : ''}${o.alightPoint.walkDistance}=${o.totalWalkDistance}m | bus=${o.busDistance}m (~${o.busMinutes}m) | total=~${o.totalMinutes}m | cost=${o.cost}${variantsTag}${tr}`
    );
  });
}

function runSyntheticLoopTest() {
  // Línea en U: pasa cerca de D al principio (seg 0-1), baja al sur y vuelve cerca de D al final (seg 3-4).
  // O está en seg 2. Con proyección global, alight se iba al seg 0 (antes que O) y fallaba.
  const loopRoute = {
    _id: 'synthetic-loop-1',
    nombre: 'Circular U Prueba',
    codigo: 'U1',
    operador: 'TestCo',
    color: '#14B8A6',
    type: 'bus',
    sistema: 'urbano',
    matchDirection: 'ida',
    ida: {
      trazado: {
        coordinates: [
          [-74.8000, 11.0050], // 0: muy cerca de D
          [-74.8000, 10.9950], // 1
          [-74.8000, 10.9850], // 2: cerca de O
          [-74.7950, 10.9850], // 3
          [-74.7950, 10.9950], // 4
          [-74.7998, 11.0050], // 5: también cerca de D al final
        ],
      },
    },
  };
  const origin = { lat: 10.9850, lng: -74.8000 };
  const destination = { lat: 11.0050, lng: -74.7999 };
  const t0 = Date.now();
  const opts = planTrips({
    origin,
    destination,
    nearOrigin: [loopRoute],
    nearDest: [loopRoute],
    findNearestOfficialStop,
    getEffectiveRouteFare,
  });
  printOptions('Prueba sintética línea en U (sin BD)', opts, Date.now() - t0);
  if (opts.length !== 1) {
    throw new Error(`Prueba sintética fallida: esperaba 1 opción válida, obtuvo ${opts.length}`);
  }
}

function runSyntheticIntermunicipalPriorityAndGroupingTest() {
  const coords = [
    [-74.8000, 10.9900],
    [-74.7950, 10.9875],
    [-74.7900, 10.9850],
  ];
  const urbanRoute = {
    _id: 'syn-urban-1',
    nombre: 'Bus Urbano Frecuente',
    codigo: 'U99',
    operador: 'UrbanoCo',
    color: '#1F9D6B',
    type: 'official',
    sistema: 'urbano',
    esIntermunicipal: false,
    matchDirection: 'ida',
    ida: { trazado: { coordinates: coords } },
  };
  const inter1 = {
    _id: 'syn-inter-1',
    nombre: 'Piojó Algodón - B/quilla',
    codigo: '',
    operador: 'Expreso Prueba',
    color: '#6366F1',
    type: 'official',
    sistema: 'urbano',
    esIntermunicipal: true,
    matchDirection: 'ida',
    ida: { trazado: { coordinates: coords } },
  };
  const inter2 = {
    _id: 'syn-inter-2',
    nombre: 'Juan de Acosta - B/quilla',
    codigo: '',
    operador: 'Expreso Prueba',
    color: '#6366F1',
    type: 'official',
    sistema: 'urbano',
    esIntermunicipal: true,
    matchDirection: 'ida',
    ida: { trazado: { coordinates: coords } },
  };

  const origin = { lat: 10.9900, lng: -74.8000 };
  const destination = { lat: 10.9850, lng: -74.7900 };
  const t0 = Date.now();
  const opts = planTrips({
    origin,
    destination,
    nearOrigin: [inter1, inter2, urbanRoute],
    nearDest: [inter1, inter2, urbanRoute],
    findNearestOfficialStop,
    getEffectiveRouteFare,
  });
  printOptions('Prueba sintética prioridad urbana y agrupación intermunicipal (sin BD)', opts, Date.now() - t0);
  if (opts.length !== 2) {
    throw new Error(`Prueba sintética B2 fallida: esperaba 2 entradas (1 urbana + 1 grupo inter), obtuvo ${opts.length}`);
  }
  if (opts[0].route._id !== 'syn-urban-1') {
    throw new Error(`Prueba sintética B2 fallida: esperaba que urbana ranqueara primero, obtuvo ${opts[0].route.name}`);
  }
  if (!Array.isArray(opts[1].groupedVariants) || opts[1].groupedVariants.length !== 1 || opts[1].variantCount !== 2) {
    throw new Error(`Prueba sintética B2 fallida: agrupación intermunicipal incorrecta`);
  }
}

async function main() {
  runSyntheticLoopTest();
  runSyntheticIntermunicipalPriorityAndGroupingTest();

  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI no definido en .env');
  }
  await mongoose.connect(process.env.MONGO_URI);

  const cases = [
    {
      name: 'Caso 1: Portal del Prado -> C.C. Buenavista',
      origin: { lat: 10.9906, lng: -74.7904 },
      destination: { lat: 11.0136, lng: -74.8276 },
    },
    {
      name: 'Caso 2: Inverso C.C. Buenavista -> Portal del Prado',
      origin: { lat: 11.0136, lng: -74.8276 },
      destination: { lat: 10.9906, lng: -74.7904 },
    },
    {
      name: 'Caso 3a: Soledad 2000 -> Las Flores',
      origin: { lat: 10.90668, lng: -74.78552 },
      destination: { lat: 11.04154, lng: -74.82663 },
    },
    {
      name: 'Caso 3b: Soledad 2000 -> Puerto Colombia',
      origin: { lat: 10.90668, lng: -74.78552 },
      destination: { lat: 10.98913, lng: -74.95541 },
    },
    {
      name: 'Caso 4: Viaje corto Plaza de la Paz -> Teatro Amira',
      origin: { lat: 10.9885, lng: -74.7889 },
      destination: { lat: 10.9912, lng: -74.7880 },
    },
    {
      name: 'Caso 5: Corredor Cra 38 (C.C. Americano -> Centro)',
      origin: { lat: 10.9895, lng: -74.8085 },
      destination: { lat: 10.9822, lng: -74.7888 },
    },
  ];

  for (const c of cases) {
    const t0 = Date.now();
    const { nearOrigin, nearDest } = await fetchCandidateRoutes(Route, c.origin, c.destination);
    const tPlan = Date.now();
    const opts = planTrips({
      origin: c.origin,
      destination: c.destination,
      nearOrigin,
      nearDest,
      findNearestOfficialStop,
      getEffectiveRouteFare,
    });
    const planMs = Date.now() - tPlan;
    printOptions(`${c.name} [plan=${planMs}ms, total=${Date.now() - t0}ms]`, opts, planMs);
  }

  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err);
  try { await mongoose.disconnect(); } catch {}
  process.exit(1);
});
