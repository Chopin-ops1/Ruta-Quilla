/**
 * Script de verificación de geocodificación de direcciones exactas.
 * Invoca geocodePlaces directamente sin conectar a MongoDB.
 */
const assert = require('assert');
const { geocodePlaces } = require('../controllers/mapController');
const { haversineM } = require('../services/tripPlannerService');

async function callGeocode(q) {
  let statusCode = 200;
  let body = null;
  const req = { query: { q } };
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      body = payload;
      return this;
    },
  };
  await geocodePlaces(req, res);
  if (statusCode !== 200 || !body?.success) {
    throw new Error(`Geocode fallo para "${q}": status=${statusCode} body=${JSON.stringify(body)}`);
  }
  return body.data || [];
}

async function main() {
  const queries = [
    'calle 63B #38-15',
    'Cra 60 #74-237',
    'cll 63b 38-15',
    'Centro Comercial Buenavista',
  ];

  const resultsByQuery = {};
  for (const q of queries) {
    const t0 = Date.now();
    const data = await callGeocode(q);
    resultsByQuery[q] = data;
    console.log(`\n=== "${q}" (${data.length} resultados, ${Date.now() - t0}ms) ===`);
    data.forEach((item, i) => {
      console.log(
        `  #${i + 1}: "${item.displayName}" (${item.subtitle || ''}) | [${item.source}/${item.type}] | (${item.lat.toFixed(6)}, ${item.lng.toFixed(6)})`
      );
    });
  }

  // Verificaciones
  const q1 = resultsByQuery['calle 63B #38-15'];
  assert(q1.length > 0, 'calle 63B #38-15 debe devolver resultados');
  const d1 = haversineM(q1[0].lat, q1[0].lng, 10.98424, -74.80069);
  console.log(`\nDistancia #1 "calle 63B #38-15" al objetivo: ${Math.round(d1)}m`);
  assert(d1 <= 30, `Esperado <= 30m, obtuvo ${d1}m`);

  const q2 = resultsByQuery['Cra 60 #74-237'];
  assert(q2.length > 0, 'Cra 60 #74-237 debe devolver resultados');
  assert.strictEqual(q2[0].displayName, 'Carrera 60 #74-237');
  const d2a = haversineM(q2[0].lat, q2[0].lng, 11.00356, -74.79777);
  const d2b = haversineM(q2[0].lat, q2[0].lng, 11.0053, -74.79907);
  console.log(`Distancia #1 "Cra 60 #74-237" a Cra 60 & Cll 74: ${Math.round(d2a)}m, a Cra 60 & Cll 75: ${Math.round(d2b)}m`);
  assert(d2a <= 250 && d2b <= 150, `Fuera de rango esperado entre intersecciones: d2a=${d2a}, d2b=${d2b}`);

  const q3 = resultsByQuery['cll 63b 38-15'];
  assert(q3.length > 0, 'cll 63b 38-15 debe devolver resultados');
  const d3 = haversineM(q3[0].lat, q3[0].lng, 10.98424, -74.80069);
  console.log(`Distancia #1 "cll 63b 38-15" al objetivo: ${Math.round(d3)}m`);
  assert(d3 <= 30, `Esperado <= 30m, obtuvo ${d3}m`);

  const q4 = resultsByQuery['Centro Comercial Buenavista'];
  assert(q4.length > 0, 'Centro Comercial Buenavista debe seguir devolviendo resultados');

  console.log('\nTodas las verificaciones de geocodificación pasaron OK.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
