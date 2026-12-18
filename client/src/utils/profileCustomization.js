/**
 * Utilidades de personalización pública del pasajero:
 * - Paleta ampliada de colores sólidos y degradados animados para nombre (P1, P6)
 * - Marcos de avatar estáticos y animados (P2, P6)
 * - 14 Avatares ilustrados locales (SVG) (P5)
 * - Banners SVG detallados de Barranquilla (P3, P6)
 * - Flairs junto al nombre + títulos comunitarios (P4)
 * - Preferencias de acento de interfaz y marcador GPS (M2)
 * - Compresión cliente 256x256 WebP/JPEG para foto subida desde dispositivo
 */

export const NAME_COLOR_PRESETS = [
  { id: 'default', label: 'Estándar', hex: '', swatch: 'var(--text-primary)' },
  { id: 'gold', label: 'Oro Quilla', hex: '#FFC21A', lightHex: '#B45309' },
  { id: 'caribe', label: 'Azul Caribe', hex: '#3B8BF0', lightHex: '#1D4ED8' },
  { id: 'mangle', label: 'Verde Mangle', hex: '#1F9D6B', lightHex: '#047857' },
  { id: 'orange', label: 'Naranja Sol', hex: '#F97316', lightHex: '#C2410C' },
  { id: 'pink', label: 'Rosa Malecón', hex: '#EC4899', lightHex: '#BE185D' },
  { id: 'purple', label: 'Violeta', hex: '#8B5CF6', lightHex: '#6D28D9' },
  { id: 'cyan', label: 'Turquesa', hex: '#06B6D4', lightHex: '#0E7490' },
  { id: 'red', label: 'Carnaval', hex: '#E5484D', lightHex: '#B91C1C' },
  // 6 nuevos colores sólidos (P1)
  { id: 'coral', label: 'Coral Caribe', hex: '#FF6B6B', lightHex: '#DC2626' },
  { id: 'lima', label: 'Lima Tropical', hex: '#84CC16', lightHex: '#4D7C0F' },
  { id: 'menta', label: 'Menta Río', hex: '#2DD4BF', lightHex: '#0F766E' },
  { id: 'cielo', label: 'Cielo Atlántico', hex: '#38BDF8', lightHex: '#0284C7' },
  { id: 'indigo', label: 'Índigo Noche', hex: '#818CF8', lightHex: '#4338CA' },
  { id: 'cobre', label: 'Cobre Puerto', hex: '#FB923C', lightHex: '#9A3412' },
  // 5 degradados animados (P1 + desbloqueables P6)
  {
    id: 'grad-oro',
    label: 'Oro Vivo',
    hex: 'grad:oro',
    isGradient: true,
    minLevel: 2,
    gradient: 'linear-gradient(90deg, #FFC21A, #FFF3B0, #F97316, #FFC21A)',
    lightGradient: 'linear-gradient(90deg, #9A6700, #D97706, #B45309, #9A6700)',
  },
  {
    id: 'grad-caribe',
    label: 'Brisa Caribe',
    hex: 'grad:caribe',
    isGradient: true,
    minLevel: 1,
    gradient: 'linear-gradient(90deg, #3B8BF0, #2DD4BF, #38BDF8, #3B8BF0)',
    lightGradient: 'linear-gradient(90deg, #1D4ED8, #0F766E, #0284C7, #1D4ED8)',
  },
  {
    id: 'grad-carnaval',
    label: 'Carnaval',
    hex: 'grad:carnaval',
    isGradient: true,
    minLevel: 3,
    gradient: 'linear-gradient(90deg, #E5484D, #FFC21A, #1F9D6B, #E5484D)',
    lightGradient: 'linear-gradient(90deg, #B91C1C, #B45309, #047857, #B91C1C)',
  },
  {
    id: 'grad-malecon',
    label: 'Atardecer',
    hex: 'grad:malecon',
    isGradient: true,
    minLevel: 3,
    gradient: 'linear-gradient(90deg, #F97316, #EC4899, #8B5CF6, #F97316)',
    lightGradient: 'linear-gradient(90deg, #C2410C, #BE185D, #6D28D9, #C2410C)',
  },
  {
    id: 'grad-neon',
    label: 'Neón Vía 40',
    hex: 'grad:neon',
    isGradient: true,
    minLevel: 4,
    gradient: 'linear-gradient(90deg, #06B6D4, #818CF8, #EC4899, #06B6D4)',
    lightGradient: 'linear-gradient(90deg, #0E7490, #4338CA, #BE185D, #0E7490)',
  },
];

