/**
 * ============================================
 * RutaQuilla - Generador de Páginas SEO Estáticas v2
 * ============================================
 *
 * Genera páginas HTML estáticas con el sistema de diseño real de RutaQuilla
 * ("Señalética de tránsito caribeña" — tema Noche de malecón):
 * - /rutas/ (directorio priorizando buses urbanos más usados en Barranquilla)
 * - /rutas/<operador>/ (20 empresas principales con >= 3 rutas)
 * - /como-llegar/<destino>/ (29 guías con mini-planificador deep-link al mapa)
 * - /sitemap.xml (54 URLs canónicas)
 *
 * Se ejecuta en `npm run build` (solo web). Se omite automáticamente cuando
 * VITE_BUILD_TARGET=android para no incrustar HTML extra dentro del APK.
 *
 * 100% compatible con la CSP estricta: cero scripts inline ejecutables;
 * solo CSS puro (animaciones @keyframes + transiciones) y JSON-LD.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

if (process.env.VITE_BUILD_TARGET === 'android') {
  console.log('[seo] Omitiendo generación de páginas SEO en build Android.');
  process.exit(0);
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(CLIENT_DIR, 'dist');
const CATALOG_PATH = path.join(CLIENT_DIR, 'src', 'data', 'seoRoutesCatalog.json');
const TRANSMETRO_STOPS_PATH = path.resolve(CLIENT_DIR, '..', 'server', 'data', 'paraderos_transmetro.json');

const SITE_URL = 'https://rutaquilla.me';
const LASTMOD = new Date().toISOString().slice(0, 10);

if (!fs.existsSync(DIST_DIR)) {
  console.error('[seo] client/dist no existe. Ejecuta vite build primero.');
  process.exit(1);
}

const routes = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));

let transmetroStopsByRoute = new Map();
if (fs.existsSync(TRANSMETRO_STOPS_PATH)) {
  try {
    const rawStops = JSON.parse(fs.readFileSync(TRANSMETRO_STOPS_PATH, 'utf8'));
    if (Array.isArray(rawStops)) {
      for (const s of rawStops) {
        const key = String(s.ruta_oficial || s.ruta || '').trim();
        if (!key || !s.parada) continue;
        if (!transmetroStopsByRoute.has(key)) transmetroStopsByRoute.set(key, []);
        const list = transmetroStopsByRoute.get(key);
        if (list.length < 8 && !list.includes(s.parada)) list.push(s.parada);
      }
    }
  } catch {
    transmetroStopsByRoute = new Map();
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function normalizeText(str) {
  return String(str ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function slugify(str) {
  return normalizeText(str)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const URBAN_PRIORITY = [
  'Sobusa',
  'Alianza Sodis',
  'Coolitoral',
  'La Carolina',
  'Cootrasol',
  'Coochofal',
  'Cootrantico',
  'Transmecar',
  'Transportes Lolaya',
  'Trasalianco',
  'Transportes Monterrey',
  'Cooasoatlan',
  'Transurbar',
];

const OPERATOR_DISPLAY = {
  'Expreso Colombia ( Excolcar )': { label: 'Expreso Colombia (Excolcar)', slug: 'excolcar' },
  'Expreso del Atlantico': { label: 'Expreso del Atlántico', slug: 'expreso-del-atlantico' },
  Cootransguajaro: { label: 'Cootransguájaro', slug: 'cootransguajaro' },
  Cooasoatlan: { label: 'Cooasoatlán', slug: 'cooasoatlan' },
};

// Colores y libreas reales de carrocería (tomados de client/src/utils/operatorBrand.js)
const OPERATOR_BRANDS = {
  Sobusa: { primary: '#169C4B', stripes: ['#169C4B', '#DC2626', '#F8FAFC'], textDark: '#4ADE80' },
  'Alianza Sodis': { primary: '#1D8CF8', stripes: ['#1D8CF8', '#E53E3E', '#F8FAFC'], textDark: '#60A5FA' },
  Coolitoral: { primary: '#15803D', stripes: ['#15803D', '#FFFFFF', '#DC2626'], textDark: '#4ADE80' },
  'La Carolina': { primary: '#B89352', stripes: ['#C8A564', '#9A773A', '#DC2626'], textDark: '#E5C78B' },
  Cootrasol: { primary: '#EA580C', stripes: ['#F8FAFC', '#EA580C', '#16A34A'], textDark: '#FB923C' },
  Coochofal: { primary: '#DC2626', stripes: ['#F8FAFC', '#DC2626', '#F97316'], textDark: '#F87171' },
  Cootrantico: { primary: '#EA4C1D', stripes: ['#EA4C1D', '#F8FAFC'], textDark: '#FB923C' },
  Transmecar: { primary: '#F5B700', stripes: ['#F5B700', '#18181B'], textDark: '#FACC15' },
  'Transportes Lolaya': { primary: '#0F7652', stripes: ['#0F7652', '#F59E0B', '#F8FAFC'], textDark: '#34D399' },
  Trasalianco: { primary: '#2563EB', stripes: ['#F8FAFC', '#2563EB', '#DC2626'], textDark: '#60A5FA' },
  'Transportes Monterrey': { primary: '#164E63', stripes: ['#164E63', '#0E7490', '#F8FAFC'], textDark: '#67E8F9' },
  Cooasoatlan: { primary: '#0284C7', stripes: ['#0284C7', '#F8FAFC', '#EAB308'], textDark: '#38BDF8' },
  Transurbar: { primary: '#3B82F6', stripes: ['#3B82F6', '#E8C97A'], textDark: '#93C5FD' },
  Transmetro: { primary: '#0072CE', stripes: ['#0072CE', '#00994C', '#FFC21A'], textDark: '#38BDF8' },
  'Expreso Colombia ( Excolcar )': { primary: '#EAB308', stripes: ['#FACC15', '#DC2626', '#16A34A'], textDark: '#FDE047' },
  Cootragal: { primary: '#15803D', stripes: ['#15803D', '#EAB308', '#F8FAFC'], textDark: '#4ADE80' },
  Cootransoriente: { primary: '#EA580C', stripes: ['#EA580C', '#1D4ED8', '#F8FAFC'], textDark: '#FB923C' },
  'Expreso del Atlantico': { primary: '#1E40AF', stripes: ['#1E40AF', '#EAB308', '#DC2626'], textDark: '#93C5FD' },
  Cootransa: { primary: '#16A34A', stripes: ['#16A34A', '#DC2626', '#F8FAFC'], textDark: '#4ADE80' },
  Cootransguajaro: { primary: '#0D9488', stripes: ['#0D9488', '#EAB308'], textDark: '#2DD4BF' },
};

const OPERATOR_NOTES = {
  Sobusa: 'Recorridos clave entre Soledad, Centro, Calle 72, Recreo, Buenavista y Uninorte.',
  'Alianza Sodis': 'Conecta Soledad y Barranquilla por Cordialidad, Calle 50, Calle 53, Calle 84 y Corredor Universitario.',
  Coolitoral: 'Cobertura entre Soledad, suroccidente, norte, Buenavista y Corredor Universitario.',
  'La Carolina': 'Rutas urbanas por Villa Carolina, Alameda del Río, Calle 17, Calle 30 y Corredor Universitario.',
  Cootrasol: 'Rutas metropolitanas y urbanas que conectan el área metropolitana de Barranquilla.',
  Coochofal: 'Cubre Soledad 2000, Granabastos, La Central, Boston, Calle 84 y norte de Barranquilla.',
  Cootrantico: 'Conecta Lucero, Manga, Los Olivos y Caribe Verde con el centro y norte.',
  Transmecar: 'Rutas metropolitanas entre Soledad, el sur y corredores principales de Barranquilla.',
  'Transportes Lolaya': 'Conecta la Cordialidad y suroccidente con Calle 72, Zoológico y Viva Barranquilla.',
  Transmetro: 'Sistema masivo con troncales (S1, R1, B1) y alimentadoras (U30, A9-3, A8-3, A7-3). Abordaje solo en estaciones y paraderos oficiales.',
  'Expreso Colombia ( Excolcar )': 'Rutas intermunicipales entre Barranquilla, Puerto Colombia y municipios del Atlántico.',
  Cootragal: 'Transporte intermunicipal entre Barranquilla y municipios del Atlántico.',
  Cootransoriente: 'Rutas hacia el oriente del Atlántico (Sabanagrande, Santo Tomás, Palmar de Varela y más).',
  'Expreso del Atlantico': 'Conexiones intermunicipales entre Barranquilla y el Atlántico.',
  Cootransa: 'Rutas intermunicipales en el departamento del Atlántico.',
  Cootransguajaro: 'Rutas intermunicipales hacia el sur y centro del Atlántico.',
};

function getOperatorMeta(opName) {
  const custom = OPERATOR_DISPLAY[opName];
  const brand = OPERATOR_BRANDS[opName] || { primary: '#FFC21A', stripes: ['#FFC21A', '#1F9D6B', '#3B8BF0'], textDark: '#FFC21A' };
  return {
    name: opName,
    label: custom?.label || opName,
    slug: custom?.slug || slugify(opName),
    color: brand.primary,
    stripes: brand.stripes,
    textDark: brand.textDark,
    note: OPERATOR_NOTES[opName] || '',
  };
}

function renderStripeBar(stripes, height = 4) {
  const list = Array.isArray(stripes) && stripes.length ? stripes : ['#FFC21A', '#1F9D6B', '#3B8BF0'];
  const segs = list.map((c) => `<span style="background:${escapeHtml(c)};"></span>`).join('');
  return `<div class="livery-bar" style="height:${height}px;">${segs}</div>`;
}

function cleanBarrio(raw) {
  return String(raw || '').replace(/\.+$/, '').replace(/^Barranquilla:\s*/i, '').replace(/^Soledad:\s*/i, '').trim();
}

