/**
 * Sincroniza de forma idempotente el campo `color` de todas las rutas activas
 * en MongoDB con la paleta oficial de libreas reales por empresa.
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });
const mongoose = require('mongoose');
const Route = require('../models/RouteModel');

const REAL_OPERATOR_COLORS = {
  Transmetro: '#0072CE',
  Coolitoral: '#15803D',
  Sobusa: '#169C4B',
  'Alianza Sodis': '#1D8CF8',
  Coochofal: '#DC2626',
  Cootrantico: '#EA4C1D',
  'Expreso Colombia ( Excolcar )': '#EAB308',
  Cootragal: '#15803D',
  Cootransoriente: '#EA580C',
  'Expreso del Atlantico': '#1E40AF',
  Cootransa: '#16A34A',
  Cootransguajaro: '#0D9488',
  'La Carolina': '#B89352',
  'Transportes Lolaya': '#0F7652',
  Cootrasol: '#EA580C',
  Transmecar: '#F5B700',
  'Transportes Monterrey': '#164E63',
  Trasalianco: '#2563EB',
  Cooasoatlan: '#0284C7',
  Transurbar: '#3B82F6',
  Cootrab: '#2D6A3E',
  Cootracolsur: '#16A34A',
  Cootransco: '#B91C1C',
  Cootransnorte: '#00B884',
  'Flota Angulo': '#DC2626',
  Sotranspa: '#2563EB',
  'Transportes Costa Azul': '#0284C7',
  Trasalfa: '#DC2626',
  Cootransporcar: '#1D4E89',
  Embusa: '#1E3A8A',
  'Flota Roja': '#DC2626',
  Transoledad: '#1D4ED8',
  'Tren Bocas de Ceniza': '#9A4D1A',
};

async function main() {
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI no definido en .env');
  }
  await mongoose.connect(process.env.MONGO_URI);

  let totalMatched = 0;
  let totalModified = 0;
  for (const [operador, color] of Object.entries(REAL_OPERATOR_COLORS)) {
    const res = await Route.updateMany(
      { operador, color: { $ne: color } },
      { $set: { color } }
    );
    totalMatched += res.matchedCount || 0;
    totalModified += res.modifiedCount || 0;
    if (res.modifiedCount > 0) {
      console.log(`  ${operador}: ${res.modifiedCount} rutas -> ${color}`);
    }
  }

  console.log(`\nListo. Rutas coincidentes por actualizar: ${totalMatched} | Actualizadas: ${totalModified}`);
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err);
  try { await mongoose.disconnect(); } catch {}
  process.exit(1);
});
