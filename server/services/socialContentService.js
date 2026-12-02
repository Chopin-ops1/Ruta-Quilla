/**
 * ============================================
 * RutaQuilla - Generador de Contenido Social IG
 * ============================================
 *
 * Renderiza piezas gráficas JPEG (1080x1350 y 1080x1920) con la estética
 * "Señalética Caribeña" de RutaQuilla directamente desde SVG usando Sharp,
 * y genera planes semanales variados desde rutas reales de Barranquilla.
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

const execFileAsync = promisify(execFile);
const videoCache = new Map();
const MAX_VIDEO_CACHE = 3;

const LANDMARKS_BARRANQUILLA = [
  {
    name: 'C.C. Buenavista',
    keywords: ['buenavista', 'calle 98', 'calle 99', 'carrera 53', 'carrera 51b', 'villa santos'],
    tip: 'Bájate frente a la entrada de la Calle 98 o Cra. 53',
  },
  {
    name: 'Gran Malecón del Río',
    keywords: ['malecón', 'malecon', 'vía 40', 'via 40', 'puerta de oro', 'la loma'],
    tip: 'Ideal llegar por Vía 40 o combinar con Transmetro',
  },
  {
    name: 'Universidad del Atlántico',
    keywords: ['atlántico', 'atlantico', 'puerto colombia', 'corredor universitario', 'uniatlantico'],
    tip: 'Corredor Universitario · Revisa horario pico universitario',
  },
  {
    name: 'Estadio Metropolitano',
    keywords: ['metropolitano', 'murillo', 'ciudadela', 'calle 45', 'estadio'],
    tip: 'Acceso directo por Av. Murillo y Troncal Transmetro',
  },
  {
    name: 'C.C. Portal del Prado',
    keywords: ['portal del prado', 'calle 53', 'prado', 'olaya herrera', 'boston'],
    tip: 'Zona céntrica · Múltiples rutas urbanas por Calle 53 y Cra. 46',
  },
  {
    name: 'C.C. Viva Barranquilla',
    keywords: ['viva', 'carrera 51b', 'calle 87', 'calle 90', 'alto prado'],
    tip: 'Paradero directo sobre Cra. 51B · Fácil conexión norte-sur',
  },
  {
    name: 'Centro / Paseo Bolívar',
    keywords: ['centro', 'paseo bolívar', 'bolivar', 'calle 30', 'carrera 44', 'carrera 45'],
    tip: 'Corazón comercial · Verifica en RutaQuilla tu retorno antes de salir',
  },
];

// Caché LRU en memoria para JPEGs renderizados (máx 40 slides)
const renderCache = new Map();
const MAX_RENDER_CACHE = 40;

function escapeXml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeHex(color, fallback = '#FFC21A') {
  return typeof color === 'string' && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(color.trim())
    ? color.trim()
    : fallback;
}

function wrapLines(text, maxChars = 24, maxLines = 3) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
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

function sampleCoords(coords = [], maxPoints = 60) {
  if (!Array.isArray(coords) || coords.length < 2) return [];
  const valid = coords.filter(
    (c) => Array.isArray(c) && c.length >= 2 && Number.isFinite(Number(c[0])) && Number.isFinite(Number(c[1]))
  );
  if (valid.length < 2) return [];
  if (valid.length <= maxPoints) return valid;
  const step = (valid.length - 1) / (maxPoints - 1);
  const out = [];
  for (let i = 0; i < maxPoints; i += 1) {
    out.push(valid[Math.round(i * step)]);
  }
  return out;
}

function buildRouteMapSvg(coords, box, accentColor) {
  const pts = sampleCoords(coords, 60);
  const { x, y, w, h } = box;
  const pad = 28;

  // Fondo de cuadrícula cartográfica caribeña
  const gridLines = [];
  for (let gx = x + 48; gx < x + w; gx += 72) {
    gridLines.push(`<line x1="${gx}" y1="${y}" x2="${gx}" y2="${y + h}" stroke="#232A36" stroke-width="1"/>`);
  }
  for (let gy = y + 48; gy < y + h; gy += 72) {
    gridLines.push(`<line x1="${x}" y1="${gy}" x2="${x + w}" y2="${gy}" stroke="#232A36" stroke-width="1"/>`);
  }

  if (pts.length < 2) {
    return `
      <g>
        <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="22" fill="#101318" stroke="#2C3442" stroke-width="2"/>
        ${gridLines.join('')}
        <path d="M ${x + 70} ${y + h - 75} Q ${x + w * 0.45} ${y + 60}, ${x + w - 85} ${y + 95}" fill="none" stroke="${accentColor}" stroke-opacity="0.28" stroke-width="14" stroke-linecap="round"/>
        <path d="M ${x + 70} ${y + h - 75} Q ${x + w * 0.45} ${y + 60}, ${x + w - 85} ${y + 95}" fill="none" stroke="${accentColor}" stroke-width="6" stroke-linecap="round"/>
        <circle cx="${x + 70}" cy="${y + h - 75}" r="11" fill="#1F9D6B" stroke="#FFFFFF" stroke-width="4"/>
        <circle cx="${x + w - 85}" cy="${y + 95}" r="11" fill="#E5484D" stroke="#FFFFFF" stroke-width="4"/>
      </g>
    `;
  }

  let minLng = Infinity;
  let maxLng = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const [lng, lat] of pts) {
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }

  const spanLng = Math.max(0.004, maxLng - minLng);
  const spanLat = Math.max(0.004, maxLat - minLat);
  const innerW = w - pad * 2;
  const innerH = h - pad * 2;

  const toPx = ([lng, lat]) => {
    const px = x + pad + ((lng - minLng) / spanLng) * innerW;
    const py = y + pad + (1 - (lat - minLat) / spanLat) * innerH;
    return [px.toFixed(1), py.toFixed(1)];
  };

  const mapped = pts.map(toPx);
  const pathD = mapped.map(([px, py], i) => `${i === 0 ? 'M' : 'L'}${px},${py}`).join(' ');
  const start = mapped[0];
  const end = mapped[mapped.length - 1];

  return `
    <g>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="22" fill="#101318" stroke="#2C3442" stroke-width="2"/>
      ${gridLines.join('')}
      <path d="${pathD}" fill="none" stroke="${accentColor}" stroke-opacity="0.25" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="${pathD}" fill="none" stroke="${accentColor}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="${start[0]}" cy="${start[1]}" r="12" fill="#1F9D6B" stroke="#FFFFFF" stroke-width="4"/>
      <circle cx="${end[0]}" cy="${end[1]}" r="12" fill="#E5484D" stroke="#FFFFFF" stroke-width="4"/>
      <rect x="${x + 20}" y="${y + h - 46}" width="188" height="28" rx="8" fill="#14171C" fill-opacity="0.88" stroke="#2C3442"/>
      <circle cx="${x + 38}" cy="${y + h - 32}" r="5" fill="#1F9D6B"/>
      <text x="${x + 50}" y="${y + h - 27}" font-family="DejaVu Sans, Arial, sans-serif" font-size="14" font-weight="700" fill="#F2EFE8">Ida</text>
      <circle cx="${x + 104}" cy="${y + h - 32}" r="5" fill="#E5484D"/>
      <text x="${x + 116}" y="${y + h - 27}" font-family="DejaVu Sans, Arial, sans-serif" font-size="14" font-weight="700" fill="#F2EFE8">Destino</text>
    </g>
  `;
}

function buildSlideSvg(post, slideIndex = 0) {
  const isVertical = post.kind === 'story' || post.kind === 'reel';
  const W = 1080;
  const H = isVertical ? 1920 : 1350;

  const slides = Array.isArray(post.slides) && post.slides.length > 0
    ? post.slides
    : [
        {
          badge: 'RUTAQUILLA · BARRANQUILLA',
          headline: post.title || 'Muévete fácil por Barranquilla',
          subheadline: 'Consulta rutas, paraderos y tarifas actualizadas en vivo.',
          accentColor: '#FFC21A',
          cta: 'rutaquilla.me · @ruta.quilla',
        },
      ];

  const slide = slides[Math.max(0, Math.min(slides.length - 1, slideIndex))] || slides[0];
  const accent = safeHex(slide.accentColor, '#FFC21A');
  const badgeText = escapeXml(slide.badge || 'RUTAQUILLA · BARRANQUILLA');
  const headLines = wrapLines(slide.headline || post.title || 'RutaQuilla', isVertical ? 20 : 23, 3);
  const subLines = wrapLines(slide.subheadline || '', 42, 2);

  const totalSlides = slides.length;
  const slidePill = totalSlides > 1
    ? `<rect x="${W - 156}" y="70" width="96" height="42" rx="12" fill="#1B2028" stroke="#2C3442" stroke-width="2"/>
       <text x="${W - 108}" y="97" text-anchor="middle" font-family="DejaVu Sans Mono, monospace" font-size="20" font-weight="700" fill="#FFC21A">${slideIndex + 1}/${totalSlides}</text>`
    : '';

  const headlineStartY = isVertical ? 255 : 225;
  const headlineLineHeight = isVertical ? 76 : 68;
  const headlineSvg = headLines
    .map(
      (line, i) =>
        `<text x="64" y="${headlineStartY + i * headlineLineHeight}" font-family="DejaVu Sans, Arial, sans-serif" font-size="${isVertical ? 62 : 56}" font-weight="800" fill="#F2EFE8">${escapeXml(line)}</text>`
    )
    .join('');

  const subStartY = headlineStartY + headLines.length * headlineLineHeight + 16;
  const subSvg = subLines
    .map(
      (line, i) =>
        `<text x="64" y="${subStartY + i * 38}" font-family="DejaVu Sans, Arial, sans-serif" font-size="28" font-weight="500" fill="#A3A9B4">${escapeXml(line)}</text>`
    )
    .join('');

  const cardTop = subStartY + Math.max(1, subLines.length) * 38 + 34;
  const hasRouteCard = Boolean(slide.routeName || slide.routeCode || (slide.coords && slide.coords.length >= 2));

  let middleContent = '';

  if (hasRouteCard) {
    const mapH = isVertical ? 540 : 340;
    const mapBox = { x: 64, y: cardTop, w: W - 128, h: mapH };
    const mapSvg = buildRouteMapSvg(slide.coords || [], mapBox, accent);

    const infoY = cardTop + mapH + 26;
    const infoH = isVertical ? 450 : 320;
    const codeChip = slide.routeCode
      ? `<rect x="96" y="${infoY + 28}" width="${Math.min(260, Math.max(110, slide.routeCode.length * 19 + 40))}" height="44" rx="10" fill="${accent}"/>
         <text x="${96 + Math.min(260, Math.max(110, slide.routeCode.length * 19 + 40)) / 2}" y="${infoY + 57}" text-anchor="middle" font-family="DejaVu Sans Mono, monospace" font-size="22" font-weight="800" fill="#14171C">${escapeXml(slide.routeCode)}</text>`
      : '';

    const opText = slide.operator
      ? `<text x="${slide.routeCode ? 96 + Math.min(260, Math.max(110, slide.routeCode.length * 19 + 40)) + 18 : 96}" y="${infoY + 57}" font-family="DejaVu Sans, Arial, sans-serif" font-size="24" font-weight="700" fill="#A3A9B4">${escapeXml(slide.operator)}</text>`
      : '';

    const rNameLines = wrapLines(slide.routeName || '', 28, 2);
    const rNameSvg = rNameLines
      .map(
        (l, idx) =>
          `<text x="96" y="${infoY + 122 + idx * 44}" font-family="DejaVu Sans, Arial, sans-serif" font-size="36" font-weight="800" fill="#F2EFE8">${escapeXml(l)}</text>`
      )
      .join('');

    const odY = infoY + 122 + Math.max(1, rNameLines.length) * 44 + 14;
    const originTxt = slide.origin ? `Origen: ${slide.origin}` : '';
    const destTxt = slide.destination ? `Destino: ${slide.destination}` : '';
    const fareChip = slide.fareLabel
      ? `<rect x="96" y="${infoY + infoH - 72}" width="320" height="44" rx="10" fill="#1F9D6B" fill-opacity="0.18" stroke="#1F9D6B" stroke-width="1.5"/>
         <text x="116" y="${infoY + infoH - 43}" font-family="DejaVu Sans Mono, monospace" font-size="20" font-weight="700" fill="#4ADE80">${escapeXml(slide.fareLabel)}</text>`
      : '';

    middleContent = `
      ${mapSvg}
      <rect x="64" y="${infoY}" width="${W - 128}" height="${infoH}" rx="22" fill="#1B2028" stroke="#2C3442" stroke-width="2"/>
      ${codeChip}
      ${opText}
      ${rNameSvg}
      ${originTxt ? `<text x="96" y="${odY}" font-family="DejaVu Sans, Arial, sans-serif" font-size="22" fill="#CBD5E1">● ${escapeXml(originTxt.slice(0, 48))}</text>` : ''}
      ${destTxt ? `<text x="96" y="${odY + 34}" font-family="DejaVu Sans, Arial, sans-serif" font-size="22" fill="#CBD5E1">◆ ${escapeXml(destTxt.slice(0, 48))}</text>` : ''}
      ${fareChip}
    `;
  } else {
    const list = Array.isArray(slide.highlights) ? slide.highlights.slice(0, 4) : [];
    const boxH = isVertical ? 960 : 620;
    const itemHeight = list.length > 0 ? Math.min(180, Math.floor((boxH - 60) / list.length)) : 140;
    const itemsSvg = list
      .map((item, idx) => {
        const iy = cardTop + 34 + idx * itemHeight;
        const lines = wrapLines(item, 36, 2);
        return `
          <rect x="96" y="${iy}" width="${W - 192}" height="${itemHeight - 18}" rx="18" fill="#14171C" stroke="#2C3442" stroke-width="1.8"/>
          <circle cx="136" cy="${iy + (itemHeight - 18) / 2}" r="18" fill="${accent}" fill-opacity="0.18"/>
          <text x="136" y="${iy + (itemHeight - 18) / 2 + 7}" text-anchor="middle" font-family="DejaVu Sans Mono, monospace" font-size="20" font-weight="800" fill="${accent}">${idx + 1}</text>
          ${lines
            .map(
              (ln, li) =>
                `<text x="174" y="${iy + 46 + li * 34}" font-family="DejaVu Sans, Arial, sans-serif" font-size="25" font-weight="700" fill="#F2EFE8">${escapeXml(ln)}</text>`
            )
            .join('')}
        `;
      })
      .join('');

    middleContent = `
      <rect x="64" y="${cardTop}" width="${W - 128}" height="${boxH}" rx="24" fill="#1B2028" stroke="#2C3442" stroke-width="2"/>
      ${itemsSvg}
    `;
  }

  const footerY = H - 118;
  const ctaText = escapeXml(slide.cta || 'rutaquilla.me · @ruta.quilla');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="rq-glow" cx="85%" cy="10%" r="70%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="#14171C" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <rect width="${W}" height="${H}" fill="#14171C"/>
  <rect width="${W}" height="${H}" fill="url(#rq-glow)"/>

  <!-- Barra de señalética tricolor -->
  <rect x="0" y="0" width="500" height="12" fill="#FFC21A"/>
  <rect x="500" y="0" width="300" height="12" fill="#1F9D6B"/>
  <rect x="800" y="0" width="280" height="12" fill="#3B8BF0"/>

  <!-- Marca superior -->
  <rect x="64" y="68" width="160" height="44" rx="10" fill="#FFC21A"/>
  <text x="144" y="97" text-anchor="middle" font-family="DejaVu Sans Mono, monospace" font-size="21" font-weight="800" fill="#14171C">RUTAQUILLA</text>
  <rect x="240" y="68" width="${Math.min(540, Math.max(200, badgeText.length * 14 + 44))}" height="44" rx="10" fill="${accent}" fill-opacity="0.16" stroke="${accent}" stroke-width="1.5"/>
  <text x="262" y="97" font-family="DejaVu Sans Mono, monospace" font-size="19" font-weight="700" fill="${accent}">${badgeText}</text>
  ${slidePill}

  <!-- Titular y subtítulo -->
  ${headlineSvg}
  ${subSvg}

  <!-- Cuerpo principal -->
  ${middleContent}

  <!-- Pie oficial -->
  <line x1="64" y1="${footerY - 22}" x2="${W - 64}" y2="${footerY - 22}" stroke="#2C3442" stroke-width="2"/>
  <rect x="64" y="${footerY}" width="${W - 128}" height="74" rx="16" fill="#1B2028" stroke="#2C3442" stroke-width="1.5"/>
  <text x="92" y="${footerY + 45}" font-family="DejaVu Sans Mono, monospace" font-size="24" font-weight="800" fill="#FFC21A">${ctaText}</text>
  <text x="${W - 92}" y="${footerY + 45}" text-anchor="end" font-family="DejaVu Sans, Arial, sans-serif" font-size="21" font-weight="700" fill="#A3A9B4">Barranquilla 🇨🇴</text>
</svg>`;
}

/**
 * Renderiza un slide específico de un SocialPost a Buffer JPEG optimizado para Instagram.
 */
