/**
 * ============================================
 * RutaQuilla - Estudio Visual Editorial (IG & FB)
 * ============================================
 *
 * Genera piezas gráficas editoriales de alta calidad (1080x1350 y 1080x1920)
 * y Reels MP4 con transiciones suaves combinando:
 * - Mapas reales de Barranquilla (CartoDB Voyager Web Mercator) con trazado exacto
 * - Capturas reales de la app web/móvil RutaQuilla en marco editorial
 * - Fotografía documental luminosa de Barranquilla
 * - Estética "Editorial Caribeño" (Papel #F7F3EA, Tinta #14171C, Tricolor Quilla)
 */

const sharp = require('sharp');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');
const ffmpegPath = require('ffmpeg-static');
const Route = require('../models/RouteModel');
const RiskZone = require('../models/RiskZoneModel');
const SocialPost = require('../models/SocialPostModel');
const { getTodayBarranquillaFare } = require('../utils/colombiaFare');
const { renderRealRouteMapBuffer, filterBarranquillaCoords } = require('./mapTileRenderer');

const execFileAsync = promisify(execFile);
const ASSETS_DIR = path.join(__dirname, '..', 'assets', 'marketing');

const renderCache = new Map();
const MAX_RENDER_CACHE = 40;
const videoCache = new Map();
const MAX_VIDEO_CACHE = 3;

const LANDMARKS_BARRANQUILLA = [
  {
    name: 'C.C. Buenavista',
    keywords: ['buenavista', 'calle 98', 'calle 99', 'carrera 53', 'carrera 51b', 'villa santos'],
    tip: 'Bájate sobre la Calle 98 o la Cra. 53 y caminas directo a la entrada.',
  },
  {
    name: 'Gran Malecón del Río',
    keywords: ['malecón', 'malecon', 'vía 40', 'via 40', 'puerta de oro', 'la loma'],
    tip: 'Llegas fácil por el corredor de la Vía 40 o conectando desde Puerta de Oro.',
  },
  {
    name: 'Universidad del Atlántico',
    keywords: ['atlántico', 'atlantico', 'puerto colombia', 'corredor universitario', 'uniatlantico'],
    tip: 'Toma los corredores hacia Puerto Colombia; en hora pico sal con 10 min extra.',
  },
  {
    name: 'Estadio Metropolitano',
    keywords: ['metropolitano', 'murillo', 'ciudadela', 'calle 45', 'estadio'],
    tip: 'La troncal de la Calle 45 (Murillo) y las rutas de Ciudadela te dejan a pasos.',
  },
  {
    name: 'Portal del Prado',
    keywords: ['portal del prado', 'calle 53', 'carrera 46', 'olaya herrera', 'prado'],
    tip: 'Bájate sobre la Cra. 46 con Calle 53, justo frente al centro comercial.',
  },
  {
    name: 'Paseo Bolívar y Centro',
    keywords: ['centro', 'paseo bolívar', 'bolivar', 'calle 30', 'carrera 44', 'carrera 45'],
    tip: 'En horas de tarde revisa en RutaQuilla el paradero exacto de regreso.',
  },
];

function escapeXml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeHex(color, fallback = '#1F9D6B') {
  return typeof color === 'string' && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(color.trim())
    ? color.trim()
    : fallback;
}

// Limpia emojis decorativos que librsvg en Linux convierte en cuadros vacíos
function cleanSvgText(str) {
  return String(str || '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function wrapLines(text, maxChars = 26, maxLines = 3) {
  const cleaned = cleanSvgText(text);
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let current = '';
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = w.slice(0, maxChars);
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, Math.max(0, maxChars - 1))}…`;
  }
  return lines;
}

function loadAssetBuffer(filename) {
  const full = path.join(ASSETS_DIR, filename);
  if (!fs.existsSync(full)) return null;
  return fs.readFileSync(full);
}

function roundedMaskSvg(w, h, rx) {
  return Buffer.from(
    `<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="${w}" height="${h}" rx="${rx}" ry="${rx}" fill="#FFFFFF"/></svg>`
  );
}

async function prepareRoundedFrame(inputBuffer, w, h, rx, position = 'center') {
  const resized = await sharp(inputBuffer)
    .resize(w, h, { fit: 'cover', position })
    .ensureAlpha()
    .png()
    .toBuffer();

  return sharp(resized)
    .composite([{ input: roundedMaskSvg(w, h, rx), blend: 'dest-in' }])
    .png()
    .toBuffer();
}

async function buildPhoneMockupBuffer(screenBuffer, frameW, frameH) {
  const bezelPad = 14;
  const screenW = frameW - bezelPad * 2;
  const screenH = frameH - bezelPad * 2;
  const roundedScreen = await prepareRoundedFrame(screenBuffer, screenW, screenH, 32, 'top');

  const bodySvg = Buffer.from(`<?xml version="1.0" encoding="UTF-8"?>
<svg width="${frameW}" height="${frameH}" viewBox="0 0 ${frameW} ${frameH}" xmlns="http://www.w3.org/2000/svg">
  <rect x="0" y="0" width="${frameW}" height="${frameH}" rx="46" fill="#14171C" stroke="#363E4D" stroke-width="3"/>
  <rect x="${bezelPad - 2}" y="${bezelPad - 2}" width="${screenW + 4}" height="${screenH + 4}" rx="34" fill="#0B0E12"/>
</svg>`);

  const notchSvg = Buffer.from(`<?xml version="1.0" encoding="UTF-8"?>
<svg width="${frameW}" height="${frameH}" viewBox="0 0 ${frameW} ${frameH}" xmlns="http://www.w3.org/2000/svg">
  <rect x="${Math.round(frameW / 2 - 44)}" y="${bezelPad + 8}" width="88" height="16" rx="8" fill="#14171C" fill-opacity="0.9"/>
  <circle cx="${Math.round(frameW / 2 + 26)}" cy="${bezelPad + 16}" r="3.5" fill="#2A3240"/>
