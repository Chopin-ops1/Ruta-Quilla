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
    console.log(
      `  #${i + 1}${o.isOptimal ? ' [ÓPTIMA]' : ''}: [${o.route.codigo || '-'}] ${o.route.name} (${o.route.company}) dir=${o.direction} | caminata=${o.boardPoint.walkDistance}+${o.isTransfer ? o.transfer.walkDistance + '+' : ''}${o.alightPoint.walkDistance}=${o.totalWalkDistance}m | bus=${o.busDistance}m (~${o.busMinutes}m) | total=~${o.totalMinutes}m | cost=${o.cost}${tr}`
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

async function main() {
  runSyntheticLoopTest();

  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI no definido en .env');
  }
  await mongoose.connect(process.env.MONGO_URI);

  const cases = [
    {
      name: 'Caso 1: Calle 63B #38-15 -> Cra 60 con 74/75 (caso usuario)',
      origin: { lat: 10.984241, lng: -74.800694 },
      destination: { lat: 11.0050, lng: -74.7995 },
    },
    {
      name: 'Caso 2: Inverso Cra 60 con 74/75 -> Calle 63B #38-15',
      origin: { lat: 11.0050, lng: -74.7995 },
      destination: { lat: 10.984241, lng: -74.800694 },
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
      name: 'Caso 4: Viaje corto Calle 63B #38-15 -> (10.9880, -74.8000)',
      origin: { lat: 10.984241, lng: -74.800694 },
      destination: { lat: 10.9880, lng: -74.8000 },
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
