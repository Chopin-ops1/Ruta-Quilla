/**
 * ============================================
 * RutaQuilla - Catálogo de Fotos de Buses (R2)
 * ============================================
 *
 * Generado y sincronizado por `server/scripts/syncBusPhotosToR2.js`.
 * Todas las URLs apuntan a archivos WebP reales en Cloudflare R2
 * (`https://pub-cbd9770a46514b56a9b9eaa448824602.r2.dev/routes/`), cumpliendo la política CSP de Helmet.
 *
 * Si falla la red, BusPhotoThumb y BusPhotoLightbox hacen fallback
 * silencioso e inmediato a la librea cromática oficial de `operatorBrand.js`.
 */

export const R2_BUS_PHOTO_BASE = 'https://pub-cbd9770a46514b56a9b9eaa448824602.r2.dev/routes/';

/**
 * Fuentes verificadas 2025 de Transmetro en Wikimedia Commons
 * (servidas desde nuestro R2 en WebP con atribución CC exacta).
 */
export const TRANSMETRO_COMMONS_META = {
  articulado: {
    url: `${R2_BUS_PHOTO_BASE}transmetro-articulado-2025.webp`,
    credit: 'Jdvillalobos · Wikimedia Commons (2025) · CC BY-SA 4.0',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:BusArticuladoTransmetroBarranquilla-2025-12-10.jpg',
  },
  buseton: {
    url: `${R2_BUS_PHOTO_BASE}transmetro-buseton-2025.webp`,
    credit: 'Jdvillalobos · Wikimedia Commons (2025) · CC BY-SA 4.0',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:BusetonTransmetroBarranquilla-20251210.jpg',
  },
};

/**
 * Equivalencias de nombres históricos o abreviados de operadores hacia
 * la llave normalizada usada en `operatorBrand.js`.
 */
export const OPERATOR_PHOTO_ALIASES = {
  'lucero san felipe': 'cootrantico',
  'lucero - san felipe': 'cootrantico',
  sodetrans: 'alianza sodis',
  transdiaz: 'alianza sodis',
  sodis: 'alianza sodis',
  lolaya: 'transportes lolaya',
  monterrey: 'transportes monterrey',
  excolcar: 'expreso colombia ( excolcar )',
  'expreso colombia': 'expreso colombia ( excolcar )',
  'expreso colombia caribe': 'expreso colombia ( excolcar )',
};

/**
 * Mapeo por código normalizado de ruta (sin colisiones entre operadores).
 * Las claves se comparan en mayúsculas sin espacios ni guiones (ej. "C14", "A10").
 */
