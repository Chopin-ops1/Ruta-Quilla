/**
 * ============================================
 * RutaQuilla - Identidad Cromática de Operadores
 * ============================================
 *
 * Colores primarios y libreas reales de las 33 empresas activas
 * de Barranquilla y su área metropolitana (extraídos de fotos reales).
 *
 * Cada operador define:
 * - primary: color principal (trazado en mapa, bordes y acento)
 * - stripes: 2–3 colores predominantes de la carrocería del bus
 * - style:   'tricolor' | 'diagonal' | 'split' | 'metallic' | 'solid'
 * - textLight: color de texto con alto contraste en tema claro (Arena)
 * - textDark:  color de texto con alto contraste en tema oscuro (Noche de malecón)
 */

const OPERATOR_BRANDS = {
  Coolitoral: {
    primary: '#15803D',
    stripes: ['#15803D', '#FFFFFF', '#DC2626'],
    style: 'solid',
    textLight: '#14532D',
    textDark: '#4ADE80',
  },
  Sobusa: {
    primary: '#169C4B',
    stripes: ['#169C4B', '#DC2626', '#F8FAFC'],
    style: 'diagonal',
    textLight: '#117A3B',
    textDark: '#4ADE80',
  },
  'Alianza Sodis': {
    primary: '#1D8CF8',
    stripes: ['#1D8CF8', '#E53E3E', '#F8FAFC'],
    style: 'split',
    textLight: '#155EA8',
    textDark: '#60A5FA',
  },
  Coochofal: {
    primary: '#DC2626',
    stripes: ['#F8FAFC', '#DC2626', '#F97316'],
    style: 'split',
    textLight: '#B91C1C',
    textDark: '#F87171',
  },
  Cooasoatlan: {
    primary: '#0284C7',
    stripes: ['#0284C7', '#F8FAFC', '#EAB308'],
    style: 'tricolor',
    textLight: '#0369A1',
    textDark: '#38BDF8',
  },
  Cootrantico: {
    primary: '#EA4C1D',
    stripes: ['#EA4C1D', '#F8FAFC'],
    style: 'split',
    textLight: '#C23910',
    textDark: '#FB923C',
  },
  'Expreso Colombia ( Excolcar )': {
    primary: '#EAB308',
    stripes: ['#FACC15', '#DC2626', '#16A34A'],
    style: 'tricolor',
    textLight: '#A16207',
    textDark: '#FDE047',
  },
  'La Carolina': {
    primary: '#B89352',
    stripes: ['#C8A564', '#9A773A', '#DC2626'],
    style: 'metallic',
    textLight: '#7C5D24',
    textDark: '#E5C78B',
  },
  'Transportes Lolaya': {
    primary: '#0F7652',
    stripes: ['#0F7652', '#F59E0B', '#F8FAFC'],
    style: 'diagonal',
    textLight: '#0B5E40',
    textDark: '#34D399',
  },
  Transmecar: {
    primary: '#F5B700',
    stripes: ['#F5B700', '#18181B'],
    style: 'solid',
    textLight: '#9A6700',
    textDark: '#FACC15',
  },
  'Transportes Monterrey': {
    primary: '#164E63',
    stripes: ['#164E63', '#0E7490', '#F8FAFC'],
    style: 'metallic',
    textLight: '#155E75',
    textDark: '#67E8F9',
  },
  Trasalianco: {
    primary: '#2563EB',
    stripes: ['#F8FAFC', '#2563EB', '#DC2626'],
    style: 'tricolor',
    textLight: '#1D4ED8',
    textDark: '#60A5FA',
  },
  Transurbar: {
    primary: '#3B82F6',
    stripes: ['#3B82F6', '#E8C97A'],
    style: 'split',
    textLight: '#1D4ED8',
    textDark: '#93C5FD',
  },
  Cootrab: {
    primary: '#2D6A3E',
    stripes: ['#2D6A3E', '#EAB308', '#DC2626'],
    style: 'tricolor',
    textLight: '#1E522D',
    textDark: '#6EE7B7',
  },
  Cootracolsur: {
    primary: '#16A34A',
    stripes: ['#16A34A', '#F8FAFC'],
    style: 'solid',
    textLight: '#15803D',
    textDark: '#4ADE80',
  },
  Cootransco: {
    primary: '#B91C1C',
    stripes: ['#B91C1C', '#FACC15'],
    style: 'diagonal',
    textLight: '#991B1B',
    textDark: '#FCA5A5',
  },
  Cootransnorte: {
    primary: '#00B884',
    stripes: ['#00C48C', '#F97316'],
    style: 'diagonal',
    textLight: '#047857',
    textDark: '#34D399',
  },
  Cootransporcar: {
    primary: '#1D4E89',
    stripes: ['#1D4E89', '#EA580C', '#F8FAFC'],
    style: 'diagonal',
    textLight: '#1E3A8A',
    textDark: '#60A5FA',
  },
  Cootrasol: {
    primary: '#EA580C',
    stripes: ['#F8FAFC', '#EA580C', '#16A34A'],
    style: 'tricolor',
    textLight: '#C2410C',
    textDark: '#FB923C',
  },
  Embusa: {
    primary: '#1E3A8A',
    stripes: ['#1E3A8A', '#F8FAFC'],
    style: 'split',
    textLight: '#1E3A8A',
    textDark: '#93C5FD',
  },
  'Flota Angulo': {
    primary: '#DC2626',
    stripes: ['#F8FAFC', '#DC2626', '#1E3A8A'],
    style: 'tricolor',
    textLight: '#B91C1C',
    textDark: '#F87171',
  },
  'Flota Roja': {
    primary: '#DC2626',
    stripes: ['#DC2626', '#991B1B', '#F8FAFC'],
    style: 'solid',
    textLight: '#B91C1C',
    textDark: '#F87171',
  },
  Trasalfa: {
    primary: '#DC2626',
    stripes: ['#71717A', '#DC2626'],
    style: 'diagonal',
    textLight: '#B91C1C',
    textDark: '#F87171',
  },
  Transoledad: {
    primary: '#1D4ED8',
    stripes: ['#F8FAFC', '#1D4ED8', '#DC2626'],
    style: 'tricolor',
    textLight: '#1E40AF',
    textDark: '#60A5FA',
  },
  Transmetro: {
    primary: '#0072CE',
    stripes: ['#0072CE', '#00994C', '#FFC21A'],
    style: 'tricolor',
    textLight: '#005A9E',
    textDark: '#38BDF8',
  },
  'Transportes Costa Azul': {
    primary: '#0284C7',
    stripes: ['#0284C7', '#38BDF8', '#F8FAFC'],
    style: 'split',
    textLight: '#0369A1',
    textDark: '#38BDF8',
  },
  'Expreso del Atlantico': {
    primary: '#1E40AF',
    stripes: ['#1E40AF', '#EAB308', '#DC2626'],
    style: 'tricolor',
    textLight: '#1E3A8A',
    textDark: '#93C5FD',
  },
  Cootragal: {
    primary: '#15803D',
    stripes: ['#15803D', '#EAB308', '#F8FAFC'],
    style: 'tricolor',
    textLight: '#166534',
    textDark: '#4ADE80',
  },
  Cootransoriente: {
    primary: '#EA580C',
    stripes: ['#EA580C', '#1D4ED8', '#F8FAFC'],
    style: 'tricolor',
    textLight: '#C2410C',
    textDark: '#FB923C',
  },
  Cootransa: {
    primary: '#16A34A',
    stripes: ['#16A34A', '#DC2626', '#F8FAFC'],
    style: 'tricolor',
    textLight: '#15803D',
    textDark: '#4ADE80',
  },
  Cootransguajaro: {
    primary: '#0D9488',
    stripes: ['#0D9488', '#EAB308'],
    style: 'split',
    textLight: '#0F766E',
    textDark: '#2DD4BF',
  },
  Sotranspa: {
    primary: '#2563EB',
    stripes: ['#2563EB', '#16A34A', '#F8FAFC'],
    style: 'tricolor',
    textLight: '#1D4ED8',
    textDark: '#60A5FA',
  },
  'Tren Bocas de Ceniza': {
    primary: '#9A4D1A',
    stripes: ['#9A4D1A', '#D97706'],
    style: 'metallic',
    textLight: '#7C3A0E',
    textDark: '#FDBA74',
  },
};

