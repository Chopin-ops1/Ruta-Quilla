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
  A1: { url: `${R2_BUS_PHOTO_BASE}coolitoral-a1-silencio-univ.webp`, credit: null },
  A10: { url: `${R2_BUS_PHOTO_BASE}sodis-ruta-la-manga-calle-84.webp`, credit: null },
  A10B: { url: `${R2_BUS_PHOTO_BASE}sodis-a10b-circunvalar-k46-c84.webp`, credit: null },
  A15: { url: `${R2_BUS_PHOTO_BASE}coochofal-a15-la-central-c84.webp`, credit: null },
  A15B: { url: `${R2_BUS_PHOTO_BASE}coochofal-a15b-soledad2000-c84.webp`, credit: null },
  A18: { url: `${R2_BUS_PHOTO_BASE}lucero-san-felipe-carrera-14.webp`, credit: null },
  A3: { url: `${R2_BUS_PHOTO_BASE}coolitoral-a3-penita-nogales.webp`, credit: null },
  A4: { url: `${R2_BUS_PHOTO_BASE}coolitoral-a4-penita-nogales.webp`, credit: null },
  A6: { url: `${R2_BUS_PHOTO_BASE}cootransnorte-a6-via40.webp`, credit: null },
  A8: { url: `${R2_BUS_PHOTO_BASE}flota-roja-a8-futuro-express.webp`, credit: null },
  B1: {
    url: TRANSMETRO_COMMONS_META.articulado.url,
    credit: TRANSMETRO_COMMONS_META.articulado.credit,
    creditUrl: TRANSMETRO_COMMONS_META.articulado.creditUrl,
    scope: 'operator',
  },
  B10: { url: `${R2_BUS_PHOTO_BASE}lolaya-b10-villa-carolina.webp`, credit: null },
  B102: { url: `${R2_BUS_PHOTO_BASE}lolaya-b10-2-cordialidad.webp`, credit: null },
  B11: { url: `${R2_BUS_PHOTO_BASE}monterrey-b11-79.webp`, credit: null },
  B15: { url: `${R2_BUS_PHOTO_BASE}sodis-b15-la-paz-c53.webp`, credit: null },
  B18: { url: `${R2_BUS_PHOTO_BASE}sobusa-tcherassi-los-cocos-buenavista.webp`, credit: null },
  B18B: { url: `${R2_BUS_PHOTO_BASE}sobusa-caldas-recreo.webp`, credit: null },
  B19: { url: `${R2_BUS_PHOTO_BASE}trasalianco-simon-bolivar-sin-placa.webp`, credit: null },
  B20: { url: `${R2_BUS_PHOTO_BASE}cootrantico-b20-manga-olivos.webp`, credit: null },
  B4: { url: `${R2_BUS_PHOTO_BASE}cootrantico-b4-galapa-centro.webp`, credit: null },
  B5: { url: `${R2_BUS_PHOTO_BASE}cootrantico-b5-olivos-mequejo.webp`, credit: null },
  B6: { url: `${R2_BUS_PHOTO_BASE}cootrantico-b6-nueva-colombia.webp`, credit: null },
  B7: { url: `${R2_BUS_PHOTO_BASE}cootrantico-b7-circunvalar-buenavista-malvinas.webp`, credit: null },
  B8: { url: `${R2_BUS_PHOTO_BASE}monterrey-b8-cuc.webp`, credit: null },
  C11: { url: `${R2_BUS_PHOTO_BASE}sobusa-c11-granabastos-14-15.webp`, credit: null },
  C12: { url: `${R2_BUS_PHOTO_BASE}sobusa-c12-vivero-paraiso.webp`, credit: null },
  C13: { url: `${R2_BUS_PHOTO_BASE}sobusa-k-50-paraiso.webp`, credit: null },
  C14: { url: `${R2_BUS_PHOTO_BASE}sobusa-kra54-uninorte.webp`, credit: null },
  C17: { url: `${R2_BUS_PHOTO_BASE}transmecar-c17-4160.webp`, credit: null },
  C19: { url: `${R2_BUS_PHOTO_BASE}coolitoral-c19-centro-pueblo-placa-amarilla.webp`, credit: null },
  C2: { url: `${R2_BUS_PHOTO_BASE}coochofal-c2.webp`, credit: null },
  C21B: { url: `${R2_BUS_PHOTO_BASE}sodis-c21b-cordialidad-c-universitaria.webp`, credit: null },
  C4: { url: `${R2_BUS_PHOTO_BASE}coochofal-c4-granabastos-c72.webp`, credit: null },
  C6: { url: `${R2_BUS_PHOTO_BASE}cootrab-placa-roja.webp`, credit: null },
  C7B: { url: `${R2_BUS_PHOTO_BASE}cootransco-c7-amarilla.webp`, credit: null },
  C8: { url: `${R2_BUS_PHOTO_BASE}cootransporcar-c8-villa-carolina.webp`, credit: null },
  D11: { url: `${R2_BUS_PHOTO_BASE}transmecar-d11-4153.webp`, credit: null },
  D13: { url: `${R2_BUS_PHOTO_BASE}transoledad-d13-salamanca.webp`, credit: null },
  D17: { url: `${R2_BUS_PHOTO_BASE}trasalianco-ruta-concorde-aeropuerto.webp`, credit: null },
  D5: { url: `${R2_BUS_PHOTO_BASE}cootrasol-hipodromo.webp`, credit: null },
  D6: { url: `${R2_BUS_PHOTO_BASE}la-carolina-calle-30-villa-carolina-alameda-del-rio.webp`, credit: null },
  PT1: { url: `${R2_BUS_PHOTO_BASE}coolitoral-pt1-juan-mina.webp`, credit: null },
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
};