export const AVATAR_FRAME_PRESETS = [
  { id: 'none', label: 'Sin marco', ring: 'transparent', gradient: 'var(--border-color)' },
  { id: 'gold', label: 'Oro Quilla', ring: '#FFC21A', gradient: 'linear-gradient(135deg, #FFC21A 0%, #F59E0B 100%)' },
  { id: 'caribe', label: 'Caribe', ring: '#3B8BF0', gradient: 'linear-gradient(135deg, #3B8BF0 0%, #06B6D4 100%)' },
  { id: 'mangle', label: 'Mangle', ring: '#1F9D6B', gradient: 'linear-gradient(135deg, #1F9D6B 0%, #34D399 100%)' },
  { id: 'carnaval', label: 'Carnaval', ring: '#E5484D', gradient: 'linear-gradient(135deg, #E5484D 0%, #FFC21A 52%, #1F9D6B 100%)' },
  { id: 'aurora', label: 'Malecón', ring: '#8B5CF6', gradient: 'linear-gradient(135deg, #8B5CF6 0%, #EC4899 100%)' },
  // 6 nuevos marcos (3 estáticos + 3 animados P2/P6)
  { id: 'aleta', label: 'Aleta Tiburón', ring: '#E5484D', gradient: 'linear-gradient(135deg, #E5484D 0%, #FFFFFF 50%, #2563EB 100%)' },
  { id: 'atardecer', label: 'Atardecer', ring: '#F97316', gradient: 'linear-gradient(135deg, #F97316 0%, #EC4899 55%, #8B5CF6 100%)' },
  { id: 'rio', label: 'Magdalena', ring: '#0EA5E9', gradient: 'linear-gradient(135deg, #0284C7 0%, #2DD4BF 100%)' },
  { id: 'esmeralda', label: 'Esmeralda', ring: '#10B981', gradient: 'linear-gradient(135deg, #047857 0%, #84CC16 100%)' },
  { id: 'cumbia', label: 'Cumbia', ring: '#F59E0B', gradient: 'linear-gradient(135deg, #DC2626 0%, #FFC21A 100%)' },
  {
    id: 'oro-pulse',
    label: 'Oro Pulso',
    ring: 'rgba(255, 194, 26, 0.58)',
    gradient: 'linear-gradient(135deg, #FFC21A 0%, #F97316 100%)',
    animated: 'pulse',
    minLevel: 2,
  },
  {
    id: 'carnaval-spin',
    label: 'Carnaval Vivo',
    ring: '#E5484D',
    gradient: 'conic-gradient(from 0deg, #E5484D, #FFC21A, #1F9D6B, #3B8BF0, #E5484D)',
    animated: 'spin',
    minLevel: 3,
  },
  {
    id: 'neon-spin',
    label: 'Neón Vía 40',
    ring: '#06B6D4',
    gradient: 'conic-gradient(from 0deg, #06B6D4, #8B5CF6, #EC4899, #FFC21A, #06B6D4)',
    animated: 'spin',
    minLevel: 4,
  },
];

