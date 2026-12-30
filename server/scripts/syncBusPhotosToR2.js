/**
 * ============================================
 * RutaQuilla - Sincronización de Fotos de Buses a Cloudflare R2
 * ============================================
 *
 * Script idempotente para procesar fotos locales de buses (WebP ~640px, q=78),
 * subirlas a Cloudflare R2 bajo `routes/<slug>.webp` con caché inmutable y
 * sincronizar `busPhotoUrl`, `busPhotoScope` y `busPhotoCredit` en MongoDB.
 *
 * Uso (desde raíz del repo o desde server/):
 *   Dry-run (por defecto, seguro: NO sube a R2 ni toca MongoDB):
 *     node server/scripts/syncBusPhotosToR2.js --dry-run
 *     node server/scripts/syncBusPhotosToR2.js --dry-run --include-flagged
 *
 *   Aplicar subida real a R2 + actualizar MongoDB:
 *     node server/scripts/syncBusPhotosToR2.js --apply
 *
 *   Subir solo a R2 y generar catálogo JSON sin conectar a MongoDB:
 *     node server/scripts/syncBusPhotosToR2.js --apply --skip-db
 *
 * Flags disponibles:
 *   --dry-run            Solo audita y muestra reporte (activo por defecto si falta --apply)
 *   --apply              Ejecuta subida real a R2 (y actualización MongoDB salvo --skip-db)
 *   --source <ruta>      Carpeta con las fotos y su `index.json`
 *   --include-flagged    Incluye fotos marcadas con alertas (placas gráficas, © Google, cortesías)
 *   --skip-db            No conecta a MongoDB; solo sube a R2 y genera catálogo JSON
 *   --out <ruta>         Ruta de salida del catálogo JSON (solo en modo --apply)
 *   --force              Re-sube a R2 aunque el objeto ya exista
 */

const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });

let sharp = null;
try {
  sharp = require('sharp');
} catch {
  sharp = null;
}

const Route = require('../models/RouteModel');
const {
  isR2Configured,
  getR2Status,
  uploadObject,
  objectExists,
} = require('../services/r2StorageService');

const DEFAULT_SOURCE_DIR = path.normalize(
  'c:/Users/USER/Documents/Proyecto predeterminado/rutaquilla-datos/conjunto-b/fotos-rutas'
);
const DEFAULT_CURATED_DIR = path.normalize(
  'C:/Users/USER/.gemini/antigravity/brain/39017969-6623-45ab-9332-d01f0155a955/scratch/web-candidates'
);
const DEFAULT_EXACT_ROUTES_DIR = path.normalize(
  'C:/Users/USER/.gemini/antigravity/brain/39017969-6623-45ab-9332-d01f0155a955/scratch/exact-routes'
);
const DEFAULT_SEO_CATALOG_PATH = path.resolve(
  __dirname,
  '../../client/src/data/seoRoutesCatalog.json'
);
const DEFAULT_JSON_OUT_PATH = path.resolve(
  __dirname,
  '../data/busPhotosCatalog.generated.json'
);
const DEFAULT_CLIENT_CATALOG_PATH = path.resolve(
  __dirname,
  '../../client/src/data/busPhotoCatalog.js'
);

const WEBP_MAX_WIDTH = 640;
const WEBP_QUALITY = 78;
const R2_CACHE_CONTROL = 'public, max-age=31536000, immutable';
const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

const WIKIMEDIA_USER_AGENT = 'RutaQuillaMediaSync/1.0 (https://rutaquilla.me)';

/**
 * Fuentes verificadas 2025 de la nueva flota de Transmetro en Wikimedia Commons.
 * Se descargan vía API `imageinfo`, se convierten a WebP (~640px, q=78) y se
 * sirven desde nuestro propio bucket R2 con atribución CC exacta.
 */
const TRANSMETRO_WIKIMEDIA_SOURCES = {
  articulado: {
    key: 'articulado',
    slug: 'transmetro-articulado-2025',
    wikiTitle: 'File:BusArticuladoTransmetroBarranquilla-2025-12-10.jpg',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:BusArticuladoTransmetroBarranquilla-2025-12-10.jpg',
    fallbackArtist: 'Jdvillalobos',
    fallbackLicense: 'CC BY-SA 4.0',
  },
  buseton: {
    key: 'buseton',
    slug: 'transmetro-buseton-2025',
    wikiTitle: 'File:BusetonTransmetroBarranquilla-20251210.jpg',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:BusetonTransmetroBarranquilla-20251210.jpg',
    fallbackArtist: 'Jdvillalobos',
    fallbackLicense: 'CC BY-SA 4.0',
  },
};

/**
 * Catálogo curado de fotos verificadas visualmente (10 operadores urbanos TPC
 * faltantes + 3 operadores intermunicipales = +54 rutas).
 * Se leen desde `--curated-dir` (o se descargan de `sourceUrl` si falta el
 * archivo local) y se convierten a WebP 640px q=78 para Cloudflare R2.
 */
const CURATED_WEB_SOURCES = [
  {
    localFile: 'cooasoatlan_img2727.webp',
    slug: 'cooasoatlan-bus-2026',
    operator: 'Cooasoatlan',
    exactCodes: [],
    isOperatorFallback: true,
    sourceUrl: 'https://www.cooasoatlan.com/wp-content/uploads/2026/08/IMG_2727.webp',
  },
  {
    localFile: 'monterrey_b8.jpg',
    slug: 'monterrey-b8-cuc',
    operator: 'Transportes Monterrey',
    exactCodes: ['B8'],
    isOperatorFallback: true,
    sourceUrl: 'https://lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2021/06/b8.jpg',
  },
  {
    localFile: 'monterrey_b11.jpg',
    slug: 'monterrey-b11-79',
    operator: 'Transportes Monterrey',
    exactCodes: ['B11'],
    isOperatorFallback: false,
    sourceUrl: 'https://lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2024/09/b11.jpg',
  },
  {
    localFile: 'cootransporcar_c8.jpg',
    slug: 'cootransporcar-c8-villa-carolina',
    operator: 'Cootransporcar',
    exactCodes: ['C8'],
    isOperatorFallback: true,
    sourceUrl: 'https://lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2024/08/c8.jpg',
  },
  {
    localFile: 'lolaya_b10-2.jpg',
    slug: 'lolaya-b10-2-cordialidad',
    operator: 'Transportes Lolaya',
    exactCodes: [],
    isOperatorFallback: true,
    sourceUrl: 'https://lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2024/09/b10-2.jpg',
  },
  {
    localFile: 'lolaya_b10.jpg',
    slug: 'lolaya-b10-villa-carolina',
    operator: 'Transportes Lolaya',
    exactCodes: ['B10'],
    isOperatorFallback: false,
    sourceUrl: 'https://lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2024/05/b10.jpg',
  },
  {
    localFile: 'flota_angulo_a7.jpg',
    slug: 'flota-angulo-a7',
    operator: 'Flota Angulo',
    exactCodes: [],
    isOperatorFallback: true,
    sourceUrl: 'https://lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2023/01/a7.jpg',
  },
  {
    localFile: 'flota-roja-nr-1.jpg',
    slug: 'flota-roja-a8-futuro-express',
    operator: 'Flota Roja',
    exactCodes: ['A8'],
    isOperatorFallback: true,
    sourceUrl: 'https://noticiasyreportajes.com/wp-content/uploads/2026/08/photo_2026-08-21_00-33-16.jpg',
  },
  {
    localFile: 'cootransco-c7.jpg',
    slug: 'cootransco-c7-amarilla',
    operator: 'Cootransco',
    exactCodes: ['C7B'],
    isOperatorFallback: true,
    cropBottomRatio: 0.14,
    sourceUrl: 'https://lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2026/03/c7-2.jpg',
  },
  {
    localFile: 'cootransnorte-v40-1.jpg',
    slug: 'cootransnorte-a6-via40',
    operator: 'Cootransnorte',
    exactCodes: ['A6'],
    isOperatorFallback: true,
    sourceUrl: 'https://lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2022/11/a6-2.jpg',
  },
  {
    localFile: 'transoledad-d13.jpg',
    slug: 'transoledad-d13-salamanca',
    operator: 'Transoledad',
    exactCodes: ['D13'],
    isOperatorFallback: true,
    sourceUrl: 'https://lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2023/05/d13-1.jpg',
  },
  {
    localFile: 'embusa-b9.jpg',
    slug: 'embusa-b9-calle17',
    operator: 'Embusa',
    exactCodes: [],
    isOperatorFallback: true,
    sourceUrl: 'https://lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2026/07/b9-2.jpg',
  },
  {
    localFile: 'cootragal-1.6.jpg',
    slug: 'cootragal-bus',
    operator: 'Cootragal',
    exactCodes: [],
    isOperatorFallback: true,
    sourceUrl: 'https://www.cootragal.com/storage/img/portadas/1.6.jpg',
  },
  {
    localFile: 'cootransoriente-kod-maxresdefault.jpg',
    slug: 'cootransoriente-bus',
    operator: 'Cootransoriente',
    exactCodes: [],
    isOperatorFallback: true,
    sourceUrl: 'https://i.ytimg.com/vi/5WUUNEAzcTQ/maxresdefault.jpg',
  },
  {
    localFile: 'cootransa-R16-maxresdefault.jpg',
    slug: 'cootransa-bus',
    operator: 'Cootransa',
    exactCodes: [],
    isOperatorFallback: true,
    sourceUrl: 'https://i.ytimg.com/vi/vpCvxzAA754/maxresdefault.jpg',
  },
];

/**
 * Catálogo de fotos exactas 1:1 verificadas visualmente (#57) para los 5 operadores
 * principales (Alianza Sodis, Sobusa, Coolitoral, Coochofal y Cootrantico).
 * Cada entrada se asigna a MÁXIMO UNA ruta exacta (`scope: 'route'`).
 * Excluidas intencionalmente las 4 con overlay/obstrucción anotadas en #57/#58.
 */