</svg>`);

  return sharp(bodySvg)
    .composite([
      { input: roundedScreen, left: bezelPad, top: bezelPad },
      { input: notchSvg, left: 0, top: 0 },
    ])
    .png()
    .toBuffer();
}

function buildFooterSvg(W, H, ctaText, dark = false) {
  const pillY = H - 96;
  const bg = dark ? '#1B2028' : '#FFFFFF';
  const border = dark ? '#2D3544' : '#DFD7C8';
  const textCol = dark ? '#F7F3EA' : '#14171C';
  const mutedCol = dark ? '#9CA3AF' : '#6B7280';

  return `
    <rect x="48" y="${pillY}" width="${W - 96}" height="62" rx="16" fill="${bg}" stroke="${border}" stroke-width="2"/>
    <circle cx="82" cy="${pillY + 31}" r="10" fill="#FFC21A"/>
    <text x="104" y="${pillY + 39}" font-family="DejaVu Sans, Arial, sans-serif" font-size="22" font-weight="800" fill="${textCol}">${escapeXml(cleanSvgText(ctaText || 'rutaquilla.me · @ruta.quilla'))}</text>
    <text x="${W - 78}" y="${pillY + 38}" text-anchor="end" font-family="DejaVu Sans Mono, monospace" font-size="18" font-weight="700" fill="${mutedCol}">BARRANQUILLA</text>
  `;
}

/**
 * 1. Plantilla Editorial Mapa Real (Papel cálido #F7F3EA + CartoDB Voyager + Ticket inferior)
 */
async function renderRouteEditorialCard(slide, W, H) {
  const isVertical = H > 1500;
  const accent = safeHex(slide.accentColor, '#1F9D6B');
  const mapAccent = accent === '#FFC21A' ? '#0D8A58' : accent;

  const badge = cleanSvgText(slide.badge || 'RUTA DEL DÍA').toUpperCase().slice(0, 32);
  const headLines = wrapLines(slide.headline || slide.routeName || 'Movilidad en Barranquilla', 27, 2);
  const subLines = wrapLines(slide.subheadline || 'Consulta recorridos y paraderos gratis', 54, 2);

  const headY = isVertical ? 148 : 130;
  const headLineH = isVertical ? 60 : 54;
  const subY = headY + Math.max(1, headLines.length) * headLineH + 10;
  const mapTop = subY + Math.max(1, subLines.length) * 34 + 28;
  const targetTicketSpace = isVertical ? 255 : 225;

  const mapBox = {
    x: 48,
    y: mapTop,
    w: W - 96,
    h: Math.max(460, H - mapTop - targetTicketSpace - 134),
  };

  const coords = filterBarranquillaCoords(slide.coords || []);
  let mapHeroBuffer = null;
  if (coords.length >= 2) {
    mapHeroBuffer = await renderRealRouteMapBuffer(coords, {
      width: mapBox.w,
      height: mapBox.h,
      accentColor: mapAccent,
    });
  }
  if (!mapHeroBuffer) {
    const appFallback = loadAssetBuffer('app-mobile-route.png') || loadAssetBuffer('app-mobile-map.png');
    if (appFallback) {
      mapHeroBuffer = appFallback;
    }
  }

  const roundedMap = mapHeroBuffer
    ? await prepareRoundedFrame(mapHeroBuffer, mapBox.w, mapBox.h, 24, 'center')
    : null;

  const ticketY = mapBox.y + mapBox.h + 24;
  const ticketH = H - ticketY - 118;

  const codeTxt = cleanSvgText(slide.routeCode || 'BUS').slice(0, 14);
  const codeW = Math.min(240, Math.max(108, codeTxt.length * 18 + 44));
  const opTxt = cleanSvgText(slide.operator || 'TPC Barranquilla').slice(0, 36);
  const originTxt = cleanSvgText(slide.origin || 'Barranquilla').slice(0, 44);
  const destTxt = cleanSvgText(slide.destination || 'Área Metropolitana').slice(0, 44);
  const fareTxt = cleanSvgText(slide.fareLabel || '');
  const highlights = Array.isArray(slide.highlights) ? slide.highlights.slice(0, 3) : [];

  const ticketInner =
    slide.routeName || slide.origin || slide.destination
      ? `
        <rect x="76" y="${ticketY + 26}" width="${codeW}" height="42" rx="10" fill="#14171C"/>
        <text x="${76 + codeW / 2}" y="${ticketY + 54}" text-anchor="middle" font-family="DejaVu Sans Mono, monospace" font-size="22" font-weight="800" fill="#FFC21A">${escapeXml(codeTxt)}</text>
        <text x="${76 + codeW + 18}" y="${ticketY + 54}" font-family="DejaVu Sans, Arial, sans-serif" font-size="23" font-weight="700" fill="#4B5563">${escapeXml(opTxt)}</text>
        ${fareTxt ? `
          <rect x="${W - 356}" y="${ticketY + 26}" width="280" height="42" rx="10" fill="#E8F7F0" stroke="#1F9D6B" stroke-width="1.5"/>
          <text x="${W - 216}" y="${ticketY + 54}" text-anchor="middle" font-family="DejaVu Sans Mono, monospace" font-size="20" font-weight="800" fill="#136F4A">${escapeXml(fareTxt.slice(0, 26))}</text>
        ` : ''}
        <line x1="76" y1="${ticketY + 86}" x2="${W - 76}" y2="${ticketY + 86}" stroke="#E6DFD1" stroke-width="2" stroke-dasharray="7 7"/>
        <circle cx="92" cy="${ticketY + 126}" r="9" fill="#1F9D6B"/>
        <text x="116" y="${ticketY + 134}" font-family="DejaVu Sans, Arial, sans-serif" font-size="25" font-weight="700" fill="#14171C">Sale: ${escapeXml(originTxt)}</text>
        <rect x="84" y="${ticketY + 162}" width="16" height="16" rx="4" fill="#E5484D"/>
        <text x="116" y="${ticketY + 178}" font-family="DejaVu Sans, Arial, sans-serif" font-size="25" font-weight="700" fill="#14171C">Llega: ${escapeXml(destTxt)}</text>
      `
      : highlights
          .map((item, idx) => {
            const iy = ticketY + 38 + idx * Math.min(72, Math.floor((ticketH - 40) / Math.max(1, highlights.length)));
            return `
              <circle cx="88" cy="${iy}" r="7" fill="${mapAccent}"/>
              <text x="110" y="${iy + 8}" font-family="DejaVu Sans, Arial, sans-serif" font-size="25" font-weight="700" fill="#14171C">${escapeXml(cleanSvgText(item).slice(0, 56))}</text>
            `;
          })
          .join('');

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${W}" height="${H}" fill="#F7F3EA"/>
  <!-- Barra tricolor -->
  <rect x="0" y="0" width="${Math.round(W * 0.5)}" height="10" fill="#FFC21A"/>
  <rect x="${Math.round(W * 0.5)}" y="0" width="${Math.round(W * 0.25)}" height="10" fill="#1F9D6B"/>
  <rect x="${Math.round(W * 0.75)}" y="0" width="${W - Math.round(W * 0.75)}" height="10" fill="#3B8BF0"/>

  <!-- Pill superior + marca -->
  <rect x="48" y="42" width="${Math.min(480, badge.length * 14 + 54)}" height="42" rx="21" fill="#14171C"/>
  <text x="74" y="69" font-family="DejaVu Sans Mono, monospace" font-size="18" font-weight="800" fill="#FFC21A" letter-spacing="1">${escapeXml(badge)}</text>
  <text x="${W - 48}" y="69" text-anchor="end" font-family="DejaVu Sans, Arial, sans-serif" font-size="24" font-weight="800" fill="#14171C">RutaQuilla</text>

  <!-- Titular editorial -->
  ${headLines
    .map(
      (ln, idx) =>
        `<text x="48" y="${headY + idx * headLineH}" font-family="DejaVu Sans, Arial, sans-serif" font-size="${isVertical ? 50 : 46}" font-weight="800" fill="#14171C">${escapeXml(ln)}</text>`
    )
    .join('')}
  ${subLines
    .map(
      (ln, idx) =>
        `<text x="48" y="${subY + idx * 34}" font-family="DejaVu Sans, Arial, sans-serif" font-size="25" font-weight="600" fill="#525B6B">${escapeXml(ln)}</text>`
    )
    .join('')}

  <!-- Marco exterior del mapa -->
  <rect x="${mapBox.x - 2}" y="${mapBox.y - 2}" width="${mapBox.w + 4}" height="${mapBox.h + 4}" rx="26" fill="#E6DFD1"/>

  <!-- Tarjeta tiquete inferior -->
  <rect x="48" y="${ticketY}" width="${W - 96}" height="${Math.max(150, ticketH)}" rx="22" fill="#FFFFFF" stroke="#DFD7C8" stroke-width="2"/>
  ${ticketInner}

  ${buildFooterSvg(W, H, slide.cta, false)}
</svg>`;

  const base = await sharp(Buffer.from(svg)).png().toBuffer();
  const layers = roundedMap ? [{ input: roundedMap, left: mapBox.x, top: mapBox.y }] : [];

  return sharp(base)
    .composite(layers)
    .jpeg({ quality: 92, mozjpeg: true })
    .toBuffer();
}