function normalizeKey(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

const NORMALIZED_BRAND_MAP = new Map();
for (const [name, brand] of Object.entries(OPERATOR_BRANDS)) {
  NORMALIZED_BRAND_MAP.set(normalizeKey(name), brand);
}

export function getOperatorBrand(company, fallbackColor = '#FFC21A') {
  const key = normalizeKey(company);
  if (key && NORMALIZED_BRAND_MAP.has(key)) {
    return NORMALIZED_BRAND_MAP.get(key);
  }
  const primary = fallbackColor || '#FFC21A';
  return {
    primary,
    stripes: [primary],
    style: 'solid',
    textLight: primary,
    textDark: primary,
  };
}

export function getLiveryBackground(brand) {
  const stripes = Array.isArray(brand?.stripes) && brand.stripes.length > 0
    ? brand.stripes
    : [brand?.primary || '#FFC21A'];

  if (stripes.length === 1) return stripes[0];

  const [c1, c2, c3] = stripes;
  switch (brand?.style) {
    case 'tricolor':
      return c3
        ? `linear-gradient(135deg, ${c1} 0% 34%, ${c2} 34% 66%, ${c3} 66% 100%)`
        : `linear-gradient(135deg, ${c1} 0% 50%, ${c2} 50% 100%)`;
    case 'diagonal':
      return c3
        ? `linear-gradient(125deg, ${c1} 0% 54%, ${c2} 54% 80%, ${c3} 80% 100%)`
        : `linear-gradient(125deg, ${c1} 0% 56%, ${c2} 56% 100%)`;
    case 'split':
      return c3
        ? `linear-gradient(180deg, ${c1} 0% 50%, ${c2} 50% 82%, ${c3} 82% 100%)`
        : `linear-gradient(180deg, ${c1} 0% 55%, ${c2} 55% 100%)`;
    case 'metallic':
      return c3
        ? `linear-gradient(135deg, ${c1} 0%, ${c2} 62%, ${c3} 62% 100%)`
        : `linear-gradient(135deg, ${c1} 0%, ${c2} 100%)`;
    case 'solid':
    default:
      return c3
        ? `linear-gradient(180deg, ${c1} 0% 72%, ${c2} 72% 86%, ${c3} 86% 100%)`
        : `linear-gradient(180deg, ${c1} 0% 76%, ${c2} 76% 100%)`;
  }
}

export function getOperatorAccentBar(company, fallbackColor = '#FFC21A') {
  const brand = getOperatorBrand(company, fallbackColor);
  const stripes = Array.isArray(brand?.stripes) && brand.stripes.length > 0
    ? brand.stripes
    : [brand.primary];
  if (stripes.length === 1) return stripes[0];
  if (stripes.length === 2) {
    return `linear-gradient(90deg, ${stripes[0]} 0% 72%, ${stripes[1]} 72% 100%)`;
  }
  return `linear-gradient(90deg, ${stripes[0]} 0% 60%, ${stripes[1]} 60% 84%, ${stripes[2]} 84% 100%)`;
}

export { OPERATOR_BRANDS };
