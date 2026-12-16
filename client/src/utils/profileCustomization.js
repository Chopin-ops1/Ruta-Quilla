/**
 * Utilidades de personalización pública del pasajero:
 * - Paletas de color para nombre
 * - Marcos de avatar
 * - Avatares ilustrados locales (SVG)
 * - Títulos comunitarios de Barranquilla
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
];

export const AVATAR_FRAME_PRESETS = [
  { id: 'none', label: 'Sin marco', ring: 'transparent', gradient: 'var(--border-color)' },
  { id: 'gold', label: 'Oro Quilla', ring: '#FFC21A', gradient: 'linear-gradient(135deg, #FFC21A 0%, #F59E0B 100%)' },
  { id: 'caribe', label: 'Caribe', ring: '#3B8BF0', gradient: 'linear-gradient(135deg, #3B8BF0 0%, #06B6D4 100%)' },
  { id: 'mangle', label: 'Mangle', ring: '#1F9D6B', gradient: 'linear-gradient(135deg, #1F9D6B 0%, #34D399 100%)' },
  { id: 'carnaval', label: 'Carnaval', ring: '#E5484D', gradient: 'linear-gradient(135deg, #E5484D 0%, #FFC21A 52%, #1F9D6B 100%)' },
  { id: 'aurora', label: 'Malecón', ring: '#8B5CF6', gradient: 'linear-gradient(135deg, #8B5CF6 0%, #EC4899 100%)' },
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
];

export const PROFILE_TITLE_PRESETS = [
  '',
  'Pasajero diario',
  'Ruta Norte',
  'Ruta Sur',
  'Team Transmetro',
  'Guía de barrio',
  'Explorador Quilla',
];

export function resolveAccessibleNameColor(rawHex, isDark) {
  if (!rawHex) return null;
  const upper = String(rawHex).trim().toUpperCase();
  const match = NAME_COLOR_PRESETS.find((p) => p.hex.toUpperCase() === upper);
  if (!match) return upper;
  return isDark ? match.hex : (match.lightHex || match.hex);
}

export function getFrameStyle(frameId = 'none') {
  return AVATAR_FRAME_PRESETS.find((f) => f.id === frameId) || AVATAR_FRAME_PRESETS[0];
}

/**
 * Recorta al centro (1:1) y comprime una imagen subida a WebP/JPEG <= 60 KB.
 */
export async function compressAvatarFile(file) {
  if (!file || !file.type?.startsWith('image/')) {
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