function formatCop(amount) {
  const n = Number(amount) || 3700;
  return `$${n.toLocaleString('es-CO')}`;
}

function routeTypeLabel(r) {
  if (r.s === 'masivo') return 'Transmetro';
  if (r.i) return 'Intermunicipal';
  return 'Bus urbano';
}

function routeHaystack(r) {
  return normalizeText([r.n, r.c, r.o, r.ori, r.des, r.t, ...(r.b || [])].filter(Boolean).join(' '));
}

function buildOperatorMetaDescription(g) {
  if (g.name === 'Transmetro') {
    return 'Consulta las 40 rutas de Transmetro en Barranquilla y Soledad: troncales S1, R1, B1, alimentadoras U30, A9-3, A8-3, A7-3 y paraderos oficiales.';
  }
  const examples = [];
  let len = 0;
  for (const r of g.routes) {
    const label = r.c ? `${r.n} (${r.c})` : r.n;
    if (examples.length >= 3 || len + label.length > 78) break;
    examples.push(label);
    len += label.length + 2;
  }
  const listText = examples.length ? `: ${examples.join(', ')} y más.` : '.';
  return `Rutas de ${g.label} en Barranquilla (${g.count})${listText} Mapa gratis y tarifa al día.`.slice(0, 160);
}

function buildOperatorDeepLink(opName, routeName = '') {
  const params = new URLSearchParams();
  params.set('operador', opName);
  if (routeName) params.set('q', routeName);
  return `/?${params.toString()}`;
}

function buildDestinationDeepLink(d) {
  const params = new URLSearchParams();
  params.set('destino', d.destLabel || d.shortName);
  params.set('dlat', String(d.lat));
  params.set('dlng', String(d.lng));
  return `/?${params.toString()}`;
}

// Agrupar por operador
const byOperator = new Map();
for (const r of routes) {
  if (!byOperator.has(r.o)) byOperator.set(r.o, []);
  byOperator.get(r.o).push(r);
}

const operatorGroups = Array.from(byOperator.entries())
  .map(([opName, list]) => ({
    ...getOperatorMeta(opName),
    routes: list,
    count: list.length,
    intermunicipalCount: list.filter((x) => x.i).length,
    isMasivo: list.some((x) => x.s === 'masivo'),
  }));

const featuredOperatorPages = operatorGroups.filter((g) => g.count >= 3);
const minorOperators = operatorGroups
  .filter((g) => g.count < 3)
  .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'es'));

// Ordenar empresas urbanas famosas primero
const urbanOperators = featuredOperatorPages
  .filter((g) => !g.isMasivo && g.intermunicipalCount < g.count)
  .sort((a, b) => {
    const ia = URBAN_PRIORITY.indexOf(a.name);
    const ib = URBAN_PRIORITY.indexOf(b.name);
    const ra = ia === -1 ? 999 : ia;
    const rb = ib === -1 ? 999 : ib;
    if (ra !== rb) return ra - rb;
    return b.count - a.count || a.label.localeCompare(b.label, 'es');
  });

const intermunicipalOperators = featuredOperatorPages
  .filter((g) => !g.isMasivo && g.intermunicipalCount === g.count)
  .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'es'));

const transmetroGroup = featuredOperatorPages.find((g) => g.isMasivo) || null;