const EXACT_ROUTE_SOURCES = [
  // --- Alianza Sodis (+3) ---
  {
    localFile: 'sodis_transfer_a10b.jpg',
    slug: 'sodis-a10b-circunvalar-k46-c84',
    operator: 'Alianza Sodis',
    exactCodes: ['A10B'],
    sourceUrl: 'https://i0.wp.com/lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2024/11/sodis-transfer.jpg',
  },
  {
    localFile: 'sodis_la_paz_b15.jpg',
    slug: 'sodis-b15-la-paz-c53',
    operator: 'Alianza Sodis',
    exactCodes: ['B15'],
    sourceUrl: 'https://i0.wp.com/lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2023/05/b15-1.jpg',
  },
  {
    localFile: 'sodis_soledad2000_c21b.jpg',
    slug: 'sodis-c21b-cordialidad-c-universitaria',
    operator: 'Alianza Sodis',
    exactCodes: ['C21B'],
    sourceUrl: 'https://i0.wp.com/lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2023/01/c21-2.jpg',
  },

  // --- Sobusa (+4) ---
  {
    localFile: 'sobusa_granabastos_14_15_c11.jpg',
    slug: 'sobusa-c11-granabastos-14-15',
    operator: 'Sobusa',
    exactCodes: ['C11'],
    sourceUrl: 'https://i0.wp.com/lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2023/05/c11-1.jpg',
  },
  {
    localFile: 'sobusa_vivero_paraiso_c12.jpg',
    slug: 'sobusa-c12-vivero-paraiso',
    operator: 'Sobusa',
    exactCodes: ['C12'],
    sourceUrl: 'https://i0.wp.com/lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2023/04/c12-1.jpg',
  },
  {
    localFile: 'sobusa_granabastos_c72_c16.jpg',
    slug: 'sobusa-c16-granabastos-c72-uninorte',
    operator: 'Sobusa',
    exactRouteName: 'Granabastos Calle 72 Uninorte',
    sourceUrl: 'https://i0.wp.com/lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2023/04/c16-1.jpg',
  },
  {
    localFile: 'sobusa_granabastos_c72_mb_c16b.jpg',
    slug: 'sobusa-c16-granabastos-c72-manuela-beltran',
    operator: 'Sobusa',
    exactRouteName: 'Granabastos C-72 Uninorte Manuela Beltrán',
    sourceUrl: 'https://i0.wp.com/lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2023/05/c16-2.jpg',
  },

  // --- Coolitoral (+6) ---
  {
    localFile: 'coolitoral_a1_silencio_univ.jpg',
    slug: 'coolitoral-a1-silencio-univ',
    operator: 'Coolitoral',
    exactCodes: ['A1'],
    sourceUrl: 'https://i0.wp.com/lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2024/03/a1.jpg',
  },
  {
    localFile: 'coolitoral_a3_penita_univ.jpg',
    slug: 'coolitoral-a3-penita-nogales',
    operator: 'Coolitoral',
    exactCodes: ['A3'],
    sourceUrl: 'https://i0.wp.com/lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2025/01/a3.jpg',
  },
  {
    localFile: 'coolitoral_a4_penita_nogales.jpg',
    slug: 'coolitoral-a4-penita-nogales',
    operator: 'Coolitoral',
    exactCodes: ['A4'],
    sourceUrl: 'https://i0.wp.com/lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2024/09/a4.jpg',
  },
  {
    localFile: 'coolitoral_b1_c72_mb.jpg',
    slug: 'coolitoral-b2-manuela-beltran-c72',
    operator: 'Coolitoral',
    exactRouteName: 'Manuela Beltrán - Calle 72',
    sourceUrl: 'https://i0.wp.com/lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2023/05/b1.jpg',
  },
  {
    localFile: 'coolitoral_c19_placa_amarilla.jpg',
    slug: 'coolitoral-c19-centro-pueblo-placa-amarilla',
    operator: 'Coolitoral',
    exactCodes: ['C19'],
    sourceUrl: 'https://i0.wp.com/lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2021/06/c19-1.jpg',
  },
  {
    localFile: 'coolitoral_pt1_juan_mina.jpg',
    slug: 'coolitoral-pt1-juan-mina',
    operator: 'Coolitoral',
    exactCodes: ['PT1'],
    sourceUrl: 'https://i0.wp.com/lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2023/05/pt1-1.jpg',
  },

  // --- Coochofal (+7) ---
  {
    localFile: 'coochofal_c2.jpg',
    slug: 'coochofal-c2',
    operator: 'Coochofal',
    exactCodes: ['C2'],
    sourceUrl: 'https://i0.wp.com/lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2023/05/c2-1.jpg',
  },
  {
    localFile: 'coochofal_k8_carrizal_c2b.jpg',
    slug: 'coochofal-k8-carrizal',
    operator: 'Coochofal',
    exactRouteName: 'K-8 Carrizal',
    sourceUrl: 'https://i0.wp.com/lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2023/05/c2-2.jpg',
  },
  {
    localFile: 'coochofal_c3_granabastos.jpg',
    slug: 'coochofal-c3-granabastos-robles-cedros',
    operator: 'Coochofal',
    exactRouteName: 'Granabastos Robles Cedros',
    sourceUrl: 'https://i0.wp.com/lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2021/06/c3-1.jpg',
  },
  {
    localFile: 'coochofal_c4_la_central.jpg',
    slug: 'coochofal-c4-granabastos-c72',
    operator: 'Coochofal',
    exactCodes: ['C4'],
    sourceUrl: 'https://i0.wp.com/lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2023/01/c4.jpg',
  },
  {
    localFile: 'coochofal_k14_americas.jpg',
    slug: 'coochofal-k14-americas',
    operator: 'Coochofal',
    exactRouteName: 'K-14 Américas',
    sourceUrl: 'https://i0.wp.com/lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2024/09/k-14-1.jpg',
  },
  {
    localFile: 'coochofal_a15_la_central_c84.jpg',
    slug: 'coochofal-a15-la-central-c84',
    operator: 'Coochofal',
    exactCodes: ['A15'],
    sourceUrl: 'https://i0.wp.com/lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2021/06/a15-2.jpg',
  },
  {
    localFile: 'coochofal_a15_soledad2000.jpg',
    slug: 'coochofal-a15b-soledad2000-c84',
    operator: 'Coochofal',
    exactCodes: ['A15B'],
    sourceUrl: 'https://i0.wp.com/lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2021/06/a15-1.jpg',
  },

  // --- Cootrantico (+5) ---
  {
    localFile: 'cootrantico_b7_galapa.jpg',
    slug: 'cootrantico-b4-galapa-centro',
    operator: 'Cootrantico',
    exactCodes: ['B4'],
    sourceUrl: 'https://i0.wp.com/lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2024/09/b7.jpg',
  },
  {
    localFile: 'cootrantico_b4_2_malvinas.jpg',
    slug: 'cootrantico-b7-circunvalar-buenavista-malvinas',
    operator: 'Cootrantico',
    exactCodes: ['B7'],
    sourceUrl: 'https://i0.wp.com/lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2024/10/b4-2.jpg',
  },
  {
    localFile: 'cootrantico_b5_olivos_mequejo.jpg',
    slug: 'cootrantico-b5-olivos-mequejo',
    operator: 'Cootrantico',
    exactCodes: ['B5'],
    sourceUrl: 'https://i0.wp.com/lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2021/06/b5.jpg',
  },
  {
    localFile: 'cootrantico_b6_nueva_colombia.jpg',
    slug: 'cootrantico-b6-nueva-colombia',
    operator: 'Cootrantico',
    exactCodes: ['B6'],
    sourceUrl: 'https://i0.wp.com/lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2021/06/b6.jpg',
  },
  {
    localFile: 'cootrantico_b20_manga_olivos.jpg',
    slug: 'cootrantico-b20-manga-olivos',
    operator: 'Cootrantico',
    exactCodes: ['B20'],
    sourceUrl: 'https://i0.wp.com/lasrutasdebarranquilla.wordpress.com/wp-content/uploads/2023/05/b20-1.jpg',
  },
];

/**
 * Catálogo de fotos exactas 1:1 verificadas visualmente (#66 y #67) con match
 * inequívoco por `_id` / `operador` + `nombre` (+ `exactCode` cuando hay homónimos)
 * y crédito visible exacto en `busPhotoCredit`.
 * Incluye 32 rutas nuevas (23 de #66 + 9 de #67) y el swap exacto de Lolaya B10-2 Viva.
 */