/**
 * 2. Plantilla Showcase con Foto Real de Barranquilla + Teléfono Real de RutaQuilla
 */
async function renderAppShowcaseCard(slide, W, H, slideIndex = 0) {
  const isVertical = H > 1500;
  const bgName = isVertical ? 'bg-baq-malecon.png' : 'bg-baq-daylight.png';
  const bgRaw = loadAssetBuffer(bgName);
  const screenName = slideIndex % 2 === 1 ? 'app-mobile-map.png' : 'app-mobile-route.png';
  const screenRaw = loadAssetBuffer(screenName) || loadAssetBuffer('app-mobile-route.png');

  const badge = cleanSvgText(slide.badge || 'APP EN VIVO · RUTAQUILLA').toUpperCase().slice(0, 32);
  const headLines = wrapLines(slide.headline || 'Muévete fácil por Barranquilla', 22, 2);
  const subLines = wrapLines(slide.subheadline || 'Mira todas las rutas de bus en tiempo real desde tu celular', 36, 2);

  const phoneW = isVertical ? 520 : 410;
  const phoneH = isVertical ? 1080 : 810;
  const phoneLeft = Math.round((W - phoneW) / 2);
  const phoneTop = isVertical ? 470 : 370;

  const scrimSvg = Buffer.from(`<?xml version="1.0" encoding="UTF-8"?>
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="topScrim" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#14171C" stop-opacity="0.88"/>
      <stop offset="48%" stop-color="#14171C" stop-opacity="0.62"/>
      <stop offset="100%" stop-color="#14171C" stop-opacity="0.82"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#topScrim)"/>
  <rect x="0" y="0" width="${Math.round(W * 0.5)}" height="10" fill="#FFC21A"/>
  <rect x="${Math.round(W * 0.5)}" y="0" width="${Math.round(W * 0.25)}" height="10" fill="#1F9D6B"/>
  <rect x="${Math.round(W * 0.75)}" y="0" width="${W - Math.round(W * 0.75)}" height="10" fill="#3B8BF0"/>

  <!-- Pill badge -->
  <rect x="${Math.round(W / 2 - Math.min(440, badge.length * 14 + 54) / 2)}" y="${isVertical ? 88 : 56}" width="${Math.min(440, badge.length * 14 + 54)}" height="42" rx="21" fill="#FFC21A"/>
  <text x="${Math.round(W / 2)}" y="${isVertical ? 115 : 83}" text-anchor="middle" font-family="DejaVu Sans Mono, monospace" font-size="18" font-weight="800" fill="#14171C" letter-spacing="1">${escapeXml(badge)}</text>

  <!-- Titular centrado editorial -->
  ${headLines
    .map(
      (ln, idx) =>
        `<text x="${Math.round(W / 2)}" y="${(isVertical ? 204 : 162) + idx * 62}" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="${isVertical ? 54 : 50}" font-weight="800" fill="#FFFFFF">${escapeXml(ln)}</text>`
    )
    .join('')}
  ${subLines
    .map(
      (ln, idx) =>
        `<text x="${Math.round(W / 2)}" y="${(isVertical ? 204 : 162) + Math.max(1, headLines.length) * 62 + 12 + idx * 34}" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="25" font-weight="600" fill="#E2E8F0">${escapeXml(ln)}</text>`
    )
    .join('')}

  ${buildFooterSvg(W, H, slide.cta || 'Gratis en rutaquilla.me', true)}
</svg>`);

  let baseImg = bgRaw
    ? sharp(bgRaw).resize(W, H, { fit: 'cover' })
    : sharp({
        create: { width: W, height: H, channels: 4, background: { r: 20, g: 23, b: 28, alpha: 1 } },
      });

  const layers = [{ input: scrimSvg, left: 0, top: 0 }];
  if (screenRaw) {
    const phoneBuf = await buildPhoneMockupBuffer(screenRaw, phoneW, phoneH);
    layers.push({ input: phoneBuf, left: phoneLeft, top: phoneTop });
  }

  return baseImg
    .composite(layers)
    .jpeg({ quality: 92, mozjpeg: true })
    .toBuffer();
}