// Guías "Cómo llegar" / "¿Qué bus me sirve?" con coordenadas reales para deep-link al mapa
const DESTINATION_GUIDES = [
  {
    group: 'lugares',
    slug: 'centro-barranquilla',
    shortName: 'Centro de Barranquilla',
    destLabel: 'Centro de Barranquilla',
    lat: 10.97964,
    lng: -74.77872,
    title: 'Cómo llegar al Centro de Barranquilla en bus',
    h1: 'Cómo llegar al Centro de Barranquilla',
    description: 'Qué bus te sirve para ir al Centro de Barranquilla y Paseo Bolívar. Rutas urbanas, Transmetro y mapa gratis.',
    intro: 'Rutas urbanas y buses hacia el Centro Histórico, Paseo Bolívar, Calle 30 y Carrera 43.',
    match: (r) => /\bcentro\b|paseo bolivar|barranquillita|chiquinquira/.test(routeHaystack(r)),
    faqs: [
      { q: '¿Qué bus me sirve para ir al Centro de Barranquilla?', a: 'Decenas de rutas urbanas y troncales de Transmetro llegan al Centro, Calle 30 y Paseo Bolívar. Toca el botón de arriba para calcular desde tu ubicación.' },
      { q: '¿Cuánto cuesta el pasaje?', a: 'La tarifa urbana estándar es $3.700 COP de lunes a sábado y $3.800 COP domingos y festivos oficiales.' },
    ],
  },
  {
    group: 'lugares',
    slug: 'cc-viva',
    shortName: 'C.C. Viva Barranquilla',
    destLabel: 'C.C. Viva Barranquilla',
    lat: 11.00915,
    lng: -74.82082,
    title: 'Qué bus me sirve para ir al C.C. Viva Barranquilla',
    h1: '¿Qué bus me sirve para ir a Viva Barranquilla?',
    description: 'Rutas de buses urbanos y Transmetro cerca del C.C. Viva Barranquilla (Cra 51B #87-50). Calcula tu viaje con destino fijado.',
    intro: 'Cra 51B #87-50, Alto Prado. Toca abajo para poner solo tu salida y ver tu mejor bus.',
    match: (r) => /\bviva\b|buenavista|cra 51b|carrera 51b|alto prado/.test(routeHaystack(r)),
    faqs: [
      { q: '¿Qué buses pasan cerca del C.C. Viva Barranquilla?', a: 'Transportes Lolaya (Cordialidad - Calle 72 - Zoológico - Viva Éxito), Coolitoral (Makro Circunvalar Buenavista) y Transmetro A9-3 Buenavista.' },
      { q: '¿Cómo llego si no hay ruta directa desde mi barrio?', a: 'Abre el planificador con C.C. Viva ya fijado como destino y RutaQuilla te muestra la opción con 1 transbordo.' },
    ],
  },
  {
    group: 'barrios',
    slug: 'boston',
    shortName: 'Barrio Boston',
    destLabel: 'Barrio Boston',
    lat: 10.98967,
    lng: -74.7955,
    title: 'Rutas de buses que pasan por Boston en Barranquilla',
    h1: 'Rutas de buses en el barrio Boston',
    description: 'Rutas urbanas de Alianza Sodis, Coochofal, Cootrantico, La Carolina y Transmetro en el barrio Boston.',
    intro: 'Buses hacia y desde Boston con paso hacia el Centro, Calle 84, Carrera 38 y Soledad.',
    match: (r) => /\bboston\b/.test(routeHaystack(r)),
    faqs: [
      { q: '¿Qué buses pasan por Boston?', a: 'Rutas de Alianza Sodis, Coochofal, Cootrantico, La Carolina, Transoledad y alimentadoras A7-3 y A8-3 de Transmetro.' },
    ],
  },
  {
    group: 'lugares',
    slug: 'cc-buenavista',
    shortName: 'C.C. Buenavista',
    destLabel: 'C.C. Buenavista',
    lat: 11.01315,
    lng: -74.82767,
    title: 'Cómo llegar al C.C. Buenavista en bus — Rutas',
    h1: 'Cómo llegar al C.C. Buenavista',
    description: 'Rutas de Sobusa, Coolitoral y Transmetro para llegar a C.C. Buenavista y Mallplaza en el norte de Barranquilla.',
    intro: 'Calle 98 #52-115 y Mallplaza Buenavista. Fija tu salida y encuentra el bus más rápido.',
    match: (r) => /buenavista|mallplaza/.test(routeHaystack(r)),
    faqs: [
      { q: '¿Qué buses van a Buenavista?', a: 'Sobusa (Caldas Recreo Buenavista), Coolitoral (Makro Circunvalar Buenavista) y Transmetro A9-3 Buenavista.' },
    ],
  },
  {
    group: 'lugares',
    slug: 'corredor-universitario',
    shortName: 'Corredor Universitario y Uninorte',
    destLabel: 'Universidad del Norte',
    lat: 11.01995,
    lng: -74.8508,
    title: 'Rutas al Corredor Universitario y Uninorte',
    h1: 'Rutas al Corredor Universitario y Uninorte',
    description: 'Buses urbanos de Sobusa, Coolitoral, Alianza Sodis, La Carolina y Transmetro U30 hacia Uninorte y Uniatlántico.',
    intro: 'Uninorte, Uniatlántico, Unilibre y Sergio Arboleda sobre la Vía a Puerto Colombia.',
    match: (r) => /corredor universitario|uninorte|universidad del norte|uniatlantico|\bu30\b|universidades/.test(routeHaystack(r)),
    faqs: [
      { q: '¿Qué buses urbanos llegan a Uninorte?', a: 'Sobusa (K-54 Uninorte, Granabastos C-72), Coolitoral, Alianza Sodis (Cordialidad - Corredor Universitario), Cootransnorte, La Carolina y Transmetro U30.' },
    ],
  },
  {
    group: 'lugares',
    slug: 'aeropuerto-cortissoz',
    shortName: 'Aeropuerto Ernesto Cortissoz',
    destLabel: 'Aeropuerto Ernesto Cortissoz',
    lat: 10.88798,
    lng: -74.78178,
    title: 'Cómo llegar al Aeropuerto Ernesto Cortissoz en bus',
    h1: 'Cómo llegar al Aeropuerto Cortissoz',
    description: 'Rutas urbanas e intermunicipales por la vía al Aeropuerto Internacional Ernesto Cortissoz en Soledad.',
    intro: 'Autopista al aeropuerto, Soledad. Revisa rutas con paso directo por este corredor.',
    match: (r) => /aeropuerto|cortissoz/.test(routeHaystack(r)),
    faqs: [
      { q: '¿Hay buses públicos hacia el aeropuerto?', a: 'Sí, rutas urbanas e intermunicipales circulan por la Calle 30 / Autopista al Aeropuerto. Verifica si aplica tarifa intermunicipal.' },
    ],
  },
  {
    group: 'lugares',
    slug: 'terminal-de-transportes',
    shortName: 'Terminal de Transportes',
    destLabel: 'Terminal de Transportes',
    lat: 10.90946,
    lng: -74.79426,
    title: 'Cómo llegar a la Terminal de Transportes en bus',
    h1: 'Cómo llegar a la Terminal de Transportes',
    description: 'Rutas de buses urbanos y Transmetro hacia la Terminal de Transportes de Barranquilla (Prolongación Murillo).',
    intro: 'Prolongación Murillo, Soledad. Encuentra la opción con menor caminata.',
    match: (r) => /\bterminal\b/.test(routeHaystack(r)),
    faqs: [
      { q: '¿Qué bus llega a la Terminal?', a: 'Rutas urbanas de Soledad y Barranquilla y rutas por la troncal Murillo pasan cerca de la Terminal.' },
    ],
  },
  {
    group: 'lugares',
    slug: 'estadio-metropolitano',
    shortName: 'Estadio Metropolitano',
    destLabel: 'Estadio Metropolitano',
    lat: 10.92695,
    lng: -74.80051,
    title: 'Cómo llegar al Estadio Metropolitano en bus',
    h1: 'Cómo llegar al Estadio Metropolitano',
    description: 'Rutas de buses urbanos y estación Joaquín Barrios Polo de Transmetro hacia el Estadio Metropolitano.',
    intro: 'Av. Murillo con Circunvalar. Calcula tu viaje y evita desvíos en días de partido.',
    match: (r) => /metropolitano|estadio/.test(routeHaystack(r)),
    faqs: [
      { q: '¿Qué estación de Transmetro queda cerca?', a: 'Joaquín Barrios Polo / Estadio Metropolitano sobre la troncal Murillo.' },
    ],
  },
  {
    group: 'lugares',
    slug: 'gran-malecon',
    shortName: 'Gran Malecón del Río',
    destLabel: 'Gran Malecón del Río',
    lat: 11.02155,
    lng: -74.79442,
    title: 'Cómo llegar al Gran Malecón del Río en bus',
    h1: 'Cómo llegar al Gran Malecón del Río',
    description: 'Rutas de buses y Transmetro hacia el Gran Malecón del Río, Caimán del Río y Puerta de Oro.',
    intro: 'Avenida del Río y Vía 40. Revisa las rutas con acceso más cercano.',
    match: (r) => /malec[oó]?n|caiman del rio|puerta de oro/.test(routeHaystack(r)),
    faqs: [
      { q: '¿Qué bus va al Gran Malecón?', a: 'Rutas del eje Vía 40 y la ruta de Transmetro Gran Malecón.' },
    ],
  },
  {
    group: 'barrios',
    slug: 'el-prado',
    shortName: 'El Prado y Alto Prado',
    destLabel: 'Barrio El Prado',
    lat: 10.9978,
    lng: -74.79687,
    title: 'Rutas de buses en El Prado y Alto Prado',
    h1: 'Rutas de buses en El Prado y Alto Prado',
    description: 'Más de 40 rutas urbanas y alimentadoras con paso por El Prado, Alto Prado, Calle 53 y Calle 72.',
    intro: 'Ejes empresariales y residenciales con amplia conexión hacia toda la ciudad.',
    match: (r) => /\bprado\b/.test(routeHaystack(r)),
    faqs: [
      { q: '¿Qué buses pasan por El Prado?', a: 'Sobusa, Alianza Sodis, Coolitoral, Coochofal y Transmetro A8-3 Prado cubren el sector.' },
    ],
  },
  {
    group: 'lugares',
    slug: 'barranquillita',
    shortName: 'Barranquillita',
    destLabel: 'Barranquillita',
    lat: 10.98139,
    lng: -74.77262,
    title: 'Rutas de buses hacia Barranquillita',
    h1: 'Cómo llegar a Barranquillita',
    description: 'Rutas de buses urbanos y troncales B1, B2 y B10 hacia el sector comercial de Barranquillita.',
    intro: 'Zona comercial del centro y punto terminal de troncales B1, B2 y B10.',
    match: (r) => /barranquillita/.test(routeHaystack(r)),
    faqs: [
      { q: '¿Qué rutas llegan a Barranquillita?', a: 'Buses urbanos del centro y las troncales B1, B2 y B10 de Transmetro.' },
    ],
  },
  {
    group: 'municipios',
    slug: 'soledad',
    shortName: 'Soledad',
    destLabel: 'Soledad, Atlántico',
    lat: 10.91328,
    lng: -74.77901,
    title: 'Rutas de buses de Soledad a Barranquilla',
    h1: 'Rutas entre Soledad y Barranquilla',
    description: 'Buses urbanos de Sobusa, Sodis, Coolitoral, Coochofal, Transmecar y Transmetro entre Soledad y Barranquilla.',
    intro: 'Soledad 2000, Hipódromo, La Central, Los Robles y Portal de Soledad.',
    match: (r) => /soledad|granabastos|hipodromo|manuela beltran|villa katanga|villa sol|los robles/.test(routeHaystack(r)),
    faqs: [
      { q: '¿Cuánto cuesta el pasaje Soledad – Barranquilla?', a: '$3.700 COP lunes a sábado y $3.800 COP domingos y festivos en rutas urbanas estándar.' },
    ],
  },
  {
    group: 'municipios',
    slug: 'puerto-colombia',
    shortName: 'Puerto Colombia',
    destLabel: 'Puerto Colombia',
    lat: 10.98913,
    lng: -74.95541,
    title: 'Rutas de buses de Barranquilla a Puerto Colombia',
    h1: 'Cómo llegar a Puerto Colombia en bus',
    description: 'Rutas de Excolcar y buses metropolitanos desde Barranquilla hasta Puerto Colombia y el muelle.',
    intro: 'Corredor Universitario y vía costera hacia el casco urbano y muelle.',
    match: (r) => /puerto colombia|muelle/.test(routeHaystack(r)),
    faqs: [
      { q: '¿Qué buses van a Puerto Colombia?', a: 'Principalmente rutas intermunicipales de Expreso Colombia (Excolcar) y rutas del corredor costero.' },
    ],
  },
  {
    group: 'municipios',
    slug: 'malambo',
    shortName: 'Malambo',
    destLabel: 'Malambo, Atlántico',
    lat: 10.8595,
    lng: -74.7739,
    title: 'Rutas de buses de Barranquilla a Malambo | RutaQuilla',
    h1: 'Rutas entre Barranquilla y Malambo',
    description: 'Qué buses conectan Barranquilla y Soledad con Malambo por la Calle 30 y Vía Oriental.',
    intro: 'Rutas metropolitanas e intermunicipales por la Calle 30 / Vía Oriental.',
    match: (r) => /malambo/.test(routeHaystack(r)),
    faqs: [
      { q: '¿Qué rutas van a Malambo?', a: 'Consulta abajo las empresas registradas y calcula desde tu barrio en el mapa.' },
    ],
  },
  {
    group: 'municipios',
    slug: 'galapa',
    shortName: 'Galapa',
    destLabel: 'Galapa, Atlántico',
    lat: 10.89718,
    lng: -74.88659,
    title: 'Rutas de buses de Barranquilla a Galapa | RutaQuilla',
    h1: 'Rutas entre Barranquilla y Galapa',
    description: 'Rutas de buses que conectan Barranquilla con Galapa por la Avenida Cordialidad.',
    intro: 'Eje Cordialidad entre Barranquilla, Soledad y Galapa.',
    match: (r) => /galapa/.test(routeHaystack(r)),
    faqs: [
      { q: '¿Qué bus va a Galapa?', a: 'Rutas metropolitanas e intermunicipales por la Cordialidad.' },
    ],
  },
  {
    group: 'municipios',
    slug: 'baranoa',
    shortName: 'Baranoa',
    destLabel: 'Baranoa, Atlántico',
    lat: 10.7941,
    lng: -74.9164,
    title: 'Rutas de buses de Barranquilla a Baranoa | RutaQuilla',
    h1: 'Rutas entre Barranquilla y Baranoa',
    description: 'Empresas y rutas intermunicipales entre Barranquilla y Baranoa, Atlántico.',
    intro: 'Conexiones intermunicipales hacia el centro del departamento del Atlántico.',
    match: (r) => /baranoa/.test(routeHaystack(r)),
    faqs: [
      { q: '¿Qué empresas cubren Barranquilla – Baranoa?', a: 'Revisa el listado actualizado abajo con operadores intermunicipales.' },
    ],
  },
  {
    group: 'municipios',
    slug: 'sabanalarga',
    shortName: 'Sabanalarga',
    destLabel: 'Sabanalarga, Atlántico',
    lat: 10.6296,
    lng: -74.9206,
    title: 'Rutas de buses de Barranquilla a Sabanalarga | RutaQuilla',
    h1: 'Rutas entre Barranquilla y Sabanalarga',
    description: 'Rutas intermunicipales entre Barranquilla y Sabanalarga por la Cordialidad.',
    intro: 'Buses intermunicipales con paradas en Galapa y Baranoa.',
    match: (r) => /sabanalarga/.test(routeHaystack(r)),
    faqs: [
      { q: '¿Qué buses van a Sabanalarga?', a: 'Operadores intermunicipales del Atlántico listados abajo.' },
    ],
  },
  {
    group: 'municipios',
    slug: 'tubara',
    shortName: 'Tubará',
    destLabel: 'Tubará, Atlántico',
    lat: 10.87512,
    lng: -74.97637,
    title: 'Rutas de buses de Barranquilla a Tubará | RutaQuilla',
    h1: 'Rutas entre Barranquilla y Tubará',
    description: 'Rutas intermunicipales y empresas que conectan Barranquilla con Tubará.',
    intro: 'Corredor costero del Atlántico hacia Tubará y sus corregimientos.',
    match: (r) => /tubara/.test(routeHaystack(r)),
    faqs: [
      { q: '¿Qué buses cubren Tubará?', a: 'Rutas intermunicipales registradas abajo.' },
    ],
  },
  {
    group: 'municipios',
    slug: 'juan-de-acosta',
    shortName: 'Juan de Acosta',
    destLabel: 'Juan de Acosta, Atlántico',
    lat: 10.8295,
    lng: -75.0354,
    title: 'Rutas de buses de Barranquilla a Juan de Acosta',
    h1: 'Rutas entre Barranquilla y Juan de Acosta',
    description: 'Empresas y rutas intermunicipales entre Barranquilla y Juan de Acosta.',
    intro: 'Corredor occidental hacia las playas y corregimientos cercanos.',
    match: (r) => /juan de acosta/.test(routeHaystack(r)),
    faqs: [
      { q: '¿Qué bus sale hacia Juan de Acosta?', a: 'Consulta abajo las rutas intermunicipales activas.' },
    ],
  },
  {
    group: 'corredores',
    slug: 'circunvalar',
    shortName: 'Avenida Circunvalar',
    destLabel: 'Avenida Circunvalar',
    lat: 10.9949,
    lng: -74.84394,
    title: 'Rutas de buses por la Avenida Circunvalar | RutaQuilla',
    h1: 'Rutas por la Avenida Circunvalar',
    description: 'Qué buses urbanos pasan por la Avenida Circunvalar en Barranquilla y Soledad.',
    intro: 'Conecta Ciudadela, Alameda del Río, Makro y Buenavista de sur a norte.',
    match: (r) => /circunvalar/.test(routeHaystack(r)),
    faqs: [
      { q: '¿Qué buses pasan por la Circunvalar?', a: 'Coolitoral, Alianza Sodis, Sobusa, Coochofal y otros operadores cubren distintos tramos.' },
    ],
  },
  {
    group: 'corredores',
    slug: 'murillo',
    shortName: 'Avenida Murillo (Calle 45)',
    destLabel: 'Avenida Murillo (Calle 45)',
    lat: 10.96043,
    lng: -74.79356,
    title: 'Rutas de buses por la Avenida Murillo',
    h1: 'Rutas por la Avenida Murillo (Calle 45)',
    description: 'Buses urbanos y troncales de Transmetro que recorren la Avenida Murillo en Barranquilla y Soledad.',
    intro: 'Principal eje oriente-occidente entre Portal de Soledad y el Centro.',
    match: (r) => /murillo/.test(routeHaystack(r)),
    faqs: [
      { q: '¿Qué buses pasan por Murillo?', a: 'Múltiples rutas urbanas y las troncales de Transmetro sobre la Calle 45.' },
    ],
  },
  {
    group: 'corredores',
    slug: 'calle-84',
    shortName: 'Calle 84',
    destLabel: 'Calle 84, Barranquilla',
    lat: 11.00472,
    lng: -74.80744,
    title: 'Rutas de buses por la Calle 84 en Barranquilla',
    h1: 'Rutas por la Calle 84',
    description: 'Qué buses urbanos de Alianza Sodis, Coochofal y Coolitoral pasan por la Calle 84.',
    intro: 'Corredor comercial clave del norte conectado con Soledad y el centro.',
    match: (r) => /calle 84|c-84/.test(routeHaystack(r)),
    faqs: [
      { q: '¿Qué buses pasan por la Calle 84?', a: 'Alianza Sodis, Coochofal, Coolitoral y otras empresas urbanas.' },
    ],
  },
  {
    group: 'corredores',
    slug: 'calle-72',
    shortName: 'Calle 72',
    destLabel: 'Calle 72, Barranquilla',
    lat: 10.99382,
    lng: -74.80706,
    title: 'Rutas de buses por la Calle 72 en Barranquilla',
    h1: 'Rutas por la Calle 72',
    description: 'Rutas urbanas de Sobusa, Lolaya y Coolitoral por la Calle 72, Romelio Martínez y Zoológico.',
    intro: 'Eje comercial hacia el estadio Romelio Martínez, Zoológico y estación Joe Arroyo.',
    match: (r) => /calle 72|c-72/.test(routeHaystack(r)),
    faqs: [
      { q: '¿Qué buses pasan por la Calle 72?', a: 'Sobusa, Transportes Lolaya, Coolitoral y otras rutas urbanas.' },
    ],
  },
  {
    group: 'corredores',
    slug: 'via-40',
    shortName: 'Vía 40',
    destLabel: 'Vía 40, Barranquilla',
    lat: 11.02372,
    lng: -74.79984,
    title: 'Rutas de buses por la Vía 40 en Barranquilla',
    h1: 'Rutas por la Vía 40',
    description: 'Buses urbanos hacia la Vía 40, Puerta de Oro, Las Flores y zonas industriales.',
    intro: 'Conecta el centro con la zona industrial, Puerta de Oro y Las Flores.',
    match: (r) => /via 40/.test(routeHaystack(r)),
    faqs: [
      { q: '¿Qué buses pasan por la Vía 40?', a: 'Consulta abajo las rutas urbanas e intermunicipales registradas.' },
    ],
  },
  {
    group: 'barrios',
    slug: 'ciudadela-20-de-julio',
    shortName: 'Ciudadela 20 de Julio',
    destLabel: 'Ciudadela 20 de Julio',
    lat: 10.92845,
    lng: -74.80582,
    title: 'Rutas de buses en Ciudadela 20 de Julio',
    h1: 'Rutas en Ciudadela 20 de Julio',
    description: 'Buses urbanos y alimentadores de Transmetro desde Ciudadela 20 de Julio.',
    intro: 'Conexión hacia el centro, Calle 72, Calle 84, norte y Soledad.',
    match: (r) => /ciudadela/.test(routeHaystack(r)),
    faqs: [
      { q: '¿Qué buses salen de Ciudadela 20 de Julio?', a: 'Rutas urbanas de varias empresas y alimentadores A6-6 y A3-5 de Transmetro.' },
    ],
  },
  {
    group: 'barrios',
    slug: 'soledad-2000',
    shortName: 'Soledad 2000',
    destLabel: 'Soledad 2000',
    lat: 10.90668,
    lng: -74.78552,
    title: 'Rutas de buses en Soledad 2000 hacia Barranquilla',
    h1: 'Rutas en Soledad 2000',
    description: 'Buses urbanos de Coochofal, Sobusa y otras empresas desde Soledad 2000 a Barranquilla.',
    intro: 'Rutas directas hacia el centro, norte y Calle 84.',
    match: (r) => /soledad 2000/.test(routeHaystack(r)),
    faqs: [
      { q: '¿Qué buses pasan por Soledad 2000?', a: 'Rutas urbanas de Coochofal, Sobusa y otros operadores, más alimentador A3-2.' },
    ],
  },
  {
    group: 'barrios',
    slug: 'las-flores',
    shortName: 'Barrio Las Flores',
    destLabel: 'Barrio Las Flores',
    lat: 11.04154,
    lng: -74.82663,
    title: 'Rutas de buses en el barrio Las Flores',
    h1: 'Rutas en el barrio Las Flores',
    description: 'Buses urbanos hacia Las Flores, Ventana al Mundo y vía al Ecoparque Mallorquín.',
    intro: 'Extremo norte de la Vía 40, junto a Ventana al Mundo.',
    match: (r) => /las flores/.test(routeHaystack(r)),
    faqs: [
      { q: '¿Qué bus llega a Las Flores?', a: 'Consulta abajo las rutas urbanas registradas con cobertura en Las Flores.' },
    ],
  },
  {
    group: 'barrios',
    slug: 'caribe-verde',
    shortName: 'Caribe Verde',
    destLabel: 'Caribe Verde',
    lat: 10.95841,
    lng: -74.85128,
    title: 'Rutas de buses en Caribe Verde | RutaQuilla',
    h1: 'Rutas en Caribe Verde',
    description: 'Buses urbanos que conectan Caribe Verde y Villas de San Pablo con el centro y norte.',
    intro: 'Enlace con la Circunvalar, la Cordialidad y distintos sectores de Barranquilla.',
    match: (r) => /caribe verde/.test(routeHaystack(r)),
    faqs: [
      { q: '¿Qué buses salen de Caribe Verde?', a: 'Rutas urbanas registradas abajo; usa el planificador para opciones con transbordo.' },
    ],
  },
  {
    group: 'barrios',
    slug: 'villa-carolina',
    shortName: 'Villa Carolina',
    destLabel: 'Barrio Villa Carolina',
    lat: 11.0226,
    lng: -74.81592,
    title: 'Rutas de buses en Villa Carolina | RutaQuilla',
    h1: 'Rutas en Villa Carolina',
    description: 'Buses de La Carolina y otros operadores desde Villa Carolina al centro y Corredor Universitario.',
    intro: 'Conexión por Calle 30, Calle 17 y corredores del norte.',
    match: (r) => /villa carolina/.test(routeHaystack(r)),
    faqs: [
      { q: '¿Qué buses pasan por Villa Carolina?', a: 'Rutas de La Carolina y otros operadores urbanos listados abajo.' },
    ],
  },
];