async function renderSlideToJpeg(post, slideIndex = 0) {
  const key = `${post._id || 'preview'}:${slideIndex}:${post.updatedAt ? new Date(post.updatedAt).getTime() : 0}`;
  const cached = renderCache.get(key);
  if (cached) return cached;

  const svg = buildSlideSvg(post, slideIndex);
  const jpegBuffer = await sharp(Buffer.from(svg))
    .jpeg({ quality: 92, mozjpeg: true })
    .toBuffer();

  if (renderCache.size >= MAX_RENDER_CACHE) {
    const firstKey = renderCache.keys().next().value;
    if (firstKey) renderCache.delete(firstKey);
  }
  renderCache.set(key, jpegBuffer);
  return jpegBuffer;
}

/**
 * Construye las escenas storyboard (máx 4) para renderizar un Reel MP4 automático.
 */
function buildReelStoryboardSlides(post) {
  const existing = Array.isArray(post?.slides) ? post.slides : [];
  if (existing.length >= 2) {
    return existing.slice(0, 4);
  }

  const base = existing[0] || {};
  const title = post?.title || 'RutaQuilla Barranquilla';
  const hook = post?.videoScript?.hook || base.headline || title;
  const scenes = Array.isArray(post?.videoScript?.scenes) ? post.videoScript.scenes : [];

  return [
    {
      ...base,
      badge: base.badge || 'REEL · RUTAQUILLA',
      headline: hook,
      subheadline: base.subheadline || 'Transporte público en Barranquilla sin perderte',
      accentColor: base.accentColor || '#FFC21A',
    },
    {
      badge: 'PASO 1 · UBICA TU BUS',
      headline: 'Origen y destino en segundos',
      subheadline: 'Transmetro, Sobusa, Coolitoral, Lolaya y más en un solo mapa',
      accentColor: '#1F9D6B',
      routeCode: base.routeCode,
      routeName: base.routeName,
      operator: base.operator,
      origin: base.origin,
      destination: base.destination,
      fareLabel: base.fareLabel,
      coords: base.coords,
      highlights: base.routeName
        ? undefined
        : [
            scenes[0] || 'Marca dónde estás y hacia dónde vas en el mapa',
            scenes[1] || 'Compara las rutas que pasan más cerca de ti',
            'Consulta el valor actualizado del pasaje hoy',
          ],
      cta: 'rutaquilla.me',
    },
    {
      badge: 'PASO 2 · RECORRIDO REAL',
      headline: 'Viaja seguro por Quilla',
      subheadline: 'Paradas verificadas y reportes en vivo de la comunidad',
      accentColor: '#3B8BF0',
      highlights: [
        scenes[2] || 'Revisa alertas y zonas de riesgo en tiempo real',
        'Guarda tus rutas favoritas para usarlas todos los días',
        'Disponible en Web y App Android gratis',
      ],
      cta: 'Sigue a @ruta.quilla',
    },
    {
      badge: 'PRUÉBALO GRATIS',
      headline: 'Muévete fácil en Barranquilla',
      subheadline: 'Entra ahora o descarga la App Android',
      accentColor: '#FFC21A',
      highlights: [
        'Web: rutaquilla.me',
        'Instagram y Facebook: @ruta.quilla',
        scenes[3] || 'Comparte este Reel con quien siempre pregunta qué bus coger',
      ],
      cta: 'rutaquilla.me · @ruta.quilla',
    },
  ];
}