export const ROUTE_PHOTO_CATALOG = {
  A1: { url: `${R2_BUS_PHOTO_BASE}coolitoral-ruta-circular.webp`, credit: null, scope: 'operator' },
  A10: { url: `${R2_BUS_PHOTO_BASE}sodis-ruta-la-manga-calle-84.webp`, credit: null },
  A16: { url: `${R2_BUS_PHOTO_BASE}la-carolina-express.webp`, credit: null, scope: 'operator' },
  A18: { url: `${R2_BUS_PHOTO_BASE}lucero-san-felipe-carrera-14.webp`, credit: null },
  A3: { url: `${R2_BUS_PHOTO_BASE}coolitoral-ruta-penita-nogales-corredor-universitario.webp`, credit: null, scope: 'operator' },
  A4: { url: `${R2_BUS_PHOTO_BASE}coolitoral-ruta-penita-nogales-corredor-universitario.webp`, credit: null, scope: 'operator' },
  A6: { url: `${R2_BUS_PHOTO_BASE}cootransnorte-a6-via40.webp`, credit: null },
  A8: { url: `${R2_BUS_PHOTO_BASE}flota-roja-a8-futuro-express.webp`, credit: null },
  B10: { url: `${R2_BUS_PHOTO_BASE}lolaya-b10-villa-carolina.webp`, credit: null },
  B102: { url: `${R2_BUS_PHOTO_BASE}lolaya-b10-2-cordialidad.webp`, credit: null },
  B11: { url: `${R2_BUS_PHOTO_BASE}monterrey-b11-79.webp`, credit: null },
  B18: { url: `${R2_BUS_PHOTO_BASE}sobusa-tcherassi-los-cocos-buenavista.webp`, credit: null },
  B18B: { url: `${R2_BUS_PHOTO_BASE}sobusa-caldas-recreo.webp`, credit: null },
  B19: { url: `${R2_BUS_PHOTO_BASE}trasalianco-simon-bolivar-sin-placa.webp`, credit: null },
  B8: { url: `${R2_BUS_PHOTO_BASE}monterrey-b8-cuc.webp`, credit: null },
  C13: { url: `${R2_BUS_PHOTO_BASE}sobusa-k-50-paraiso.webp`, credit: null },
  C14: { url: `${R2_BUS_PHOTO_BASE}sobusa-kra54-uninorte.webp`, credit: null },
  C17: { url: `${R2_BUS_PHOTO_BASE}transmecar-c17-4160.webp`, credit: null },
  C6: { url: `${R2_BUS_PHOTO_BASE}cootrab-placa-roja.webp`, credit: null },
  C7B: { url: `${R2_BUS_PHOTO_BASE}cootransco-c7-amarilla.webp`, credit: null },
  C8: { url: `${R2_BUS_PHOTO_BASE}cootransporcar-c8-villa-carolina.webp`, credit: null },
  D1: { url: `${R2_BUS_PHOTO_BASE}cootracolsur-malambo-carmen.webp`, credit: null, scope: 'operator' },
  D11: { url: `${R2_BUS_PHOTO_BASE}transmecar-d11-4153.webp`, credit: null },
  D13: { url: `${R2_BUS_PHOTO_BASE}transoledad-d13-salamanca.webp`, credit: null },
  D14: { url: `${R2_BUS_PHOTO_BASE}trasalfa-ruta-pimsa-calle-30.webp`, credit: null, scope: 'operator' },
  D15: { url: `${R2_BUS_PHOTO_BASE}trasalfa-ruta-pimsa-calle-30.webp`, credit: null, scope: 'operator' },
  D17: { url: `${R2_BUS_PHOTO_BASE}trasalianco-ruta-concorde-aeropuerto.webp`, credit: null },
  D2: { url: `${R2_BUS_PHOTO_BASE}cootracolsur-malambo-carmen.webp`, credit: null, scope: 'operator' },
  D5: { url: `${R2_BUS_PHOTO_BASE}cootrasol-hipodromo.webp`, credit: null },
  D6: { url: `${R2_BUS_PHOTO_BASE}la-carolina-calle-30-villa-carolina-alameda-del-rio.webp`, credit: null },
  PT2: { url: `${R2_BUS_PHOTO_BASE}coolitoral-ruta-circular.webp`, credit: null, scope: 'operator' },
  PT3: { url: `${R2_BUS_PHOTO_BASE}coolitoral-ruta-circular.webp`, credit: null, scope: 'operator' },
  PT4: { url: `${R2_BUS_PHOTO_BASE}coolitoral-ruta-circular.webp`, credit: null, scope: 'operator' },
  PT5: { url: `${R2_BUS_PHOTO_BASE}coolitoral-ruta-circular.webp`, credit: null, scope: 'operator' },
  R1: {
    url: TRANSMETRO_COMMONS_META.articulado.url,
    credit: TRANSMETRO_COMMONS_META.articulado.credit,
    creditUrl: TRANSMETRO_COMMONS_META.articulado.creditUrl,
    scope: 'operator',
  },
  R10: {
    url: TRANSMETRO_COMMONS_META.articulado.url,
    credit: TRANSMETRO_COMMONS_META.articulado.credit,
    creditUrl: TRANSMETRO_COMMONS_META.articulado.creditUrl,
    scope: 'operator',
  },
  R2: {
    url: TRANSMETRO_COMMONS_META.articulado.url,
    credit: TRANSMETRO_COMMONS_META.articulado.credit,
    creditUrl: TRANSMETRO_COMMONS_META.articulado.creditUrl,
    scope: 'operator',
  },
  R40: {
    url: TRANSMETRO_COMMONS_META.articulado.url,
    credit: TRANSMETRO_COMMONS_META.articulado.credit,
    creditUrl: TRANSMETRO_COMMONS_META.articulado.creditUrl,
    scope: 'operator',
  },
  S1: {
    url: TRANSMETRO_COMMONS_META.articulado.url,
    credit: TRANSMETRO_COMMONS_META.articulado.credit,
    creditUrl: TRANSMETRO_COMMONS_META.articulado.creditUrl,
    scope: 'operator',
  },
  S10: {
    url: TRANSMETRO_COMMONS_META.articulado.url,
    credit: TRANSMETRO_COMMONS_META.articulado.credit,
    creditUrl: TRANSMETRO_COMMONS_META.articulado.creditUrl,
    scope: 'operator',
  },
  S2: {
    url: TRANSMETRO_COMMONS_META.articulado.url,
    credit: TRANSMETRO_COMMONS_META.articulado.credit,
    creditUrl: TRANSMETRO_COMMONS_META.articulado.creditUrl,
    scope: 'operator',
  },
  S40: {
    url: TRANSMETRO_COMMONS_META.articulado.url,
    credit: TRANSMETRO_COMMONS_META.articulado.credit,
    creditUrl: TRANSMETRO_COMMONS_META.articulado.creditUrl,
    scope: 'operator',
  },
};

