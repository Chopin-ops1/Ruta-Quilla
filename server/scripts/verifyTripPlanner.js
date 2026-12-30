/**
 * Script de verificación de solo lectura para tripPlannerService.
 * No escribe telemetría ni modifica la base de datos.
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });
const mongoose = require('mongoose');
const Route = require('../models/RouteModel');
const {
  findNearestOfficialStop,
  getOfficialTransferStations,
} = require('../services/transmetroStopsService');
const { getEffectiveRouteFare } = require('../utils/colombiaFare');
const { fetchCandidateRoutes, planTrips } = require('../services/tripPlannerService');

function printOptions(label, opts, ms) {
  console.log(`\n=== ${label} (${opts.length} opciones, ${ms}ms) ===`);
  if (opts.length === 0) {
    console.log('  (sin opciones; caminar directo es mejor o no hay cobertura)');
    return;
  }
  opts.forEach((o, i) => {
    const fareTag = o.isTransfer
      ? (o.transfer?.isIntegrated ? ' [INTEGRADO 1 pasaje]' : ' [2 pasajes]')
      : '';
    const tr = o.isTransfer && o.transfer?.secondRoute
      ? `${fareTag} -> [TRANSBORDO ${o.transfer.stationName ? `${o.transfer.stationName}, ` : ''}${o.transfer.walkDistance}m] ${o.transfer.secondRoute.codigo || ''} ${o.transfer.secondRoute.name} (${o.transfer.secondRoute.company}, ${o.transfer.secondDirection})`
      : '';
    const interTag = o.route.esIntermunicipal ? ' [INTER]' : '';
    const variantsTag = Array.isArray(o.groupedVariants) && o.groupedVariants.length > 0
      ? ` (+${o.groupedVariants.length} variantes: ${o.groupedVariants.map((v) => v.route.name).join(', ')})`
      : '';
    console.log(
      `  #${i + 1}${o.isOptimal ? ' [ÓPTIMA]' : ''}${interTag}: [${o.route.codigo || '-'}] ${o.route.name} (${o.route.company}) dir=${o.direction} | caminata=${o.boardPoint.walkDistance}+${o.isTransfer ? o.transfer.walkDistance + '+' : ''}${o.alightPoint.walkDistance}=${o.totalWalkDistance}m | bus=${o.busDistance}m (~${o.busMinutes}m) | total=~${o.totalMinutes}m | $${o.route.fare} | cost=${o.cost}${variantsTag}${tr}`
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

function runSyntheticTwoFareTransferVsDirectTest() {
  // Ruta directa urbana: ~6 km en bus (~24 min) con caminata razonable (~220 m).
  // Dos buses urbanos con transbordo: ~3.5 km (~14 min bus) + ~1 min caminata + 6 min espera = ~21 min (ahorro < 10 min).
  const origin = { lat: 10.9900, lng: -74.8000 };
  const destination = { lat: 10.9900, lng: -74.7680 };

  const directRoute = {
    _id: 'syn-direct-urban',
    nombre: 'Bus Directo Largo',
    codigo: 'D1',
    operador: 'UrbanoCo',
    color: '#1F9D6B',
    type: 'official',
    sistema: 'urbano',
    matchDirection: 'ida',
    ida: {
      trazado: {
        coordinates: [
          [-74.8000, 10.9920],
          [-74.7920, 11.0000],
          [-74.7760, 11.0000],
          [-74.7680, 10.9920],
        ],
      },
    },
  };
  const legA = {
    _id: 'syn-tr-a',
    nombre: 'Bus Tramo A',
    codigo: 'TA',
    operador: 'UrbanoA',
    color: '#F59E0B',
    type: 'official',
    sistema: 'urbano',
    matchDirection: 'ida',
    ida: {
      trazado: {
        coordinates: [
          [-74.8000, 10.9900],
          [-74.7840, 10.9900],
        ],
      },
    },
  };
  const legB = {
    _id: 'syn-tr-b',
    nombre: 'Bus Tramo B',
    codigo: 'TB',
    operador: 'UrbanoB',
    color: '#06B6D4',
    type: 'official',
    sistema: 'urbano',
    matchDirection: 'ida',
    ida: {
      trazado: {
        coordinates: [
          [-74.7840, 10.9900],
          [-74.7680, 10.9900],
        ],
      },
    },
  };

  const t0 = Date.now();
  const opts = planTrips({
    origin,
    destination,
    nearOrigin: [directRoute, legA],
    nearDest: [directRoute, legB],
    findNearestOfficialStop,
    getEffectiveRouteFare,
  });
  printOptions('Prueba sintética directa vs transbordo 2 pasajes ahorro <10m (sin BD)', opts, Date.now() - t0);
  if (!opts.length || opts[0].isTransfer || !opts[0].isOptimal || opts[0].route._id !== 'syn-direct-urban') {
    throw new Error('Prueba sintética directa vs 2 pasajes fallida: la ruta directa debe seguir siendo óptima');
  }
}

function runSyntheticTwoFareTransferBigSavingTest() {
  // Ruta directa con gran rodeo (~12.5 km => ~50 min en bus) y caminata larga (>850 m o ahorro >15 min).
  // Dos buses urbanos directos (~3.5 km => ~14 min + espera = ~20 min).
  const origin = { lat: 10.9900, lng: -74.8000 };
  const destination = { lat: 10.9900, lng: -74.7680 };

  const detourDirect = {
    _id: 'syn-detour-urban',
    nombre: 'Bus Directo Rodeo',
    codigo: 'DR',
    operador: 'UrbanoCo',
    color: '#1F9D6B',
    type: 'official',
    sistema: 'urbano',
    matchDirection: 'ida',
    ida: {
      trazado: {
        coordinates: [
          [-74.8000, 10.9900],
          [-74.8000, 11.0300],
          [-74.7680, 11.0300],
          [-74.7680, 10.9900],
        ],
      },
    },
  };
  const legA = {
    _id: 'syn-big-a',
    nombre: 'Bus Rápido A',
    codigo: 'BA',
    operador: 'UrbanoA',
    color: '#F59E0B',
    type: 'official',
    sistema: 'urbano',
    matchDirection: 'ida',
    ida: {
      trazado: {
        coordinates: [
          [-74.8000, 10.9900],
          [-74.7840, 10.9900],
        ],
      },
    },
  };
  const legB = {
    _id: 'syn-big-b',
    nombre: 'Bus Rápido B',
    codigo: 'BB',
    operador: 'UrbanoB',
    color: '#06B6D4',
    type: 'official',
    sistema: 'urbano',
    matchDirection: 'ida',
    ida: {
      trazado: {
        coordinates: [
          [-74.7840, 10.9900],
          [-74.7680, 10.9900],
        ],
      },
    },
  };

  const t0 = Date.now();
  const opts = planTrips({
    origin,
    destination,
    nearOrigin: [detourDirect, legA],
    nearDest: [detourDirect, legB],
    findNearestOfficialStop,
    getEffectiveRouteFare,
  });
  printOptions('Prueba sintética transbordo 2 pasajes ahorro >=10m (sin BD)', opts, Date.now() - t0);
  const trOpt = opts.find((o) => o.isTransfer);
  if (!trOpt) {
    throw new Error('Prueba sintética ahorro >=10m fallida: no devolvió la opción de transbordo');
  }
  const singleFare = getEffectiveRouteFare(legA);
  if (!trOpt.transfer.sistemasNoIntegrados || trOpt.transfer.isIntegrated !== false) {
    throw new Error('Prueba sintética ahorro >=10m fallida: flags de no integrado incorrectos');
  }
  if (trOpt.route.fare !== singleFare * 2) {
    throw new Error(`Prueba sintética ahorro >=10m fallida: esperaba tarifa ${singleFare * 2}, obtuvo ${trOpt.route.fare}`);
  }
}

function runSyntheticTransmetroIntegratedTransferTest() {
  // Alimentadora Transmetro (A8-3) que pasa por Est. La Catedral (10.988434, -74.788698)
  // y conecta con troncal S1 (que también sirve Est. La Catedral).
  const origin = { lat: 10.9900, lng: -74.7750 };
  const destination = { lat: 10.9600, lng: -74.7937 };

  const feeder = {
    _id: 'syn-tm-feeder',
    nombre: 'Prado',
    codigo: 'A8-3',
    operador: 'Transmetro',
    color: '#0EA5E9',
    type: 'official',
    sistema: 'masivo',
    matchDirection: 'ida',
    ida: {
      trazado: {
        coordinates: [
          [-74.7750, 10.9900],
          [-74.7820, 10.9890],
          [-74.7887, 10.9884], // Est. La Catedral
        ],
      },
    },
  };
  const trunk = {
    _id: 'syn-tm-trunk',
    nombre: 'Portal de Soledad',
    codigo: 'S1',
    operador: 'Transmetro',
    color: '#E11D48',
    type: 'official',
    sistema: 'masivo',
    matchDirection: 'ida',
    ida: {
      trazado: {
        coordinates: [
          [-74.7963, 10.9906], // Est. Alfredo Correa de Andréis
          [-74.7887, 10.9884], // Est. La Catedral
          [-74.7864, 10.9822], // Est. La Arenosa
          [-74.7937, 10.9604], // Est. La Veintiuna
        ],
      },
    },
  };

  const t0 = Date.now();
  const opts = planTrips({
    origin,
    destination,
    nearOrigin: [feeder],
    nearDest: [trunk],
    findNearestOfficialStop,
    getEffectiveRouteFare,
  });
  printOptions('Prueba sintética Transmetro integrado en estación oficial (sin BD)', opts, Date.now() - t0);
  const tmOpt = opts.find((o) => o.isTransfer && o.transfer?.isIntegrated);
  if (!tmOpt) {
    throw new Error('Prueba sintética Transmetro fallida: no encontró el transbordo integrado A8-3 -> S1 en Est. La Catedral');
  }
  const singleFare = getEffectiveRouteFare(feeder);
  if (tmOpt.transfer.sistemasNoIntegrados !== false) {
    throw new Error('Prueba sintética Transmetro fallida: sistemasNoIntegrados debe ser false');
  }
  if (tmOpt.route.fare !== singleFare) {
    throw new Error(`Prueba sintética Transmetro fallida: esperaba 1 pasaje (${singleFare}), obtuvo ${tmOpt.route.fare}`);
  }
  if (tmOpt.transfer.stationName !== 'Est. La Catedral') {
    throw new Error(`Prueba sintética Transmetro fallida: esperaba estación "Est. La Catedral", obtuvo "${tmOpt.transfer.stationName}"`);
  }
  if (tmOpt.transfer.walkDistance !== 0 || tmOpt.transfer.walkMinutes !== 0) {
    throw new Error(`Prueba sintética Transmetro fallida: walkDistance/walkMinutes deben ser 0 en estación oficial, obtuvo ${tmOpt.transfer.walkDistance}m/${tmOpt.transfer.walkMinutes}m`);
  }
  if (!Array.isArray(tmOpt.transfer.stationCoords) || tmOpt.transfer.stationCoords.length !== 2) {
    throw new Error('Prueba sintética Transmetro fallida: stationCoords inválido');
  }
}

function runSyntheticTransmetroRejectNonOfficialIntersectionTest() {
  // Dos rutas masivo (A8-3 y S1) se cruzan en un punto arbitrario lejos (>800m) de cualquier estación oficial.
  // El planificador NO debe generar un transbordo integrado en calle abierta.
  const origin = { lat: 11.0150, lng: -74.8400 };
  const destination = { lat: 11.0150, lng: -74.8100 };

  const feeder = {
    _id: 'syn-no-st-feeder',
    nombre: 'Alimentadora Prueba',
    codigo: 'A8-3',
    operador: 'Transmetro',
    color: '#0EA5E9',
    type: 'official',
    sistema: 'masivo',
    matchDirection: 'ida',
    ida: {
      trazado: {
        coordinates: [
          [-74.8400, 11.0150],
          [-74.8250, 11.0150],
        ],
      },
    },
  };
  const trunk = {
    _id: 'syn-no-st-trunk',
    nombre: 'Troncal Prueba',
    codigo: 'S1',
    operador: 'Transmetro',
    color: '#E11D48',
    type: 'official',
    sistema: 'masivo',
    matchDirection: 'ida',
    ida: {
      trazado: {
        coordinates: [
          [-74.8250, 11.0150],
          [-74.8100, 11.0150],
        ],
      },
    },
  };

  const t0 = Date.now();
  const opts = planTrips({
    origin,
    destination,
    nearOrigin: [feeder],
    nearDest: [trunk],
    findNearestOfficialStop,
    getEffectiveRouteFare,
  });
  printOptions('Prueba sintética rechazo cruce arbitrario masivo (sin BD)', opts, Date.now() - t0);
  const badIntegrated = opts.find((o) => o.isTransfer && o.transfer?.isIntegrated);
  if (badIntegrated) {
    throw new Error('Prueba sintética rechazo fallida: permitió un transbordo integrado fuera de estación oficial');
  }
}

function runSyntheticTrunkStationSnappingTest() {
  // Origen cerca de Est. La Catorce (offset ~120m) y destino cerca de Est. Atlántico (offset ~120m).
  // El abordaje y descenso en troncal S1 deben ajustarse exactamente a las estaciones oficiales.
  const origin = { lat: 10.9559, lng: -74.7965 }; // ~118m al norte de Est. La Catorce
  const destination = { lat: 10.9698, lng: -74.7903 }; // ~111m al norte de Est. Atlántico

  const trunk = {
    _id: 'syn-snap-s1',
    nombre: 'Portal de Soledad',
    codigo: 'S1',
    operador: 'Transmetro',
    color: '#E11D48',
    type: 'official',
    sistema: 'masivo',
    matchDirection: 'ida',
    ida: {
      trazado: {
        coordinates: [
          [-74.7996, 10.9416], // Est. Buenos Aires
          [-74.7965, 10.9548], // Est. La Catorce
          [-74.7937, 10.9604], // Est. La Veintiuna
          [-74.7903, 10.9688], // Est. Atlántico
          [-74.7878, 10.9771], // Est. Chiquinquirá
        ],
      },
    },
  };

  const t0 = Date.now();
  const opts = planTrips({
    origin,
    destination,
    nearOrigin: [trunk],
    nearDest: [trunk],
    findNearestOfficialStop,
    getEffectiveRouteFare,
  });
  printOptions('Prueba sintética snapping estación troncal S1 (sin BD)', opts, Date.now() - t0);
  if (opts.length !== 1) {
    throw new Error(`Prueba sintética snapping fallida: esperaba 1 opción, obtuvo ${opts.length}`);
  }
  const opt = opts[0];
  if (opt.boardPoint?.nearestStop?.nombre !== 'Est. La Catorce') {
    throw new Error(`Prueba sintética snapping fallida: esperaba abordaje en "Est. La Catorce", obtuvo "${opt.boardPoint?.nearestStop?.nombre}"`);
  }
  if (opt.alightPoint?.nearestStop?.nombre !== 'Est. Atlántico') {
    throw new Error(`Prueba sintética snapping fallida: esperaba descenso en "Est. Atlántico", obtuvo "${opt.alightPoint?.nearestStop?.nombre}"`);
  }
  if (opt.boardPoint.walkDistance < 80 || opt.alightPoint.walkDistance < 80) {
    throw new Error(`Prueba sintética snapping fallida: walkDistance debería reflejar distancia a la estación oficial (${opt.boardPoint.walkDistance}m / ${opt.alightPoint.walkDistance}m)`);
  }
}

async function main() {
  runSyntheticLoopTest();
  runSyntheticIntermunicipalPriorityAndGroupingTest();
  runSyntheticTwoFareTransferVsDirectTest();
  runSyntheticTwoFareTransferBigSavingTest();
  runSyntheticTransmetroIntegratedTransferTest();
  runSyntheticTransmetroRejectNonOfficialIntersectionTest();
  runSyntheticTrunkStationSnappingTest();

  const officialStationNames = new Set(getOfficialTransferStations().map((s) => s.nombre));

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
    {
      name: 'Caso 6: Corredor Transmetro (Soledad 2000 -> Prado / Calle 72)',
      origin: { lat: 10.90668, lng: -74.78552 },
      destination: { lat: 10.9965, lng: -74.8012 },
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
    for (const o of opts) {
      if (o.isTransfer && o.transfer?.isIntegrated) {
        if (!o.transfer.stationName || !officialStationNames.has(o.transfer.stationName)) {
          throw new Error(
            `${c.name}: transbordo integrado usó estación no oficial "${o.transfer.stationName}"`
          );
        }
        if (o.transfer.walkDistance !== 0 || o.transfer.walkMinutes !== 0) {
          throw new Error(
            `${c.name}: transbordo integrado en "${o.transfer.stationName}" debería tener walkDistance/walkMinutes = 0`
          );
        }
      }
    }
  }

  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err);
  try { await mongoose.disconnect(); } catch {}
  process.exit(1);
});