const EXACT_ROUTE_SOURCES_V2 = [
  // --- Lote #66: Coolitoral (5) ---
  {
    routeId: '6b0509529a62a68bdff52439',
    operator: 'Coolitoral',
    exactRouteName: 'Centro Pueblo Calle 72',
    localPath:
      'C:/Users/USER/.gemini/antigravity/brain/39017969-6623-45ab-9332-d01f0155a955/scratch/exact-routes/coolitoral_b2_centro_pueblo.jpg',
    slug: 'coolitoral-b1-centro-pueblo-c72',
    credit: 'Cortesía: Buses de Barranquilla y la Costa (BBC)',
  },
  {
    routeId: '6b0509529a62a68bdff52443',
    operator: 'Coolitoral',
    exactRouteName: 'MANANTIAL UNIVERSIDADES',
    localPath:
      'C:/Users/USER/.gemini/antigravity/brain/39017969-6623-45ab-9332-d01f0155a955/scratch/exact-routes/coolitoral_manantial.jpg',
    slug: 'coolitoral-pt3b-manantial-universidades',
    credit: 'Cortesía: Buses de Barranquilla y la Costa (BBC)',
  },
  {
    routeId: '6b0509529a62a68bdff52440',
    operator: 'Coolitoral',
    exactRouteName: 'Circunvalar Universidades Villa Carolina',
    localPath:
      'C:/Users/USER/.gemini/antigravity/brain/39017969-6623-45ab-9332-d01f0155a955/scratch/exact-routes/coolitoral_villa_carolina.jpg',
    slug: 'coolitoral-pt2-circunvalar-villa-carolina',
    credit: 'Cortesía: Las Rutas de Barranquilla',
  },
  {
    routeId: '6b0509529a62a68bdff52444',
    operator: 'Coolitoral',
    exactRouteName: 'Circular',
    exactCode: 'PT4',
    localPath:
      'c:/Users/USER/Documents/Proyecto predeterminado/rutaquilla-datos/conjunto-b/fotos-rutas/coolitoral-coolitoral-ruta-circular.jpg',
    slug: 'coolitoral-pt4-circular',
    credit: 'Cortesía: Las Rutas de Barranquilla',
  },
  {
    routeId: '6b0509529a62a68bdff5243c',
    operator: 'Coolitoral',
    exactRouteName: 'Makro Circunvalar Buenavista',
    localPath:
      'c:/Users/USER/Documents/Proyecto predeterminado/rutaquilla-datos/conjunto-b/fotos-rutas/coolitoral-coolitoral-ruta-circunvalar-buenavista.png',
    slug: 'coolitoral-b17-makro-circunvalar-buenavista',
    credit: 'Cortesía: Las Rutas de Barranquilla',
  },

  // --- Lote #66: Cootrab (1) ---
  {
    routeId: '6b0509529a62a68bdff52446',
    operator: 'Cootrab',
    exactRouteName: 'Palmas Cocos Placa Azul',
    localPath:
      'c:/Users/USER/Documents/Proyecto predeterminado/rutaquilla-datos/conjunto-b/fotos-rutas/cootrab-cootrab-placa-azul.jpg',
    slug: 'cootrab-c5-palmas-cocos-placa-azul',
    credit: 'Cortesía: Las Rutas de Barranquilla',
  },

  // --- Lote #66: Cootransco (1) ---
  {
    routeId: '6b0509529a62a68bdff5245d',
    operator: 'Cootransco',
    exactRouteName: 'Ruta Verde',
    localPath:
      'c:/Users/USER/Documents/Proyecto predeterminado/rutaquilla-datos/conjunto-b/fotos-rutas/cootransco-cootransco-ruta-verde.jpg',
    slug: 'cootransco-c7a-ruta-verde',
    credit: 'Cortesía: Las Rutas de Barranquilla',
  },

  // --- Lote #66: Cootrasol (2) ---
  {
    routeId: '6b0509539a62a68bdff52480',
    operator: 'Cootrasol',
    exactRouteName: 'Normandía',
    localPath:
      'C:/Users/USER/.gemini/antigravity/brain/39017969-6623-45ab-9332-d01f0155a955/scratch/exact-routes-v2/cootrasol_d4_2_normandia.jpg',
    slug: 'cootrasol-d4-normandia',
    credit: 'Cortesía: Buses de Barranquilla y la Costa (BBC)',
  },
  {
    routeId: '6b0509539a62a68bdff52481',
    operator: 'Cootrasol',
    exactRouteName: 'Villa Angelita',
    localPath:
      'c:/Users/USER/Documents/Proyecto predeterminado/rutaquilla-datos/conjunto-b/fotos-rutas/cootrasol-cootrasol-arboleda-villa-angelita.jpg',
    slug: 'cootrasol-d4-villa-angelita',
    credit: 'Cortesía: Las Rutas de Barranquilla',
  },

  // --- Lote #66: Embusa (1) ---
  {
    routeId: '6b0509539a62a68bdff52483',
    operator: 'Embusa',
    exactRouteName: 'Calle 17 Palmas Andes Las Flores',
    localPath:
      'C:/Users/USER/.gemini/antigravity/brain/39017969-6623-45ab-9332-d01f0155a955/scratch/exact-routes-v2/embusa_b9_las_flores.jpg',
    slug: 'embusa-b9-calle17-palmas-andes-las-flores',
    credit: 'Cortesía: Buses de Barranquilla y la Costa (BBC)',
  },

  // --- Lote #66: Flota Angulo (2) ---
  {
    routeId: '6b0509539a62a68bdff5249d',
    operator: 'Flota Angulo',
    exactRouteName: 'Expreso Porvenir Alameda',
    localPath:
      'c:/Users/USER/Documents/Proyecto predeterminado/rutaquilla-datos/conjunto-b/fotos-rutas/flota-angulo-flota-angulo-miramar-alameda.jpg',
    slug: 'flota-angulo-a7-expreso-porvenir-alameda',
    credit: 'Cortesía: Las Rutas de Barranquilla',
  },
  {
    routeId: '6b0509539a62a68bdff5249c',
    operator: 'Flota Angulo',
    exactRouteName: 'Expreso Porvenir Toboganes Pradera',
    localPath:
      'c:/Users/USER/Documents/Proyecto predeterminado/rutaquilla-datos/conjunto-b/fotos-rutas/flota-angulo-flota-angulo-colinas.jpg',
    slug: 'flota-angulo-a7-expreso-porvenir-toboganes-pradera',
    credit: 'Cortesía: Las Rutas de Barranquilla',
  },

  // --- Lote #66: Transmecar (2) ---
  {
    routeId: '6b0509539a62a68bdff524b0',
    operator: 'Transmecar',
    exactRouteName: 'Caracolí',
    localPath:
      'c:/Users/USER/Documents/Proyecto predeterminado/rutaquilla-datos/conjunto-b/fotos-rutas/Transmecar-D10-4172.webp',
    slug: 'transmecar-d10-caracoli',
    credit: 'Cortesía: Las Rutas de Barranquilla',
  },
  {
    routeId: '6b0509539a62a68bdff524af',
    operator: 'Transmecar',
    exactRouteName: 'La Central - Soledad 2000',
    localPath:
      'c:/Users/USER/Documents/Proyecto predeterminado/rutaquilla-datos/conjunto-b/fotos-rutas/transmecar-transmecar-la-central.jpg',
    slug: 'transmecar-d9-la-central-soledad2000',
    credit: 'Cortesía: Buses de Barranquilla y la Costa (BBC)',
  },

  // --- Lote #66: Transportes Lolaya (3 nuevas + 1 swap exacto B10-2 Viva) ---
  {
    routeId: '6b0509539a62a68bdff524df',
    operator: 'Transportes Lolaya',
    exactRouteName: 'Soledad 2000 - Arboleda - Calle 72 - Zoológico',
    localPath:
      'C:/Users/USER/.gemini/antigravity/brain/39017969-6623-45ab-9332-d01f0155a955/scratch/exact-routes-v2/lolaya_d8_arboleda_c72_zoo.jpg',
    slug: 'lolaya-d8-2-soledad2000-arboleda-c72-zoo',
    credit: 'Cortesía: Las Rutas de Barranquilla',
  },
  {
    routeId: '6b0509539a62a68bdff524de',
    operator: 'Transportes Lolaya',
    exactRouteName: 'Soledad 2000 - Calle 72 - Zoológico',
    localPath:
      'C:/Users/USER/.gemini/antigravity/brain/39017969-6623-45ab-9332-d01f0155a955/scratch/exact-routes-v2/lolaya_d8_2_soledad2000_c72_zoo.jpg',
    slug: 'lolaya-d8-soledad2000-c72-zoo',
    credit: 'Cortesía: El Heraldo',
  },
  {
    routeId: '6b0509539a62a68bdff524dd',
    operator: 'Transportes Lolaya',
    exactRouteName: 'Cordialidad Calle 72 Zoologico',
    localPath:
      'C:/Users/USER/.gemini/antigravity/brain/39017969-6623-45ab-9332-d01f0155a955/scratch/exact-routes-v2/lolaya_b10_2_cordialidad_c72_zoo.jpg',
    slug: 'lolaya-b10-3-cordialidad-c72-zoo',
    credit: 'Cortesía: Las Rutas de Barranquilla',
  },
  {
    routeId: '6b0509539a62a68bdff524dc',
    operator: 'Transportes Lolaya',
    exactRouteName: 'Cordialidad - Calle 72 - Zoológico - Viva Exito',
    localPath:
      'C:/Users/USER/.gemini/antigravity/brain/39017969-6623-45ab-9332-d01f0155a955/scratch/exact-routes-v2/lolaya_b10_4_cordialidad_viva.jpg',
    slug: 'lolaya-b10-2-cordialidad-viva',
    credit: 'Cortesía: Buses de Barranquilla y la Costa (BBC)',
  },

  // --- Lote #66: Transportes Monterrey (2) ---
  {
    routeId: '6b0509539a62a68bdff524e3',
    operator: 'Transportes Monterrey',
    exactRouteName: 'Bosque Aduanilla Cordialidad',
    localPath:
      'C:/Users/USER/.gemini/antigravity/brain/39017969-6623-45ab-9332-d01f0155a955/scratch/exact-routes-v2/monterrey_b12_cordialidad.jpg',
    slug: 'monterrey-b12-cordialidad',
    credit: 'Cortesía: Las Rutas de Barranquilla',
  },
  {
    routeId: '6b0509539a62a68bdff524e2',
    operator: 'Transportes Monterrey',
    exactRouteName: 'Bosque Aduanilla Loma Bosque',
    localPath:
      'C:/Users/USER/.gemini/antigravity/brain/39017969-6623-45ab-9332-d01f0155a955/scratch/exact-routes-v2/monterrey_b12_2_loma_bosque.jpg',
    slug: 'monterrey-b12-loma-bosque',
    credit: 'Cortesía: Las Rutas de Barranquilla',
  },

  // --- Lote #66: Transurbar (2) ---
  {
    routeId: '6b0509539a62a68bdff524e5',
    operator: 'Transurbar',
    exactRouteName: 'María Modelo Circunvalar - Manuela Beltrán',
    localPath:
      'c:/Users/USER/Documents/Proyecto predeterminado/rutaquilla-datos/conjunto-b/fotos-rutas/transurbar-transurbar-maria-modelo-circunvalar.jpg',
    slug: 'transurbar-d16-maria-modelo-circunvalar',
    credit: 'Cortesía: Las Rutas de Barranquilla',
  },
  {
    routeId: '6b0509539a62a68bdff524e6',
    operator: 'Transurbar',
    exactRouteName: 'María Modelo Cordialidad',
    localPath:
      'c:/Users/USER/Documents/Proyecto predeterminado/rutaquilla-datos/conjunto-b/fotos-rutas/transurbar-transurbar-maria-modelo-cordialidad.jpg',
    slug: 'transurbar-d19-maria-modelo-cordialidad',
    credit: 'Cortesía: Las Rutas de Barranquilla',
  },

  // --- Lote #66: Trasalfa (1) ---
  {
    routeId: '6b0509539a62a68bdff524e7',
    operator: 'Trasalfa',
    exactRouteName: 'Pimsa Calle 30 Vía 40',
    localPath:
      'c:/Users/USER/Documents/Proyecto predeterminado/rutaquilla-datos/conjunto-b/fotos-rutas/trasalfa-trasalfa-ruta-pimsa-calle-30.jpg',
    slug: 'trasalfa-d14-pimsa-calle30',
    credit: 'Cortesía: AMBQ / Las Rutas de Barranquilla',
  },

  // --- Lote #66: Trasalianco (1) ---
  {
    routeId: '6b0509539a62a68bdff524ea',
    operator: 'Trasalianco',
    exactRouteName: 'Malambo - Carmen - Bellavista',
    localPath:
      'c:/Users/USER/Documents/Proyecto predeterminado/rutaquilla-datos/conjunto-b/fotos-rutas/trasalianco-trasalianco-ruta-malambo-el-carmen-bellavista.jpg',
    slug: 'trasalianco-d12-malambo-carmen-bellavista',
    credit: 'Cortesía: Las Rutas de Barranquilla',
  },

  // --- Lote #67: Alianza Sodis (4) ---
  {
    routeId: '6b0509529a62a68bdff52423',
    operator: 'Alianza Sodis',
    exactRouteName: 'Ciudad del Puerto - Cordialidad - Ciudadela Universitaria',
    localPath:
      'C:/Users/USER/.gemini/antigravity/brain/39017969-6623-45ab-9332-d01f0155a955/scratch/exact-routes/sodis_ciudad_del_puerto_c21.jpg',
    slug: 'sodis-c21-ciudad-del-puerto',
    credit: null,
  },
  {
    routeId: '6b0509529a62a68bdff52422',
    operator: 'Alianza Sodis',
    exactRouteName: 'Makro Circunvalar Buenavista',
    localPath:
      'C:/Users/USER/.gemini/antigravity/brain/39017969-6623-45ab-9332-d01f0155a955/scratch/exact-routes-v2/off_sodis_0003.webp',
    slug: 'sodis-b17-makro-circunvalar-buenavista',
    credit: 'Cortesía: Alianza Sodis',
  },
  {
    routeId: '6b0509529a62a68bdff5241f',
    operator: 'Alianza Sodis',
    exactRouteName: 'Malvinas - Placa Roja',
    localPath:
      'c:/Users/USER/Documents/Proyecto predeterminado/rutaquilla-datos/conjunto-b/fotos-rutas/sodis-sodis-ruta-malvinas-roja.jpg',
    slug: 'sodis-b14-malvinas-placa-roja',
    credit: null,
  },
  {
    routeId: '6b0509529a62a68bdff52421',
    operator: 'Alianza Sodis',
    exactRouteName: 'Sourdis - Calle 50',
    localPath:
      'c:/Users/USER/Documents/Proyecto predeterminado/rutaquilla-datos/conjunto-b/fotos-rutas/sodis-sodis-ruta-sourdis-villa-san-pablo.jpg',
    slug: 'sodis-b15b-sourdis-calle50',
    credit: null,
  },

  // --- Lote #67: Cooasoatlan (2) ---
  {
    routeId: '6b0509529a62a68bdff52428',
    operator: 'Cooasoatlan',
    exactRouteName: 'Calle 72 Tcherassi',
    localPath:
      'c:/Users/USER/Documents/Proyecto predeterminado/rutaquilla-datos/conjunto-b/fotos-rutas/cooasoatlan-cooasoatlan-calle-72-tcherassi.jpg',
    slug: 'cooasoatlan-c20-calle72-tcherassi',
    credit: 'Cortesía: Buses de Barranquilla y la Costa (BBC)',
  },
  {
    routeId: '6b0509529a62a68bdff52426',
    operator: 'Cooasoatlan',
    exactRouteName: 'Calle 84 Cordialidad',
    localPath:
      'C:/Users/USER/.gemini/antigravity/brain/39017969-6623-45ab-9332-d01f0155a955/scratch/exact-routes-v2/wp_cooasoatlan_c1.jpg',
    slug: 'cooasoatlan-c1-calle84-cordialidad',
    credit: 'Cortesía: Buses de Barranquilla y la Costa (BBC)',
  },

  // --- Lote #67: La Carolina (3) ---
  {
    routeId: '6b0509539a62a68bdff524a2',
    operator: 'La Carolina',
    exactRouteName: 'C-17 Villa Carolina Alameda del Río',
    localPath:
      'C:/Users/USER/.gemini/antigravity/brain/39017969-6623-45ab-9332-d01f0155a955/scratch/exact-routes-v2/wp_carolina_c17_d7.jpg',
    slug: 'la-carolina-d7-c17-villa-carolina-alameda',
    credit: null,
  },
  {
    routeId: '6b0509539a62a68bdff524a3',
    operator: 'La Carolina',
    exactRouteName: 'Express - Las Gaviotas - Calle 76',
    localPath:
      'C:/Users/USER/.gemini/antigravity/brain/39017969-6623-45ab-9332-d01f0155a955/scratch/exact-routes-v2/wp_carolina_express_a16_2.jpg',
    slug: 'la-carolina-express-gaviotas-c76',
    credit: null,
  },
  {
    routeId: '6b0509539a62a68bdff5249f',
    operator: 'La Carolina',
    exactRouteName: 'Miramar - Alameda del Río',
    localPath:
      'C:/Users/USER/.gemini/antigravity/brain/39017969-6623-45ab-9332-d01f0155a955/scratch/exact-routes-v2/carolina_miramar_alameda_1025_clean.jpg',
    slug: 'la-carolina-a16-miramar-alameda',
    credit: 'Cortesía: La Carolina Instagram',
  },
];