/**
 * Renderiza un Reel automático MP4 (720x1280, H.264 + AAC silencioso, ~12s)
 * compatible con Instagram Reels y Facebook Reels usando Sharp + ffmpeg-static.
 */
async function renderReelToMp4(post) {
  if (!ffmpegPath) {
    throw new Error('ffmpeg-static no está disponible en el servidor');
  }

  const cacheKey = `${post._id || 'preview'}:${post.updatedAt ? new Date(post.updatedAt).getTime() : 0}`;
  const cached = videoCache.get(cacheKey);
  if (cached) return cached;

  const storyboard = buildReelStoryboardSlides(post);
  const workDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'rq-reel-'));

  try {
    const framePaths = [];
    for (let i = 0; i < storyboard.length; i += 1) {
      const virtualPost = { ...post, kind: 'reel', slides: storyboard };
      const svg = buildSlideSvg(virtualPost, i);
      const framePath = path.join(workDir, `frame_${i}.jpg`);
      await sharp(Buffer.from(svg))
        .resize(720, 1280)
        .jpeg({ quality: 88, mozjpeg: true })
        .toFile(framePath);
      framePaths.push(framePath);
    }

    const outPath = path.join(workDir, 'reel.mp4');
    const secondsPerSlide = 3;
    const totalDuration = framePaths.length * secondsPerSlide;

    const args = ['-y', '-threads', '1'];
    for (const fp of framePaths) {
      args.push('-loop', '1', '-t', String(secondsPerSlide), '-i', fp);
    }
    // Audio silencioso requerido por Meta/Instagram para publicar Reels sin rechazo
    args.push('-f', 'lavfi', '-t', String(totalDuration), '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100');

    const concatInputs = framePaths.map((_, idx) => `[${idx}:v]scale=720:1280,setsar=1[v${idx}]`).join(';');
    const concatRefs = framePaths.map((_, idx) => `[v${idx}]`).join('');
    const filterComplex = `${concatInputs};${concatRefs}concat=n=${framePaths.length}:v=1:a=0[vout]`;

    args.push(
      '-filter_complex', filterComplex,
      '-map', '[vout]',
      '-map', `${framePaths.length}:a`,
      '-c:v', 'libx264',
      '-preset', 'ultrafast',
      '-tune', 'stillimage',
      '-r', '24',
      '-pix_fmt', 'yuv420p',
      '-c:a', 'aac',
      '-b:a', '96k',
      '-shortest',
      '-movflags', '+faststart',
      outPath
    );

    await execFileAsync(ffmpegPath, args, { timeout: 45000 });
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
  // Ajustar en UTC equivalente a Colombia (UTC-5)
  const utcHour = (hourColombia + 5) % 24;
  const extraDay = hourColombia + 5 >= 24 ? 1 : 0;
  const target = new Date(Date.UTC(
    base.getUTCFullYear(),
    base.getUTCMonth(),
    base.getUTCDate() + dayOffset + extraDay,
    utcHour,
    0,
    0
  ));
  return target;
}