/**
 * 3. Plantilla Guía / Tiquete de Tarifa o Alerta (Editorial #F7F3EA)
 */
async function renderEditorialGuideCard(slide, W, H) {
  const isVertical = H > 1500;
  const accent = safeHex(slide.accentColor, '#FFC21A');
  const badge = cleanSvgText(slide.badge || 'GUÍA RUTAQUILLA').toUpperCase().slice(0, 32);
  const headLines = wrapLines(slide.headline || '¿Cuánto vale el pasaje hoy?', 23, 2);
  const subLines = wrapLines(slide.subheadline || 'Tarifa oficial vigente en Barranquilla', 38, 2);
  const items = Array.isArray(slide.highlights) ? slide.highlights.slice(0, 3) : [];

  const screenRaw = loadAssetBuffer('app-mobile-route.png') || loadAssetBuffer('app-mobile-map.png');
  const previewW = W - 96;
  const previewH = isVertical ? 600 : 300;
  const previewY = H - previewH - 122;
  const roundedPreview = screenRaw
    ? await prepareRoundedFrame(screenRaw, previewW, previewH, 22, 'bottom')
    : null;

  const listStartY = isVertical ? 520 : 388;
  const rowStep = isVertical ? 175 : 114;

  const itemsSvg = items
    .map((item, idx) => {
      const ry = listStartY + idx * rowStep;
      const lines = wrapLines(item, 36, 2);
      return `
        <rect x="48" y="${ry}" width="${W - 96}" height="${rowStep - 16}" rx="20" fill="#FFFFFF" stroke="#DFD7C8" stroke-width="2"/>
        <rect x="48" y="${ry}" width="10" height="${rowStep - 16}" rx="5" fill="${accent}"/>
        ${lines
          .map(
            (ln, li) =>
              `<text x="84" y="${ry + (lines.length === 1 ? Math.round((rowStep - 16) / 2 + 10) : 44 + li * 36)}" font-family="DejaVu Sans, Arial, sans-serif" font-size="27" font-weight="700" fill="#14171C">${escapeXml(ln)}</text>`
          )
          .join('')}
      `;
    })
    .join('');

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${W}" height="${H}" fill="#F7F3EA"/>
  <!-- Cabecera amarilla señalética -->
  <rect x="0" y="0" width="${W}" height="${isVertical ? 470 : 350}" fill="#FFC21A"/>
  <rect x="48" y="48" width="${Math.min(460, badge.length * 14 + 54)}" height="42" rx="21" fill="#14171C"/>
  <text x="74" y="75" font-family="DejaVu Sans Mono, monospace" font-size="18" font-weight="800" fill="#FFC21A" letter-spacing="1">${escapeXml(badge)}</text>
  <text x="${W - 48}" y="75" text-anchor="end" font-family="DejaVu Sans, Arial, sans-serif" font-size="24" font-weight="800" fill="#14171C">RutaQuilla</text>

  ${headLines
    .map(
      (ln, idx) =>
        `<text x="48" y="${(isVertical ? 168 : 150) + idx * 62}" font-family="DejaVu Sans, Arial, sans-serif" font-size="${isVertical ? 54 : 50}" font-weight="800" fill="#14171C">${escapeXml(ln)}</text>`
    )
    .join('')}
  ${subLines
    .map(
      (ln, idx) =>
        `<text x="48" y="${(isVertical ? 168 : 150) + Math.max(1, headLines.length) * 62 + 16 + idx * 34}" font-family="DejaVu Sans, Arial, sans-serif" font-size="26" font-weight="700" fill="#2A2F38">${escapeXml(ln)}</text>`
    )
    .join('')}

  ${itemsSvg}

  <rect x="46" y="${previewY - 2}" width="${previewW + 4}" height="${previewH + 4}" rx="24" fill="#DFD7C8"/>
  ${buildFooterSvg(W, H, slide.cta, false)}
</svg>`;

  const base = await sharp(Buffer.from(svg)).png().toBuffer();
  const layers = roundedPreview ? [{ input: roundedPreview, left: 48, top: previewY }] : [];

  return sharp(base)
    .composite(layers)
    .jpeg({ quality: 92, mozjpeg: true })
    .toBuffer();
}

/**
 * Fallback SVG síncrono compatible con exportaciones previas.
 */
function buildSlideSvg(post, slideIndex = 0) {
  const isVertical = post?.kind === 'story' || post?.kind === 'reel';
  const W = 1080;
  const H = isVertical ? 1920 : 1350;
  const slide = Array.isArray(post?.slides) && post.slides[slideIndex]
    ? post.slides[slideIndex]
    : (post?.slides?.[0] || {});
  const head = escapeXml(cleanSvgText(slide.headline || post?.title || 'RutaQuilla Barranquilla'));
  const sub = escapeXml(cleanSvgText(slide.subheadline || 'Transporte público en Barranquilla'));
  const cta = escapeXml(cleanSvgText(slide.cta || 'rutaquilla.me · @ruta.quilla'));

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${W}" height="${H}" fill="#F7F3EA"/>
  <rect x="0" y="0" width="${W}" height="10" fill="#FFC21A"/>
  <text x="56" y="140" font-family="DejaVu Sans, Arial, sans-serif" font-size="48" font-weight="800" fill="#14171C">${head}</text>
  <text x="56" y="210" font-family="DejaVu Sans, Arial, sans-serif" font-size="26" font-weight="600" fill="#4B5563">${sub}</text>
  <text x="56" y="${H - 64}" font-family="DejaVu Sans, Arial, sans-serif" font-size="24" font-weight="800" fill="#14171C">${cta}</text>
</svg>`;
}

/**
 * Renderiza un slide específico de un SocialPost a Buffer JPEG editorial optimizado.
 */