const CLIENT_OPERATOR_ALIASES = {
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
 * Archivos marcados con alerta en auditorías visuales (#14, #29, #30, #31):
 * Excluidos por defecto salvo que el usuario pase `--include-flagged`.
 */
const FLAGGED_FILES = {
  // Gráficos de tablilla de destinos (no son fotografías de vehículos)
  'placa-excolcar-juan-acosta.jpg': {
    category: 'graphic_plate',
    reason: 'Gráfico de tablilla de destinos, no fotografía de bus',
  },
  'placa-excolcar-piojo.jpg': {
    category: 'graphic_plate',
    reason: 'Gráfico de tablilla de destinos, no fotografía de bus',
  },
  'placa-excolcar-puerto-colombia.jpg': {
    category: 'graphic_plate',
    reason: 'Gráfico de tablilla de destinos, no fotografía de bus',
  },
  'placa-excolcar-tubara.jpg': {
    category: 'graphic_plate',
    reason: 'Gráfico de tablilla de destinos, no fotografía de bus',
  },

  // Capturas de Google Street View con © Google visible
  'flota-angulo-flota-angulo-colinas.jpg': {
    category: 'google_street_view',
    reason: 'Captura Google Street View (© Google) con placa difuminada',
  },
  'cootrab-cootrab-placa-azul.jpg': {
    category: 'google_street_view',
    reason: 'Captura Google Street View (© Google) con placa difuminada',
  },
  'coochofal-coochofal-k-8-carrizal.jpg': {
    category: 'google_street_view',
    reason: 'Captura Google Street View (© Google) con placa y rostro difuminados',
  },
  'coolitoral-coolitoral-ruta-villa-carolina.jpg': {
    category: 'google_street_view',
    reason: 'Captura Google Street View (© Google) y ruta cruzada con A1',
  },
  'cootransco-cootransco-ruta-verde.jpg': {
    category: 'google_street_view',
    reason: 'Captura Google Street View (© Google) con placa difuminada',
  },
  'cootransporcar-cootransporcar.jpg': {
    category: 'google_street_view',
    reason: 'Captura Google Street View (© Google) con placa difuminada',
  },
  'cootrasol-cootrasol-arboleda-villa-angelita.jpg': {
    category: 'google_street_view',
    reason: 'Captura Google Street View (© Google) con placa difuminada',
  },
  'flota-angulo-flota-angulo-miramar-alameda.jpg': {
    category: 'google_street_view',
    reason: 'Captura Google Street View (© Google) con placa difuminada',
  },
  'la-carolina-la-carolina-calle-17-villa-carolina-alameda-del-rio.jpg': {
    category: 'google_street_view',
    reason: 'Captura Google Street View (© Google) con placa difuminada',
  },
  'la-carolina-la-carolina-ruta-alameda-del-rio-corredor-universitario.jpg': {
    category: 'google_street_view',
    reason: 'Captura Google Street View (© Google) con toma lejana y sujeto difuminado',
  },
  'lucero-san-felipe-lucero-san-felipe-las-terrazas.jpg': {
    category: 'google_street_view',
    reason: 'Captura Google Street View (© Google) con placa difuminada',
  },
  'lucero-san-felipe-lucero-san-felipe-manga-olivos.jpg': {
    category: 'google_street_view',
    reason: 'Captura Google Street View (© Google) con placa difuminada',
  },
  'lucero-san-felipe-lucero-san-felipe-villa-olimpica.jpg': {
    category: 'google_street_view',
    reason: 'Captura Google Street View (© Google) con placa difuminada',
  },
  'sodis-sodis-ruta-ciudad-del-puerto-cordialidad-c-universitaria.jpg': {
    category: 'google_street_view',
    reason: 'Captura Google Street View (© Google) con placa difuminada',
  },
  'sodis-sodis-ruta-la-paz-c-53.jpg': {
    category: 'google_street_view',
    reason: 'Captura Google Street View (© Google) sobre parabrisas',
  },
  'transurbar-transurbar-maria-modelo-circunvalar.jpg': {
    category: 'google_street_view',
    reason: 'Captura Google Street View (© Google) con conductor difuminado',
  },

  // Recortes de Google Street View sin © Google visible (placas/rostros difuminados o baja nitidez)
  'coochofal-coochofal-ruta-c-2.jpg': {
    category: 'google_street_view',
    reason: 'Recorte Google Street View de baja nitidez',
  },
  'trasalianco-trasalianco-ruta-d18-sexta-entrada.png': {
    category: 'google_street_view',
    reason: 'Recorte Google Street View de baja nitidez',
  },
  'coochofal-coochofal-k-14-americas.jpg': {
    category: 'google_street_view',
    reason: 'Recorte Google Street View con placa difuminada',
  },
  'coolitoral-coolitoral-ruta-calle-72-manuela-beltran.jpg': {
    category: 'google_street_view',
    reason: 'Recorte Google Street View con placa difuminada',
  },
  'coolitoral-coolitoral-ruta-circunvalar-buenavista.png': {
    category: 'google_street_view',
    reason: 'Recorte Google Street View con placa difuminada',
  },
  'coolitoral-coolitoral-ruta-villa-san-pablo.jpg': {
    category: 'google_street_view',
    reason: 'Recorte Google Street View con placa y conductor difuminados',
  },
  'lolaya-lolaya-villa-carolina.jpg': {
    category: 'google_street_view',
    reason: 'Recorte Google Street View con placa y rostros difuminados',
  },
  'lucero-san-felipe-lucero-san-felipe-nueva-colombia.jpg': {
    category: 'google_street_view',
    reason: 'Recorte Google Street View con placa difuminada',
  },
  'lucero-san-felipe-lucero-san-felipe-olivos-mequejo.jpg': {
    category: 'google_street_view',
    reason: 'Recorte Google Street View con placas y peatón difuminados',
  },
  'monterrey-monterrey-79.jpg': {
    category: 'google_street_view',
    reason: 'Recorte Google Street View con placa difuminada y baja nitidez',
  },
  'sobusa-sobusa-granabastos-14-15.jpg': {
    category: 'google_street_view',
    reason: 'Recorte Google Street View con placa y conductor difuminados',
  },
  'sobusa-sobusa-granabastos-c-72-uninorte-manuela-beltran.jpg': {
    category: 'google_street_view',
    reason: 'Recorte Google Street View con placa difuminada',
  },
  'sobusa-sobusa-vivero-paraiso-manuela-beltran.jpg': {
    category: 'google_street_view',
    reason: 'Recorte Google Street View con placa y peatón difuminados',
  },
  'sodis-sodis-ruta-circunvalar-buenavista.png': {
    category: 'google_street_view',
    reason: 'Recorte Google Street View con placa difuminada y baja nitidez',
  },
  'sodis-sodis-ruta-malvinas-roja.jpg': {
    category: 'google_street_view',
    reason: 'Recorte Google Street View con placa y conductor difuminados',
  },
  'sodis-sodis-ruta-sourdis-villa-san-pablo.jpg': {
    category: 'google_street_view',
    reason: 'Recorte Google Street View con placa y conductor difuminados',
  },
  'sodis-sodis-ruta-transfer.jpg': {
    category: 'google_street_view',
    reason: 'Recorte Google Street View con conductor difuminado y tablilla distinta a Transfer',
  },
  'Transmecar-D10-4172.webp': {
    category: 'google_street_view',
    reason: 'Recorte Google Street View con placa difuminada y baja nitidez',
  },
  'transoledad-transoledad.jpg': {
    category: 'google_street_view',
    reason: 'Recorte Google Street View con placa difuminada',
  },
  'transurbar-transurbar-maria-modelo-cordialidad.jpg': {
    category: 'google_street_view',
    reason: 'Recorte Google Street View borroso con conductor difuminado',
  },
  'trasalianco-trasalianco-ruta-malambo-el-carmen-bellavista.jpg': {
    category: 'google_street_view',
    reason: 'Recorte Google Street View con texto y conductor difuminados',
  },

  // Créditos superpuestos / letterboxing ("Cortesía: ...")
  'lucero-san-felipe-lucero-san-felipe-galapa.jpg': {
    category: 'overlay_credit',
    reason: 'Barras blancas laterales y crédito superpuesto ("Cortesía: City Caribe Galapa")',
  },
  'embusa-embusa-calle-17-palmas-andes-las-flores.webp': {
    category: 'overlay_credit',
    reason: 'Crédito superpuesto ("Cortesía: Buses de Barranquilla y la Costa BBC")',
  },
  'cooasoatlan-cooasoatlan-calle-72-tcherassi.jpg': {
    category: 'overlay_credit',
    reason: 'Crédito superpuesto ("Cortesía: Buses de Barranquilla y la Costa BBC") y tablilla cruzada',
  },
  'cooasoatlan-cooasoatlan-calle-84-cordialidad.jpg': {
    category: 'overlay_credit',
    reason: 'Crédito superpuesto ("Cortesía: Buses de Barranquilla y la Costa BBC") y tablilla cruzada',
  },
  'coochofal-coochofal-c-4-los-nisperos.jpg': {
    category: 'overlay_credit',
    reason: 'Crédito superpuesto ("CORTESÍA: Q\'RUTA")',
  },
  'coolitoral-coolitoral-ruta-centro-pueblo-carrera-38-calle-72.jpg': {
    category: 'overlay_credit',
    reason: 'Crédito superpuesto ("CORTESÍA: BUSES DE BARRANQUILLA Y LA COSTA BBC")',
  },
  'cootransco-cootransco-ruta-amarilla.jpg': {
    category: 'overlay_credit',
    reason: 'Crédito superpuesto ("Cortesía: Buses de Barranquilla y la Costa")',
  },
  'cootransnorte-cootransnorte-cordialidad.jpg': {
    category: 'overlay_credit',
    reason: 'Crédito superpuesto ("Cortesía: Buses de Barranquilla y la Costa BBC")',
  },
  'cootrasol-cootrasol-arboleda-normandia.jpg': {
    category: 'overlay_credit',
    reason: 'Crédito superpuesto ("Cortesía: Buses de Barranquilla y la Costa BBC") y ruta cruzada con D3',
  },
  'futuro-express-futuro-express.jpg': {
    category: 'overlay_credit',
    reason: 'Crédito superpuesto ("CORTESÍA: BUSES DE BARRANQUILLA Y LA COSTA BBC")',
  },
  'lucero-san-felipe-lucero-san-felipe-galapa-calle-72.jpg': {
    category: 'overlay_credit',
    reason: 'Barras blancas laterales y crédito superpuesto ("Cortesia: City Caribe Galapa")',
  },
  'transmecar-transmecar-la-central.jpg': {
    category: 'overlay_credit',
    reason: 'Crédito superpuesto ("Cortesía: Buses de Barranquilla y la Costa BBC")',
  },
};

/**
 * Correcciones de mapeo cuando el `code` en `index.json` no coincide con la tablilla real
 * verificada en auditoría visual.
 */
const FILE_CODE_OVERRIDES = {
  // #31: la tablilla real dice "LAS TERRAZAS / MEQUEJO / OLIVOS / K-44 C-72" (NO Caribe Verde)
  'lucero-san-felipe-lucero-san-felipe-caribe-verde.jpg': 'Las Terrazas',
};

/**
 * Política estricta 1:1:
 * NO se reutilizan fotos de una ruta como fallback de operador (`scope: 'operator'`)
 * para buses TPC ni intermunicipales, porque la tablilla/placa frontal confunde al pasajero.
 * La única excepción de flota es Transmetro (tablero LED dinámico).
 */
const PREFERRED_OPERATOR_FALLBACK_SLUGS = {};

/**
 * Equivalencias de operadores entre `rutaquilla-datos` y el catálogo de RutaQuilla.
 */
const OPERATOR_EQUIVALENCES = {
  'LUCERO SAN FELIPE': 'Cootrantico',
  'LUCERO-SAN-FELIPE': 'Cootrantico',
  'COOTRANTICO': 'Cootrantico',
  'SODETRANS': 'Alianza Sodis',
  'TRANSDIAZ': 'Alianza Sodis',
  'SODIS': 'Alianza Sodis',
  'ALIANZA SODIS': 'Alianza Sodis',
  'EXCOLCAR': 'Expreso Colombia ( Excolcar )',
  'EXPRESO COLOMBIA': 'Expreso Colombia ( Excolcar )',
  'LOLAYA': 'Transportes Lolaya',
  'TRANSPORTES LOLAYA': 'Transportes Lolaya',
  'MONTERREY': 'Transportes Monterrey',
  'TRANSPORTES MONTERREY': 'Transportes Monterrey',
  'FLOTA-ANGULO': 'Flota Angulo',
  'FLOTA ANGULO': 'Flota Angulo',
  'FLOTA-ROJA': 'Flota Roja',
  'FLOTA ROJA': 'Flota Roja',
  'LA-CAROLINA': 'La Carolina',
  'LA CAROLINA': 'La Carolina',
  'COOASOATLAN': 'Cooasoatlan',
  'COOCHOFAL': 'Coochofal',
  'COOLITORAL': 'Coolitoral',
  'COOTRAB': 'Cootrab',
  'COOTRACOLSUR': 'Cootracolsur',
  'COOTRANSCO': 'Cootransco',
  'COOTRANSNORTE': 'Cootransnorte',
  'COOTRANSPORCAR': 'Cootransporcar',
  'COOTRAGAL': 'Cootragal',
  'COOTRANSORIENTE': 'Cootransoriente',
  'COOTRANSA': 'Cootransa',
  'COOTRASOL': 'Cootrasol',
  'EMBUSA': 'Embusa',
  'SOBUSA': 'Sobusa',
  'TRANSMECAR': 'Transmecar',
  'TRANSOLEDAD': 'Transoledad',
  'TRANSURBAR': 'Transurbar',
  'TRASALFA': 'Trasalfa',
  'TRASALIANCO': 'Trasalianco',
};

function parseArgs(argv) {
  const args = {
    apply: false,
    dryRun: true,
    includeFlagged: false,
    skipDb: false,
    skipClientCatalog: false,
    force: false,
    sourceDir: DEFAULT_SOURCE_DIR,
    curatedDir: DEFAULT_CURATED_DIR,
    exactRoutesDir: DEFAULT_EXACT_ROUTES_DIR,
    outPath: DEFAULT_JSON_OUT_PATH,
    clientCatalogPath: DEFAULT_CLIENT_CATALOG_PATH,
  };

  let explicitDryRun = false;

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--apply') {
      args.apply = true;
    } else if (token === '--dry-run') {
      explicitDryRun = true;
    } else if (token === '--include-flagged') {
      args.includeFlagged = true;
    } else if (token === '--skip-db') {
      args.skipDb = true;
    } else if (token === '--skip-client-catalog') {
      args.skipClientCatalog = true;
    } else if (token === '--force') {
      args.force = true;
    } else if (token === '--source' && argv[i + 1]) {
      args.sourceDir = path.resolve(argv[i + 1]);
      i += 1;
    } else if (token.startsWith('--source=')) {
      args.sourceDir = path.resolve(token.slice('--source='.length));
    } else if (token === '--curated-dir' && argv[i + 1]) {
      args.curatedDir = path.resolve(argv[i + 1]);
      i += 1;
    } else if (token.startsWith('--curated-dir=')) {
      args.curatedDir = path.resolve(token.slice('--curated-dir='.length));
    } else if (token === '--out' && argv[i + 1]) {
      args.outPath = path.resolve(argv[i + 1]);
      i += 1;
    } else if (token.startsWith('--out=')) {
      args.outPath = path.resolve(token.slice('--out='.length));
    } else if (token === '--client-catalog' && argv[i + 1]) {
      args.clientCatalogPath = path.resolve(argv[i + 1]);
      i += 1;
    } else if (token.startsWith('--client-catalog=')) {
      args.clientCatalogPath = path.resolve(token.slice('--client-catalog='.length));
    }
  }

  args.dryRun = explicitDryRun || !args.apply;
  if (args.dryRun) {
    args.apply = false;
  }

  return args;
}