// Sistema de diseño oficial RutaQuilla v4 ("Noche de malecón") + animaciones CSS puras
const SHARED_CSS = `
:root {
  --font-display: 'Bricolage Grotesque', system-ui, -apple-system, sans-serif;
  --font-ui: 'Geist', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  --font-mono: 'Geist Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;

  --bg: #0D1014;
  --surface: #14181E;
  --card: #1A1F27;
  --card-hover: #212733;
  --border: #262C36;
  --text: #F2EFE8;
  --text-2: #A3A9B4;
  --muted: #6E7581;
  --brand: #FFC21A;
  --brand-ink: #14171C;
  --brand-soft: rgba(255, 194, 26, 0.14);
  --mangle: #1F9D6B;
  --mangle-soft: rgba(31, 157, 107, 0.16);
  --carnaval: #E5484D;
  --carnaval-soft: rgba(229, 72, 77, 0.16);
  --caribe: #3B8BF0;
  --caribe-soft: rgba(59, 139, 240, 0.14);
}
* { box-sizing: border-box; }
html { scroll-behavior: smooth; }
body {
  margin: 0;
  font-family: var(--font-ui);
  background: var(--bg);
  color: var(--text);
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
  overflow-x: hidden;
}
a { color: var(--brand); text-decoration: none; }
a:hover { text-decoration: none; }

@keyframes rq-rise {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes rq-pulse-ring {
  0% { transform: scale(0.95); opacity: 0.75; }
  70% { transform: scale(1.9); opacity: 0; }
  100% { transform: scale(1.9); opacity: 0; }
}
.anim-in {
  animation: rq-rise 0.42s cubic-bezier(0.22, 1, 0.36, 1) both;
}
.delay-1 { animation-delay: 0.05s; }
.delay-2 { animation-delay: 0.10s; }
.delay-3 { animation-delay: 0.15s; }

.signal-bar { display: flex; height: 3px; width: 100%; }
.signal-bar span:nth-child(1) { width: 46%; background: var(--brand); }
.signal-bar span:nth-child(2) { width: 28%; background: var(--mangle); }
.signal-bar span:nth-child(3) { width: 26%; background: var(--caribe); }

header {
  background: rgba(13, 16, 20, 0.96);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--border);
  padding: 12px 18px;
  position: sticky;
  top: 0;
  z-index: 30;
}
.wrap { max-width: 1040px; margin: 0 auto; }
.header-inner { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: var(--text);
  font-family: var(--font-display);
  font-weight: 800;
  font-size: 18px;
  letter-spacing: -0.02em;
  flex-shrink: 0;
}
.brand img { width: 30px; height: 30px; border-radius: 8px; }
.brand-plate {
  background: var(--brand);
  color: var(--brand-ink);
  padding: 1px 6px;
  border-radius: 5px;
  margin-left: 2px;
}
nav { display: flex; gap: 14px; font-size: 13px; align-items: center; overflow-x: auto; }
nav a { color: var(--text-2); font-weight: 500; white-space: nowrap; transition: color 0.15s; }
nav a:hover { color: var(--text); }
.nav-cta {
  background: var(--brand);
  color: var(--brand-ink) !important;
  font-weight: 700 !important;
  padding: 7px 13px;
  border-radius: 9px;
  transition: transform 0.15s ease, filter 0.15s ease;
}
.nav-cta:hover { filter: brightness(1.06); transform: translateY(-1px); }

main { padding: 24px 18px 64px; }
.breadcrumb {
  font-size: 12px;
  color: var(--muted);
  margin-bottom: 14px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}
.breadcrumb a { color: var(--text-2); }
.breadcrumb a:hover { color: var(--brand); }

/* Hero editorial */
.hero {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 16px;
  overflow: hidden;
  margin-bottom: 24px;
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.28);
}
.livery-bar { display: flex; width: 100%; }
.livery-bar span { flex: 1; }
.hero-body { padding: 24px 24px 22px; }
.hero-split {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(290px, 0.95fr);
  gap: 24px;
  align-items: center;
}
.eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--brand);
  background: var(--brand-soft);
  border: 1px solid rgba(255, 194, 26, 0.3);
  border-radius: 999px;
  padding: 4px 10px;
  margin-bottom: 12px;
}
.dot { width: 8px; height: 8px; border-radius: 999px; display: inline-block; flex-shrink: 0; }
h1 {
  font-family: var(--font-display);
  font-size: clamp(26px, 4.2vw, 38px);
  line-height: 1.08;
  letter-spacing: -0.03em;
  font-weight: 800;
  margin: 0 0 10px;
  color: var(--text);
}
.lead {
  margin: 0 0 16px;
  color: var(--text-2);
  font-size: 15px;
  max-width: 58ch;
}
.meta-row { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 18px; }
.meta-pill {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--text-2);
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 5px 10px;
}
.meta-pill strong { color: var(--text); }
.meta-pill.fare strong { color: var(--brand); }

.cta-row { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
.btn-primary {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: var(--brand);
  color: var(--brand-ink);
  font-family: var(--font-ui);
  font-weight: 700;
  font-size: 14px;
  padding: 11px 18px;
  border-radius: 10px;
  transition: transform 0.16s ease, filter 0.16s ease;
}
.btn-primary:hover { filter: brightness(1.06); transform: translateY(-1px); }
.btn-primary .arrow, .card-go .arrow { display: inline-block; transition: transform 0.18s ease; }
.btn-primary:hover .arrow, a.card:hover .card-go .arrow, .trip-widget:hover .arrow { transform: translateX(3px); }
.btn-ghost {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  background: var(--card);
  color: var(--text);
  border: 1px solid var(--border);
  font-weight: 600;
  font-size: 13.5px;
  padding: 10px 15px;
  border-radius: 10px;
  transition: border-color 0.15s ease, background 0.15s ease;
}
.btn-ghost:hover { border-color: rgba(255, 194, 26, 0.55); background: var(--card-hover); }

/* Mini-planificador deep-link (mismo riel vertical de RouteNavigator.jsx) */
.trip-widget {
  display: block;
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 16px;
  color: var(--text);
  transition: border-color 0.18s ease, transform 0.18s ease, box-shadow 0.18s ease;
}
.trip-widget:hover {
  border-color: rgba(255, 194, 26, 0.65);
  transform: translateY(-2px);
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.34);
}
.trip-widget-title {
  font-family: var(--font-mono);
  font-size: 10.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--muted);
  margin: 0 0 12px;
}
.trip-rail { display: grid; grid-template-columns: 20px 1fr; gap: 10px; align-items: stretch; margin-bottom: 14px; }
.rail-col { display: flex; flex-direction: column; align-items: center; padding: 11px 0; }
.pin-origin { position: relative; width: 11px; height: 11px; border-radius: 999px; background: var(--mangle); }
.pin-origin::after {
  content: '';
  position: absolute;
  inset: -4px;
  border-radius: 999px;
  border: 2px solid var(--mangle);
  animation: rq-pulse-ring 2.1s ease-out infinite;
}
.rail-line { flex: 1; width: 0; border-left: 2px dashed #343C4A; margin: 5px 0; min-height: 18px; }
.pin-dest { width: 11px; height: 11px; border-radius: 3px; background: var(--carnaval); }
.trip-fields { display: flex; flex-direction: column; gap: 8px; }
.trip-field {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 9px;
  padding: 9px 11px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.trip-field.origin { border-color: rgba(31, 157, 107, 0.48); }
.trip-field.dest { border-color: rgba(229, 72, 77, 0.42); }
.trip-label { font-size: 13px; color: var(--text-2); }
.trip-label strong { color: var(--text); font-weight: 600; }
.trip-tag {
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 5px;
  white-space: nowrap;
}
.trip-tag.gps { background: var(--mangle-soft); color: #4ADE80; }
.trip-tag.fixed { background: var(--carnaval-soft); color: #FB7185; }
.trip-submit {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: var(--brand);
  color: var(--brand-ink);
  font-weight: 700;
  font-size: 13.5px;
  padding: 10px 14px;
  border-radius: 9px;
}

/* Secciones y encabezados */
.sec-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin: 28px 0 12px;
}
h2 {
  font-family: var(--font-display);
  font-size: clamp(19px, 2.6vw, 23px);
  letter-spacing: -0.02em;
  font-weight: 700;
  margin: 0;
  color: var(--text);
}
.sec-count { font-family: var(--font-mono); font-size: 12px; color: var(--muted); }

/* Grids y tarjetas */
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(275px, 1fr)); gap: 12px; }
.grid-ops { display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 12px; }
.card {
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: 13px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  color: var(--text);
  transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.18s ease, background 0.18s ease;
}
a.card:hover {
  transform: translateY(-3px);
  border-color: rgba(255, 194, 26, 0.55);
  background: var(--card-hover);
}
.card-body { padding: 14px 15px 15px; display: flex; flex-direction: column; gap: 7px; flex: 1; }
.card-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.plaqueta {
  font-family: var(--font-display);
  font-size: 17px;
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: -0.015em;
  margin: 0;
  color: var(--text);
}
.op-row { display: inline-flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 600; color: var(--text-2); }
.code-tag {
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 600;
  color: var(--text-2);
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 2px 7px;
  white-space: nowrap;
}
.fare-tag { font-family: var(--font-mono); font-size: 12px; font-weight: 700; color: var(--brand); white-space: nowrap; }
.chips { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 2px; }
.chip {
  font-size: 11px;
  color: var(--text-2);
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 999px;
  padding: 2px 8px;
}
.chip.plaqueta-chip { color: var(--text); background: rgba(255, 255, 255, 0.04); }
.card-foot {
  margin-top: auto;
  padding-top: 8px;
  border-top: 1px solid rgba(255, 255, 255, 0.05);
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: var(--muted);
}
.card-go { color: var(--brand); font-weight: 600; display: inline-flex; align-items: center; gap: 4px; }

/* Banner compacto para Transmetro en /rutas/ (equilibrado, sin protagonismo excesivo) */
.tm-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 13px;
  overflow: hidden;
  margin-top: 10px;
}
.tm-strip-body {
  padding: 15px 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  width: 100%;
}
.tm-strip h3 { font-family: var(--font-display); margin: 0 0 2px; font-size: 17px; color: var(--text); }
.tm-strip p { margin: 0; font-size: 13px; color: var(--text-2); }

/* Píldoras de enlaces cruzados y destinos */
.link-list { display: flex; flex-wrap: wrap; gap: 8px; }
.link-pill {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 999px;
  padding: 7px 13px;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--text-2);
  transition: border-color 0.15s, color 0.15s, background 0.15s;
}
.link-pill:hover { border-color: rgba(255, 194, 26, 0.55); color: var(--brand); background: var(--card); }
.link-pill.mono { font-family: var(--font-mono); color: var(--text); }

/* FAQ compacto */
.faq-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 10px; }
.faq-item {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 14px 16px;
}
.faq-item h3 { font-family: var(--font-ui); font-size: 14px; font-weight: 700; margin: 0 0 4px; color: var(--text); }
.faq-item p { margin: 0; font-size: 13px; color: var(--text-2); }

footer {
  border-top: 1px solid var(--border);
  padding: 24px 18px;
  text-align: center;
  font-size: 12.5px;
  color: var(--muted);
  background: var(--surface);
}
footer p { margin: 6px 0; }
footer a { color: var(--text-2); }
footer a:hover { color: var(--brand); }

@media (max-width: 780px) {
  .hero-split { grid-template-columns: 1fr; }
  .hero-body { padding: 18px 16px; }
}
@media (max-width: 560px) {
  nav .hide-sm { display: none; }
  .grid, .grid-ops, .faq-grid { grid-template-columns: 1fr; }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important; }
}
`;