async function renderSlideToJpeg(post, slideIndex = 0) {
  const key = `v2:${post?._id || 'preview'}:${slideIndex}:${post?.updatedAt ? new Date(post.updatedAt).getTime() : 0}`;
  const cached = renderCache.get(key);
  if (cached) return cached;

  const isVertical = post?.kind === 'story' || post?.kind === 'reel';
  const W = 1080;
  const H = isVertical ? 1920 : 1350;
  const slides = Array.isArray(post?.slides) ? post.slides : [];
  const slide = slides[slideIndex] || slides[0] || {};
  const hasRealCoords = filterBarranquillaCoords(slide.coords || []).length >= 2;
  const template = post?.template || 'route_spotlight';

  let jpegBuffer;
  if (template === 'app_promo') {
    jpegBuffer = await renderAppShowcaseCard(slide, W, H, slideIndex);
  } else if (post?.kind === 'reel') {
    // Alternancia editorial en escenas de Reels: Gancho foto+app -> Mapa real -> App -> CTA guía
    if (slideIndex === 0) {
      jpegBuffer = await renderAppShowcaseCard(slide, W, H, 0);
    } else if (hasRealCoords || slideIndex === 1) {
      jpegBuffer = await renderRouteEditorialCard(slide, W, H);
    } else if (slideIndex === 2) {
      jpegBuffer = await renderAppShowcaseCard(slide, W, H, 1);
    } else {
      jpegBuffer = await renderEditorialGuideCard(slide, W, H);
    }
  } else if (hasRealCoords || template === 'route_spotlight' || (template === 'how_to_get' && slideIndex > 0 && slideIndex < slides.length - 1)) {
    jpegBuffer = await renderRouteEditorialCard(slide, W, H);
  } else if (template === 'how_to_get' && slideIndex === 0) {
    jpegBuffer = await renderAppShowcaseCard(slide, W, H, 0);
  } else {
    jpegBuffer = await renderEditorialGuideCard(slide, W, H);
  }

  if (renderCache.size >= MAX_RENDER_CACHE) {
    const firstKey = renderCache.keys().next().value;
    if (firstKey) renderCache.delete(firstKey);
  }
  renderCache.set(key, jpegBuffer);
  return jpegBuffer;
}

/**
 * Construye hasta 4 escenas para renderizar un Reel MP4 editorial.
 */
function buildReelStoryboardSlides(post) {
  const existing = Array.isArray(post?.slides) ? post.slides : [];
  if (existing.length >= 2) {
    return existing.slice(0, 4);
  }

  const base = existing[0] || {};
  const hook = post?.videoScript?.hook || base.headline || post?.title || 'RutaQuilla Barranquilla';
  return [
    {
      ...base,
      badge: 'REEL · BARRANQUILLA',
      headline: hook,
      subheadline: 'Encuentra en segundos qué bus te deja más cerca',
      cta: 'rutaquilla.me',
    },
    {
      ...base,
      badge: 'RECORRIDO EN EL MAPA',
      headline: base.routeName || 'Trazado real por Barranquilla',
      subheadline: base.operator || 'Paraderos y recorrido verificado',
      cta: 'rutaquilla.me',
    },
    {
      badge: 'EN VIVO DESDE TU CELULAR',
      headline: 'Mira paraderos y tarifas al instante',
      subheadline: 'Transmetro, Sobusa, Coolitoral, Alianza Sodis y más',
      cta: 'Web y App Android gratis',
    },
    {
      badge: 'PRUÉBALO HOY',
      headline: 'No vuelvas a preguntar qué bus coger',
      subheadline: 'Entra ya o descarga la App Android',
      highlights: [
        'Web gratuita: rutaquilla.me',
        'App Android liviana e instalable',
        'Síguenos en @ruta.quilla',
      ],
      cta: 'rutaquilla.me · @ruta.quilla',
    },
  ];
}

/**
 * Renderiza un Reel automático MP4 (720x1280, H.264 + AAC silencioso, ~10.6s con xfade)
 * usando Sharp + renderSlideToJpeg + ffmpeg-static.
 */
async function renderReelToMp4(post) {
  if (!ffmpegPath) {
    throw new Error('ffmpeg-static no está disponible en el servidor');
  }

  const cacheKey = `v2:${post?._id || 'preview'}:${post?.updatedAt ? new Date(post.updatedAt).getTime() : 0}`;
  const cached = videoCache.get(cacheKey);
  if (cached) return cached;

  const storyboard = buildReelStoryboardSlides(post);
  const workDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'rq-reel-'));

  try {
    const framePaths = [];
    for (let i = 0; i < storyboard.length; i += 1) {
      const virtualPost = { ...post, kind: 'reel', slides: storyboard };
      const slideJpeg = await renderSlideToJpeg(virtualPost, i);
      const framePath = path.join(workDir, `frame_${i}.jpg`);
      await sharp(slideJpeg)
        .resize(720, 1280, { fit: 'cover' })
        .jpeg({ quality: 88, mozjpeg: true })
        .toFile(framePath);
      framePaths.push(framePath);
    }

    const outPath = path.join(workDir, 'reel.mp4');
    const secPerSlide = 3;
    const fadeDur = 0.45;
    const n = framePaths.length;
    const totalDuration = Math.max(3, n * secPerSlide - (n - 1) * fadeDur);

    const buildArgs = (useXfade) => {
      const args = ['-y', '-threads', '1'];
      for (const fp of framePaths) {
        args.push('-loop', '1', '-t', String(secPerSlide), '-i', fp);
      }
      args.push(
        '-f', 'lavfi',
        '-t', String(useXfade ? totalDuration : n * secPerSlide),
        '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100'
      );

      let filterComplex;
      if (useXfade && n >= 2) {
        const prep = framePaths
          .map((_, idx) => `[${idx}:v]scale=720:1280,fps=24,format=yuv420p,setsar=1[v${idx}]`)
          .join(';');
        const chain = [];
        let prev = 'v0';
        for (let idx = 1; idx < n; idx += 1) {
          const offset = (idx * (secPerSlide - fadeDur)).toFixed(2);
          const outLabel = idx === n - 1 ? 'vout' : `x${idx}`;
          chain.push(`[${prev}][v${idx}]xfade=transition=fade:duration=${fadeDur}:offset=${offset}[${outLabel}]`);
          prev = outLabel;
        }
        filterComplex = `${prep};${chain.join(';')}`;
      } else {
        const prep = framePaths.map((_, idx) => `[${idx}:v]scale=720:1280,fps=24,format=yuv420p,setsar=1[v${idx}]`).join(';');
        const refs = framePaths.map((_, idx) => `[v${idx}]`).join('');
        filterComplex = `${prep};${refs}concat=n=${n}:v=1:a=0[vout]`;
      }

      args.push(
        '-filter_complex', filterComplex,
        '-map', '[vout]',
        '-map', `${n}:a`,
        '-c:v', 'libx264',
        '-preset', 'ultrafast',
        '-tune', 'stillimage',
        '-pix_fmt', 'yuv420p',
        '-c:a', 'aac',
        '-b:a', '96k',
        '-shortest',
        '-movflags', '+faststart',
        outPath
      );
      return args;
    };

    try {
      await execFileAsync(ffmpegPath, buildArgs(true), { timeout: 55000 });
    } catch {
      await execFileAsync(ffmpegPath, buildArgs(false), { timeout: 55000 });
    }

    const mp4Buffer = await fs.promises.readFile(outPath);
    if (videoCache.size >= MAX_VIDEO_CACHE) {
      const firstKey = videoCache.keys().next().value;
      if (firstKey) videoCache.delete(firstKey);
    }
    videoCache.set(cacheKey, mp4Buffer);
    return mp4Buffer;
  } finally {
    await fs.promises.rm(workDir, { recursive: true, force: true }).catch(() => {});
  }
}

