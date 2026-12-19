/**
 * ============================================
 * RutaQuilla - Actualización de Tarifas Reales 2026 (Intermunicipales)
 * ============================================
 *
 * Actualiza las 15 rutas intermunicipales verificadas con tarifas vigentes 2026:
 * - EXCOLCAR (Puerto Colombia / Pradomar): $4.600 COP
 * - COOTRANSA (Barranquilla - Manatí): $20.000 COP
 * - COOTRANSORIENTE (9 rutas / ambos sentidos, vigente desde 2026-01-14): $7.100 - $17.000 COP
 *
 * Uso:
 *   node data/updateFares2026.js --dry-run
 *   node data/updateFares2026.js
 *   node data/updateFares2026.js --rollback
 */

require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '.env') });
const mongoose = require('mongoose');
const Route = require('../models/RouteModel');

const DEFAULT_URBAN_FARE = 3700;

const FARE_UPDATES_2026 = [
  { id: '6b0509539a62a68bdff52484', label: 'B/QUILLA - PUERTO COLOMBIA (Excolcar)', fare: 4600 },
  { id: '6b0509539a62a68bdff52491', label: 'PRADOMAR (Excolcar)', fare: 4600 },
  { id: '6b0509529a62a68bdff52456', label: 'B/quilla - Manati (Cootransa)', fare: 20000 },
  { id: '6b0509529a62a68bdff52468', label: 'ARROYO HONDO - B/QUILLA (Cootransoriente)', fare: 16600 },
  { id: '6b0509529a62a68bdff52469', label: 'B/quilla - Suan (Cootransoriente)', fare: 15600 },
  { id: '6b0509539a62a68bdff52473', label: 'Suan - B/quilla (Cootransoriente)', fare: 15600 },
  { id: '6b0509529a62a68bdff5246a', label: 'B/QUILLA - CALAMAR (Cootransoriente)', fare: 16400 },
  { id: '6b0509539a62a68bdff5246d', label: 'Calamar - B/quilla (Cootransoriente)', fare: 16400 },
  { id: '6b0509529a62a68bdff5246b', label: 'B/QUILLA - PONEDERA CL38-38 (Cootransoriente)', fare: 11300 },
  { id: '6b0509539a62a68bdff5246c', label: 'B/quilla - Sta Lucia (Cootransoriente)', fare: 17000 },
  { id: '6b0509539a62a68bdff52472', label: 'Sta Lucia - B/quilla (Cootransoriente)', fare: 17000 },
  { id: '6b0509539a62a68bdff5246e', label: 'MARTILLO - B/QUILLA (Cootransoriente)', fare: 13100 },
  { id: '6b0509539a62a68bdff5246f', label: 'Repelon - B/Quilla (Cootransoriente)', fare: 16900 },
  { id: '6b0509539a62a68bdff52470', label: 'REPELON - BARRANQUILLA (Cootransoriente)', fare: 16900 },
  { id: '6b0509539a62a68bdff52471', label: 'S/Tomas - B/quilla (Cootransoriente)', fare: 7100 },
];

async function main() {
  const args = new Set(process.argv.slice(2));
  const dryRun = args.has('--dry-run');
  const rollback = args.has('--rollback');

  const uri = process.env.MONGO_URI || process.env.MONGODB_URI || process.env.DATABASE_URL;
  if (!uri) {
    throw new Error('Falta MONGO_URI / MONGODB_URI en .env');
  }

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });

  const targetIds = FARE_UPDATES_2026.map((item) => item.id);
  const existing = await Route.find({ _id: { $in: targetIds } })
    .select('_id nombre operador fare')
    .lean();
  const byId = new Map(existing.map((doc) => [String(doc._id), doc]));

  let missing = 0;
  let updated = 0;
  let unchanged = 0;

  for (const item of FARE_UPDATES_2026) {
    const doc = byId.get(item.id);
    if (!doc) {
      missing += 1;
      console.error(`[MISSING] ${item.id} (${item.label})`);
      continue;
    }

    const nextFare = rollback ? DEFAULT_URBAN_FARE : item.fare;
    if (Number(doc.fare) === nextFare) {
      unchanged += 1;
      console.log(`[OK] ${doc.nombre} (${doc.operador}) ya tiene tarifa $${nextFare}`);
      continue;
    }

    console.log(
      `${dryRun ? '[DRY-RUN]' : '[UPDATE]'} ${doc.nombre} (${doc.operador}): $${doc.fare} -> $${nextFare}`
    );

    if (!dryRun) {
      await Route.updateOne({ _id: doc._id }, { $set: { fare: nextFare } });
      updated += 1;
    }
  }

  console.log('Resumen:', {
    mode: rollback ? 'rollback' : 'apply',
    dryRun,
    totalTargets: FARE_UPDATES_2026.length,
    found: existing.length,
    missing,
    updated,
    unchanged,
  });

  await mongoose.disconnect();

  if (missing > 0) {
    process.exitCode = 1;
  }
}

main().catch(async (err) => {
  console.error('Error en updateFares2026:', err.message);
  try {
    await mongoose.disconnect();
  } catch {
    // Ignorado
  }
  process.exit(1);
});