export const AVATAR_PRESETS = [
  { id: 'preset:sunbq', label: 'Sol Caribe', bg: 'linear-gradient(135deg, #F59E0B, #F97316)', accent: '#FFFBEB', shape: 'sun' },
  { id: 'preset:busbq', label: 'Bus Urbano', bg: 'linear-gradient(135deg, #1E293B, #0F172A)', accent: '#FFC21A', shape: 'bus' },
  { id: 'preset:wavebq', label: 'Río & Mar', bg: 'linear-gradient(135deg, #0284C7, #06B6D4)', accent: '#E0F2FE', shape: 'waves' },
  { id: 'preset:palmbq', label: 'Palma', bg: 'linear-gradient(135deg, #059669, #10B981)', accent: '#ECFDF5', shape: 'palm' },
  { id: 'preset:compassbq', label: 'Brújula', bg: 'linear-gradient(135deg, #2563EB, #6366F1)', accent: '#EFF6FF', shape: 'compass' },
  { id: 'preset:ventanabq', label: 'Ventana', bg: 'linear-gradient(135deg, #E11D48, #F59E0B)', accent: '#FFF1F2', shape: 'arch' },
  { id: 'preset:nightbq', label: 'Noche', bg: 'linear-gradient(135deg, #4C1D95, #7C3AED)', accent: '#F5F3FF', shape: 'moon' },
  { id: 'preset:goldbq', label: 'Dorado', bg: 'linear-gradient(135deg, #B45309, #F59E0B)', accent: '#FEF3C7', shape: 'star' },
  // 6 nuevos avatares ilustrativos de Barranquilla (P5)
  { id: 'preset:aletabq', label: 'Aleta Tiburón', bg: 'linear-gradient(135deg, #B91C1C, #1D4ED8)', accent: '#FFFFFF', shape: 'fin' },
  { id: 'preset:cayenabq', label: 'Flor Cayena', bg: 'linear-gradient(135deg, #BE123C, #F43F5E)', accent: '#FFF1F2', shape: 'cayena' },
  { id: 'preset:pumarejobq', label: 'Pumarejo', bg: 'linear-gradient(135deg, #0F172A, #1E3A8A)', accent: '#38BDF8', shape: 'bridge' },
  { id: 'preset:transmetrobq', label: 'Transmetro', bg: 'linear-gradient(135deg, #0369A1, #0EA5E9)', accent: '#F8FAFC', shape: 'tram' },
  { id: 'preset:vueltiaobq', label: 'Vueltiao', bg: 'linear-gradient(135deg, #18181B, #3F3F46)', accent: '#FDE047', shape: 'vueltiao' },
  { id: 'preset:rayobq', label: 'Madrugador', bg: 'linear-gradient(135deg, #7C2D12, #EA580C)', accent: '#FEF08A', shape: 'bolt' },
];

export const PROFILE_BANNER_PRESETS = [
  { id: 'none', label: 'Clásico', desc: 'Fondo limpio del sistema', minLevel: 1 },
  { id: 'ventana', label: 'Ventana al Mundo', desc: 'Rotonda Vía 40 y torres Tecnoglass', minLevel: 1 },
  { id: 'malecon', label: 'Gran Malecón', desc: 'Paseo ribereño y Puerta de Oro', minLevel: 1 },
  { id: 'pumarejo', label: 'Puente Pumarejo', desc: 'Pilonos y tirantes sobre el Magdalena', minLevel: 1 },
  { id: 'carnaval', label: 'Carnaval', desc: 'Marimonda, Cayena y ritmo tricolor', minLevel: 1 },
  { id: 'aleta', label: 'Aleta Tiburón', desc: 'Ventana de Campeones al atardecer', minLevel: 2 },
  { id: 'rutas', label: 'Red Quilla', desc: 'Plano vivo de corredores de Barranquilla', minLevel: 4 },
];

export const PROFILE_FLAIR_PRESETS = [
  { id: '', label: 'Ninguno', iconName: null },
  { id: 'bus', label: 'Bus', iconName: 'bus', color: '#FFC21A' },
  { id: 'palm', label: 'Palma', iconName: 'palm', color: '#1F9D6B' },
  { id: 'wave', label: 'Río', iconName: 'wave', color: '#38BDF8' },
  { id: 'bolt', label: 'Rayo', iconName: 'bolt', color: '#F97316' },
  { id: 'star', label: 'Estrella', iconName: 'star', color: '#FACC15' },
  { id: 'compass', label: 'Brújula', iconName: 'compass', color: '#3B8BF0' },
  { id: 'shield', label: 'Guía', iconName: 'shield', color: '#10B981' },
  { id: 'heart', label: 'Quilla', iconName: 'heart', color: '#E5484D' },
];

export const PROFILE_TITLE_PRESETS = [
  '',
  'Pasajero diario',
  'Ruta Norte',
  'Ruta Sur',
  'Team Transmetro',
  'Guía de barrio',
  'Explorador Quilla',
  'Madrugador',
  'Team Vía 40',
  'Brisa Caribe',
  'Cazador de Desvíos',
  'Amigo del Malecón',
  'Veterano Quilla',
];

