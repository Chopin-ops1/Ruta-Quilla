/**
 * ============================================
 * RutaQuilla - Generador de Páginas SEO Estáticas
 * ============================================
 *
 * Genera páginas HTML estáticas, rápidas y 100% compatibles con la CSP
 * directamente en client/dist/ al compilar la versión web:
 * - /rutas/ (directorio completo de 213 rutas y 33 operadores)
 * - /rutas/<operador>/ (20 operadores principales con >= 3 rutas)
 * - /como-llegar/<destino>/ (13 guías de destinos clave en Barranquilla)
 * - /sitemap.xml (índice completo de URLs canónicas)
 *
 * Se omite automáticamente en builds de Android (VITE_BUILD_TARGET=android)
 * para no incrustar archivos HTML extra dentro del APK.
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

const OPERATOR_DISPLAY = {
  'Expreso Colombia ( Excolcar )': { label: 'Expreso Colombia (Excolcar)', slug: 'excolcar' },
  'Expreso del Atlantico': { label: 'Expreso del Atlántico', slug: 'expreso-del-atlantico' },
  Cootransguajaro: { label: 'Cootransguájaro', slug: 'cootransguajaro' },
  Cooasoatlan: { label: 'Cooasoatlán', slug: 'cooasoatlan' },
};

const OPERATOR_COLORS = {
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
};

const OPERATOR_NOTES = {
  Transmetro:
    'Sistema de transporte masivo de Barranquilla y Soledad. Cuenta con rutas troncales (como S1, R1, B1) y alimentadoras (A, U30). El abordaje se realiza exclusivamente en estaciones y paraderos oficiales, y los transbordos internos dentro del sistema cubren el mismo pasaje.',
  Sobusa:
    'Uno de los operadores de buses urbanos más tradicionales de Barranquilla y Soledad, con recorridos clave hacia el Centro, Calle 72, Recreo, Buenavista y el Corredor Universitario (Uninorte).',
  Coolitoral:
    'Empresa de transporte público colectivo con amplia cobertura urbana y metropolitana entre Soledad, el suroccidente, norte de Barranquilla, Buenavista y el Corredor Universitario.',
  'Alianza Sodis':
    'Operador urbano clave en Barranquilla y Soledad con recorridos por la Cordialidad, Calle 50, Calle 53, Calle 84, Boston y el Corredor Universitario.',
  Coochofal:
    'Cubre barrios del suroriente, Soledad 2000, Granabastos, La Central y rutas circulares hacia el norte, Boston y la Calle 84.',
  Cootrantico:
    'Conecta sectores como Lucero, Manga, Los Olivos y Caribe Verde con puntos centrales y comerciales de Barranquilla.',
  Transmecar:
    'Operador metropolitano con recorridos que conectan Soledad y el sur con corredores principales de Barranquilla.',
  'Transportes Lolaya':
    'Rutas urbanas que conectan la Cordialidad y el suroccidente con corredores del norte como la Calle 72, el Zoológico y el sector de Viva Barranquilla.',
  'La Carolina':
    'Rutas urbanas con fuerte presencia en Villa Carolina, Alameda del Río, Calle 17, Calle 30 y corredores universitarios.',
  'Expreso Colombia ( Excolcar )':
    'Operador con amplia cobertura intermunicipal entre Barranquilla, Puerto Colombia y municipios del Atlántico.',
  Cootragal:
    'Empresa de transporte intermunicipal que conecta a Barranquilla con municipios del departamento del Atlántico.',
  Cootransoriente:
    'Operador intermunicipal con recorridos hacia el oriente del Atlántico (Sabanagrande, Santo Tomás, Palmar de Varela y municipios cercanos).',
  'Expreso del Atlantico':
    'Rutas intermunicipales que conectan Barranquilla con diferentes municipios del Atlántico.',
  Cootransa:
    'Servicio de transporte intermunicipal en el departamento del Atlántico.',
  Cootransguajaro:
    'Rutas intermunicipales entre Barranquilla y municipios del sur y centro del Atlántico.',
};

function getOperatorMeta(opName) {
  const custom = OPERATOR_DISPLAY[opName];
  return {
    name: opName,
    label: custom?.label || opName,
    slug: custom?.slug || slugify(opName),
    color: OPERATOR_COLORS[opName] || '#FFC21A',
    note: OPERATOR_NOTES[opName] || '',
  };
}

function cleanBarrio(raw) {
  return String(raw || '').replace(/\.+$/, '').trim();
}

function cleanSnippet(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (s.length < 210) return s;
  const cut = s.lastIndexOf(' - ');
  if (cut > 80) return `${s.slice(0, cut).trim()}…`;
  return `${s.slice(0, 195).trim()}…`;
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
  }))
  .sort((a, b) => {
    // Priorizar Transmetro, Sobusa, Coolitoral, Alianza Sodis al inicio de vistas destacadas
    return b.count - a.count || a.label.localeCompare(b.label, 'es');
  });

const featuredOperatorPages = operatorGroups.filter((g) => g.count >= 3);
const minorOperators = operatorGroups.filter((g) => g.count < 3);

// Guías "Cómo llegar" / "¿Qué bus me sirve?" orientadas a búsquedas reales
const DESTINATION_GUIDES = [
  {
    slug: 'centro-barranquilla',
    shortName: 'Centro de Barranquilla',
    title: 'Cómo llegar al Centro de Barranquilla en bus',
    h1: 'Cómo llegar al Centro de Barranquilla en bus',
    description:
      'Descubre qué bus te sirve para llegar al Centro de Barranquilla y Paseo Bolívar. Lista actualizada de rutas urbanas, Transmetro, tarifas y recomendaciones.',
    intro:
      'El Centro Histórico de Barranquilla y el corredor de Paseo Bolívar concentran la mayor oferta de transporte público de la ciudad. Tanto rutas urbanas tradicionales como troncales de Transmetro llegan cerca de la Calle 30, Carrera 43, Carrera 46 y Calle 34.',
    tip:
      'Para encontrar la parada exacta más cercana a tu ubicación actual, abre el mapa interactivo de RutaQuilla, escribe "Centro de Barranquilla" o "Paseo Bolívar" como destino y compara opciones directas y con transbordo.',
    match: (r) => /\bcentro\b|paseo bolivar|barranquillita|chiquinquira/.test(routeHaystack(r)),
    faqs: [
      {
        q: '¿Qué bus me sirve para ir al Centro de Barranquilla?',
        a: 'Existen decenas de rutas urbanas y troncales de Transmetro que atraviesan el Centro, la Carrera 43, la Carrera 46 y la Calle 30. En esta guía listamos todas las rutas registradas con paso por el sector; para tu dirección exacta usa el planificador GPS de RutaQuilla.',
      },
      {
        q: '¿Cuánto cuesta el pasaje hacia el Centro de Barranquilla?',
        a: 'La tarifa urbana estándar es de $3.700 COP de lunes a sábado y $3.800 COP domingos y festivos oficiales de Colombia.',
      },
    ],
  },
  {
    slug: 'cc-viva',
    shortName: 'C.C. Viva Barranquilla',
    title: 'Qué bus me sirve para ir al C.C. Viva Barranquilla',
    h1: '¿Qué bus me sirve para ir al C.C. Viva Barranquilla?',
    description:
      'Consulta qué rutas de bus y Transmetro te llevan cerca del Centro Comercial Viva Barranquilla (Cra 51B #87-50, Alto Prado). Mapa interactivo gratis y tarifa al día.',
    intro:
      'El Centro Comercial Viva Barranquilla está ubicado en la Carrera 51B #87-50, sector de Alto Prado / Buenavista. Varias rutas directas llegan al sector y otras pasan por corredores cercanos como la Carrera 51B, Calle 84, Calle 87 y el eje Buenavista.',
    tip:
      'Si tu barrio no tiene ruta directa hasta la puerta de Viva, el planificador de RutaQuilla calcula automáticamente la mejor combinación con un solo transbordo (por ejemplo usando Transmetro o rutas del eje Calle 72 / Carrera 51B / Circunvalar).',
    match: (r) => /\bviva\b|buenavista|cra 51b|carrera 51b|alto prado/.test(routeHaystack(r)),
    faqs: [
      {
        q: '¿Qué rutas de bus pasan cerca del C.C. Viva Barranquilla?',
        a: 'Entre las rutas con referencia directa al sector están Transportes Lolaya B10-2 (Cordialidad - Calle 72 - Zoológico - Viva Éxito), Transmetro A9-3 (Buenavista) y Coolitoral B17 (Makro Circunvalar Buenavista), además de rutas del corredor Alto Prado / Buenavista.',
      },
      {
        q: '¿Qué estación de Transmetro me queda cerca de Viva?',
        a: 'La ruta alimentadora A9-3 Buenavista conecta la troncal de Transmetro con la zona norte (Buenavista y Alto Prado). Consulta el mapa de RutaQuilla para ver los paraderos exactos y la caminata final.',
      },
    ],
  },
  {
    slug: 'boston',
    shortName: 'Barrio Boston',
    title: 'Rutas de buses que pasan por Boston en Barranquilla',
    h1: 'Rutas de buses y Transmetro en el barrio Boston',
    description:
      'Consulta las rutas de buses urbanos y Transmetro que pasan por el barrio Boston en Barranquilla. Alianza Sodis, Coochofal, Cootrantico, La Carolina y más.',
    intro:
      'El barrio Boston (Localidad Norte - Centro Histórico) cuenta con conectividad hacia el sur, Soledad, la Calle 84, la Carrera 38 y el norte de Barranquilla gracias a múltiples rutas urbanas y rutas alimentadoras de Transmetro.',
    tip:
      'Usa el mapa interactivo de RutaQuilla para trazar tu viaje desde o hacia Boston y ver en tiempo real si hay desvíos o tráfico pesado reportados por la comunidad.',
    match: (r) => /\bboston\b/.test(routeHaystack(r)),
    faqs: [
      {
        q: '¿Qué rutas pasan por el barrio Boston en Barranquilla?',
        a: 'En RutaQuilla están registradas rutas de Alianza Sodis, Coochofal, Cootrantico, La Carolina, Transoledad y alimentadores de Transmetro como A7-3 (Carrera 38) y A8-3 (Prado) que atienden el entorno de Boston.',
      },
    ],
  },
  {
    slug: 'cc-buenavista',
    shortName: 'C.C. Buenavista',
    title: 'Cómo llegar al C.C. Buenavista en bus — Rutas y Transmetro',
    h1: 'Cómo llegar al C.C. Buenavista en bus',
    description:
      'Rutas de buses urbanos y Transmetro (A9-3) para llegar al Centro Comercial Buenavista y Mallplaza Buenavista en el norte de Barranquilla.',
    intro:
      'El sector de Buenavista (Calle 98 #52-115 y Mallplaza en Cra 55 #99-51) es uno de los polos comerciales más visitados del norte de Barranquilla. Aquí reunimos las rutas con cobertura registrada hacia Buenavista.',
    tip:
      'Escribe "C.C. Buenavista" o "Mallplaza Buenavista" en el planificador de RutaQuilla para ver el punto exacto de bajada y cuánto caminar.',
    match: (r) => /buenavista|mallplaza/.test(routeHaystack(r)),
    faqs: [
      {
        q: '¿Qué bus de Transmetro llega a Buenavista?',
        a: 'La ruta alimentadora A9-3 Buenavista de Transmetro conecta con la troncal y atiende el sector de Buenavista.',
      },
    ],
  },
  {
    slug: 'corredor-universitario',
    shortName: 'Corredor Universitario y Uninorte',
    title: 'Rutas al Corredor Universitario y Uninorte',
    h1: 'Qué bus te sirve para ir al Corredor Universitario y Uninorte',
    description:
      'Consulta las rutas de buses y Transmetro U30 hacia Universidad del Norte (Uninorte), Uniatlántico, Unilibre y Universidad Sergio Arboleda.',
    intro:
      'El Corredor Universitario (Vía Puerto Colombia) reúne a la Universidad del Norte, Universidad del Atlántico, Universidad Libre y Universidad Sergio Arboleda. Aquí tienes las rutas urbanas, metropolitanas y de Transmetro que atienden el sector.',
    tip:
      'Activa la capa de paraderos de Transmetro en RutaQuilla si viajas con la ruta U30 para conocer las paradas oficiales a lo largo del Corredor Universitario.',
    match: (r) => /corredor universitario|uninorte|universidad del norte|uniatlantico|\bu30\b|universidades/.test(routeHaystack(r)),
    faqs: [
      {
        q: '¿Qué ruta de Transmetro va a Uninorte y Uniatlántico?',
        a: 'La ruta U30 Corredor Universitario de Transmetro recorre la zona de universidades sobre la Vía a Puerto Colombia.',
      },
      {
        q: '¿Qué buses urbanos llegan a la Universidad del Norte?',
        a: 'Operadores como Sobusa (C14, C16, B18, B18B), Coolitoral (A1, A2), Alianza Sodis (C21B), Cootransnorte (A5) y La Carolina tienen rutas hacia el Corredor Universitario.',
      },
    ],
  },
  {
    slug: 'aeropuerto-cortissoz',
    shortName: 'Aeropuerto Ernesto Cortissoz',
    title: 'Cómo llegar al Aeropuerto Ernesto Cortissoz en bus — Rutas',
    h1: 'Cómo llegar al Aeropuerto Ernesto Cortissoz en bus',
    description:
      'Rutas de buses urbanos e intermunicipales que pasan cerca o por la vía del Aeropuerto Internacional Ernesto Cortissoz en Soledad / Barranquilla.',
    intro:
      'El Aeropuerto Internacional Ernesto Cortissoz se ubica en la autopista al aeropuerto (Soledad). Varias rutas que salen hacia Soledad y municipios del sur y oriente pasan por este corredor vial.',
    tip:
      'Algunas rutas marcadas como intermunicipales pueden manejar tarifas diferenciales respecto al pasaje urbano estándar ($3.700 / $3.800 COP). Confirma la ruta en el mapa de RutaQuilla antes de salir.',
    match: (r) => /aeropuerto|cortissoz/.test(routeHaystack(r)),
    faqs: [
      {
        q: '¿Hay buses públicos que pasen por el aeropuerto de Barranquilla?',
        a: 'Sí, existen rutas urbanas e intermunicipales que circulan por la vía al aeropuerto (Calle 30 / Autopista al Aeropuerto). Consulta el listado en esta página y calcula tu trayecto desde tu dirección en RutaQuilla.',
      },
    ],
  },
  {
    slug: 'terminal-de-transportes',
    shortName: 'Terminal de Transportes',
    title: 'Cómo llegar a la Terminal de Transportes de Barranquilla en bus',
    h1: 'Cómo llegar a la Terminal de Transportes de Barranquilla',
    description:
      'Consulta qué rutas de buses y Transmetro te llevan a la Terminal de Transportes de Barranquilla (Prolongación Murillo, Soledad).',
    intro:
      'La Terminal de Transportes de Barranquilla está ubicada en la Prolongación de la Avenida Murillo, en Soledad. Varias rutas urbanas y del sistema Transmetro conectan la ciudad con este sector.',
    tip:
      'Si llevas equipaje, verifica en RutaQuilla las opciones directas con menor caminata desde tu punto de partida hasta la entrada principal.',
    match: (r) => /\bterminal\b/.test(routeHaystack(r)),
    faqs: [
      {
        q: '¿Qué bus me lleva a la Terminal de Transportes de Barranquilla?',
        a: 'Diferentes rutas urbanas de Soledad y Barranquilla, así como rutas de Transmetro por la troncal Murillo, operan en el entorno de la Terminal. Revisa las rutas listadas abajo y calcula tu viaje paso a paso.',
      },
    ],
  },
  {
    slug: 'estadio-metropolitano',
    shortName: 'Estadio Metropolitano',
    title: 'Cómo llegar al Estadio Metropolitano en bus y Transmetro',
    h1: 'Cómo llegar al Estadio Metropolitano Roberto Meléndez en bus',
    description:
      'Rutas de buses urbanos y estaciones de Transmetro para llegar al Estadio Metropolitano en la Avenida Murillo con Circunvalar, Barranquilla.',
    intro:
      'El Estadio Metropolitano Roberto Meléndez está situado en la intersección de la Avenida Murillo (Calle 45) con la Avenida Circunvalar. En días de partido o eventos masivos, conviene revisar también los reportes ciudadanos en RutaQuilla por posibles desvíos.',
    tip:
      'La estación Joaquín Barrios Polo / Estadio Metropolitano de Transmetro se encuentra sobre la troncal Murillo, muy cerca del estadio.',
    match: (r) => /metropolitano|estadio/.test(routeHaystack(r)),
    faqs: [
      {
        q: '¿Qué estación de Transmetro queda cerca del Estadio Metropolitano?',
        a: 'La estación Joaquín Barrios Polo / Estadio Metropolitano está ubicada sobre la Troncal Murillo con Carrera 1H.',
      },
    ],
  },
  {
    slug: 'gran-malecon',
    shortName: 'Gran Malecón del Río',
    title: 'Cómo llegar al Gran Malecón del Río en bus — Rutas y Transmetro',
    h1: 'Cómo llegar al Gran Malecón del Río en bus',
    description:
      'Consulta qué bus o ruta de Transmetro te sirve para ir al Gran Malecón del Río y Caimán del Río en Barranquilla.',
    intro:
      'El Gran Malecón del Río (Avenida del Río, junto al río Magdalena) es uno de los principales espacios turísticos y gastronómicos de Barranquilla, con acceso desde la Vía 40 y la ruta de Transmetro Gran Malecón.',
    tip:
      'Busca "Gran Malecón del Río" o "Caimán del Río" en el planificador de RutaQuilla para revisar la caminata desde la parada más cercana.',
    match: (r) => /malec[oó]?n|caiman del rio|puerta de oro/.test(routeHaystack(r)),
    faqs: [
      {
        q: '¿Existe una ruta de Transmetro al Gran Malecón del Río?',
        a: 'Sí, Transmetro cuenta con servicio hacia el Gran Malecón del Río con paradas señalizadas. Revisa los detalles en el mapa interactivo de RutaQuilla.',
      },
    ],
  },
  {
    slug: 'el-prado',
    shortName: 'El Prado y Alto Prado',
    title: 'Rutas de buses en El Prado y Alto Prado — Barranquilla',
    h1: 'Rutas de buses y Transmetro en El Prado y Alto Prado',
    description:
      'Lista de rutas de buses urbanos y Transmetro con paso por El Prado, Alto Prado, Calle 53, Calle 72 y Carrera 54 en Barranquilla.',
    intro:
      'El Prado y Alto Prado son ejes históricos y empresariales de Barranquilla con una alta concentración de rutas urbanas y rutas alimentadoras de Transmetro hacia todos los puntos del área metropolitana.',
    tip:
      'Filtra por tu operador favorito o busca tu dirección exacta dentro del mapa interactivo de RutaQuilla.',
    match: (r) => /\bprado\b/.test(routeHaystack(r)),
    faqs: [
      {
        q: '¿Qué rutas de bus pasan por El Prado en Barranquilla?',
        a: 'Más de 40 rutas urbanas y alimentadoras de Transmetro (como A8-3 Prado) cubren sectores de El Prado y Alto Prado.',
      },
    ],
  },
  {
    slug: 'barranquillita',
    shortName: 'Barranquillita',
    title: 'Rutas de buses y Transmetro hacia Barranquillita',
    h1: 'Cómo llegar a Barranquillita en bus y Transmetro',
    description:
      'Consulta las rutas troncales de Transmetro (B1, B2, B10) y buses urbanos que llegan al sector comercial de Barranquillita en Barranquilla.',
    intro:
      'Barranquillita es un importante sector comercial en el centro de Barranquilla y sirve además como punto terminal de varias rutas troncales de Transmetro (B1, B2 y B10).',
    tip:
      'Activa la capa "Paraderos TM" en RutaQuilla para consultar la ubicación exacta de cada paradero en Barranquillita.',
    match: (r) => /barranquillita/.test(routeHaystack(r)),
    faqs: [
      {
        q: '¿Qué rutas de Transmetro llegan a Barranquillita?',
        a: 'Las troncales B1, B2 y B10 tienen destino y origen en el sector de Barranquillita.',
      },
    ],
  },
  {
    slug: 'soledad',
    shortName: 'Soledad',
    title: 'Rutas de buses de Soledad a Barranquilla — Horarios y Transmetro',
    h1: 'Rutas de buses entre Soledad y Barranquilla',
    description:
      'Consulta las rutas de buses urbanos, Transmetro (Portal de Soledad) y operadores que conectan Soledad 2000, Hipódromo, La Central y Los Robles con Barranquilla.',
    intro:
      'Soledad y Barranquilla conforman un área metropolitana altamente conectada por decenas de rutas de buses colectivos y por la troncal Murillo de Transmetro con origen en el Portal de Soledad.',
    tip:
      'Indica tu barrio de salida (Soledad 2000, Los Robles, Hipódromo, Villa Katanga, La Central) en el planificador de RutaQuilla para ver rutas directas o con transbordo en Transmetro.',
    match: (r) => /soledad|granabastos|hipodromo|manuela beltran|villa katanga|villa sol|los robles/.test(routeHaystack(r)),
    faqs: [
      {
        q: '¿Cuánto cuesta el pasaje de bus entre Soledad y Barranquilla?',
        a: 'Las rutas urbanas metropolitanas estándar manejan la tarifa de $3.700 COP de lunes a sábado y $3.800 COP domingos y festivos oficiales de Colombia.',
      },
    ],
  },
  {
    slug: 'puerto-colombia',
    shortName: 'Puerto Colombia',
    title: 'Rutas de buses de Barranquilla a Puerto Colombia',
    h1: 'Cómo llegar a Puerto Colombia desde Barranquilla en bus',
    description:
      'Consulta las rutas de buses y operadores (como Excolcar y rutas del Corredor Universitario) que conectan Barranquilla con Puerto Colombia.',
    intro:
      'Para viajar entre Barranquilla y Puerto Colombia existen rutas intermunicipales y metropolitanas que transitan por el Corredor Universitario y la vía costera hacia el casco urbano y el muelle.',
    tip:
      'Las rutas intermunicipales pueden aplicar tarifas diferenciales según la distancia recorrida. Revisa los detalles en el mapa interactivo de RutaQuilla.',
    match: (r) => /puerto colombia|muelle/.test(routeHaystack(r)),
    faqs: [
      {
        q: '¿Qué buses salen de Barranquilla hacia Puerto Colombia?',
        a: 'Operadores intermunicipales como Expreso Colombia (Excolcar) y otras rutas registradas en RutaQuilla conectan Barranquilla con Puerto Colombia.',
      },
    ],
  },
  // ---- Municipios del Atlántico ----
  {
    group: 'municipios',
    slug: 'malambo',
    shortName: 'Malambo',
    title: 'Rutas de buses de Barranquilla a Malambo | RutaQuilla',
    h1: 'Rutas de buses entre Barranquilla y Malambo',
    description:
      'Consulta qué buses conectan Barranquilla y Soledad con Malambo. Rutas metropolitanas e intermunicipales registradas en RutaQuilla.',
    intro:
      'Malambo se conecta con Barranquilla y Soledad principalmente a través del corredor de la Calle 30 / Vía Oriental y rutas intermunicipales y metropolitanas.',
    tip:
      'Revisa el tipo de servicio (urbano vs. intermunicipal) porque algunas rutas hacia Malambo pueden aplicar tarifas diferenciales según la distancia.',
    match: (r) => /malambo/.test(routeHaystack(r)),
    faqs: [
      {
        q: '¿Qué rutas de bus van de Barranquilla a Malambo?',
        a: 'En RutaQuilla encontrarás las rutas registradas hacia Malambo junto con sus barrios de paso y empresa operadora. Para tu punto exacto de salida, usa el planificador del mapa.',
      },
    ],
  },
  {
    group: 'municipios',
    slug: 'galapa',
    shortName: 'Galapa',
    title: 'Rutas de buses de Barranquilla a Galapa | RutaQuilla',
    h1: 'Rutas de buses entre Barranquilla y Galapa',
    description:
      'Consulta qué rutas de buses conectan Barranquilla con Galapa por la Cordialidad y vías metropolitanas.',
    intro:
      'Galapa está comunicado con Barranquilla a través del eje de la Avenida Cordialidad y rutas de empresas metropolitanas e intermunicipales.',
    tip:
      'Usa el mapa interactivo de RutaQuilla para confirmar qué ruta te queda más cerca de tu barrio en Barranquilla o Soledad.',
    match: (r) => /galapa/.test(routeHaystack(r)),
    faqs: [
      {
        q: '¿Qué bus me lleva de Barranquilla a Galapa?',
        a: 'Varias rutas metropolitanas e intermunicipales circulan entre Barranquilla y Galapa por la Cordialidad. Revisa la lista completa abajo.',
      },
    ],
  },
  {
    group: 'municipios',
    slug: 'baranoa',
    shortName: 'Baranoa',
    title: 'Rutas de buses de Barranquilla a Baranoa | RutaQuilla',
    h1: 'Rutas de buses entre Barranquilla y Baranoa',
    description:
      'Consulta las rutas intermunicipales y empresas de buses que viajan de Barranquilla a Baranoa, Atlántico.',
    intro:
      'Baranoa es uno de los municipios más transitados del centro del Atlántico y cuenta con rutas intermunicipales desde Barranquilla.',
    tip:
      'Las rutas intermunicipales manejan tarifas según el destino. Verifica el operador y su recorrido en el mapa de RutaQuilla antes de salir.',
    match: (r) => /baranoa/.test(routeHaystack(r)),
    faqs: [
      {
        q: '¿Qué empresas de buses cubren Barranquilla – Baranoa?',
        a: 'Aquí se listan todas las rutas intermunicipales registradas en RutaQuilla que pasan o llegan a Baranoa.',
      },
    ],
  },
  {
    group: 'municipios',
    slug: 'sabanalarga',
    shortName: 'Sabanalarga',
    title: 'Rutas de buses de Barranquilla a Sabanalarga | RutaQuilla',
    h1: 'Rutas de buses entre Barranquilla y Sabanalarga',
    description:
      'Consulta las rutas intermunicipales que conectan Barranquilla con Sabanalarga, Atlántico. Empresas y recorridos.',
    intro:
      'Para viajar entre Barranquilla y Sabanalarga existen rutas intermunicipales que circulan por la Cordialidad y corredores del departamento del Atlántico.',
    tip:
      'Confirma el punto de abordaje y si la ruta realiza paradas intermedias (Galapa, Baranoa) en el mapa interactivo de RutaQuilla.',
    match: (r) => /sabanalarga/.test(routeHaystack(r)),
    faqs: [
      {
        q: '¿Qué buses van de Barranquilla a Sabanalarga?',
        a: 'Consulta el listado actualizado abajo con las empresas intermunicipales registradas en RutaQuilla hacia Sabanalarga.',
      },
    ],
  },
  {
    group: 'municipios',
    slug: 'tubara',
    shortName: 'Tubará',
    title: 'Rutas de buses de Barranquilla a Tubará | RutaQuilla',
    h1: 'Rutas de buses entre Barranquilla y Tubará',
    description:
      'Rutas intermunicipales y operadores que conectan Barranquilla con Tubará en el departamento del Atlántico.',
    intro:
      'Tubará cuenta con rutas intermunicipales que conectan el municipio con Barranquilla y la zona costera del Atlántico.',
    tip:
      'Las rutas intermunicipales pueden tener tarifas y frecuencias distintas a las rutas urbanas de Barranquilla.',
    match: (r) => /tubara/.test(routeHaystack(r)),
    faqs: [
      {
        q: '¿Qué buses cubren la ruta Barranquilla – Tubará?',
        a: 'Revisa las rutas intermunicipales registradas en RutaQuilla para viajar hacia Tubará.',
      },
    ],
  },
  {
    group: 'municipios',
    slug: 'juan-de-acosta',
    shortName: 'Juan de Acosta',
    title: 'Rutas de buses de Barranquilla a Juan de Acosta',
    h1: 'Rutas de buses entre Barranquilla y Juan de Acosta',
    description:
      'Consulta las empresas y rutas intermunicipales que conectan Barranquilla con Juan de Acosta, Atlántico.',
    intro:
      'Las rutas intermunicipales entre Barranquilla y Juan de Acosta atienden el corredor occidental del Atlántico hacia las playas y corregimientos cercanos.',
    tip:
      'Abre el mapa interactivo de RutaQuilla para ubicar el recorrido completo desde tu sector en Barranquilla.',
    match: (r) => /juan de acosta/.test(routeHaystack(r)),
    faqs: [
      {
        q: '¿Qué bus sale de Barranquilla hacia Juan de Acosta?',
        a: 'En esta guía encuentras las rutas intermunicipales activas en RutaQuilla que incluyen Juan de Acosta en su recorrido.',
      },
    ],
  },
  // ---- Corredores viales ----
  {
    group: 'corredores',
    slug: 'circunvalar',
    shortName: 'Avenida Circunvalar',
    title: 'Rutas de buses por la Avenida Circunvalar | RutaQuilla',
    h1: 'Rutas de buses que pasan por la Avenida Circunvalar',
    description:
      'Consulta qué buses urbanos y rutas pasan por la Avenida Circunvalar en Barranquilla y Soledad. Barrios y operadores.',
    intro:
      'La Avenida Circunvalar es uno de los ejes viales más largos del área metropolitana de Barranquilla y conecta barrios del sur, occidente y norte como Ciudadela, Alameda del Río, Makro y Buenavista.',
    tip:
      'Para saber en qué tramo exacto de la Circunvalar pasa cada bus, consulta el trazado interactivo en RutaQuilla.',
    match: (r) => /circunvalar/.test(routeHaystack(r)),
    faqs: [
      {
        q: '¿Qué rutas de bus pasan por la Circunvalar en Barranquilla?',
        a: 'Decenas de rutas de operadores como Coolitoral, Alianza Sodis, Sobusa, Coochofal y Transmetro recorren tramos de la Avenida Circunvalar.',
      },
    ],
  },
  {
    group: 'corredores',
    slug: 'murillo',
    shortName: 'Avenida Murillo (Calle 45)',
    title: 'Rutas de buses y Transmetro por la Avenida Murillo',
    h1: 'Rutas de buses y Transmetro en la Avenida Murillo (Calle 45)',
    description:
      'Descubre qué rutas urbanas y troncales de Transmetro recorren la Avenida Murillo (Calle 45) en Barranquilla y Soledad.',
    intro:
      'La Avenida Murillo (Calle 45) alberga la principal troncal de Transmetro entre el Portal de Soledad y el Centro, además de decenas de rutas urbanas de Barranquilla.',
    tip:
      'En Transmetro recuerda abordar solo en estaciones y paraderos oficiales; los transbordos internos cubren el mismo pasaje.',
    match: (r) => /murillo/.test(routeHaystack(r)),
    faqs: [
      {
        q: '¿Qué buses pasan por Murillo en Barranquilla?',
        a: 'Además de las rutas troncales de Transmetro (S1, S2, S10, S20, S40, B1, B2), numerosas rutas urbanas circulan por tramos de la Avenida Murillo.',
      },
    ],
  },
  {
    group: 'corredores',
    slug: 'calle-84',
    shortName: 'Calle 84',
    title: 'Rutas de buses por la Calle 84 en Barranquilla | RutaQuilla',
    h1: 'Rutas de buses que pasan por la Calle 84',
    description:
      'Consulta qué buses urbanos y rutas llegan o cruzan la Calle 84 en el norte de Barranquilla. Operadores y barrios.',
    intro:
      'La Calle 84 es un corredor comercial y residencial clave del norte de Barranquilla, conectado con Soledad, el centro y el suroccidente mediante varias empresas urbanas.',
    tip:
      'Usa el planificador de RutaQuilla para encontrar la combinación más rápida según tu dirección exacta sobre la Calle 84.',
    match: (r) => /calle 84|c-84/.test(routeHaystack(r)),
    faqs: [
      {
        q: '¿Qué buses pasan por la Calle 84 en Barranquilla?',
        a: 'Alianza Sodis, Coochofal, Coolitoral y otros operadores urbanos atienden distintos tramos de la Calle 84. Consulta el listado completo abajo.',
      },
    ],
  },
  {
    group: 'corredores',
    slug: 'calle-72',
    shortName: 'Calle 72',
    title: 'Rutas de buses por la Calle 72 en Barranquilla | RutaQuilla',
    h1: 'Rutas de buses que pasan por la Calle 72',
    description:
      'Consulta qué rutas de buses urbanos y Transmetro pasan por la Calle 72 (Av. Kennedy), Estadio Romelio Martínez y Zoológico.',
    intro:
      'La Calle 72 atraviesa puntos clave de Barranquilla como el Estadio Romelio Martínez, la estación Joe Arroyo de Transmetro (Calle 74 / Cra 46) y zonas comerciales hacia el norte y suroccidente.',
    tip:
      'Desde la estación Joe Arroyo puedes combinar Transmetro con rutas alimentadoras y buses urbanos del eje de la Calle 72.',
    match: (r) => /calle 72|c-72/.test(routeHaystack(r)),
    faqs: [
      {
        q: '¿Qué buses pasan por la Calle 72 en Barranquilla?',
        a: 'Sobusa, Transportes Lolaya, Coolitoral y otras rutas urbanas recorren distintos tramos de la Calle 72.',
      },
    ],
  },
  {
    group: 'corredores',
    slug: 'via-40',
    shortName: 'Vía 40',
    title: 'Rutas de buses por la Vía 40 en Barranquilla | RutaQuilla',
    h1: 'Rutas de buses que pasan por la Vía 40',
    description:
      'Consulta qué buses urbanos llegan a la Vía 40, Puerta de Oro, Las Flores y zonas industriales de Barranquilla.',
    intro:
      'La Vía 40 conecta el centro con la zona industrial, Puerta de Oro, el Gran Malecón y el barrio Las Flores. Varias rutas urbanas e intermunicipales cubren este corredor.',
    tip:
      'Si vas a un evento en Puerta de Oro o al Gran Malecón, revisa en RutaQuilla los reportes ciudadanos por posibles desvíos.',
    match: (r) => /via 40/.test(routeHaystack(r)),
    faqs: [
      {
        q: '¿Qué rutas de bus pasan por la Vía 40 en Barranquilla?',
        a: 'Aquí encuentras las rutas activas registradas en RutaQuilla con paso por la Vía 40 y sectores aledaños.',
      },
    ],
  },
  // ---- Barrios ----
  {
    group: 'barrios',
    slug: 'ciudadela-20-de-julio',
    shortName: 'Ciudadela 20 de Julio',
    title: 'Rutas de buses en Ciudadela 20 de Julio | RutaQuilla',
    h1: 'Rutas de buses y Transmetro en Ciudadela 20 de Julio',
    description:
      'Consulta qué buses y rutas alimentadoras de Transmetro salen y pasan por Ciudadela 20 de Julio en Barranquilla.',
    intro:
      'Ciudadela 20 de Julio cuenta con amplia conectividad hacia el centro, norte, Calle 72, Calle 84 y Soledad mediante rutas urbanas y alimentadores de Transmetro.',
    tip:
      'Usa el mapa interactivo de RutaQuilla para ver el punto de abordaje más cercano dentro de Ciudadela.',
    match: (r) => /ciudadela/.test(routeHaystack(r)),
    faqs: [
      {
        q: '¿Qué ruta de Transmetro atiende Ciudadela 20 de Julio?',
        a: 'Transmetro dispone de rutas alimentadoras como A6-6 Ciudadela y A3-5 Ciudadela Metropolitana que conectan con la troncal.',
      },
    ],
  },
  {
    group: 'barrios',
    slug: 'soledad-2000',
    shortName: 'Soledad 2000',
    title: 'Rutas de buses en Soledad 2000 hacia Barranquilla',
    h1: 'Rutas de buses y Transmetro en Soledad 2000',
    description:
      'Consulta qué buses urbanos y rutas de Transmetro (A3-2) salen de Soledad 2000 hacia Barranquilla.',
    intro:
      'Soledad 2000 es uno de los sectores residenciales más grandes del área metropolitana y dispone de múltiples rutas hacia el centro, norte y Calle 84 de Barranquilla.',
    tip:
      'Puedes revisar el trazado exacto de ida y regreso en el mapa interactivo de RutaQuilla.',
    match: (r) => /soledad 2000/.test(routeHaystack(r)),
    faqs: [
      {
        q: '¿Qué ruta de Transmetro pasa por Soledad 2000?',
        a: 'La ruta alimentadora A3-2 Soledad 2000 conecta el sector con la troncal de Transmetro en Soledad.',
      },
    ],
  },
  {
    group: 'barrios',
    slug: 'las-flores',
    shortName: 'Barrio Las Flores',
    title: 'Rutas de buses en el barrio Las Flores | RutaQuilla',
    h1: 'Rutas de buses en el barrio Las Flores, Barranquilla',
    description:
      'Consulta qué rutas de buses llegan al barrio Las Flores, Ventana al Mundo y vía al Ecoparque Mallorquín en Barranquilla.',
    intro:
      'El barrio Las Flores se encuentra en el extremo norte de la Vía 40, cerca de la Ventana al Mundo y el acceso al Ecoparque Ciénaga de Mallorquín.',
    tip:
      'Revisa en RutaQuilla las opciones directas y con transbordo desde tu ubicación hasta Las Flores.',
    match: (r) => /las flores/.test(routeHaystack(r)),
    faqs: [
      {
        q: '¿Qué bus me sirve para ir a Las Flores en Barranquilla?',
        a: 'En el listado de abajo encuentras las rutas urbanas registradas en RutaQuilla con cobertura en Las Flores.',
      },
    ],
  },
  {
    group: 'barrios',
    slug: 'caribe-verde',
    shortName: 'Caribe Verde',
    title: 'Rutas de buses en Caribe Verde | RutaQuilla',
    h1: 'Rutas de buses que pasan por Caribe Verde, Barranquilla',
    description:
      'Consulta qué buses urbanos conectan Caribe Verde y Villas de San Pablo con el centro, norte y suroccidente de Barranquilla.',
    intro:
      'Caribe Verde (Localidad Suroccidente) dispone de rutas urbanas que enlazan el sector con la Avenida Circunvalar, la Cordialidad y distintos puntos de la ciudad.',
    tip:
      'Si tu destino está lejos, el planificador de RutaQuilla calcula opciones con transbordo en un solo paso.',
    match: (r) => /caribe verde/.test(routeHaystack(r)),
    faqs: [
      {
        q: '¿Qué buses salen de Caribe Verde en Barranquilla?',
        a: 'Revisa las rutas activas de empresas urbanas registradas en RutaQuilla que atienden el sector de Caribe Verde.',
      },
    ],
  },
  {
    group: 'barrios',
    slug: 'villa-carolina',
    shortName: 'Villa Carolina',
    title: 'Rutas de buses en Villa Carolina | RutaQuilla',
    h1: 'Rutas de buses que pasan por Villa Carolina, Barranquilla',
    description:
      'Consulta qué buses urbanos conectan Villa Carolina con el centro, Calle 30, Calle 17 y el Corredor Universitario.',
    intro:
      'Villa Carolina (Localidad Riomar) cuenta con rutas urbanas hacia el centro, el sur y el norte de Barranquilla, incluyendo recorridos de operadores como La Carolina y otros.',
    tip:
      'Abre el mapa de RutaQuilla para verificar en qué calle exacta pasa cada bus cerca de tu casa.',
    match: (r) => /villa carolina/.test(routeHaystack(r)),
    faqs: [
      {
        q: '¿Qué buses pasan por Villa Carolina en Barranquilla?',
        a: 'Aquí encuentras todas las rutas registradas en RutaQuilla con cobertura en Villa Carolina.',
      },
    ],
  },
];

// Estilos compartidos (mismo design system editorial oscuro de privacidad.html)
const SHARED_CSS = `
:root {
  --bg: #0d1014;
  --surface: #14171c;
  --surface-2: #1a1f27;
  --border: rgba(242, 239, 232, 0.12);
  --text: #f2efe8;
  --muted: #a6a39d;
  --brand: #ffc21a;
  --mangle: #169c4b;
  --caribe: #3b8bf0;
}
* { box-sizing: border-box; }
html { scroll-behavior: smooth; }
body {
  margin: 0;
  font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  background: var(--bg);
  color: var(--text);
  line-height: 1.6;
}
a { color: var(--brand); text-decoration: none; }
a:hover { text-decoration: underline; }
.signal-bar { display: flex; height: 4px; width: 100%; }
.signal-bar span:nth-child(1) { width: 46%; background: var(--brand); }
.signal-bar span:nth-child(2) { width: 28%; background: var(--mangle); }
.signal-bar span:nth-child(3) { width: 26%; background: var(--caribe); }
header {
  background: var(--surface);
  border-bottom: 1px solid var(--border);
  padding: 14px 18px;
  position: sticky;
  top: 0;
  z-index: 20;
}
.wrap { max-width: 980px; margin: 0 auto; }
.header-inner { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.brand { display: inline-flex; align-items: center; gap: 10px; color: var(--text); font-weight: 800; font-size: 18px; text-decoration: none; }
.brand:hover { text-decoration: none; }
.brand img { width: 32px; height: 32px; border-radius: 9px; }
nav { display: flex; gap: 14px; font-size: 13.5px; flex-wrap: wrap; align-items: center; }
nav a { color: var(--muted); font-weight: 500; }
nav a:hover { color: var(--text); text-decoration: none; }
.nav-cta {
  background: var(--brand);
  color: #0d1014 !important;
  font-weight: 700 !important;
  padding: 6px 12px;
  border-radius: 9px;
}
main { padding: 26px 18px 64px; }
.breadcrumb { font-size: 12.5px; color: var(--muted); margin-bottom: 14px; }
.breadcrumb a { color: var(--muted); }
.breadcrumb a:hover { color: var(--brand); }
.hero {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 24px 22px;
  margin-bottom: 22px;
}
.badge {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 11.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(255, 194, 26, 0.14);
  color: var(--brand);
  border: 1px solid rgba(255, 194, 26, 0.35);
  margin-bottom: 10px;
}
.badge-dot { width: 8px; height: 8px; border-radius: 999px; display: inline-block; }
h1 { margin: 0 0 10px; font-size: clamp(24px, 4vw, 34px); line-height: 1.18; letter-spacing: -0.02em; color: var(--text); }
h2 { margin: 26px 0 12px; font-size: 20px; letter-spacing: -0.015em; color: var(--text); }
h3 { margin: 0 0 6px; font-size: 16px; color: var(--text); }
.lead { margin: 0 0 16px; color: var(--muted); font-size: 15.5px; max-width: 72ch; }
.stats { display: flex; flex-wrap: wrap; gap: 10px; margin: 14px 0 18px; }
.stat {
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 8px 12px;
  font-size: 13px;
  color: var(--muted);
}
.stat strong { color: var(--text); }
.btn-primary {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: var(--brand);
  color: #0d1014;
  font-weight: 800;
  font-size: 14.5px;
  padding: 11px 18px;
  border-radius: 11px;
  text-decoration: none;
}
.btn-primary:hover { text-decoration: none; filter: brightness(1.06); }
.btn-secondary {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: var(--surface-2);
  color: var(--text);
  border: 1px solid var(--border);
  font-weight: 600;
  font-size: 14px;
  padding: 10px 16px;
  border-radius: 11px;
  text-decoration: none;
}
.btn-secondary:hover { text-decoration: none; border-color: rgba(255, 194, 26, 0.5); }
.cta-row { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; margin-top: 8px; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 12px; }
.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 13px;
  padding: 15px 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
a.card:hover { border-color: rgba(255, 194, 26, 0.55); text-decoration: none; background: var(--surface-2); }
.route-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.code-pill {
  display: inline-block;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 7px;
  background: rgba(255, 194, 26, 0.14);
  color: var(--brand);
  border: 1px solid rgba(255, 194, 26, 0.35);
}
.type-pill {
  display: inline-block;
  font-size: 11.5px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(59, 139, 240, 0.12);
  color: #8cc2ff;
  border: 1px solid rgba(59, 139, 240, 0.28);
}
.type-pill.inter {
  background: rgba(22, 156, 75, 0.12);
  color: #6ee7b7;
  border-color: rgba(22, 156, 75, 0.32);
}
.op-label { font-size: 12.5px; color: var(--brand); font-weight: 600; }
.muted { color: var(--muted); font-size: 13.5px; margin: 0; }
.small { color: var(--muted); font-size: 12.5px; margin: 0; }
.chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
.chip {
  font-size: 11.5px;
  color: #d6d3cc;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: 999px;
  padding: 2px 8px;
}
.note-box {
  background: var(--surface);
  border-left: 3px solid var(--brand);
  border-top: 1px solid var(--border);
  border-right: 1px solid var(--border);
  border-bottom: 1px solid var(--border);
  border-radius: 10px;
  padding: 14px 16px;
  margin: 18px 0;
  color: var(--muted);
  font-size: 14px;
}
.faq-item {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 14px 16px;
  margin-bottom: 10px;
}
.faq-item h3 { color: var(--text); font-size: 15px; margin-bottom: 4px; }
.faq-item p { margin: 0; color: var(--muted); font-size: 14px; }
.link-list { display: flex; flex-wrap: wrap; gap: 8px; }
.link-pill {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 7px 12px;
  font-size: 13px;
  color: var(--text);
  text-decoration: none;
}
.link-pill:hover { border-color: rgba(255, 194, 26, 0.55); color: var(--brand); text-decoration: none; }
footer {
  border-top: 1px solid var(--border);
  padding: 24px 18px;
  text-align: center;
  font-size: 13px;
  color: var(--muted);
  background: var(--surface);
}
footer p { margin: 6px 0; }
@media (max-width: 560px) {
  .hero { padding: 18px 16px; }
  .grid { grid-template-columns: 1fr; }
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
    .join(' › ');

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
    <link rel="icon" type="image/png" href="/logo.png" />
    <link rel="apple-touch-icon" href="/logo.png" />
    <meta name="theme-color" content="#0D1014" />
    <style>${SHARED_CSS}</style>
    <script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })}</script>
  </head>
  <body>
    <div class="signal-bar"><span></span><span></span><span></span></div>
    <header>
      <div class="wrap header-inner">
        <a class="brand" href="/">
          <img src="/logo.png" alt="RutaQuilla" />
          <span>RutaQuilla</span>
        </a>
        <nav>
          <a href="/rutas/">Empresas y rutas</a>
          <a href="/como-llegar/centro-barranquilla/">Centro</a>
          <a href="/como-llegar/cc-viva/">C.C. Viva</a>
          <a href="/como-llegar/corredor-universitario/">Uninorte</a>
          <a class="nav-cta" href="/">Abrir mapa gratis</a>
        </nav>
      </div>
    </header>
    <main class="wrap">
      <div class="breadcrumb">${breadcrumbHtml}</div>
      ${bodyHtml}
    </main>
    <footer>
      <div class="wrap">
        <p><strong>RutaQuilla</strong> — Rutas de buses y Transmetro en Barranquilla y su área metropolitana.</p>
        <p>
          <a href="/">Mapa interactivo</a> ·
          <a href="/rutas/">Directorio de rutas</a> ·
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

function renderRouteCard(r, { showOperator = true } = {}) {
  const opMeta = getOperatorMeta(r.o);
  const typeText = routeTypeLabel(r);
  const showOriDes = r.ori && r.des && r.ori !== 'Inicio' && r.des !== 'Destino' && r.ori !== r.des;
  const barrios = (r.b || []).map(cleanBarrio).filter(Boolean).slice(0, 8);
  const snippet = cleanSnippet(r.t);

  // Paradas reales de Transmetro si existen
  let stopsHint = [];
  if (r.s === 'masivo' && r.c) {
    for (const [k, list] of transmetroStopsByRoute.entries()) {
      if (normalizeText(k).startsWith(normalizeText(r.c))) {
        stopsHint = list.slice(0, 6);
        break;
      }
    }
  }

  return `<article class="card">
    <div class="route-head">
      <div>
        ${r.c ? `<span class="code-pill">${escapeHtml(r.c)}</span> ` : ''}
        <span class="type-pill${r.i ? ' inter' : ''}">${escapeHtml(typeText)}</span>
      </div>
      <span class="small">Desde ${escapeHtml(formatCop(r.f))}</span>
    </div>
    <h3>${escapeHtml(r.n)}</h3>
    ${showOperator ? `<div class="op-label" style="color:${escapeHtml(opMeta.color === '#164E63' ? '#67e8f9' : opMeta.color === '#1E40AF' ? '#93c5fd' : opMeta.color === '#15803D' ? '#4ade80' : opMeta.color === '#169C4B' ? '#4ade80' : opMeta.color === '#B91C1C' ? '#fca5a5' : opMeta.color === '#DC2626' ? '#f87171' : '#ffc21a')};">${escapeHtml(opMeta.label)}</div>` : ''}
    ${showOriDes ? `<p class="muted"><strong>Trayecto:</strong> ${escapeHtml(r.ori)} → ${escapeHtml(r.des)}</p>` : ''}
    ${snippet ? `<p class="small"><strong>Corredor:</strong> ${escapeHtml(snippet)}</p>` : ''}
    ${barrios.length ? `<div class="chips">${barrios.map((b) => `<span class="chip">${escapeHtml(b)}</span>`).join('')}</div>` : ''}
    ${!barrios.length && stopsHint.length ? `<div class="chips">${stopsHint.map((s) => `<span class="chip">${escapeHtml(s)}</span>`).join('')}</div>` : ''}
    <p class="small" style="margin-top:auto;padding-top:4px;">${r.r ? 'Ida y regreso' : 'Recorrido lineal'} · Pago: ${escapeHtml((r.p || ['Efectivo']).join(', '))}</p>
  </article>`;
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

// ---- 1. HUB: /rutas/ ----
{
  const urbanCount = routes.filter((r) => r.s !== 'masivo' && !r.i).length;
  const masivoCount = routes.filter((r) => r.s === 'masivo').length;
  const interCount = routes.filter((r) => r.i).length;

  const opCardsHtml = featuredOperatorPages
    .map(
      (g) => `<a class="card" href="/rutas/${escapeHtml(g.slug)}/">
        <div class="route-head">
          <span class="badge" style="margin:0;background:rgba(255,255,255,0.06);border-color:rgba(255,255,255,0.16);color:#f2efe8;">
            <span class="badge-dot" style="background:${escapeHtml(g.color)};"></span>
            ${g.isMasivo ? 'Sistema masivo' : g.intermunicipalCount === g.count ? 'Intermunicipal' : 'Transporte colectivo'}
          </span>
          <span class="small"><strong>${g.count}</strong> rutas</span>
        </div>
        <h3>${escapeHtml(g.label)}</h3>
        <p class="small">Ver listado de rutas, barrios cubiertos y detalles de pago de ${escapeHtml(g.label)} →</p>
      </a>`
    )
    .join('\n');

  const minorHtml = minorOperators
    .map(
      (g) => `<article class="card">
        <div class="route-head">
          <h3>${escapeHtml(g.label)}</h3>
          <span class="small">${g.count} ${g.count === 1 ? 'ruta' : 'rutas'}</span>
        </div>
        <p class="small">${g.routes.map((r) => `${r.c ? `[${escapeHtml(r.c)}] ` : ''}${escapeHtml(r.n)}`).join(' · ')}</p>
      </article>`
    )
    .join('\n');

  const renderGroupLinks = (groupName) =>
    DESTINATION_GUIDES.filter((d) => (d.group || 'lugares') === groupName)
      .map((d) => `<a class="link-pill" href="/como-llegar/${escapeHtml(d.slug)}/">${escapeHtml(d.shortName)}</a>`)
      .join('\n');

  const html = renderLayout({
    title: 'Rutas de buses en Barranquilla — 33 empresas | RutaQuilla',
    description:
      'Explora las 213 rutas activas y 33 empresas de buses urbanos, Transmetro e intermunicipales en Barranquilla: Sobusa, Coolitoral, Alianza Sodis, Coochofal y más.',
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
      <section class="hero">
        <span class="badge">Directorio oficial · Barranquilla y AMB</span>
        <h1>Rutas de buses y Transmetro en Barranquilla</h1>
        <p class="lead">Consulta todas las empresas y recorridos del transporte público de Barranquilla, Soledad y municipios cercanos. Busca tu ruta exacta o revisa el mapa interactivo con GPS gratis.</p>
        <div class="stats">
          <div class="stat"><strong>${routes.length}</strong> rutas activas</div>
          <div class="stat"><strong>${operatorGroups.length}</strong> empresas</div>
          <div class="stat"><strong>${urbanCount}</strong> urbanas · <strong>${masivoCount}</strong> Transmetro · <strong>${interCount}</strong> intermunicipales</div>
          <div class="stat">Tarifa urbana: <strong>$3.700</strong> lun–sáb · <strong>$3.800</strong> dom/fest</div>
        </div>
        <div class="cta-row">
          <a class="btn-primary" href="/">Calcular qué bus me sirve en el mapa →</a>
          <a class="btn-secondary" href="#destinos">Ver guías por destino</a>
        </div>
      </section>

      <h2>Empresas principales de transporte en Barranquilla</h2>
      <div class="grid">${opCardsHtml}</div>

      <h2 id="destinos">¿Cómo llegar en bus a lugares clave?</h2>
      <p class="muted" style="margin-bottom:10px;">Centros comerciales, universidades, sitios turísticos y puntos de llegada:</p>
      <div class="link-list">${renderGroupLinks('lugares')}</div>

      <h2>Corredores viales principales</h2>
      <div class="link-list">${renderGroupLinks('corredores')}</div>

      <h2>Barrios de Barranquilla y Soledad</h2>
      <div class="link-list">${renderGroupLinks('barrios')}</div>

      <h2>Municipios del Atlántico</h2>
      <div class="link-list">${renderGroupLinks('municipios')}</div>

      <h2>Otras empresas y rutas especiales</h2>
      <div class="grid">${minorHtml}</div>
    `,
  });

  writePage('/rutas', html);
}

// ---- 2. PÁGINAS DE OPERADOR (20) ----
for (const g of featuredOperatorPages) {
  const pathUrl = `/rutas/${g.slug}/`;
  sitemapUrls.push({ loc: `${SITE_URL}${pathUrl}`, priority: '0.85', changefreq: 'weekly' });

  const otherOps = featuredOperatorPages
    .filter((o) => o.slug !== g.slug)
    .slice(0, 10)
    .map((o) => `<a class="link-pill" href="/rutas/${escapeHtml(o.slug)}/">${escapeHtml(o.label)} (${o.count})</a>`)
    .join('\n');

  const desc = `Consulta las ${g.count} rutas activas de ${g.label} en Barranquilla y su área metropolitana: códigos, barrios cubiertos, tipo de servicio y tarifa al día.`;
  const cardsHtml = g.routes.map((r) => renderRouteCard(r, { showOperator: false })).join('\n');

  const html = renderLayout({
    title: `Rutas de ${g.label} en Barranquilla (${g.count} rutas) — RutaQuilla`,
    description: desc,
    canonicalPath: pathUrl,
    breadcrumbs: [
      { label: 'Inicio', href: '/' },
      { label: 'Empresas y rutas', href: '/rutas/' },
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
            name: `¿Cuántas rutas de ${g.label} están disponibles en RutaQuilla?`,
            acceptedAnswer: {
              '@type': 'Answer',
              text: `Actualmente RutaQuilla registra ${g.count} rutas activas de ${g.label} en Barranquilla y su área metropolitana.`,
            },
          },
          {
            '@type': 'Question',
            name: `¿Cuánto cuesta el pasaje de ${g.label}?`,
            acceptedAnswer: {
              '@type': 'Answer',
              text: g.intermunicipalCount === g.count
                ? `Las rutas intermunicipales de ${g.label} manejan tarifas desde ${formatCop(Math.min(...g.routes.map((r) => r.f || 3700)))} COP según el destino.`
                : 'La tarifa urbana estándar en Barranquilla es de $3.700 COP de lunes a sábado y $3.800 COP los domingos y festivos oficiales de Colombia.',
            },
          },
        ],
      },
    ],
    bodyHtml: `
      <section class="hero">
        <span class="badge"><span class="badge-dot" style="background:${escapeHtml(g.color)};"></span>${g.isMasivo ? 'Sistema masivo' : g.intermunicipalCount === g.count ? 'Operador intermunicipal' : 'Empresa de buses'}</span>
        <h1>Rutas de ${escapeHtml(g.label)} en Barranquilla</h1>
        <p class="lead">${escapeHtml(g.note || `Revisa el listado completo de las ${g.count} rutas activas de ${g.label} registradas en RutaQuilla, con códigos, trayectos y barrios cubiertos.`)}</p>
        <div class="stats">
          <div class="stat"><strong>${g.count}</strong> rutas activas</div>
          <div class="stat">${g.intermunicipalCount === g.count ? 'Servicio intermunicipal' : 'Tarifa urbana: <strong>$3.700</strong> lun–sáb · <strong>$3.800</strong> dom/fest'}</div>
        </div>
        <div class="cta-row">
          <a class="btn-primary" href="/">Ver recorridos en el mapa interactivo →</a>
          <a class="btn-secondary" href="/rutas/">Todas las empresas</a>
        </div>
      </section>

      <h2>Listado de rutas de ${escapeHtml(g.label)}</h2>
      <div class="grid">${cardsHtml}</div>

      <div class="note-box">
        <strong>¿No sabes cuál de estas rutas te queda más cerca?</strong> Abre el mapa interactivo de <a href="/">RutaQuilla</a>, ingresa tu punto de salida y tu destino, y el sistema te indica automáticamente qué bus abordar, cuánto caminar y el costo total del viaje.
      </div>

      <h2>Otras empresas de buses en Barranquilla</h2>
      <div class="link-list">${otherOps}</div>
    `,
  });

  writePage(`/rutas/${g.slug}`, html);
}

// ---- 3. GUÍAS "CÓMO LLEGAR" (13) ----
for (const d of DESTINATION_GUIDES) {
  const matched = routes.filter(d.match);
  const pathUrl = `/como-llegar/${d.slug}/`;
  sitemapUrls.push({ loc: `${SITE_URL}${pathUrl}`, priority: '0.9', changefreq: 'weekly' });

  const shownRoutes = matched.slice(0, 36);
  const extraCount = Math.max(0, matched.length - shownRoutes.length);
  const otherDests = DESTINATION_GUIDES.filter((o) => o.slug !== d.slug)
    .map((o) => `<a class="link-pill" href="/como-llegar/${escapeHtml(o.slug)}/">${escapeHtml(o.shortName)}</a>`)
    .join('\n');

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
      <section class="hero">
        <span class="badge">Guía de viaje · Barranquilla</span>
        <h1>${escapeHtml(d.h1)}</h1>
        <p class="lead">${escapeHtml(d.intro)}</p>
        <div class="stats">
          <div class="stat"><strong>${matched.length}</strong> rutas relacionadas</div>
          <div class="stat">Tarifa urbana: <strong>$3.700</strong> lun–sáb · <strong>$3.800</strong> dom/fest</div>
        </div>
        <div class="cta-row">
          <a class="btn-primary" href="/">Calcular mi ruta exacta a ${escapeHtml(d.shortName)} →</a>
          <a class="btn-secondary" href="/rutas/">Ver directorio de empresas</a>
        </div>
      </section>

      <div class="note-box">
        <strong>Consejo de viaje:</strong> ${escapeHtml(d.tip)}
      </div>

      <h2>Rutas de buses y Transmetro hacia ${escapeHtml(d.shortName)}</h2>
      <div class="grid">${shownRoutes.map((r) => renderRouteCard(r)).join('\n')}</div>
      ${extraCount > 0 ? `<p class="muted" style="margin-top:14px;">Y <strong>${extraCount} rutas adicionales</strong> disponibles en el <a href="/">planificador interactivo de RutaQuilla</a>.</p>` : ''}

      <h2>Preguntas frecuentes</h2>
      ${d.faqs.map((f) => `<div class="faq-item"><h3>${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p></div>`).join('\n')}

      <h2>Otros destinos populares en Barranquilla</h2>
      <div class="link-list">${otherDests}</div>
    `,
  });

  writePage(`/como-llegar/${d.slug}`, html);
}

// ---- 4. SITEMAP.XML ----
for (const legal of ['/privacidad.html', '/terminos.html', '/cookies.html']) {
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
  `[seo] Generadas ${1 + featuredOperatorPages.length + DESTINATION_GUIDES.length} páginas SEO estáticas y sitemap.xml (${sitemapUrls.length} URLs).`
);