/**
 * Genera 7 días variados de campaña para Instagram usando rutas y datos reales de RutaQuilla.
 */
async function generateWeeklyPlan({ startDate = new Date(), days = 7, hourColombia = 10 } = {}) {
  const count = Math.max(1, Math.min(14, Number(days) || 7));
  const recentUsedRouteIds = await SocialPost.find({
    routeId: { $ne: null },
    createdAt: { $gte: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000) },
  })
    .distinct('routeId')
    .catch(() => []);

  const routes = await Route.find({
    activa: true,
    _id: { $nin: recentUsedRouteIds },
  })
    .select('nombre codigo operador origen destino fare sistema barriosCubiertos ida.trazado.coordinates')
    .limit(30)
    .lean();

  const fallbackRoutes =
    routes.length >= 4
      ? routes
      : await Route.find({ activa: true })
          .select('nombre codigo operador origen destino fare sistema barriosCubiertos ida.trazado.coordinates')
          .limit(30)
          .lean();

  const fareInfo = getTodayBarranquillaFare();
  const activeRisks = await RiskZone.find({ active: true }).sort({ createdAt: -1 }).limit(4).lean();

  const pickRoute = (idx) => fallbackRoutes[idx % Math.max(1, fallbackRoutes.length)] || null;
  const postsToCreate = [];

  for (let i = 0; i < count; i += 1) {
    const slot = i % 7;
    const scheduledFor = buildColombiaScheduleDate(startDate, i, hourColombia);

    if (slot === 0 || slot === 4) {
      // Post "Ruta del Día"
      const r = pickRoute(slot === 0 ? 0 : 1);
      const fareNum = r?.fare || fareInfo.fare || 3700;
      const fareTxt = `$${Number(fareNum).toLocaleString('es-CO')} COP · ${fareInfo.shortLabel}`;
      postsToCreate.push({
        kind: 'post',
        template: 'route_spotlight',
        status: 'scheduled',
        scheduledFor,
        routeId: r?._id || null,
        title: r ? `Ruta del Día: ${r.codigo ? `${r.codigo} · ` : ''}${r.nombre}` : 'Ruta recomendada de Barranquilla',
        caption: [
          `🚌 Ruta del día en Barranquilla: ${r ? `${r.codigo ? `${r.codigo} — ` : ''}${r.nombre}` : 'Consulta tu ruta en RutaQuilla'}`,
          r?.operador ? `🏢 Empresa: ${r.operador}` : '',
          r?.origen && r?.destino ? `📍 De ${r.origen} hacia ${r.destino}` : '',
          `💵 Pasaje hoy: ${fareTxt}`,
          '',
          'Mira el recorrido completo y qué bus te deja más cerca gratis en 👉 rutaquilla.me',
          '#Barranquilla #TransporteBarranquilla #RutaQuilla #BusesBarranquilla #MovilidadBAQ',
        ].filter(Boolean).join('\n'),
        hashtags: ['#Barranquilla', '#TransporteBarranquilla', '#RutaQuilla', '#BusesBarranquilla', '#MovilidadBAQ'],
        slides: [
          {
            badge: 'RUTA DEL DÍA',
            headline: r ? `${r.codigo ? `${r.codigo} · ` : ''}${r.nombre}` : 'Explora todas las rutas',
            subheadline: r?.operador ? `Operador: ${r.operador} · Trazado verificado` : 'Mapa interactivo gratuito',
            accentColor: slot === 0 ? '#FFC21A' : '#3B8BF0',
            routeCode: r?.codigo || r?.sistema?.toUpperCase() || 'BUS',
            routeName: r?.nombre || 'Red Urbana Barranquilla',
            operator: r?.operador || 'RutaQuilla',
            origin: r?.origen || 'Barranquilla',
            destination: r?.destino || 'Área Metropolitana',
            fareLabel: fareTxt,
            coords: r?.ida?.trazado?.coordinates || [],
            cta: 'Encuéntrala en rutaquilla.me',
          },
        ],
      });
    } else if (slot === 1) {
      // Reel automático (4 escenas animadas 720x1280 MP4 listas para IG y FB)
      const lm = LANDMARKS_BARRANQUILLA[i % LANDMARKS_BARRANQUILLA.length];
      const matching = fallbackRoutes.filter((r) => {
        const hay = `${r.nombre || ''} ${r.origen || ''} ${r.destino || ''} ${(r.barriosCubiertos || []).join(' ')}`.toLowerCase();
        return lm.keywords.some((kw) => hay.includes(kw));
      });
      const reelRoute = matching[0] || pickRoute(1);
      const fareNum = reelRoute?.fare || fareInfo.fare || 3700;
      const fareTxt = `$${Number(fareNum).toLocaleString('es-CO')} COP · ${fareInfo.shortLabel}`;

      postsToCreate.push({
        kind: 'reel',
        template: 'custom_video',
        status: 'scheduled',
        scheduledFor,
        routeId: reelRoute?._id || null,
        title: `Reel: ¿Cómo llegar a ${lm.name} en bus?`,
        caption: [
          `¿Cuántas veces te tocó preguntar en la esquina qué bus te sirve para ir a ${lm.name}? 😅🚌`,
          '',
          reelRoute ? `✅ Opción recomendada: ${reelRoute.codigo ? `${reelRoute.codigo} · ` : ''}${reelRoute.nombre} (${fareTxt}).` : '',
          'En RutaQuilla pones tu ubicación y tu destino y en segundos ves qué bus coger, dónde bajarte y cuánto cuesta el pasaje hoy.',
          '',
          'Pruébalo gratis en rutaquilla.me (o descarga la app Android desde el menú) 📲',
          '#Barranquilla #Quilla #Transmetro #Sobrusa #Coolitoral #RutaQuilla',
        ].filter(Boolean).join('\n'),
        hashtags: ['#Barranquilla', '#Quilla', '#RutaQuilla', '#BusesBarranquilla'],
        videoScript: {
          hook: `¿Qué bus me sirve pa' ir a ${lm.name}?`,
          scenes: [
            `0-3s (Gancho): "¿Qué bus me sirve pa' ir a ${lm.name}?"`,
            `3-6s (Ruta sugerida): ${reelRoute ? `${reelRoute.codigo || ''} ${reelRoute.nombre}` : 'Búsqueda en RutaQuilla'}`,
            `6-9s (Tip local): ${lm.tip}`,
            '9-12s (Cierre): "Gratis en rutaquilla.me · @ruta.quilla"',
          ],
          cta: 'Video MP4 automático generado por RutaQuilla (puedes reemplazarlo con tu URL MP4 si prefieres)',
          durationSec: 12,
        },
        slides: [
          {
            badge: 'REEL · RUTAQUILLA',
            headline: `¿Cómo ir en bus a ${lm.name}?`,
            subheadline: 'Deja de adivinar en el paradero · Guía rápida en 12s',
            accentColor: '#FFC21A',
            highlights: [
              `Destino: ${lm.name}`,
              lm.tip,
              `Pasaje hoy: ${fareTxt}`,
            ],
            cta: 'Mira la ruta en rutaquilla.me',
          },
          {
            badge: 'RUTA RECOMENDADA',
            headline: reelRoute ? `${reelRoute.codigo ? `${reelRoute.codigo} · ` : ''}${reelRoute.nombre}` : `Ruta hacia ${lm.name}`,
            subheadline: reelRoute?.operador ? `Operador: ${reelRoute.operador}` : 'Trazado verificado en mapa',
            accentColor: '#1F9D6B',
            routeCode: reelRoute?.codigo || 'BUS',
            routeName: reelRoute?.nombre || `Corredor ${lm.name}`,
            operator: reelRoute?.operador || 'RutaQuilla',
            origin: reelRoute?.origen || 'Barranquilla',
            destination: reelRoute?.destino || lm.name,
            fareLabel: fareTxt,
            coords: reelRoute?.ida?.trazado?.coordinates || [],
            cta: 'rutaquilla.me',
          },
          {
            badge: 'CONSEJO DEL DÍA',
            headline: `Tip para llegar a ${lm.name}`,
            subheadline: 'Información actualizada de rutas y tarifa',
            accentColor: '#3B8BF0',
            highlights: [
              lm.tip,
              'Activa tu GPS en RutaQuilla para ver el paradero más cercano',
              'Consulta alertas y zonas de riesgo en vivo',
            ],
            cta: 'Sigue a @ruta.quilla',
          },
          {
            badge: 'PRUÉBALO GRATIS',
            headline: 'Muévete fácil por Quilla',
            subheadline: 'Web y App Android sin costo',
            accentColor: '#FFC21A',
            highlights: [
              'Entra ya a rutaquilla.me',
              'Guarda este Reel para tu próximo viaje',
              'Síguenos en @ruta.quilla',
            ],
            cta: 'rutaquilla.me · @ruta.quilla',
          },
        ],
      });
    } else if (slot === 2) {
      // Carrusel "¿Cómo llegar a...?"
      const lm = LANDMARKS_BARRANQUILLA[(i + 2) % LANDMARKS_BARRANQUILLA.length];
      const matching = fallbackRoutes.filter((r) => {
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
        title: `Carrusel: Cómo llegar en bus a ${lm.name}`,
        caption: [
          `📍 ¿Vas para ${lm.name} en Barranquilla y no sabes qué bus coger? Desliza 👉`,
          '',
          `✅ Opción 1: ${r1 ? `${r1.codigo || ''} ${r1.nombre} (${r1.operador})` : 'Rutas urbanas directas'}`,
          `✅ Opción 2: ${r2 ? `${r2.codigo || ''} ${r2.nombre} (${r2.operador})` : 'Conexión con Transmetro'}`,
          '',
          'Calcula tu ruta exacta desde tu casa en 👉 rutaquilla.me',
          '#Barranquilla #ComoLlegar #TransportePublico #RutaQuilla #Atlántico',
        ].join('\n'),
        hashtags: ['#Barranquilla', '#ComoLlegar', '#TransportePublico', '#RutaQuilla'],
        slides: [
          {
            badge: 'GUÍA CARRUSEL',
            headline: `¿Cómo llegar en bus a ${lm.name}?`,
            subheadline: 'Desliza para ver las rutas sugeridas y consejos locales',
            accentColor: '#FFC21A',
            highlights: [
              'Rutas reales verificadas en Barranquilla',
              lm.tip,
              'Calcula caminata y transbordos en rutaquilla.me',
            ],
            cta: 'Desliza 👉 · rutaquilla.me',
          },
          {
            badge: 'OPCIÓN RECOMENDADA',
            headline: r1 ? `${r1.codigo ? `${r1.codigo} · ` : ''}${r1.nombre}` : 'Ruta urbana directa',
            subheadline: r1?.operador ? `Empresa: ${r1.operador}` : 'Cobertura metropolitana',
            accentColor: '#1F9D6B',
            routeCode: r1?.codigo || 'BUS',
            routeName: r1?.nombre || lm.name,
            operator: r1?.operador || 'RutaQuilla',
            origin: r1?.origen || 'Barranquilla',
            destination: r1?.destino || lm.name,
            fareLabel: `$${Number(r1?.fare || 3700).toLocaleString('es-CO')} COP`,
            coords: r1?.ida?.trazado?.coordinates || [],
            cta: 'Ver recorrido en rutaquilla.me',
          },
          {
            badge: 'SEGUNDA OPCIÓN',
            headline: r2 ? `${r2.codigo ? `${r2.codigo} · ` : ''}${r2.nombre}` : 'Alternativa en rutaquilla.me',
            subheadline: '¿No pasa cerca de ti? Encuentra la más cercana con tu GPS',
            accentColor: '#3B8BF0',
            routeCode: r2?.codigo || 'GPS',
            routeName: r2?.nombre || 'Navegación punto a punto',
            operator: r2?.operador || 'RutaQuilla',
            origin: r2?.origen || 'Tu ubicación',
            destination: r2?.destino || lm.name,
            fareLabel: `$${Number(r2?.fare || 3700).toLocaleString('es-CO')} COP`,
            coords: r2?.ida?.trazado?.coordinates || [],
            cta: 'Guarda este post · @ruta.quilla',
          },
        ],
      });
    } else if (slot === 3) {
      // Historia 9:16 de Tarifa del Día
      postsToCreate.push({
        kind: 'story',
        template: 'fare_tip',
        status: 'scheduled',
        scheduledFor,
        title: `Historia: Tarifa vigente del pasaje (${fareInfo.shortLabel})`,
        caption: `Recuerda la tarifa vigente del pasaje hoy en Barranquilla: $${fareInfo.fare.toLocaleString('es-CO')} COP. Consulta tus rutas en rutaquilla.me`,
        hashtags: ['#Barranquilla', '#PasajeBarranquilla', '#RutaQuilla'],
        slides: [
          {
            badge: 'HISTORIA · TARIFA HOY',
            headline: `Pasaje hoy: $${fareInfo.fare.toLocaleString('es-CO')} COP`,
            subheadline: `${fareInfo.shortLabel} · Transporte colectivo y Transmetro`,
            accentColor: '#1F9D6B',
            highlights: [
              'Lunes a sábado: $3.700 COP',
              'Domingos y festivos: $3.800 COP',
              'Calculado automático en cada ruta dentro de RutaQuilla',
              'Entra gratis a rutaquilla.me',
            ],
            cta: 'Toca el link 👉 rutaquilla.me',
          },
        ],
      });
    } else if (slot === 5) {
      // Carrusel Funciones de RutaQuilla
      postsToCreate.push({
        kind: 'carousel',
        template: 'app_promo',
        status: 'scheduled',
        scheduledFor,
        title: 'Carrusel: 3 herramientas de RutaQuilla que te salvan el viaje',
        caption: [
          '🚌 ¿Todavía preguntas en la calle qué bus te sirve? Mira lo que puedes hacer gratis en RutaQuilla:',
          '1️⃣ Navegación punto a punto con caminata y transbordos',
          '2️⃣ Zonas de riesgo y arroyos reportados por la comunidad',
          '3️⃣ Tarifa automática según el día y app Android liviana',
          '',
          'Úsala ya en 👉 rutaquilla.me y síguenos en @ruta.quilla 💛💚',
          '#Barranquilla #RutaQuilla #TransporteBarranquilla #AppColombia',
        ].join('\n'),
        hashtags: ['#Barranquilla', '#RutaQuilla', '#AppColombia'],
        slides: [
          {
            badge: 'FUNCIONES RUTAQUILLA',
            headline: '3 funciones clave para moverte en Quilla',
            subheadline: 'Hecha por y para Barranquilla · 100% gratis',
            accentColor: '#FFC21A',
            highlights: [
              'Encuentra qué bus coger de A a B en segundos',
              'Consulta desvíos, arroyos y zonas de precaución',
              'Disponible en web y app Android (APK oficial)',
            ],
            cta: 'Desliza 👉 · rutaquilla.me',
          },
          {
            badge: 'SEGURIDAD VIAL',
            headline: 'Zonas de riesgo y reportes en vivo',
            subheadline: 'Arroyos, obras, desvíos y trancones reportados al instante',
            accentColor: '#E5484D',
            highlights: [
              'Activa la capa de Zonas de Riesgo en el mapa',
              'Mira si tu ruta tiene algún desvío reportado hoy',
              'Gana Quilla XP ayudando a otros pasajeros',
            ],
            cta: 'Pruébala en rutaquilla.me',
          },
          {
            badge: 'APOYO COMUNITARIO',
            headline: '¡Descarga la app o apoya el proyecto!',
            subheadline: 'Tu apoyo mantiene los servidores y mapas 24/7',
            accentColor: '#1F9D6B',
            highlights: [
              'Web rápida optimizada para datos móviles',
              'App Android instalable desde el header',
              'Síguenos aquí en @ruta.quilla para actualizaciones',
            ],
            cta: 'rutaquilla.me · @ruta.quilla',
          },
        ],
      });
    } else {
      // Historia de Comunidad / Zonas de riesgo / APK
      const risk = activeRisks[0];
      postsToCreate.push({
        kind: 'story',
        template: risk ? 'risk_alert' : 'app_promo',
        status: 'scheduled',
        scheduledFor,
        title: risk ? `Historia: Precaución reportada en ${risk.name}` : 'Historia: Lleva RutaQuilla en tu Android',
        caption: 'Consulta zonas de precaución, rutas activas y descarga la app en rutaquilla.me @ruta.quilla',
        hashtags: ['#Barranquilla', '#RutaQuilla', '#MovilidadBAQ'],
        slides: [
          {
            badge: risk ? 'HISTORIA · PRECAUCIÓN VIAL' : 'HISTORIA · APP ANDROID',
            headline: risk ? `Precaución en ${risk.name}` : 'Lleva RutaQuilla en tu bolsillo',
            subheadline: risk
              ? 'Reportado en la capa de Zonas de Riesgo de RutaQuilla'
              : 'Rutas, paradas Transmetro y reportes en vivo en tu celular',
            accentColor: risk ? '#E5484D' : '#3B8BF0',
            highlights: risk
              ? [
                  risk.description || 'Sector con alerta activa en el mapa',
                  'Activa la capa de Zonas de Riesgo en rutaquilla.me',
                  'Reporta cambios en tu ruta y ayuda a la ciudad',
                ]
              : [
                  'Abre rutaquilla.me desde Chrome en tu Android',
                  'Toca "Android" en la barra superior',
                  'Instala en menos de 1 minuto · Gratis',
                ],
            cta: 'Entra a rutaquilla.me',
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