function buildColombiaScheduleDate(baseDate, dayOffset, hourColombia = 10) {
  const base = baseDate instanceof Date ? new Date(baseDate.getTime()) : new Date();
  const utcHour = (hourColombia + 5) % 24;
  const extraDay = hourColombia + 5 >= 24 ? 1 : 0;
  return new Date(Date.UTC(
    base.getUTCFullYear(),
    base.getUTCMonth(),
    base.getUTCDate() + dayOffset + extraDay,
    utcHour,
    0,
    0
  ));
}

/**
 * Genera 7 días variados de campaña editorial usando rutas reales con trazado
 * verificado en Barranquilla.
 */
async function generateWeeklyPlan({ startDate = new Date(), days = 7, hourColombia = 10 } = {}) {
  const count = Math.max(1, Math.min(14, Number(days) || 7));
  const recentUsedRouteIds = await SocialPost.find({
    routeId: { $ne: null },
    createdAt: { $gte: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000) },
  })
    .distinct('routeId')
    .catch(() => []);

  const queryFields = 'nombre codigo operador origen destino fare sistema barriosCubiertos ida.trazado.coordinates';
  let candidates = await Route.find({
    activa: true,
    _id: { $nin: recentUsedRouteIds },
  })
    .select(queryFields)
    .limit(60)
    .lean();

  if (candidates.length < 6) {
    candidates = await Route.find({ activa: true })
      .select(queryFields)
      .limit(60)
      .lean();
  }

  // Priorizar rutas con geometría real densa en Barranquilla
  const routesWithCoords = candidates.filter(
    (r) => filterBarranquillaCoords(r?.ida?.trazado?.coordinates || []).length >= 5
  );
  const pool = routesWithCoords.length >= 3 ? routesWithCoords : candidates;

  const fareInfo = getTodayBarranquillaFare();
  const activeRisks = await RiskZone.find({ active: true }).sort({ createdAt: -1 }).limit(4).lean();
  const pickRoute = (idx) => pool[idx % Math.max(1, pool.length)] || null;
  const postsToCreate = [];

  for (let i = 0; i < count; i += 1) {
    const slot = i % 7;
    const scheduledFor = buildColombiaScheduleDate(startDate, i, hourColombia);

    if (slot === 0 || slot === 4) {
      // Mapa editorial de ruta real
      const r = pickRoute(slot === 0 ? 0 : 1);
      const fareNum = r?.fare || fareInfo.fare || 3700;
      const fareTxt = `$${Number(fareNum).toLocaleString('es-CO')} COP`;
      const routeTitle = r ? `${r.codigo ? `${r.codigo} · ` : ''}${r.nombre}` : 'Red Urbana Barranquilla';

      postsToCreate.push({
        kind: 'post',
        template: 'route_spotlight',
        status: 'scheduled',
        scheduledFor,
        routeId: r?._id || null,
        title: `Ruta recomendada: ${routeTitle}`,
        caption: [
          `Si hoy te toca moverte por Barranquilla, ten a la mano la ruta ${routeTitle}.`,
          r?.origen && r?.destino ? `Sale desde ${r.origen} y llega hacia ${r.destino}.` : '',
          `Pasaje hoy (${fareInfo.shortLabel}): ${fareTxt}.`,
          '',
          'Puedes ver cada giro y paradero en el mapa interactivo de rutaquilla.me.',
          '#Barranquilla #BusesBarranquilla #RutaQuilla #MovilidadBAQ',
        ].filter(Boolean).join('\n'),
        hashtags: ['#Barranquilla', '#BusesBarranquilla', '#RutaQuilla', '#MovilidadBAQ'],
        slides: [
          {
            badge: 'RUTA DEL DÍA',
            headline: routeTitle,
            subheadline: r?.operador ? `${r.operador} · Recorrido verificado en mapa` : 'Trazado real sobre Barranquilla',
            accentColor: slot === 0 ? '#1F9D6B' : '#3B8BF0',
            routeCode: r?.codigo || 'BUS',
            routeName: r?.nombre || 'Red Urbana',
            operator: r?.operador || 'TPC Barranquilla',
            origin: r?.origen || 'Barranquilla',
            destination: r?.destino || 'Área Metropolitana',
            fareLabel: fareTxt,
            coords: r?.ida?.trazado?.coordinates || [],
            cta: 'Mírala en vivo en rutaquilla.me',
          },
        ],
      });
    } else if (slot === 1) {
      // Reel editorial MP4 (4 escenas reales con foto, mapa, app y cierre)
      const lm = LANDMARKS_BARRANQUILLA[i % LANDMARKS_BARRANQUILLA.length];
      const matching = pool.filter((r) => {
        const hay = `${r.nombre || ''} ${r.origen || ''} ${r.destino || ''} ${(r.barriosCubiertos || []).join(' ')}`.toLowerCase();
        return lm.keywords.some((kw) => hay.includes(kw));
      });
      const reelRoute = matching[0] || pickRoute(2);
      const fareNum = reelRoute?.fare || fareInfo.fare || 3700;
      const fareTxt = `$${Number(fareNum).toLocaleString('es-CO')} COP`;
      const routeTitle = reelRoute ? `${reelRoute.codigo ? `${reelRoute.codigo} · ` : ''}${reelRoute.nombre}` : `Hacia ${lm.name}`;

      postsToCreate.push({
        kind: 'reel',
        template: 'custom_video',
        status: 'scheduled',
        scheduledFor,
        routeId: reelRoute?._id || null,
        title: `Cómo ir en bus a ${lm.name}`,
        caption: [
          `Para ir a ${lm.name} sin ponerte a adivinar en el paradero:`,
          reelRoute ? `Una opción directa es ${routeTitle} (pasaje hoy: ${fareTxt}).` : '',
          lm.tip,
          '',
          'Abre rutaquilla.me, pon dónde estás y hacia dónde vas y te muestra las rutas al instante.',
          '#Barranquilla #Quilla #Transmetro #RutaQuilla #TransporteBarranquilla',
        ].filter(Boolean).join('\n'),
        hashtags: ['#Barranquilla', '#Quilla', '#Transmetro', '#RutaQuilla'],
        videoScript: {
          hook: `¿Cómo llegar en bus a ${lm.name}?`,
          scenes: [
            `Portada editorial con la app en Barranquilla`,
            `Mapa real con el trazado de ${routeTitle}`,
            `Vista en vivo de la app móvil RutaQuilla`,
            `Invitación a usar rutaquilla.me`,
          ],
          cta: 'MP4 automático generado con mapa y app real (puedes subir tu propio video si deseas)',
          durationSec: 11,
        },
        slides: [
          {
            badge: 'GUÍA EN 10 SEGUNDOS',
            headline: `¿Cómo ir en bus a ${lm.name}?`,
            subheadline: 'Deja de preguntar en cada esquina qué ruta te sirve',
            cta: 'rutaquilla.me',
          },
          {
            badge: 'RUTA SUGERIDA',
            headline: routeTitle,
            subheadline: reelRoute?.operador ? `${reelRoute.operador} · Trazado real` : 'Recorrido sugerido',
            accentColor: '#1F9D6B',
            routeCode: reelRoute?.codigo || 'BUS',
            routeName: reelRoute?.nombre || `Corredor ${lm.name}`,
            operator: reelRoute?.operador || 'RutaQuilla',
            origin: reelRoute?.origen || 'Barranquilla',
            destination: reelRoute?.destino || lm.name,
            fareLabel: fareTxt,
            coords: reelRoute?.ida?.trazado?.coordinates || [],
            cta: 'Mírala en rutaquilla.me',
          },
          {
            badge: 'EN TU CELULAR',
            headline: 'Paraderos y horarios en la palma de tu mano',
            subheadline: lm.tip,
            cta: 'Disponible gratis en Android y Web',
          },
          {
            badge: 'GUARDA ESTE REEL',
            headline: `Viaja tranquilo hacia ${lm.name}`,
            subheadline: 'Consulta más de 200 rutas de Barranquilla',
            highlights: [
              lm.tip,
              'Entra gratis desde tu navegador a rutaquilla.me',
              'Síguenos en @ruta.quilla para más guías',
            ],
            cta: 'rutaquilla.me · @ruta.quilla',
          },
        ],
      });
    } else if (slot === 2) {
      // Carrusel "¿Cómo llegar a...?" con capturas y mapas reales
      const lm = LANDMARKS_BARRANQUILLA[(i + 2) % LANDMARKS_BARRANQUILLA.length];
      const matching = pool.filter((r) => {
        const hay = `${r.nombre || ''} ${r.origen || ''} ${r.destino || ''} ${(r.barriosCubiertos || []).join(' ')}`.toLowerCase();
        return lm.keywords.some((kw) => hay.includes(kw));
      });
      const r1 = matching[0] || pickRoute(2);
      const r2 = matching[1] || pickRoute(3);

      postsToCreate.push({
        kind: 'carousel',
        template: 'how_to_get',
        status: 'scheduled',
        scheduledFor,
        routeId: r1?._id || null,
        title: `Cómo llegar en bus a ${lm.name}`,
        caption: [
          `¿Vas para ${lm.name} y no sabes qué ruta coger? Desliza para ver dos opciones reales en el mapa:`,
          r1 ? `• ${r1.codigo ? `${r1.codigo} — ` : ''}${r1.nombre} (${r1.operador})` : '',
          r2 ? `• ${r2.codigo ? `${r2.codigo} — ` : ''}${r2.nombre} (${r2.operador})` : '',
          '',
          `Consejo: ${lm.tip}`,
          'Consulta el recorrido completo en rutaquilla.me.',
          '#Barranquilla #ComoLlegar #BusesBarranquilla #RutaQuilla',
        ].filter(Boolean).join('\n'),
        hashtags: ['#Barranquilla', '#ComoLlegar', '#BusesBarranquilla', '#RutaQuilla'],
        slides: [
          {
            badge: 'GUÍA DE RUTA',
            headline: `Cómo llegar en bus a ${lm.name}`,
            subheadline: 'Desliza para ver opciones reales sobre el mapa',
            cta: 'Desliza · rutaquilla.me',
          },
          {
            badge: 'OPCIÓN 1 EN MAPA',
            headline: r1 ? `${r1.codigo ? `${r1.codigo} · ` : ''}${r1.nombre}` : 'Opción recomendada',
            subheadline: r1?.operador || 'Transporte público de Barranquilla',
            accentColor: '#1F9D6B',
            routeCode: r1?.codigo || 'OPC 1',
            routeName: r1?.nombre || 'Ruta sugerida',
            operator: r1?.operador || 'RutaQuilla',
            origin: r1?.origen || 'Barranquilla',
            destination: r1?.destino || lm.name,
            fareLabel: `$${Number(r1?.fare || fareInfo.fare).toLocaleString('es-CO')} COP`,
            coords: r1?.ida?.trazado?.coordinates || [],
            cta: 'Sigue deslizando',
          },
          {
            badge: 'OPCIÓN 2 EN MAPA',
            headline: r2 ? `${r2.codigo ? `${r2.codigo} · ` : ''}${r2.nombre}` : 'Alternativa cercana',
            subheadline: r2?.operador || 'Cobertura metropolitana',
            accentColor: '#3B8BF0',
            routeCode: r2?.codigo || 'OPC 2',
            routeName: r2?.nombre || 'Ruta alterna',
            operator: r2?.operador || 'RutaQuilla',
            origin: r2?.origen || 'Barranquilla',
            destination: r2?.destino || lm.name,
            fareLabel: `$${Number(r2?.fare || fareInfo.fare).toLocaleString('es-CO')} COP`,
            coords: r2?.ida?.trazado?.coordinates || [],
            cta: 'Última lámina: tip clave',
          },
          {
            badge: 'TIP ANTES DE SALIR',
            headline: `Llega directo a ${lm.name}`,
            subheadline: 'Planea tu trayecto en segundos',
            highlights: [
              lm.tip,
              'Revisa tu punto de bajada en el mapa interactivo',
              'Guarda la ruta en favoritos en rutaquilla.me',
            ],
            cta: 'rutaquilla.me · @ruta.quilla',
          },
        ],
      });
    } else if (slot === 3) {
      // Story de tarifa vigente
      postsToCreate.push({
        kind: 'story',
        template: 'fare_tip',
        status: 'scheduled',
        scheduledFor,
        title: `Pasaje hoy en Barranquilla: $${Number(fareInfo.fare).toLocaleString('es-CO')} COP`,
        caption: [
          `Valor del pasaje urbano hoy en Barranquilla (${fareInfo.label}): $${Number(fareInfo.fare).toLocaleString('es-CO')} COP.`,
          'RutaQuilla ajusta la tarifa automáticamente según si es día hábil, domingo o festivo en Colombia.',
          '#Barranquilla #PasajeBarranquilla #Transmetro #RutaQuilla',
        ].join('\n'),
        hashtags: ['#Barranquilla', '#PasajeBarranquilla', '#RutaQuilla'],
        slides: [
          {
            badge: 'TARIFA OFICIAL HOY',
            headline: `$${Number(fareInfo.fare).toLocaleString('es-CO')} COP`,
            subheadline: `${fareInfo.label} · Transporte urbano en Barranquilla`,
            accentColor: '#FFC21A',
            highlights: [
              'Lunes a sábado: $3.700 COP en bus corriente y Transmetro',
              'Domingos y festivos: $3.800 COP tarifa oficial',
              'La app actualiza el valor automáticamente cada día',
            ],
            cta: 'Consulta rutas en rutaquilla.me',
          },
        ],
      });
    } else if (slot === 5) {
      // Story / Promo App con fotografía de Barranquilla + teléfono real
      const risk = activeRisks[i % Math.max(1, activeRisks.length)] || null;
      postsToCreate.push({
        kind: 'post',
        template: 'app_promo',
        status: 'scheduled',
        scheduledFor,
        title: risk ? `Precaución en vía: ${risk.title || 'Sector con alerta'}` : 'Lleva todas las rutas de Quilla en tu bolsillo',
        caption: risk
          ? [
              `Reporte activo de la comunidad en RutaQuilla: ${risk.title || 'Zona con precaución'}.`,
              risk.description || 'Consulta zonas reportadas y rutas alternas antes de salir.',
              'Revisa el mapa en tiempo real en rutaquilla.me.',
              '#Barranquilla #MovilidadBAQ #RutaQuilla',
            ].join('\n')
          : [
              'Más de 200 rutas de Transmetro, Sobusa, Coolitoral, Alianza Sodis y buses intermunicipales en un solo mapa.',
              'Úsala gratis desde rutaquilla.me o instala la app Android desde el botón superior.',
              '#Barranquilla #AppBarranquilla #BusesBarranquilla #RutaQuilla',
            ].join('\n'),
        hashtags: ['#Barranquilla', '#BusesBarranquilla', '#RutaQuilla'],
        slides: [
          {
            badge: risk ? 'AVISO COMUNITARIO' : 'WEB Y APP ANDROID',
            headline: risk ? (risk.title || 'Sector con alerta en vía') : 'Más de 200 rutas de Quilla en tu bolsillo',
            subheadline: risk
              ? (risk.description || 'Consulta rutas alternas desde el mapa en vivo')
              : 'Gratis, sin anuncios invasivos y pensada para Barranquilla',
            cta: 'Entra a rutaquilla.me',
          },
        ],
      });
    } else {
      // Carrusel tip de usuario real
      postsToCreate.push({
        kind: 'carousel',
        template: 'app_promo',
        status: 'scheduled',
        scheduledFor,
        title: '3 funciones de RutaQuilla que te ahorran tiempo en el paradero',
        caption: [
          'Tres herramientas dentro de RutaQuilla para no perder tiempo esperando el bus equivocado:',
          '1. Búsqueda directa de origen a destino con transbordos.',
          '2. Trazado completo ida y regreso con paraderos.',
          '3. Avisos de la comunidad sobre desvíos o zonas con precaución.',
          '',
          'Pruébalo gratis hoy en rutaquilla.me.',
          '#Barranquilla #MovilidadBAQ #RutaQuilla #TransportePublico',
        ].join('\n'),
        hashtags: ['#Barranquilla', '#MovilidadBAQ', '#RutaQuilla'],
        slides: [
          {
            badge: 'CONOCE LA APP',
            headline: '3 cosas de RutaQuilla que te salvan el viaje',
            subheadline: 'Hecha para moverte más rápido por Barranquilla',
            cta: 'Desliza · rutaquilla.me',
          },
          {
            badge: '1 · DE PUNTO A A PUNTO B',
            headline: 'Dinos a dónde vas y te mostramos qué bus te sirve',
            subheadline: 'Incluye rutas directas, transbordos y distancia caminada',
            cta: 'Sigue deslizando',
          },
          {
            badge: '2 · RECORRIDO COMPLETO',
            headline: 'Mira si sube por la Murillo, la 30, la 53 o la Vía 40',
            subheadline: 'Traza tu ruta ida y vuelta antes de salir de casa',
            highlights: [
              'Disponible gratis en rutaquilla.me',
              'App Android liviana desde el menú superior',
              'Reportes de la comunidad en vivo',
            ],
            cta: 'rutaquilla.me · @ruta.quilla',
          },
        ],
      });
    }
  }

  const created = await SocialPost.insertMany(postsToCreate);
  return created;
}

module.exports = {
  renderSlideToJpeg,
  renderReelToMp4,
  generateWeeklyPlan,
  buildSlideSvg,
  escapeXml,
};