function renderLayout({ title, description, canonicalPath, breadcrumbs, bodyHtml, jsonLd }) {
  const canonical = `${SITE_URL}${canonicalPath}`;
  const breadcrumbJsonLd = {
    '@type': 'BreadcrumbList',
    itemListElement: breadcrumbs.map((b, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: b.label,
      item: `${SITE_URL}${b.href}`,
    })),
  };

  const graph = [breadcrumbJsonLd, ...(Array.isArray(jsonLd) ? jsonLd : jsonLd ? [jsonLd] : [])];
  const breadcrumbHtml = breadcrumbs
    .map((b, i) =>
      i === breadcrumbs.length - 1
        ? `<span>${escapeHtml(b.label)}</span>`
        : `<a href="${escapeHtml(b.href)}">${escapeHtml(b.label)}</a>`
    )
    .join('<span aria-hidden="true">›</span>');

  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="referrer" content="strict-origin-when-cross-origin" />
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <meta name="robots" content="index, follow" />
    <link rel="canonical" href="${escapeHtml(canonical)}" />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="${escapeHtml(canonical)}" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:image" content="${SITE_URL}/og-image.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:locale" content="es_CO" />
    <meta property="og:site_name" content="RutaQuilla" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <meta name="twitter:image" content="${SITE_URL}/og-image.png" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="icon" type="image/png" href="/logo.png" />
    <link rel="apple-touch-icon" href="/logo.png" />
    <meta name="theme-color" content="#0D1014" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@500;600;700&display=swap" rel="stylesheet" />
    <style>${SHARED_CSS}</style>
    <script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })}</script>
  </head>
  <body>
    <div class="signal-bar"><span></span><span></span><span></span></div>
    <header>
      <div class="wrap header-inner">
        <a class="brand" href="/">
          <img src="/logo.png" alt="RutaQuilla" />
          <span>Ruta<span class="brand-plate">Quilla</span></span>
        </a>
        <nav>
          <a href="/rutas/">Empresas</a>
          <a class="hide-sm" href="/rutas/sobusa/">Sobusa</a>
          <a class="hide-sm" href="/rutas/alianza-sodis/">Sodis</a>
          <a class="hide-sm" href="/rutas/la-carolina/">La Carolina</a>
          <a class="hide-sm" href="/como-llegar/cc-viva/">C.C. Viva</a>
          <a class="nav-cta" href="/">Abrir mapa</a>
        </nav>
      </div>
    </header>
    <main class="wrap">
      <div class="breadcrumb">${breadcrumbHtml}</div>
      ${bodyHtml}
    </main>
    <footer>
      <div class="wrap">
        <p><strong style="color:#F2EFE8;">RutaQuilla</strong> · Buses urbanos y Transmetro en Barranquilla</p>
        <p>
          <a href="/">Mapa interactivo</a> ·
          <a href="/rutas/">Empresas y rutas</a> ·
          <a href="/privacidad.html">Privacidad</a> ·
          <a href="/terminos.html">Términos</a> ·
          <a href="/cookies.html">Cookies</a>
        </p>
      </div>
    </footer>
  </body>