function stripDiacritics(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function normalizeOperator(rawOperator) {
  const cleaned = stripDiacritics(rawOperator)
    .trim()
    .replace(/\s+/g, ' ');
  const upper = cleaned.toUpperCase();
  if (OPERATOR_EQUIVALENCES[upper]) {
    return OPERATOR_EQUIVALENCES[upper];
  }
  return cleaned;
}

function operatorKey(rawOperator) {
  return stripDiacritics(normalizeOperator(rawOperator))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Normaliza códigos AMB del dataset externo hacia códigos cortos de RutaQuilla.
 * Ejemplos:
 *   "A10-4114 A" -> ["A10", "A10A"]
 *   "A10-4114 B" -> ["A10B", "A10"]
 *   "C1-B-4186"  -> ["C1B", "C1"]
 *   "C20-B-4187" -> ["C20B", "C20"]
 *   "C7-4138 A"  -> ["C7A", "C7"]
 *   "C7-4138 B"  -> ["C7B", "C7"]
 *   "B2A-4177"   -> ["B2A", "B2"]
 *   "C17-4160"   -> ["C17"]
 */
function normalizeAmbCodeCandidates(rawCode) {
  const cleaned = stripDiacritics(rawCode)
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ');
  if (!cleaned) return [];

  const candidates = [];
  const add = (val) => {
    const v = String(val || '').trim().toUpperCase();
    if (v && !candidates.includes(v)) candidates.push(v);
  };

  add(cleaned);

  // Patrón "C1-B-4186" o "B11-B-4192" o "B2-B-4118"
  const midVariant = cleaned.match(/^([A-Z]{1,2}\d+)-([A-Z])-\d{4}$/);
  if (midVariant) {
    const [, base, suffix] = midVariant;
    add(`${base}${suffix}`);
    add(`${base}-${suffix}`);
    add(base);
    return candidates;
  }

  // Patrón "A10-4114 A" o "C7-4138 B" o "B18-4175 B"
  const trailVariant = cleaned.match(/^([A-Z]{1,2}\d+[A-Z]?)-\d{4}\s+([A-Z])$/);
  if (trailVariant) {
    const [, base, suffix] = trailVariant;
    if (suffix === 'A') {
      add(base);
      add(`${base}A`);
    } else {
      add(`${base}${suffix}`);
      add(`${base}-${suffix}`);
      add(base);
    }
    return candidates;
  }

  // Patrón "C17-4160" o "B2A-4177" o "PT2-4102"
  const simpleAmb = cleaned.match(/^([A-Z]{1,2}\d+[A-Z]?)-\d{4}$/);
  if (simpleAmb) {
    const [, base] = simpleAmb;
    add(base);
    // Si termina en A (ej. B2A -> B2), también contemplar base numérica
    if (/^[A-Z]{1,2}\d+A$/.test(base)) {
      add(base.slice(0, -1));
    }
    return candidates;
  }

  return candidates;
}

function normalizeRouteCode(rawCode) {
  return stripDiacritics(rawCode)
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
}

function normalizeTextForMatch(rawText) {
  return stripDiacritics(rawText)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function buildPhotoSlug(filename) {
  const base = path.basename(filename, path.extname(filename));
  const rawSlug = stripDiacritics(base)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  // Compactar prefijos duplicados frecuentes (ej. "sobusa-sobusa-k-50" -> "sobusa-k-50")
  const tokens = rawSlug.split('-').filter(Boolean);
  for (let len = Math.min(3, Math.floor(tokens.length / 2)); len >= 1; len -= 1) {
    const first = tokens.slice(0, len).join('-');
    const second = tokens.slice(len, len * 2).join('-');
    if (first === second) {
      return [...tokens.slice(0, len), ...tokens.slice(len * 2)].join('-');
    }
  }
  return rawSlug;
}

function mimeFromExt(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  return 'image/jpeg';
}

function formatKB(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function formatMB(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function processImageFromBuffer(originalBuffer, fallbackExt = 'jpg', options = {}) {
  if (!sharp) {
    return {
      buffer: originalBuffer,
      contentType: mimeFromExt(`file.${fallbackExt}`),
      ext: fallbackExt,
      originalBytes: originalBuffer.length,
      outputBytes: originalBuffer.length,
      converted: false,
    };
  }

  let workingBuffer = originalBuffer;
  if (options.cropBottomRatio && options.cropBottomRatio > 0 && options.cropBottomRatio < 0.5) {
    const rotated = await sharp(originalBuffer)
      .rotate()
      .toBuffer({ resolveWithObject: true });
    const cropHeight = Math.max(
      1,
      Math.round(rotated.info.height * (1 - options.cropBottomRatio))
    );
    workingBuffer = await sharp(rotated.data)
      .extract({
        left: 0,
        top: 0,
        width: rotated.info.width,
        height: cropHeight,
      })
      .toBuffer();
  }

  const outputBuffer = await sharp(workingBuffer)
    .rotate()
    .resize({ width: WEBP_MAX_WIDTH, withoutEnlargement: true })
    .webp({ quality: WEBP_QUALITY })
    .toBuffer();

  return {
    buffer: outputBuffer,
    contentType: 'image/webp',
    ext: 'webp',
    originalBytes: originalBuffer.length,
    outputBytes: outputBuffer.length,
    converted: true,
  };
}

async function processImageBuffer(filePath, options = {}) {
  const originalBuffer = fs.readFileSync(filePath);
  const fallbackExt = path.extname(filePath).toLowerCase().replace('.', '') || 'jpg';
  return processImageFromBuffer(originalBuffer, fallbackExt, options);
}

async function loadCuratedWebAssets(curatedDir, sourceList = CURATED_WEB_SOURCES) {
  const assets = [];
  for (const spec of sourceList) {
    const localPath = spec.localPath
      ? path.normalize(spec.localPath)
      : path.join(curatedDir, spec.localFile);
    const localFile = spec.localFile || path.basename(localPath);
    let rawBuffer = null;
    let sourceOrigin = 'local';

    if (fs.existsSync(localPath)) {
      rawBuffer = fs.readFileSync(localPath);
    } else if (spec.sourceUrl) {
      const res = await fetch(spec.sourceUrl, {
        headers: { 'User-Agent': WIKIMEDIA_USER_AGENT },
      });
      if (!res.ok) {
        throw new Error(
          `No existe ${localPath} y falló descarga de respaldo (${res.status}): ${spec.sourceUrl}`
        );
      }
      rawBuffer = Buffer.from(await res.arrayBuffer());
      sourceOrigin = 'remote';
    } else {
      throw new Error(`No existe archivo curado: ${localPath}`);
    }

    const fallbackExt = path.extname(localFile).toLowerCase().replace('.', '') || 'jpg';
    const processed = await processImageFromBuffer(rawBuffer, fallbackExt, {
      cropBottomRatio: spec.cropBottomRatio || 0,
    });

    assets.push({
      ...spec,
      localFile,
      localPath,
      sourceOrigin,
      fileName: `${spec.slug}.${processed.ext}`,
      r2Key: `routes/${spec.slug}.${processed.ext}`,
      usageCountInIndex: 1,
      flagInfo: null,
      included: true,
      processed,
    });
  }
  return assets;
}

function stripHtmlTags(value) {
  return String(value || '')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchTransmetroWikimediaAssets() {
  const entries = Object.values(TRANSMETRO_WIKIMEDIA_SOURCES);
  const titlesParam = entries.map((e) => e.wikiTitle).join('|');
  const apiUrl =
    'https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata|size|mime&titles=' +
    encodeURIComponent(titlesParam);

  const res = await fetch(apiUrl, {
    headers: { 'User-Agent': WIKIMEDIA_USER_AGENT },
  });
  if (!res.ok) {
    throw new Error(`Error consultando Wikimedia Commons API (${res.status})`);
  }

  const data = await res.json();
  const pages = Object.values(data?.query?.pages || {});
  const byNormalizedTitle = new Map();
  for (const page of pages) {
    const key = String(page.title || '').replace(/_/g, ' ').toLowerCase();
    byNormalizedTitle.set(key, page);
  }

  const result = {};
  for (const src of entries) {
    const lookupKey = src.wikiTitle.replace(/_/g, ' ').toLowerCase();
    const page = byNormalizedTitle.get(lookupKey);
    const info = page?.imageinfo?.[0];
    if (!info?.url) {
      throw new Error(`No se encontró imageinfo para ${src.wikiTitle} en Wikimedia Commons`);
    }

    const meta = info.extmetadata || {};
    const artist = stripHtmlTags(meta.Artist?.value) || src.fallbackArtist;
    const license = stripHtmlTags(meta.LicenseShortName?.value) || src.fallbackLicense;
    const credit = `${artist} · Wikimedia Commons (2025) · ${license}`;

    const imgRes = await fetch(info.url, {
      headers: { 'User-Agent': WIKIMEDIA_USER_AGENT },
    });
    if (!imgRes.ok) {
      throw new Error(`Error descargando ${src.wikiTitle} desde Wikimedia (${imgRes.status})`);
    }
    const rawBuffer = Buffer.from(await imgRes.arrayBuffer());
    const processed = await processImageFromBuffer(rawBuffer, 'jpg');

    result[src.key] = {
      key: src.key,
      slug: src.slug,
      fileName: `${src.slug}.${processed.ext}`,
      r2Key: `routes/${src.slug}.${processed.ext}`,
      wikiTitle: src.wikiTitle,
      sourceUrl: info.url,
      credit,
      creditUrl: src.creditUrl,
      artist,
      license,
      processed,
    };
  }

  return result;
}

function isTransmetroRoute(route) {
  const sistema = String(route.sistema || route.s || '').trim().toLowerCase();
  const opK = operatorKey(route.operador || route.o || '');
  return sistema === 'masivo' || opK === 'transmetro';
}

function isTransmetroTrunkCode(codigo) {
  const norm = normalizeRouteCode(codigo);
  return /^(R|S|B)\d/.test(norm);
}

function loadSourceInventory(sourceDir, includeFlagged) {
  if (!fs.existsSync(sourceDir)) {
    throw new Error(`No existe la carpeta origen: ${sourceDir}`);
  }

  const indexPath = path.join(sourceDir, 'index.json');
  if (!fs.existsSync(indexPath)) {
    throw new Error(`No se encontró index.json en: ${sourceDir}`);
  }

  const indexEntries = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
  const diskFiles = fs
    .readdirSync(sourceDir)
    .filter((name) => IMAGE_EXTENSIONS.has(path.extname(name).toLowerCase()))
    .sort((a, b) => a.localeCompare(b));

  const fileUsageCount = new Map();
  for (const entry of indexEntries) {
    const fileName = path.basename(entry.localFile || entry.photoUrl || '');
    if (!fileName) continue;
    fileUsageCount.set(fileName, (fileUsageCount.get(fileName) || 0) + 1);
  }

  const files = diskFiles.map((fileName) => {
    const fullPath = path.join(sourceDir, fileName);
    const stat = fs.statSync(fullPath);
    const flagInfo = FLAGGED_FILES[fileName] || null;
    const included = includeFlagged || !flagInfo;
    const slug = buildPhotoSlug(fileName);
    return {
      fileName,
      fullPath,
      originalBytes: stat.size,
      slug,
      r2Key: `routes/${slug}.${sharp ? 'webp' : (path.extname(fileName).slice(1).toLowerCase() || 'jpg')}`,
      flagInfo,
      included,
      usageCountInIndex: fileUsageCount.get(fileName) || 0,
    };
  });

  const fileMap = new Map(files.map((f) => [f.fileName, f]));
  return { indexEntries, files, fileMap };
}

/**
 * Construye tablas de búsqueda desde `index.json` filtrando por archivos incluidos.
 */
function buildMappingIndex(indexEntries, fileMap, curatedAssets = []) {
  const byRouteId = new Map(); // routeId -> entry+file
  const byOperatorAndCode = new Map(); // `${opKey}|${code}` -> entry+file
  const byOperatorAndExactNameCode = new Map(); // `${opKey}|${normName}|${normCode}` -> entry+file
  const byOperatorAndExactName = new Map(); // `${opKey}|${normName}` -> entry+file
  const byOperatorEntries = new Map(); // opKey -> Array<{ entry, file, normalizedCode, candidates }>
  const operatorCleanFallback = new Map(); // opKey -> file (preferencia: explícita o más usada/limpia)

  const preferredFallbackByOpKey = new Map();
  for (const [rawOp, slug] of Object.entries(PREFERRED_OPERATOR_FALLBACK_SLUGS)) {
    preferredFallbackByOpKey.set(operatorKey(rawOp), slug);
  }

  for (const entry of indexEntries) {
    const fileName = path.basename(entry.localFile || entry.photoUrl || '');
    const file = fileMap.get(fileName);
    if (!file || !file.included) continue;

    const opCanonical = normalizeOperator(entry.operator);
    const opK = operatorKey(opCanonical);
    const effectiveCode = FILE_CODE_OVERRIDES[fileName] ?? (entry.code || '');
    const candidates = normalizeAmbCodeCandidates(effectiveCode);

    const record = {
      entry,
      file,
      operator: opCanonical,
      operatorKey: opK,
      rawCode: effectiveCode,
      candidates,
    };

    if (!byOperatorEntries.has(opK)) {
      byOperatorEntries.set(opK, []);
    }
    byOperatorEntries.get(opK).push(record);

    for (const cand of candidates) {
      const key = `${opK}|${cand}`;
      if (!byOperatorAndCode.has(key)) {
        byOperatorAndCode.set(key, record);
      }
    }

    // Elegir foto de referencia por operador (priorizando fallback limpio explícito)
    const preferredSlug = preferredFallbackByOpKey.get(opK);
    const currentFallback = operatorCleanFallback.get(opK);
    const isGraphic = file.flagInfo?.category === 'graphic_plate';
    if (preferredSlug && file.slug === preferredSlug) {
      operatorCleanFallback.set(opK, file);
    } else if (preferredSlug && currentFallback?.slug === preferredSlug) {
      // Mantener el fallback limpio preferido ya seleccionado
    } else if (!currentFallback) {
      if (!isGraphic) operatorCleanFallback.set(opK, file);
    } else {
      const currentIsFlagged = Boolean(currentFallback.flagInfo);
      const nextIsFlagged = Boolean(file.flagInfo);
      if (currentIsFlagged && !nextIsFlagged) {
        operatorCleanFallback.set(opK, file);
      } else if (
        currentIsFlagged === nextIsFlagged &&
        !isGraphic &&
        file.usageCountInIndex > currentFallback.usageCountInIndex
      ) {
        operatorCleanFallback.set(opK, file);
      }
    }
  }

  // Integrar catálogo curado y fotos exactas 1:1 (sin fallback por operador)
  for (const asset of curatedAssets) {
    const opCanonical = normalizeOperator(asset.operator);
    const opK = operatorKey(opCanonical);
    const exactCodes = Array.isArray(asset.exactCodes) ? asset.exactCodes : [];
    const normalizedCodes = exactCodes.map((c) => normalizeRouteCode(c)).filter(Boolean);
    const normExactName = asset.exactRouteName
      ? normalizeTextForMatch(asset.exactRouteName)
      : '';
    const normExactCode = asset.exactCode ? normalizeRouteCode(asset.exactCode) : '';
    const routeId = asset.routeId ? String(asset.routeId).trim() : '';

    if (normalizedCodes.length === 0 && !normExactName && !routeId) continue;

    const record = {
      entry: {
        operator: opCanonical,
        code: normExactCode || normalizedCodes[0] || '',
        localFile: asset.localFile,
      },
      file: asset,
      operator: opCanonical,
      operatorKey: opK,
      rawCode: normExactCode || normalizedCodes[0] || '',
      candidates: normalizedCodes,
    };

    if (routeId) {
      byRouteId.set(routeId, record);
    }

    if (normExactName && normExactCode) {
      byOperatorAndExactNameCode.set(`${opK}|${normExactName}|${normExactCode}`, record);
      continue;
    }

    if (normExactName) {
      byOperatorAndExactName.set(`${opK}|${normExactName}`, record);
      continue;
    }

    if (routeId && normalizedCodes.length === 0) {
      continue;
    }

    if (!byOperatorEntries.has(opK)) {
      byOperatorEntries.set(opK, []);
    }
    byOperatorEntries.get(opK).push(record);

    for (const code of normalizedCodes) {
      byOperatorAndCode.set(`${opK}|${code}`, record);
    }
  }

  // Fallback por operador desactivado para TPC e intermunicipales (solo Transmetro usa foto de flota)
  operatorCleanFallback.clear();

  return {
    byRouteId,
    byOperatorAndCode,
    byOperatorAndExactNameCode,
    byOperatorAndExactName,
    byOperatorEntries,
    operatorCleanFallback,
  };
}

/**
 * Resuelve la foto para una ruta (compatible con documentos de MongoDB y con `seoRoutesCatalog.json`).
 * Regla estricta 1:1: solo asigna foto a Transmetro (flota LED) o a rutas TPC/intermunicipales
 * con coincidencia exacta única (`scope: 'route'`). Nunca reutiliza fotos compartidas ni fallback por operador.
 */
function resolvePhotoForRoute(route, mappingIndex, publicBaseUrl, transmetroAssets) {
  const nombre = route.nombre || route.n || '';
  const codigo = route.codigo || route.c || '';
  const operador = route.operador || route.o || '';
  const opK = operatorKey(operador);
  const normCode = normalizeRouteCode(codigo);
  const normName = normalizeTextForMatch(nombre);

  // 0. Transmetro (flota 2025 desde Wikimedia Commons servida en nuestro R2 — única excepción de flota)
  if (transmetroAssets && isTransmetroRoute(route)) {
    const isTrunk = isTransmetroTrunkCode(codigo);
    const asset = isTrunk ? transmetroAssets.articulado : transmetroAssets.buseton;
    return {
      file: asset,
      busPhotoUrl: `${publicBaseUrl}/${asset.r2Key}`,
      busPhotoScope: 'operator',
      busPhotoCredit: asset.credit,
      creditUrl: asset.creditUrl,
      matchType: isTrunk ? 'transmetro_articulado_2025' : 'transmetro_buseton_2025',
    };
  }

  // 0.25 Match exacto 1:1 por _id de MongoDB (máxima precisión, cero ambigüedad)
  if (route._id && mappingIndex.byRouteId) {
    const exactById = mappingIndex.byRouteId.get(String(route._id));
    if (exactById && exactById.file.usageCountInIndex <= 1) {
      return {
        file: exactById.file,
        busPhotoUrl: `${publicBaseUrl}/${exactById.file.r2Key}`,
        busPhotoScope: 'route',
        busPhotoCredit: exactById.file.credit || null,
        matchType: 'exact_route_id',
      };
    }
  }

  // 0.4 Match exacto 1:1 por operador + nombre exacto + código (desambigua homónimos en dry-run)
  if (normName && normCode && mappingIndex.byOperatorAndExactNameCode) {
    const exactByNameCode = mappingIndex.byOperatorAndExactNameCode.get(
      `${opK}|${normName}|${normCode}`
    );
    if (exactByNameCode && exactByNameCode.file.usageCountInIndex <= 1) {
      return {
        file: exactByNameCode.file,
        busPhotoUrl: `${publicBaseUrl}/${exactByNameCode.file.r2Key}`,
        busPhotoScope: 'route',
        busPhotoCredit: exactByNameCode.file.credit || null,
        matchType: 'exact_route_name_code',
      };
    }
  }

  // 0.5 Match exacto 1:1 por operador + nombre exacto de ruta (desambigua códigos repetidos o rutas sin código)
  if (normName && mappingIndex.byOperatorAndExactName) {
    const exactByName = mappingIndex.byOperatorAndExactName.get(`${opK}|${normName}`);
    if (exactByName && exactByName.file.usageCountInIndex <= 1) {
      return {
        file: exactByName.file,
        busPhotoUrl: `${publicBaseUrl}/${exactByName.file.r2Key}`,
        busPhotoScope: 'route',
        busPhotoCredit: exactByName.file.credit || null,
        matchType: 'exact_route_name',
      };
    }
  }

  // 1. Match exacto 1:1 por operador + código normalizado (rechaza fotos compartidas entre rutas)
  if (normCode) {
    const exact = mappingIndex.byOperatorAndCode.get(`${opK}|${normCode}`);
    if (exact && exact.file.usageCountInIndex <= 1) {
      return {
        file: exact.file,
        busPhotoUrl: `${publicBaseUrl}/${exact.file.r2Key}`,
        busPhotoScope: 'route',
        busPhotoCredit: exact.file.credit || null,
        matchType: 'code_exact',
      };
    }
  }

  // 2. Match exacto 1:1 por nombre/código descriptivo en entradas del mismo operador
  const opEntries = mappingIndex.byOperatorEntries.get(opK) || [];
  for (const rec of opEntries) {
    if (rec.file.usageCountInIndex > 1) continue;
    const recCodeText = normalizeTextForMatch(rec.rawCode);
    if (!recCodeText) continue;

    if (
      normName === recCodeText ||
      normName.includes(recCodeText) ||
      (recCodeText.length >= 4 && normName.includes(recCodeText))
    ) {
      return {
        file: rec.file,
        busPhotoUrl: `${publicBaseUrl}/${rec.file.r2Key}`,
        busPhotoScope: 'route',
        busPhotoCredit: rec.file.credit || null,
        matchType: 'name_exact',
      };
    }
  }

  // 3. Caso especial Alianza Sodis "RUTA TRANSFER" (solo si el archivo no está excluido)
  if (opK === operatorKey('Alianza Sodis') && normName.includes('transfer')) {
    const transferRec = opEntries.find(
      (r) =>
        r.file.usageCountInIndex <= 1 &&
        r.file.fileName.toLowerCase().includes('transfer')
    );
    if (transferRec) {
      return {
        file: transferRec.file,
        busPhotoUrl: `${publicBaseUrl}/${transferRec.file.r2Key}`,
        busPhotoScope: 'route',
        busPhotoCredit: transferRec.file.credit || null,
        matchType: 'name_exact',
      };
    }
  }

  // 4. Sin fallback por operador para TPC/intermunicipales: devolver null para mostrar librea cromática
  return null;
}

function getEffectivePublicBaseUrl() {
  const raw = String(process.env.R2_PUBLIC_URL || '').trim().replace(/\/+$/, '');
  return raw || 'https://media.rutaquilla.me';
}

function normalizeClientOperatorKey(rawOperator) {
  return stripDiacritics(normalizeOperator(rawOperator))
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function normalizeClientRouteCodeKey(rawCode) {
  return stripDiacritics(rawCode)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

function jsString(val) {
  return `'${String(val).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
}

function jsKey(key) {
  return /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(key) ? key : jsString(key);
}

/**
 * Genera el contenido de `client/src/data/busPhotoCatalog.js` asegurando que
 * cada URL/slug exista realmente en R2 y respete las firmas de `busPhotoResolver.js`.
 */
function generateClientCatalogSource({
  publicBaseUrl,
  resolvedAssignments,
  targetRoutes = [],
  transmetroAssets,
}) {
  const baseWithSlash = `${publicBaseUrl}/routes/`;
  const stripBase = (r2Key) => String(r2Key || '').replace(/^routes\//, '');

  // Contar cuántas rutas totales (con o sin foto) comparten cada código normalizado
  // para evitar que una ruta sin foto herede por código la foto de otra ruta distinta.
  const totalRoutesByCode = new Map();
  for (const r of targetRoutes) {
    const codeKey = normalizeClientRouteCodeKey(r.codigo || r.c || '');
    if (!codeKey) continue;
    totalRoutesByCode.set(codeKey, (totalRoutesByCode.get(codeKey) || 0) + 1);
  }

  // 1. ROUTE_PHOTO_CATALOG: solo códigos normalizados sin ambigüedad entre operadores ni variantes
  const byCode = new Map();
  for (const item of resolvedAssignments) {
    const codeKey = normalizeClientRouteCodeKey(item.codigo);
    if (!codeKey) continue;
    if (!byCode.has(codeKey)) byCode.set(codeKey, []);
    byCode.get(codeKey).push(item);
  }

  const routeCatalogEntries = [];
  for (const [codeKey, items] of [...byCode.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const uniqueKeys = new Set(items.map((i) => i.r2Key));
    if (uniqueKeys.size !== 1) continue; // evitar colisiones entre operadores distintos

    const sample = items[0];
    const isTransmetroArticulado = sample.matchType === 'transmetro_articulado_2025';
    const isSpecificMatch =
      sample.busPhotoScope === 'route' || isTransmetroArticulado;

    if (!isSpecificMatch) continue;

    // Para rutas TPC/intermunicipales, solo emitir si el código es globalmente único (1 sola ruta)
    if (sample.busPhotoScope === 'route' && (totalRoutesByCode.get(codeKey) || 0) > 1) {
      continue;
    }

    routeCatalogEntries.push({
      codeKey,
      filePart: stripBase(sample.r2Key),
      scope: sample.busPhotoScope,
      credit: sample.busPhotoCredit || null,
      creditUrl: sample.creditUrl || null,
      isTransmetroArticulado,
    });
  }

  // 2. OPERATOR_PHOTO_CATALOG: ÚNICAMENTE Transmetro (flota LED sin tablilla fija).
  // Los operadores TPC e intermunicipales NO usan fallback de operador.
  const operatorEntries = new Map();

  const lines = [];
  lines.push('/**');
  lines.push(' * ============================================');
  lines.push(' * RutaQuilla - Catálogo de Fotos de Buses (R2)');
  lines.push(' * ============================================');
  lines.push(' *');
  lines.push(' * Generado y sincronizado por `server/scripts/syncBusPhotosToR2.js`.');
  lines.push(' * Todas las URLs apuntan a archivos WebP reales en Cloudflare R2');
  lines.push(` * (\`${baseWithSlash}\`), cumpliendo la política CSP de Helmet.`);
  lines.push(' *');
  lines.push(' * Si falla la red, BusPhotoThumb y BusPhotoLightbox hacen fallback');
  lines.push(' * silencioso e inmediato a la librea cromática oficial de `operatorBrand.js`.');
  lines.push(' */');
  lines.push('');
  lines.push(`export const R2_BUS_PHOTO_BASE = ${jsString(baseWithSlash)};`);
  lines.push('');
  lines.push('/**');
  lines.push(' * Fuentes verificadas 2025 de Transmetro en Wikimedia Commons');
  lines.push(' * (servidas desde nuestro R2 en WebP con atribución CC exacta).');
  lines.push(' */');
  lines.push('export const TRANSMETRO_COMMONS_META = {');
  for (const kind of ['articulado', 'buseton']) {
    const asset = transmetroAssets[kind];
    lines.push(`  ${kind}: {`);
    lines.push(`    url: \`\${R2_BUS_PHOTO_BASE}${stripBase(asset.r2Key)}\`,`);
    lines.push(`    credit: ${jsString(asset.credit)},`);
    lines.push(`    creditUrl: ${jsString(asset.creditUrl)},`);
    lines.push('  },');
  }
  lines.push('};');
  lines.push('');
  lines.push('/**');
  lines.push(' * Equivalencias de nombres históricos o abreviados de operadores hacia');
  lines.push(' * la llave normalizada usada en `operatorBrand.js`.');
  lines.push(' */');
  lines.push('export const OPERATOR_PHOTO_ALIASES = {');
  for (const [alias, target] of Object.entries(CLIENT_OPERATOR_ALIASES)) {
    lines.push(`  ${jsKey(alias)}: ${jsString(target)},`);
  }
  lines.push('};');
  lines.push('');
  lines.push('/**');
  lines.push(' * Mapeo por código normalizado de ruta (sin colisiones entre operadores).');
  lines.push(' * Las claves se comparan en mayúsculas sin espacios ni guiones (ej. "C14", "A10").');
  lines.push(' */');
  lines.push('export const ROUTE_PHOTO_CATALOG = {');
  for (const entry of routeCatalogEntries) {
    if (entry.isTransmetroArticulado) {
      lines.push(`  ${jsKey(entry.codeKey)}: {`);
      lines.push('    url: TRANSMETRO_COMMONS_META.articulado.url,');
      lines.push('    credit: TRANSMETRO_COMMONS_META.articulado.credit,');
      lines.push('    creditUrl: TRANSMETRO_COMMONS_META.articulado.creditUrl,');
      lines.push("    scope: 'operator',");
      lines.push('  },');
    } else if (entry.scope === 'operator') {
      const creditExpr = entry.credit ? jsString(entry.credit) : 'null';
      lines.push(
        `  ${jsKey(entry.codeKey)}: { url: \`\${R2_BUS_PHOTO_BASE}${entry.filePart}\`, credit: ${creditExpr}, scope: 'operator' },`
      );
    } else {
      const creditExpr = entry.credit ? jsString(entry.credit) : 'null';
      lines.push(
        `  ${jsKey(entry.codeKey)}: { url: \`\${R2_BUS_PHOTO_BASE}${entry.filePart}\`, credit: ${creditExpr} },`
      );
    }
  }
  lines.push('};');
  lines.push('');
  lines.push('/**');
  lines.push(' * Mapeo de referencia por operador normalizado (foto limpia real en R2).');
  lines.push(' */');
  lines.push('export const OPERATOR_PHOTO_CATALOG = {');
  lines.push('  transmetro: {');
  lines.push('    url: TRANSMETRO_COMMONS_META.articulado.url,');
  lines.push('    credit: TRANSMETRO_COMMONS_META.articulado.credit,');
  lines.push('    creditUrl: TRANSMETRO_COMMONS_META.articulado.creditUrl,');
  lines.push('  },');
  for (const [opKey, filePart] of [...operatorEntries.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    lines.push(
      `  ${jsKey(opKey)}: { url: \`\${R2_BUS_PHOTO_BASE}${filePart}\`, credit: null },`
    );
  }
  lines.push('};');
  lines.push('');

  return lines.join('\n');
}

async function run() {
  const args = parseArgs(process.argv.slice(2));
  const r2Status = getR2Status();
  const publicBaseUrl = getEffectivePublicBaseUrl();

  console.log('============================================================');
  console.log(' RutaQuilla - Sync de Fotos de Buses a Cloudflare R2');
  console.log('============================================================');
  console.log(`Modo:              ${args.dryRun ? 'DRY-RUN (solo lectura, sin R2 ni MongoDB)' : 'APPLY (ejecución real)'}`);
  console.log(`Fuente:            ${args.sourceDir}`);
  console.log(`Include flagged:   ${args.includeFlagged ? 'SÍ (incluye alertas)' : 'NO (excluye placas gráficas, © Google y cortesías)'}`);
  console.log(`Skip DB:           ${args.skipDb ? 'SÍ' : 'NO'}`);
  console.log(`Sync client cat.:  ${args.skipClientCatalog ? 'NO' : 'SÍ (en --apply)'}`);
  console.log(`Sharp disponible:  ${sharp ? 'SÍ (WebP ' + WEBP_MAX_WIDTH + 'px, q=' + WEBP_QUALITY + ')' : 'NO (fallback sin conversión WebP)'}`);
  console.log(`R2 configurado:    ${r2Status.configured ? `SÍ (bucket=${r2Status.bucket})` : 'NO (usando URL base estimada: ' + publicBaseUrl + ')'}`);
  console.log('');

  if (args.apply && !isR2Configured()) {
    console.error('❌ Para usar --apply debes configurar R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME y R2_PUBLIC_URL.');
    process.exit(1);
  }

  const { indexEntries, files, fileMap } = loadSourceInventory(
    args.sourceDir,
    args.includeFlagged
  );

  const includedFiles = files.filter((f) => f.included);
  const excludedFiles = files.filter((f) => !f.included);

  // Descargar y convertir las 2 fotos verificadas 2025 de Transmetro desde Wikimedia Commons
  const transmetroAssets = await fetchTransmetroWikimediaAssets();
  const transmetroAssetList = Object.values(transmetroAssets);

  // Cargar y convertir fotos curadas + fotos exactas 1:1 verificadas (#57, #66, #67)
  const curatedAssets = [
    ...(await loadCuratedWebAssets(args.curatedDir, CURATED_WEB_SOURCES)),
    ...(await loadCuratedWebAssets(args.exactRoutesDir, EXACT_ROUTE_SOURCES)),
    ...(await loadCuratedWebAssets(args.exactRoutesDir, EXACT_ROUTE_SOURCES_V2)),
  ];

  // Procesar imágenes locales en memoria para conocer tamaños exactos (y preparar buffers en --apply)
  let totalOriginalIncluded = 0;
  let totalOutputIncluded = 0;
  let totalOriginalExcluded = 0;

  for (const f of excludedFiles) {
    totalOriginalExcluded += f.originalBytes;
  }

  const processedByFileName = new Map();
  for (const f of includedFiles) {
    const processed = await processImageBuffer(f.fullPath);
    processedByFileName.set(f.fileName, processed);
    totalOriginalIncluded += processed.originalBytes;
    totalOutputIncluded += processed.outputBytes;
  }

  let totalTransmetroOriginal = 0;
  let totalTransmetroOutput = 0;
  for (const tm of transmetroAssetList) {
    totalTransmetroOriginal += tm.processed.originalBytes;
    totalTransmetroOutput += tm.processed.outputBytes;
  }

  let totalCuratedOriginal = 0;
  let totalCuratedOutput = 0;
  for (const cur of curatedAssets) {
    totalCuratedOriginal += cur.processed.originalBytes;
    totalCuratedOutput += cur.processed.outputBytes;
  }

  const totalUploadCount =
    includedFiles.length + transmetroAssetList.length + curatedAssets.length;
  const totalOriginalAll =
    totalOriginalIncluded + totalTransmetroOriginal + totalCuratedOriginal;
  const totalOutputAll =
    totalOutputIncluded + totalTransmetroOutput + totalCuratedOutput;
  const reductionPct = totalOriginalAll > 0
    ? (((totalOriginalAll - totalOutputAll) / totalOriginalAll) * 100).toFixed(1)
    : '0.0';

  console.log('📦 Inventario de imágenes a sincronizar:');
  console.log(`   - Locales en carpeta fuente:    ${files.length} (${includedFiles.length} limpios, ${excludedFiles.length} excluidos por alertas)`);
  console.log(`   - Transmetro 2025 (Wikimedia):  ${transmetroAssetList.length} (${formatKB(totalTransmetroOriginal)} -> ${formatKB(totalTransmetroOutput)} WebP)`);
  for (const tm of transmetroAssetList) {
    console.log(`     • ${tm.r2Key} <- ${tm.wikiTitle} (${formatKB(tm.processed.originalBytes)} -> ${formatKB(tm.processed.outputBytes)}) | ${tm.credit}`);
  }
  console.log(`   - Curadas TPC + Intermunic.:    ${curatedAssets.length} (${formatKB(totalCuratedOriginal)} -> ${formatKB(totalCuratedOutput)} WebP)`);
  for (const cur of curatedAssets) {
    const cropNote = cur.cropBottomRatio ? ` [cropBottom=${Math.round(cur.cropBottomRatio * 100)}%]` : '';
    console.log(`     • ${cur.r2Key} <- ${cur.localFile} (${formatKB(cur.processed.originalBytes)} -> ${formatKB(cur.processed.outputBytes)})${cropNote}`);
  }
  console.log(`   - Total a subir a R2:           ${totalUploadCount} WebP (${formatMB(totalOriginalAll)} -> ${formatMB(totalOutputAll)}, -${reductionPct}%)`);
  console.log(`   - Excluidos por alertas:        ${excludedFiles.length} (${formatMB(totalOriginalExcluded)})`);

  if (excludedFiles.length > 0) {
    console.log('\n⚠️ Archivos excluidos por defecto (usa --include-flagged para incluirlos):');
    for (const f of excludedFiles) {
      console.log(`   - [${f.flagInfo.category}] ${f.fileName} (${formatKB(f.originalBytes)}) — ${f.flagInfo.reason}`);
    }
  } else if (args.includeFlagged) {
    const flaggedIncluded = includedFiles.filter((f) => f.flagInfo);
    console.log(`\n⚠️ Se incluyeron ${flaggedIncluded.length} archivos marcados con alertas por --include-flagged.`);
  }

  const mappingIndex = buildMappingIndex(indexEntries, fileMap, curatedAssets);

  // Verificar explícitamente fallback limpio de Excolcar
  const excolcarFallback = mappingIndex.operatorCleanFallback.get(
    operatorKey('Expreso Colombia ( Excolcar )')
  );
  console.log(
    `\n🚌 Fallback Excolcar verificado:    ${excolcarFallback ? `${excolcarFallback.fileName} -> ${excolcarFallback.r2Key}` : 'NINGUNO'}`
  );

  // En dry-run o --skip-db evaluamos contra seoRoutesCatalog.json (solo lectura)
  let targetRoutes = [];
  let routeSourceLabel = '';

  if (args.dryRun || args.skipDb) {
    if (fs.existsSync(DEFAULT_SEO_CATALOG_PATH)) {
      targetRoutes = JSON.parse(fs.readFileSync(DEFAULT_SEO_CATALOG_PATH, 'utf8'));
      routeSourceLabel = 'client/src/data/seoRoutesCatalog.json (solo lectura)';
    }
  } else {
    const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
    if (!mongoUri) {
      console.error('❌ Falta MONGO_URI (o MONGODB_URI) en el entorno o en .env. Usa --skip-db si solo quieres subir a R2.');
      process.exit(1);
    }
    await mongoose.connect(mongoUri);
    targetRoutes = await Route.find({})
      .select('_id nombre codigo operador sistema esIntermunicipal busPhotoUrl busPhotoScope busPhotoCredit')
      .lean();
    routeSourceLabel = 'MongoDB (colección Route)';
  }

  try {
    let scopeRouteCount = 0;
    let scopeOperatorCount = 0;
    let transmetroTrunkCount = 0;
    let transmetroFeederCount = 0;
    let unmatchedCount = 0;
    const unmatchedByOperator = new Map();
    const resolvedAssignments = [];
    const clearedAssignments = [];

    for (const route of targetRoutes) {
      const resolved = resolvePhotoForRoute(
        route,
        mappingIndex,
        publicBaseUrl,
        transmetroAssets
      );
      const op = route.operador || route.o || 'Desconocido';
      const code = route.codigo || route.c || '';
      const name = route.nombre || route.n || '';

      if (resolved) {
        if (resolved.busPhotoScope === 'route') scopeRouteCount += 1;
        else scopeOperatorCount += 1;

        if (resolved.matchType === 'transmetro_articulado_2025') transmetroTrunkCount += 1;
        if (resolved.matchType === 'transmetro_buseton_2025') transmetroFeederCount += 1;

        resolvedAssignments.push({
          routeId: route._id ? String(route._id) : null,
          operador: op,
          codigo: code,
          nombre: name,
          fileName: resolved.file.fileName,
          r2Key: resolved.file.r2Key,
          busPhotoUrl: resolved.busPhotoUrl,
          busPhotoScope: resolved.busPhotoScope,
          busPhotoCredit: resolved.busPhotoCredit,
          creditUrl: resolved.creditUrl || null,
          matchType: resolved.matchType,
          prevUrl: route.busPhotoUrl || null,
          prevScope: route.busPhotoScope || null,
          prevCredit: route.busPhotoCredit || null,
        });
      } else {
        unmatchedCount += 1;
        unmatchedByOperator.set(op, (unmatchedByOperator.get(op) || 0) + 1);
        if (
          route._id &&
          (route.busPhotoUrl || route.busPhotoScope || route.busPhotoCredit)
        ) {
          clearedAssignments.push({
            routeId: String(route._id),
            operador: op,
            codigo: code,
            nombre: name,
            prevUrl: route.busPhotoUrl || null,
            prevScope: route.busPhotoScope || null,
            prevCredit: route.busPhotoCredit || null,
          });
        }
      }
    }

    // Validación estricta 1:1: ninguna foto TPC/intermunicipal puede asignarse a 2+ rutas distintas.
    const tpcUsageByR2Key = new Map();
    for (const item of resolvedAssignments) {
      if (item.busPhotoScope !== 'route') continue;
      if (!tpcUsageByR2Key.has(item.r2Key)) tpcUsageByR2Key.set(item.r2Key, []);
      tpcUsageByR2Key.get(item.r2Key).push(item);
    }

    const duplicateR2Keys = new Set();
    for (const [r2Key, items] of tpcUsageByR2Key.entries()) {
      if (items.length > 1) {
        duplicateR2Keys.add(r2Key);
        console.log(
          `\n⚠️ Foto TPC/intermunicipal ambigua descartada (${r2Key} coincidió con ${items.length} rutas):`
        );
        for (const it of items) {
          console.log(`   - ${it.operador} [${it.codigo}] ${it.nombre}`);
        }
      }
    }

    if (duplicateR2Keys.size > 0) {
      for (let i = resolvedAssignments.length - 1; i >= 0; i -= 1) {
        const item = resolvedAssignments[i];
        if (item.busPhotoScope === 'route' && duplicateR2Keys.has(item.r2Key)) {
          resolvedAssignments.splice(i, 1);
          scopeRouteCount -= 1;
          unmatchedCount += 1;
          unmatchedByOperator.set(
            item.operador,
            (unmatchedByOperator.get(item.operador) || 0) + 1
          );
          if (item.routeId && (item.prevUrl || item.prevScope || item.prevCredit)) {
            clearedAssignments.push({
              routeId: item.routeId,
              operador: item.operador,
              codigo: item.codigo,
              nombre: item.nombre,
              prevUrl: item.prevUrl,
              prevScope: item.prevScope,
              prevCredit: item.prevCredit,
            });
          }
        }
      }
    }

    console.log(`\n🗺️ Reporte de mapeo contra ${routeSourceLabel}:`);
    console.log(`   - Rutas totales evaluadas:      ${targetRoutes.length}`);
    console.log(`   - Cobertura total:              ${scopeRouteCount + scopeOperatorCount}/${targetRoutes.length} (${targetRoutes.length ? (((scopeRouteCount + scopeOperatorCount) / targetRoutes.length) * 100).toFixed(1) : '0.0'}%)`);
    console.log(`     • scope = "route":            ${scopeRouteCount}`);
    console.log(`     • scope = "operator":         ${scopeOperatorCount} (incluye Transmetro: ${transmetroTrunkCount} troncales/articulado + ${transmetroFeederCount} alimentadoras/busetón)`);
    console.log(`   - Sin foto asignada:            ${unmatchedCount}`);

    if (unmatchedByOperator.size > 0) {
      console.log('\n📋 Rutas sin foto por operador:');
      const sortedUnmatched = [...unmatchedByOperator.entries()].sort((a, b) => b[1] - a[1]);
      for (const [op, count] of sortedUnmatched) {
        console.log(`   - ${op}: ${count}`);
      }
    }

    console.log('\n🔗 Muestra de claves R2 (Transmetro + primeras 6 locales):');
    for (const tm of transmetroAssetList) {
      console.log(`   - ${tm.r2Key} (${formatKB(tm.processed.originalBytes)} -> ${formatKB(tm.processed.outputBytes)})`);
    }
    for (const f of includedFiles.slice(0, 6)) {
      const p = processedByFileName.get(f.fileName);
      console.log(`   - ${f.r2Key} (${formatKB(p.originalBytes)} -> ${formatKB(p.outputBytes)})`);
    }

    if (args.dryRun) {
      console.log('\n✅ DRY-RUN completado sin subir archivos a R2 ni modificar MongoDB ni busPhotoCatalog.js.');
      console.log('   Para subir a R2, actualizar MongoDB y sincronizar busPhotoCatalog.js: node server/scripts/syncBusPhotosToR2.js --apply');
      return;
    }

    // ---- MODO APPLY: subir a R2 (locales limpias + 2 Transmetro 2025 + 15 curadas) ----
    let uploadedCount = 0;
    let skippedExistingCount = 0;

    const uploadQueueMap = new Map();
    for (const item of [
      ...includedFiles.map((f) => ({
        r2Key: f.r2Key,
        processed: processedByFileName.get(f.fileName),
      })),
      ...transmetroAssetList.map((tm) => ({
        r2Key: tm.r2Key,
        processed: tm.processed,
      })),
      ...curatedAssets.map((cur) => ({
        r2Key: cur.r2Key,
        processed: cur.processed,
      })),
    ]) {
      uploadQueueMap.set(item.r2Key, item);
    }
    const uploadQueue = [...uploadQueueMap.values()];

    for (const item of uploadQueue) {
      if (!args.force) {
        const exists = await objectExists(item.r2Key);
        if (exists) {
          skippedExistingCount += 1;
          continue;
        }
      }

      await uploadObject({
        key: item.r2Key,
        body: item.processed.buffer,
        contentType: item.processed.contentType,
        cacheControl: R2_CACHE_CONTROL,
      });
      uploadedCount += 1;
    }

    console.log('\n☁️ Subida a Cloudflare R2 finalizada:');
    console.log(`   - Total en cola:                ${uploadQueue.length}`);
    console.log(`   - Objetos subidos:              ${uploadedCount}`);
    console.log(`   - Omitidos (ya existían):       ${skippedExistingCount}`);

    if (!args.skipClientCatalog) {
      const catalogJs = generateClientCatalogSource({
        publicBaseUrl,
        resolvedAssignments,
        targetRoutes,
        transmetroAssets,
      });
      fs.mkdirSync(path.dirname(args.clientCatalogPath), { recursive: true });
      fs.writeFileSync(args.clientCatalogPath, catalogJs, 'utf8');
      console.log(`📄 Catálogo frontend sincronizado en: ${args.clientCatalogPath}`);
    }

    if (args.skipDb) {
      const catalogPayload = {
        generatedAt: new Date().toISOString(),
        publicBaseUrl,
        includeFlagged: args.includeFlagged,
        totalFiles: uploadQueue.length,
        assignments: resolvedAssignments.map((a) => ({
          operador: a.operador,
          codigo: a.codigo,
          nombre: a.nombre,
          busPhotoUrl: a.busPhotoUrl,
          busPhotoScope: a.busPhotoScope,
          busPhotoCredit: a.busPhotoCredit,
          matchType: a.matchType,
        })),
      };
      fs.mkdirSync(path.dirname(args.outPath), { recursive: true });
      fs.writeFileSync(args.outPath, JSON.stringify(catalogPayload, null, 2), 'utf8');
      console.log(`📄 Catálogo JSON generado en: ${args.outPath}`);
      return;
    }

    // ---- MODO APPLY: actualizar MongoDB ----
    let dbUpdated = 0;
    let dbUnchanged = 0;
    let dbCleared = 0;

    for (const item of resolvedAssignments) {
      if (!item.routeId) continue;
      if (
        item.prevUrl === item.busPhotoUrl &&
        item.prevScope === item.busPhotoScope &&
        item.prevCredit === item.busPhotoCredit
      ) {
        dbUnchanged += 1;
        continue;
      }

      await Route.updateOne(
        { _id: item.routeId },
        {
          $set: {
            busPhotoUrl: item.busPhotoUrl,
            busPhotoScope: item.busPhotoScope,
            busPhotoCredit: item.busPhotoCredit,
          },
        }
      );
      dbUpdated += 1;
    }

    for (const item of clearedAssignments) {
      await Route.updateOne(
        { _id: item.routeId },
        {
          $set: {
            busPhotoUrl: null,
            busPhotoScope: null,
            busPhotoCredit: null,
          },
        }
      );
      dbCleared += 1;
    }

    console.log('\n🗄️ Sincronización con MongoDB finalizada:');
    console.log(`   - Rutas actualizadas con foto:  ${dbUpdated}`);
    console.log(`   - Rutas sin cambios (con foto): ${dbUnchanged}`);
    console.log(`   - Rutas limpiadas a null:       ${dbCleared}`);
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
}

run().catch((err) => {
  console.error('❌ Error en syncBusPhotosToR2:', err);
  process.exit(1);
});