/**
 * Mapeo de referencia por operador normalizado (foto limpia real en R2).
 */
export const OPERATOR_PHOTO_CATALOG = {
  transmetro: {
    url: TRANSMETRO_COMMONS_META.articulado.url,
    credit: TRANSMETRO_COMMONS_META.articulado.credit,
    creditUrl: TRANSMETRO_COMMONS_META.articulado.creditUrl,
  },
  'alianza sodis': { url: `${R2_BUS_PHOTO_BASE}sodis-ruta-la-manga-calle-84.webp`, credit: null },
  cooasoatlan: { url: `${R2_BUS_PHOTO_BASE}cooasoatlan-bus-2026.webp`, credit: null },
  coochofal: { url: `${R2_BUS_PHOTO_BASE}coochofal-san-luis-santa-maria.webp`, credit: null },
  coolitoral: { url: `${R2_BUS_PHOTO_BASE}coolitoral-ruta-circular.webp`, credit: null },
  cootrab: { url: `${R2_BUS_PHOTO_BASE}cootrab-placa-roja.webp`, credit: null },
  cootracolsur: { url: `${R2_BUS_PHOTO_BASE}cootracolsur-malambo-carmen.webp`, credit: null },
  cootragal: { url: `${R2_BUS_PHOTO_BASE}cootragal-bus.webp`, credit: null },
  cootransa: { url: `${R2_BUS_PHOTO_BASE}cootransa-bus.webp`, credit: null },
  cootransco: { url: `${R2_BUS_PHOTO_BASE}cootransco-c7-amarilla.webp`, credit: null },
  cootransnorte: { url: `${R2_BUS_PHOTO_BASE}cootransnorte-a6-via40.webp`, credit: null },
  cootransoriente: { url: `${R2_BUS_PHOTO_BASE}cootransoriente-bus.webp`, credit: null },
  cootransporcar: { url: `${R2_BUS_PHOTO_BASE}cootransporcar-c8-villa-carolina.webp`, credit: null },
  cootrantico: { url: `${R2_BUS_PHOTO_BASE}lucero-san-felipe-carrera-14.webp`, credit: null },
  cootrasol: { url: `${R2_BUS_PHOTO_BASE}cootrasol-hipodromo.webp`, credit: null },
  embusa: { url: `${R2_BUS_PHOTO_BASE}embusa-b9-calle17.webp`, credit: null },
  'expreso colombia ( excolcar )': { url: `${R2_BUS_PHOTO_BASE}bus-excolcar-puerto-colombia.webp`, credit: null },
  'flota angulo': { url: `${R2_BUS_PHOTO_BASE}flota-angulo-a7.webp`, credit: null },
  'flota roja': { url: `${R2_BUS_PHOTO_BASE}flota-roja-a8-futuro-express.webp`, credit: null },
  'la carolina': { url: `${R2_BUS_PHOTO_BASE}la-carolina-express.webp`, credit: null },
  sobusa: { url: `${R2_BUS_PHOTO_BASE}sobusa-kra54-uninorte.webp`, credit: null },
  transmecar: { url: `${R2_BUS_PHOTO_BASE}transmecar-c17-4160.webp`, credit: null },
  transoledad: { url: `${R2_BUS_PHOTO_BASE}transoledad-d13-salamanca.webp`, credit: null },
  'transportes lolaya': { url: `${R2_BUS_PHOTO_BASE}lolaya-b10-2-cordialidad.webp`, credit: null },
  'transportes monterrey': { url: `${R2_BUS_PHOTO_BASE}monterrey-b8-cuc.webp`, credit: null },
  transurbar: { url: `${R2_BUS_PHOTO_BASE}transurbar-maria-modelo-manuela-beltran.webp`, credit: null },
  trasalfa: { url: `${R2_BUS_PHOTO_BASE}trasalfa-ruta-pimsa-calle-30.webp`, credit: null },
  trasalianco: { url: `${R2_BUS_PHOTO_BASE}trasalianco-ruta-concorde-aeropuerto.webp`, credit: null },
};