export const APP_ACCENT_PRESETS = [
  { id: 'gold', label: 'Amarillo Bus', swatch: '#FFC21A' },
  { id: 'caribe', label: 'Azul Caribe', swatch: '#3B8BF0' },
  { id: 'mangle', label: 'Verde Mangle', swatch: '#1F9D6B' },
  { id: 'carnaval', label: 'Rojo Carnaval', swatch: '#E5484D' },
];

export const MAP_MARKER_PRESETS = [
  { id: 'classic', label: 'Punto Caribe', desc: 'Círculo clásico con pulso GPS' },
  { id: 'compass', label: 'Brújula Quilla', desc: 'Pin direccional con anillo dorado' },
  { id: 'bus', label: 'Mini-Bus', desc: 'Ícono de bus urbano amarillo en el mapa' },
];

export function isItemUnlocked(item, userLevel = 1, isAdmin = false) {
  if (isAdmin) return true;
  const req = Number(item?.minLevel) || 1;
  return (Number(userLevel) || 1) >= req;
}

export function resolveAccessibleNameColor(rawHex, isDark) {
  if (!rawHex) return null;
  const trimmed = String(rawHex).trim();
  const upper = trimmed.toUpperCase();
  const match = NAME_COLOR_PRESETS.find((p) => p.hex && p.hex.toUpperCase() === upper);
  if (!match) {
    if (trimmed.toLowerCase().startsWith('grad:')) return null;
    return /^#([0-9A-F]{3}|[0-9A-F]{6})$/.test(upper) ? upper : null;
  }
  if (match.isGradient) return null;
  return isDark ? match.hex : (match.lightHex || match.hex);
}

export function resolveNameStyle(rawColor, isDark) {
  if (!rawColor) return { color: null, gradient: null, isGradient: false };
  const trimmed = String(rawColor).trim();
  const lower = trimmed.toLowerCase();
  const match = NAME_COLOR_PRESETS.find((p) => p.hex && p.hex.toLowerCase() === lower);
  if (match?.isGradient) {
    return {
      color: null,
      gradient: isDark ? match.gradient : (match.lightGradient || match.gradient),
      isGradient: true,
    };
  }
  const safeHex = resolveAccessibleNameColor(trimmed, isDark);
  return { color: safeHex, gradient: null, isGradient: false };
}

export function getFrameStyle(frameId = 'none') {
  return AVATAR_FRAME_PRESETS.find((f) => f.id === frameId) || AVATAR_FRAME_PRESETS[0];
}

export function getBannerMeta(bannerId = 'none') {
  return PROFILE_BANNER_PRESETS.find((b) => b.id === bannerId) || PROFILE_BANNER_PRESETS[0];
}

export function getFlairMeta(flairId = '') {
  return PROFILE_FLAIR_PRESETS.find((f) => f.id === flairId) || PROFILE_FLAIR_PRESETS[0];
}

const ALLOWED_AVATAR_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

/**
 * Recorta al centro (1:1) y comprime una imagen subida a WebP/JPEG <= 60 KB.
 */
export async function compressAvatarFile(file) {
  if (!file || !ALLOWED_AVATAR_MIMES.has(file.type)) {
    throw new Error('Selecciona una imagen válida (JPG, PNG o WebP)');
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error('La imagen original supera 8 MB');
  }

  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('No se pudo leer la imagen'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Formato de imagen no compatible'));
    el.src = dataUrl;
  });

  const SIZE = 256;
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo procesar la imagen');

  const minSide = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
  const sx = Math.max(0, Math.floor(((img.naturalWidth || img.width) - minSide) / 2));
  const sy = Math.max(0, Math.floor(((img.naturalHeight || img.height) - minSide) / 2));

  ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, SIZE, SIZE);

  const tryEncode = (mime, quality) => {
    const out = canvas.toDataURL(mime, quality);
    if (!out.startsWith(`data:${mime}`)) return null;
    const base64Len = out.split(',')[1]?.length || 0;
    const byteLen = Math.floor((base64Len * 3) / 4);
    return { out, byteLen };
  };

  for (const mime of ['image/webp', 'image/jpeg']) {
    for (const q of [0.8, 0.66, 0.52, 0.4]) {
      const attempt = tryEncode(mime, q);
      if (attempt && attempt.byteLen <= 62000) {
        return attempt.out;
      }
    }
  }

  throw new Error('No se pudo comprimir la foto por debajo de 65 KB. Prueba otra imagen.');
}