</html>
`;
}

function renderRouteCard(r, { showOperator = true, delayIdx = 0 } = {}) {
  const opMeta = getOperatorMeta(r.o);
  const barrios = (r.b || []).map(cleanBarrio).filter(Boolean).slice(0, 5);

  let stopsHint = [];
  if (!barrios.length && r.s === 'masivo' && r.c) {
    for (const [k, list] of transmetroStopsByRoute.entries()) {
      if (normalizeText(k).startsWith(normalizeText(r.c))) {
        stopsHint = list.slice(0, 4);
        break;
      }
    }
  }

  const deepLink = buildOperatorDeepLink(r.o, r.c || r.n);
  const delayStyle = delayIdx > 0 && delayIdx <= 8 ? ` style="animation-delay:${Math.min(delayIdx * 0.03, 0.24)}s;"` : '';
  const chips = barrios.length ? barrios : stopsHint;

  return `<a class="card anim-in" href="${escapeHtml(deepLink)}"${delayStyle}>
    ${renderStripeBar(opMeta.stripes, 4)}
    <div class="card-body">
      <div class="card-top">
        <span class="op-row">${showOperator ? `<span class="dot" style="background:${escapeHtml(opMeta.color)};"></span>${escapeHtml(opMeta.label)}` : escapeHtml(routeTypeLabel(r))}</span>
        <span class="fare-tag">${escapeHtml(formatCop(r.f))}</span>
      </div>
      <h3 class="plaqueta">${escapeHtml(r.n)}</h3>
      ${chips.length ? `<div class="chips">${chips.map((c) => `<span class="chip">${escapeHtml(c)}</span>`).join('')}</div>` : ''}
      <div class="card-foot">
        <span>${r.c ? `<span class="code-tag">${escapeHtml(r.c)}</span>` : `${r.r ? 'Ida y regreso' : 'Lineal'}`}</span>
        <span class="card-go">Ver en mapa <span class="arrow">→</span></span>
      </div>
    </div>
  </a>`;
}

function renderOperatorCard(g, delayIdx = 0) {
  const plaquetas = g.routes
    .map((r) => r.n)
    .filter(Boolean)
    .slice(0, 3);
  const delayStyle = delayIdx > 0 && delayIdx <= 8 ? ` style="animation-delay:${Math.min(delayIdx * 0.03, 0.24)}s;"` : '';
  return `<a class="card anim-in" href="/rutas/${escapeHtml(g.slug)}/"${delayStyle}>
    ${renderStripeBar(g.stripes, 5)}
    <div class="card-body">
      <div class="card-top">
        <span class="op-row"><span class="dot" style="background:${escapeHtml(g.color)};"></span>${g.intermunicipalCount === g.count ? 'Intermunicipal' : 'Bus urbano'}</span>
        <span class="code-tag">${g.count} ${g.count === 1 ? 'ruta' : 'rutas'}</span>
      </div>
      <h3 class="plaqueta">${escapeHtml(g.label)}</h3>
      ${plaquetas.length ? `<div class="chips">${plaquetas.map((p) => `<span class="chip plaqueta-chip">${escapeHtml(p)}</span>`).join('')}</div>` : ''}
      <div class="card-foot">
        <span>${g.intermunicipalCount === g.count ? 'Tarifa según destino' : 'Desde $3.700'}</span>
        <span class="card-go">Ver plaquetas <span class="arrow">→</span></span>
      </div>
    </div>
  </a>`;
}

function writePage(relUrlPath, html) {
  const clean = relUrlPath.replace(/^\/+/, '');
  const targetFile = path.join(DIST_DIR, clean, 'index.html');
  fs.mkdirSync(path.dirname(targetFile), { recursive: true });
  fs.writeFileSync(targetFile, html, 'utf8');
}

const sitemapUrls = [
  { loc: `${SITE_URL}/`, priority: '1.0', changefreq: 'weekly' },
  { loc: `${SITE_URL}/rutas/`, priority: '0.95', changefreq: 'weekly' },
];

// ---- 1. HUB: /rutas/ (Buses urbanos primero, Transmetro equilibrado) ----
{
  const urbanTotal = routes.filter((r) => r.s !== 'masivo' && !r.i).length;
  const interTotal = routes.filter((r) => r.i).length;

  const renderGroupLinks = (groupName) =>
    DESTINATION_GUIDES.filter((d) => (d.group || 'lugares') === groupName)
      .map((d) => `<a class="link-pill" href="/como-llegar/${escapeHtml(d.slug)}/">${escapeHtml(d.shortName)}</a>`)
      .join('\n');

  const html = renderLayout({
    title: 'Rutas de buses en Barranquilla — Sobusa, Sodis, La Carolina | RutaQuilla',
    description:
      'Explora las 213 rutas de buses urbanos en Barranquilla: Sobusa, Alianza Sodis, Coolitoral, La Carolina, Cootrasol, Coochofal, Transmetro e intermunicipales.',
    canonicalPath: '/rutas/',
    breadcrumbs: [
      { label: 'Inicio', href: '/' },
      { label: 'Empresas y rutas', href: '/rutas/' },
    ],
    jsonLd: [
      {
        '@type': 'CollectionPage',
        name: 'Directorio de rutas de buses en Barranquilla',
        url: `${SITE_URL}/rutas/`,
        inLanguage: 'es-CO',
        description: `Catálogo de ${routes.length} rutas activas en ${operatorGroups.length} operadores de Barranquilla y su área metropolitana.`,
      },
    ],
    bodyHtml: `
      <section class="hero anim-in">
        ${renderStripeBar(['#FFC21A', '#1F9D6B', '#3B8BF0'], 4)}
        <div class="hero-body">
          <span class="eyebrow">Directorio · Barranquilla y AMB</span>
          <h1>Buses y rutas en Barranquilla</h1>
          <p class="lead">Encuentra las plaquetas de las empresas que sí usas todos los días y ábrelas directo en el mapa.</p>
          <div class="meta-row">
            <div class="meta-pill"><strong>${urbanTotal}</strong> urbanas</div>
            <div class="meta-pill"><strong>${interTotal}</strong> intermunicipales</div>
            <div class="meta-pill"><strong>${operatorGroups.length}</strong> empresas</div>
            <div class="meta-pill fare">Hoy urbana: <strong>$3.700</strong> · dom/fest <strong>$3.800</strong></div>
          </div>
          <div class="cta-row">
            <a class="btn-primary" href="/">Calcular qué bus me sirve <span class="arrow">→</span></a>
            <a class="btn-ghost" href="#destinos">Ir a un destino</a>
          </div>
        </div>
      </section>

      <div class="sec-head">
        <h2>Buses urbanos más usados en Barranquilla</h2>
        <span class="sec-count">${urbanOperators.length} empresas</span>
      </div>
      <div class="grid-ops">${urbanOperators.map((g, i) => renderOperatorCard(g, i)).join('\n')}</div>

      <div class="sec-head" id="destinos">
        <h2>¿A dónde vas? Elige tu destino</h2>
        <span class="sec-count">Destino fijado en 1 clic</span>
      </div>
      <div class="link-list" style="margin-bottom:14px;">${renderGroupLinks('lugares')}</div>
      <div class="sec-head" style="margin-top:18px;"><h2>Corredores viales</h2></div>
      <div class="link-list" style="margin-bottom:14px;">${renderGroupLinks('corredores')}</div>
      <div class="sec-head" style="margin-top:18px;"><h2>Barrios</h2></div>
      <div class="link-list" style="margin-bottom:14px;">${renderGroupLinks('barrios')}</div>
      <div class="sec-head" style="margin-top:18px;"><h2>Municipios del Atlántico</h2></div>
      <div class="link-list">${renderGroupLinks('municipios')}</div>

      ${transmetroGroup ? `
      <div class="sec-head">
        <h2>Sistema masivo</h2>
        <span class="sec-count">${transmetroGroup.count} rutas</span>
      </div>
      <div class="tm-strip anim-in">
        ${renderStripeBar(transmetroGroup.stripes, 4)}
        <div class="tm-strip-body">
          <div>
            <h3>Transmetro</h3>
            <p>Troncales S1, R1, B1 y alimentadoras (U30, A9-3, A8-3, A7-3) con paraderos oficiales.</p>
          </div>
          <a class="btn-ghost" href="/rutas/transmetro/">Ver rutas de Transmetro →</a>
        </div>
      </div>` : ''}

      <div class="sec-head">
        <h2>Rutas intermunicipales</h2>
        <span class="sec-count">${intermunicipalOperators.length} empresas</span>
      </div>
      <div class="grid-ops">${intermunicipalOperators.map((g, i) => renderOperatorCard(g, i)).join('\n')}</div>

      <div class="sec-head">
        <h2>Otras empresas</h2>
        <span class="sec-count">${minorOperators.length} operadores</span>
      </div>
      <div class="grid">${minorOperators
        .map(
          (g) => `<a class="card" href="${escapeHtml(buildOperatorDeepLink(g.name))}">
            <div class="card-body">
              <div class="card-top">
                <h3 class="plaqueta" style="font-size:15px;">${escapeHtml(g.label)}</h3>
                <span class="code-tag">${g.count} ${g.count === 1 ? 'ruta' : 'rutas'}</span>
              </div>
              <p style="margin:0;font-size:12.5px;color:var(--text-2);">${g.routes.map((r) => escapeHtml(r.n)).join(' · ')}</p>
            </div>
          </a>`
        )
        .join('\n')}</div>
    `,
  });

  writePage('/rutas', html);
}

// ---- 2. PÁGINAS DE OPERADOR (20) ----
for (const g of featuredOperatorPages) {
  const pathUrl = `/rutas/${g.slug}/`;
  sitemapUrls.push({ loc: `${SITE_URL}${pathUrl}`, priority: '0.85', changefreq: 'weekly' });

  const orderedPeers = [...urbanOperators, ...intermunicipalOperators, ...(transmetroGroup ? [transmetroGroup] : [])]
    .filter((o) => o.slug !== g.slug)
    .slice(0, 10);

  const desc = buildOperatorMetaDescription(g);
  const title = g.name === 'Transmetro'
    ? 'Rutas de Transmetro Barranquilla: troncales, alimentadoras y paraderos'
    : `Rutas de ${g.label} en Barranquilla (${g.count}) — RutaQuilla`;

  const tmQuickLinks = g.name === 'Transmetro'
    ? `<div class="sec-head"><h2>Accesos rápidos más buscados</h2></div>
       <div class="link-list">${['S1', 'R1', 'B1', 'U30', 'A9-3', 'A8-3', 'A7-3']
         .map((code) => `<a class="link-pill mono" href="${escapeHtml(buildOperatorDeepLink('Transmetro', code))}">${escapeHtml(code)} →</a>`)
         .join('\n')}</div>`
    : '';

  const html = renderLayout({
    title,
    description: desc,
    canonicalPath: pathUrl,
    breadcrumbs: [
      { label: 'Inicio', href: '/' },
      { label: 'Empresas', href: '/rutas/' },
      { label: g.label, href: pathUrl },
    ],
    jsonLd: [
      {
        '@type': 'CollectionPage',
        name: `Rutas de ${g.label} en Barranquilla`,
        url: `${SITE_URL}${pathUrl}`,
        inLanguage: 'es-CO',
        description: desc,
      },
      {
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: `¿Cuántas rutas de ${g.label} están en RutaQuilla?`,
            acceptedAnswer: { '@type': 'Answer', text: `Actualmente RutaQuilla registra ${g.count} rutas activas de ${g.label} en Barranquilla y su área metropolitana.` },
          },
          {
            '@type': 'Question',
            name: `¿Cuánto cuesta el pasaje de ${g.label}?`,
            acceptedAnswer: {
              '@type': 'Answer',
              text: g.intermunicipalCount === g.count
                ? `Las rutas intermunicipales de ${g.label} manejan tarifas desde ${formatCop(Math.min(...g.routes.map((r) => r.f || 3700)))} COP según el destino.`
                : 'La tarifa urbana estándar es $3.700 COP de lunes a sábado y $3.800 COP domingos y festivos oficiales de Colombia.',
            },
          },
        ],
      },
    ],
    bodyHtml: `
      <section class="hero anim-in">
        ${renderStripeBar(g.stripes, 5)}
        <div class="hero-body">
          <span class="eyebrow"><span class="dot" style="background:${escapeHtml(g.color)};"></span>${g.isMasivo ? 'Sistema masivo' : g.intermunicipalCount === g.count ? 'Operador intermunicipal' : 'Empresa de buses'}</span>
          <h1>Rutas de ${escapeHtml(g.label)}</h1>
          <p class="lead">${escapeHtml(g.note || `Toca cualquier plaqueta para abrir su recorrido en el mapa interactivo.`)}</p>
          <div class="meta-row">
            <div class="meta-pill"><strong>${g.count}</strong> rutas activas</div>
            <div class="meta-pill fare">${g.intermunicipalCount === g.count ? 'Tarifa según destino' : '<strong>$3.700</strong> lun–sáb · <strong>$3.800</strong> dom/fest'}</div>
          </div>
          <div class="cta-row">
            <a class="btn-primary" href="${escapeHtml(buildOperatorDeepLink(g.name))}">Abrir ${escapeHtml(g.label)} en el mapa <span class="arrow">→</span></a>
            <a class="btn-ghost" href="/rutas/">Ver otras empresas</a>
          </div>
        </div>
      </section>

      ${tmQuickLinks}

      <div class="sec-head">
        <h2>Plaquetas y recorridos</h2>
        <span class="sec-count">Toca una ruta para verla trazada</span>
      </div>
      <div class="grid">${g.routes.map((r, i) => renderRouteCard(r, { showOperator: false, delayIdx: i })).join('\n')}</div>

      <div class="sec-head"><h2>Otras empresas en Barranquilla</h2></div>
      <div class="link-list">${orderedPeers
        .map((o) => `<a class="link-pill" href="/rutas/${escapeHtml(o.slug)}/">${escapeHtml(o.label)}</a>`)
        .join('\n')}</div>
    `,
  });

  writePage(`/rutas/${g.slug}`, html);
}

// ---- 3. GUÍAS "CÓMO LLEGAR" (29) CON MINI-PLANIFICADOR DEEP-LINK ----
for (const d of DESTINATION_GUIDES) {
  const matched = routes.filter(d.match);
  // Priorizar buses urbanos famosos en las tarjetas de destino
  const sortedMatched = [...matched].sort((a, b) => {
    const ia = URBAN_PRIORITY.indexOf(a.o);
    const ib = URBAN_PRIORITY.indexOf(b.o);
    const ra = a.s === 'masivo' ? 500 : ia === -1 ? 200 : ia;
    const rb = b.s === 'masivo' ? 500 : ib === -1 ? 200 : ib;
    if (ra !== rb) return ra - rb;
    return a.o.localeCompare(b.o, 'es') || a.n.localeCompare(b.n, 'es');
  });

  const pathUrl = `/como-llegar/${d.slug}/`;
  sitemapUrls.push({ loc: `${SITE_URL}${pathUrl}`, priority: '0.9', changefreq: 'weekly' });

  const deepLink = buildDestinationDeepLink(d);
  const shownRoutes = sortedMatched.slice(0, 24);
  const extraCount = Math.max(0, sortedMatched.length - shownRoutes.length);
  const otherDests = DESTINATION_GUIDES.filter((o) => o.slug !== d.slug && (o.group || 'lugares') === (d.group || 'lugares'))
    .concat(DESTINATION_GUIDES.filter((o) => o.slug !== d.slug && (o.group || 'lugares') !== (d.group || 'lugares')))
    .slice(0, 12);

  const faqJsonLd = {
    '@type': 'FAQPage',
    mainEntity: d.faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };

  const html = renderLayout({
    title: `${d.title} | RutaQuilla`,
    description: d.description,
    canonicalPath: pathUrl,
    breadcrumbs: [
      { label: 'Inicio', href: '/' },
      { label: 'Rutas', href: '/rutas/' },
      { label: d.shortName, href: pathUrl },
    ],
    jsonLd: [faqJsonLd],
    bodyHtml: `
      <section class="hero anim-in">
        ${renderStripeBar(['#FFC21A', '#1F9D6B', '#E5484D'], 4)}
        <div class="hero-body">
          <div class="hero-split">
            <div>
              <span class="eyebrow">Guía de viaje · Barranquilla</span>
              <h1>${escapeHtml(d.h1)}</h1>
              <p class="lead">${escapeHtml(d.intro)}</p>
              <div class="meta-row" style="margin-bottom:0;">
                <div class="meta-pill"><strong>${matched.length}</strong> rutas cercanas</div>
                <div class="meta-pill fare"><strong>$3.700</strong> lun–sáb · <strong>$3.800</strong> dom/fest</div>
              </div>
            </div>

            <a class="trip-widget anim-in delay-1" href="${escapeHtml(deepLink)}" aria-label="Calcular ruta hacia ${escapeHtml(d.destLabel || d.shortName)}">
              <p class="trip-widget-title">Planifica tu viaje en 1 toque</p>
              <div class="trip-rail">
                <div class="rail-col" aria-hidden="true">
                  <span class="pin-origin"></span>
                  <span class="rail-line"></span>
                  <span class="pin-dest"></span>
                </div>
                <div class="trip-fields">
                  <div class="trip-field origin">
                    <span class="trip-label">¿Desde dónde sales?</span>
                    <span class="trip-tag gps">GPS</span>
                  </div>
                  <div class="trip-field dest">
                    <span class="trip-label"><strong>${escapeHtml(d.destLabel || d.shortName)}</strong></span>
                    <span class="trip-tag fixed">Fijado</span>
                  </div>
                </div>
              </div>
              <div class="trip-submit">Ver qué bus me sirve <span class="arrow">→</span></div>
            </a>
          </div>
        </div>
      </section>

      <div class="sec-head">
        <h2>Buses que pasan por ${escapeHtml(d.shortName)}</h2>
        <span class="sec-count">Buses urbanos primero</span>
      </div>
      <div class="grid">${shownRoutes.map((r, i) => renderRouteCard(r, { delayIdx: i })).join('\n')}</div>
      ${extraCount > 0 ? `<p style="margin:14px 0 0;font-size:13px;color:var(--text-2);">Y <strong style="color:var(--text);">${extraCount} rutas más</strong> en el <a href="${escapeHtml(deepLink)}" style="font-weight:600;">mapa interactivo →</a></p>` : ''}

      <div class="sec-head"><h2>Preguntas rápidas</h2></div>
      <div class="faq-grid">${d.faqs.map((f) => `<div class="faq-item"><h3>${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p></div>`).join('\n')}</div>

      <div class="sec-head"><h2>Otros destinos</h2></div>
      <div class="link-list">${otherDests.map((o) => `<a class="link-pill" href="/como-llegar/${escapeHtml(o.slug)}/">${escapeHtml(o.shortName)}</a>`).join('\n')}</div>
    `,
  });

  writePage(`/como-llegar/${d.slug}`, html);
}

// ---- 4. SITEMAP.XML ----
for (const legal of ['/privacidad.html', '/terminos.html', '/cookies.html', '/licencias.html']) {
  sitemapUrls.push({ loc: `${SITE_URL}${legal}`, priority: '0.3', changefreq: 'monthly' });
}

const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls
  .map(
    (u) => `  <url>
    <loc>${escapeHtml(u.loc)}</loc>
    <lastmod>${LASTMOD}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>
`;

fs.writeFileSync(path.join(DIST_DIR, 'sitemap.xml'), sitemapXml, 'utf8');

console.log(
  `[seo] Generadas ${1 + featuredOperatorPages.length + DESTINATION_GUIDES.length} páginas SEO estáticas (diseño RutaQuilla v4) y sitemap.xml (${sitemapUrls.length} URLs).`
);
