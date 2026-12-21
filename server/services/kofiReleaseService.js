/**
 * ============================================
 * RutaQuilla - Generador de Posts de Lanzamiento para Ko-fi
 * ============================================
 *
 * Construye el texto editorial orientado al pasajero (Regla 2 de AGENTS.md)
 * y genera piezas visuales acordes a cada versión:
 * - Portada editorial PNG (1200x675) con Sharp
 * - Animación GIF / MP4 (960x540) con FFmpeg (transiciones suaves)
 */

const sharp = require('sharp');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFile } = require('child_process');
const { promisify } = require('util');
const ffmpegPath = require('ffmpeg-static');

const execFileAsync = promisify(execFile);

const bannerCache = new Map();
const animationCache = new Map();
const MAX_CACHE_ENTRIES = 6;

function setBoundedCache(map, key, val) {
  if (map.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = map.keys().next().value;
    if (oldestKey !== undefined) map.delete(oldestKey);
  }
  map.set(key, val);
}

function escapeXml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Elimina emojis que librsvg en Linux puede renderizar como cuadros vacíos
function cleanSvgText(str) {
  return String(str || '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function wrapLines(text, maxChars = 42, maxLines = 3) {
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

function getCategoryAccent(category) {
  const key = String(category || '').trim().toLowerCase();
  if (key.includes('ruta') || key.includes('bus') || key.includes('tarifa')) {
    return { accent: '#FFC21A', soft: 'rgba(255, 194, 26, 0.16)' };
  }
  if (key.includes('dise') || key.includes('mapa') || key.includes('cuenta') || key.includes('búsque') || key.includes('busque')) {
    return { accent: '#3B8BF0', soft: 'rgba(59, 139, 240, 0.18)' };
  }
  if (key.includes('android') || key.includes('mejora') || key.includes('segur')) {
    return { accent: '#1F9D6B', soft: 'rgba(31, 157, 107, 0.18)' };
  }
  return { accent: '#FFC21A', soft: 'rgba(255, 194, 26, 0.16)' };
}

function normalizeReleaseInput(appRelease) {
  const rel = appRelease && typeof appRelease === 'object' ? appRelease : {};
  const versionName = String(rel.versionName || '2.9.5').trim() || '2.9.5';
  const title =
    String(rel.title || `RutaQuilla ${versionName}`).trim() ||
    `RutaQuilla ${versionName}`;
  const summary = String(rel.summary || '').trim();
  const publishedAt =
    String(rel.publishedAt || new Date().toISOString().slice(0, 10)).trim();
  const downloadUrl =
    String(rel.downloadUrl || 'https://rutaquilla.me/downloads/RutaQuilla.apk').trim();
  const highlights = Array.isArray(rel.highlights) && rel.highlights.length > 0
    ? rel.highlights
        .map((h) => ({
          category: String(h?.category || 'Mejoras').trim() || 'Mejoras',
          text: String(h?.text || '').trim(),
        }))
        .filter((h) => h.text.length > 0)
        .slice(0, 6)
    : [];

  return { versionName, title, summary, publishedAt, downloadUrl, highlights };
}

function getReleaseCacheKey(rel) {
  const raw = JSON.stringify({
    v: rel.versionName,
    t: rel.title,
    s: rel.summary,
    h: rel.highlights,
  });
  return crypto.createHash('sha1').update(raw).digest('hex').slice(0, 16);
}

/**
 * Construye el texto completo del post de Ko-fi para la versión actual.
 */
function buildKofiReleasePost(appRelease, donationConfig) {
  const rel = normalizeReleaseInput(appRelease);
  const title = `Nueva actualización: ${rel.title}`;

  const bullets = rel.highlights.map(
    (h) => `• ${h.category}: ${h.text}`
  );

  const bodyParts = [
    rel.summary || `¡Ya está disponible RutaQuilla v${rel.versionName} para toda Barranquilla y su área metropolitana!`,
    '',
    '¿Qué hay de nuevo en esta versión?',
    ...(bullets.length > 0 ? bullets : ['• Mejoras de experiencia y estabilidad en web y Android.']),
    '',
    'Pruébala ahora:',
    '• Versión web (PC y móvil): https://rutaquilla.me',
    `• App oficial Android (APK): ${rel.downloadUrl}`,
    '',
    '💛 Impulsores Quilla:',
    'Si apoyas el proyecto en Ko-fi usando el mismo correo de tu cuenta en RutaQuilla (o escribiéndolo en el mensaje), tu Quilla-Pass e insignia Impulsor Quilla se activan automáticamente.',
    '',
    '¡Gracias por moverte con RutaQuilla y ayudarnos a mantener la plataforma activa para toda Barranquilla! 🚌',
  ];

  return {
    versionName: rel.versionName,
    publishedAt: rel.publishedAt,
    title,
    body: bodyParts.join('\n'),
    kofiManageUrl: 'https://ko-fi.com/manage/posts',
    kofiPageUrl: String(donationConfig?.primaryUrl || '').trim(),
  };
}

function buildBannerSvg(rel) {
  const W = 1200;
  const H = 675;
  const titleLines = wrapLines(rel.title, 44, 2);
  const summaryLines = wrapLines(rel.summary, 78, 2);
  const cards = rel.highlights.slice(0, 3);
  const cardGap = 20;
  const innerW = W - 120;
  const cardW = cards.length > 0 ? Math.floor((innerW - cardGap * (cards.length - 1)) / cards.length) : innerW;
  const cardsY = 344;
  const cardsH = 224;

  const titleSvg = titleLines
    .map(
      (line, idx) =>
        `<text x="60" y="${188 + idx * 50}" font-family="DejaVu Sans, Arial, sans-serif" font-size="40" font-weight="800" fill="#F2EFE8">${escapeXml(line)}</text>`
    )
    .join('');

  const summaryStartY = 188 + titleLines.length * 50 + 6;
  const summarySvg = summaryLines
    .map(
      (line, idx) =>
        `<text x="60" y="${summaryStartY + idx * 28}" font-family="DejaVu Sans, Arial, sans-serif" font-size="20" font-weight="400" fill="#A3A9B4">${escapeXml(line)}</text>`
    )
    .join('');

  const cardsSvg = cards
    .map((item, idx) => {
      const cx = 60 + idx * (cardW + cardGap);
      const tone = getCategoryAccent(item.category);
      const textLines = wrapLines(item.text, Math.max(20, Math.floor(cardW / 11.2)), 5);
      const linesMarkup = textLines
        .map(
          (line, li) =>
            `<text x="${cx + 22}" y="${cardsY + 92 + li * 25}" font-family="DejaVu Sans, Arial, sans-serif" font-size="16.5" font-weight="400" fill="#DCE1EA">${escapeXml(line)}</text>`
        )
        .join('');

      return `
        <g>
          <rect x="${cx}" y="${cardsY}" width="${cardW}" height="${cardsH}" rx="18" fill="#171C24" stroke="#28303D" stroke-width="1.5" />
          <rect x="${cx}" y="${cardsY}" width="${cardW}" height="4" rx="2" fill="${tone.accent}" />
          <rect x="${cx + 22}" y="${cardsY + 24}" width="118" height="28" rx="7" fill="${tone.soft}" />
          <text x="${cx + 34}" y="${cardsY + 43}" font-family="DejaVu Sans, Arial, sans-serif" font-size="12.5" font-weight="700" fill="${tone.accent}">${escapeXml(cleanSvgText(item.category).toUpperCase().slice(0, 14))}</text>
          ${linesMarkup}
        </g>
      `;
    })
    .join('');

  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
      <defs>
        <radialGradient id="bgGlow1" cx="85%" cy="15%" r="55%">
          <stop offset="0%" stop-color="#3B8BF0" stop-opacity="0.22" />
          <stop offset="100%" stop-color="#0D1014" stop-opacity="0" />
        </radialGradient>
        <radialGradient id="bgGlow2" cx="12%" cy="90%" r="48%">
          <stop offset="0%" stop-color="#FFC21A" stop-opacity="0.16" />
          <stop offset="100%" stop-color="#0D1014" stop-opacity="0" />
        </radialGradient>
      </defs>

      <rect width="${W}" height="${H}" fill="#0D1014" />
      <rect width="${W}" height="${H}" fill="url(#bgGlow1)" />
      <rect width="${W}" height="${H}" fill="url(#bgGlow2)" />

      <!-- Líneas sutiles de ruta -->
      <path d="M -20 560 C 260 470, 560 660, 1240 430" fill="none" stroke="#232A35" stroke-width="2" stroke-dasharray="10 10" />
      <path d="M 760 -10 C 890 120, 1020 110, 1220 260" fill="none" stroke="#232A35" stroke-width="1.5" stroke-dasharray="8 8" />

      <!-- Barra tricolor Quilla -->
      <rect x="0" y="0" width="552" height="7" fill="#FFC21A" />
      <rect x="552" y="0" width="336" height="7" fill="#1F9D6B" />
      <rect x="888" y="0" width="312" height="7" fill="#3B8BF0" />

      <!-- Placa de marca + versión -->
      <g>
        <text x="60" y="88" font-family="DejaVu Sans, Arial, sans-serif" font-size="30" font-weight="800" fill="#F2EFE8">Ruta</text>
        <rect x="139" y="57" width="110" height="40" rx="9" fill="#14171C" stroke="#FFC21A" stroke-opacity="0.5" stroke-width="1.5" />
        <text x="155" y="86" font-family="DejaVu Sans, Arial, sans-serif" font-size="25" font-weight="800" fill="#FFC21A">Quilla</text>

        <rect x="272" y="61" width="112" height="32" rx="16" fill="rgba(31, 157, 107, 0.2)" stroke="#1F9D6B" stroke-opacity="0.55" stroke-width="1.2" />
        <text x="328" y="82" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="14.5" font-weight="700" fill="#4ADE80">v${escapeXml(rel.versionName)}</text>

        <rect x="926" y="61" width="214" height="32" rx="16" fill="rgba(59, 139, 240, 0.16)" stroke="#3B8BF0" stroke-opacity="0.45" stroke-width="1.2" />
        <text x="1033" y="82" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="13" font-weight="700" fill="#7DB5FF">ACTUALIZACIÓN KO-FI</text>
      </g>

      ${titleSvg}
      ${summarySvg}
      ${cardsSvg}

      <!-- Footer -->
      <line x1="60" y1="606" x2="1140" y2="606" stroke="#262C36" stroke-width="1.2" />
      <text x="60" y="640" font-family="DejaVu Sans, Arial, sans-serif" font-size="16" font-weight="700" fill="#FFC21A">rutaquilla.me</text>
      <text x="195" y="640" font-family="DejaVu Sans, Arial, sans-serif" font-size="15.5" fill="#8B93A1">· Web escritorio, móvil y App Android</text>
      <text x="1140" y="640" text-anchor="end" font-family="DejaVu Sans, Arial, sans-serif" font-size="15" font-weight="600" fill="#A3A9B4">${escapeXml(rel.publishedAt)} · Barranquilla</text>
    </svg>
  `;
}

function buildAnimationFrameSvg(rel, frameIndex) {
  const W = 960;
  const H = 540;
  const headerBar = `
    <rect x="0" y="0" width="442" height="6" fill="#FFC21A" />
    <rect x="442" y="0" width="268" height="6" fill="#1F9D6B" />
    <rect x="710" y="0" width="250" height="6" fill="#3B8BF0" />
    <g>
      <text x="52" y="70" font-family="DejaVu Sans, Arial, sans-serif" font-size="24" font-weight="800" fill="#F2EFE8">Ruta</text>
      <rect x="116" y="45" width="90" height="32" rx="7" fill="#14171C" stroke="#FFC21A" stroke-opacity="0.55" stroke-width="1.2" />
      <text x="129" y="68" font-family="DejaVu Sans, Arial, sans-serif" font-size="20" font-weight="800" fill="#FFC21A">Quilla</text>
      <rect x="812" y="46" width="96" height="28" rx="14" fill="rgba(31, 157, 107, 0.2)" stroke="#1F9D6B" stroke-opacity="0.55" stroke-width="1.2" />
      <text x="860" y="65" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="13.5" font-weight="700" fill="#4ADE80">v${escapeXml(rel.versionName)}</text>
    </g>
  `;

  const dots = [0, 1, 2, 3]
    .map((d) => {
      const active = d === frameIndex;
      const x = W / 2 - 42 + d * 24;
      return `<rect x="${x}" y="502" width="${active ? 22 : 8}" height="7" rx="3.5" fill="${active ? '#FFC21A' : '#303744'}" />`;
    })
    .join('');

  const bg = `
    <defs>
      <radialGradient id="fg1" cx="84%" cy="18%" r="58%">
        <stop offset="0%" stop-color="${frameIndex === 1 ? '#FFC21A' : frameIndex === 2 ? '#1F9D6B' : '#3B8BF0'}" stop-opacity="0.22" />
        <stop offset="100%" stop-color="#0D1014" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="fg2" cx="15%" cy="88%" r="50%">
        <stop offset="0%" stop-color="${frameIndex === 3 ? '#FFC21A' : '#1F9D6B'}" stop-opacity="0.16" />
        <stop offset="100%" stop-color="#0D1014" stop-opacity="0" />
      </radialGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="#0D1014" />
    <rect width="${W}" height="${H}" fill="url(#fg1)" />
    <rect width="${W}" height="${H}" fill="url(#fg2)" />
    <path d="M -20 430 C 260 350, 560 490, 990 320" fill="none" stroke="#222934" stroke-width="2" stroke-dasharray="9 9" />
  `;

  let body = '';
  if (frameIndex === 0) {
    const titleLines = wrapLines(rel.title, 34, 2);
    const summaryLines = wrapLines(rel.summary, 58, 3);
    body = `
      <rect x="52" y="148" width="234" height="32" rx="16" fill="rgba(255, 194, 26, 0.16)" stroke="#FFC21A" stroke-opacity="0.45" />
      <text x="169" y="169" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="13" font-weight="800" fill="#FFC21A">NUEVA ACTUALIZACIÓN · v${escapeXml(rel.versionName)}</text>
      ${titleLines
        .map(
          (line, idx) =>
            `<text x="52" y="${236 + idx * 54}" font-family="DejaVu Sans, Arial, sans-serif" font-size="42" font-weight="800" fill="#F2EFE8">${escapeXml(line)}</text>`
        )
        .join('')}
      ${summaryLines
        .map(
          (line, idx) =>
            `<text x="52" y="${236 + titleLines.length * 54 + 14 + idx * 30}" font-family="DejaVu Sans, Arial, sans-serif" font-size="21" fill="#B2B9C5">${escapeXml(line)}</text>`
        )
        .join('')}
    `;
  } else if (frameIndex === 1 || frameIndex === 2) {
    const hIdx = frameIndex - 1;
    const item = rel.highlights[hIdx] || rel.highlights[0] || {
      category: 'Mejoras',
      text: rel.summary || 'Experiencia mejorada en web y Android.',
    };
    const thirdItem = frameIndex === 2 ? rel.highlights[2] : null;
    const tone = getCategoryAccent(item.category);

    if (thirdItem) {
      const toneB = getCategoryAccent(thirdItem.category);
      const linesA = wrapLines(item.text, 34, 5);
      const linesB = wrapLines(thirdItem.text, 34, 5);
      body = `
        <text x="52" y="136" font-family="DejaVu Sans, Arial, sans-serif" font-size="16" font-weight="800" fill="#7DB5FF">NOVEDADES DESTACADAS</text>
        <g>
          <rect x="52" y="160" width="416" height="270" rx="20" fill="#171C24" stroke="#28303D" stroke-width="1.5" />
          <rect x="52" y="160" width="416" height="5" rx="2.5" fill="${tone.accent}" />
          <rect x="76" y="190" width="128" height="30" rx="8" fill="${tone.soft}" />
          <text x="90" y="210" font-family="DejaVu Sans, Arial, sans-serif" font-size="13" font-weight="800" fill="${tone.accent}">${escapeXml(cleanSvgText(item.category).toUpperCase().slice(0, 14))}</text>
          ${linesA.map((l, i) => `<text x="76" y="${262 + i * 30}" font-family="DejaVu Sans, Arial, sans-serif" font-size="19" fill="#E5E9F0">${escapeXml(l)}</text>`).join('')}
        </g>
        <g>
          <rect x="492" y="160" width="416" height="270" rx="20" fill="#171C24" stroke="#28303D" stroke-width="1.5" />
          <rect x="492" y="160" width="416" height="5" rx="2.5" fill="${toneB.accent}" />
          <rect x="516" y="190" width="128" height="30" rx="8" fill="${toneB.soft}" />
          <text x="530" y="210" font-family="DejaVu Sans, Arial, sans-serif" font-size="13" font-weight="800" fill="${toneB.accent}">${escapeXml(cleanSvgText(thirdItem.category).toUpperCase().slice(0, 14))}</text>
          ${linesB.map((l, i) => `<text x="516" y="${262 + i * 30}" font-family="DejaVu Sans, Arial, sans-serif" font-size="19" fill="#E5E9F0">${escapeXml(l)}</text>`).join('')}
        </g>
      `;
    } else {
      const lines = wrapLines(item.text, 46, 4);
      body = `
        <text x="52" y="138" font-family="DejaVu Sans, Arial, sans-serif" font-size="16" font-weight="800" fill="${tone.accent}">MEJORA PRINCIPAL · v${escapeXml(rel.versionName)}</text>
        <rect x="52" y="164" width="856" height="258" rx="22" fill="#171C24" stroke="${tone.accent}" stroke-opacity="0.4" stroke-width="1.5" />
        <rect x="52" y="164" width="8" height="258" rx="4" fill="${tone.accent}" />
        <rect x="86" y="198" width="150" height="34" rx="9" fill="${tone.soft}" />
        <text x="161" y="220" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="14" font-weight="800" fill="${tone.accent}">${escapeXml(cleanSvgText(item.category).toUpperCase().slice(0, 16))}</text>
        ${lines.map((l, i) => `<text x="86" y="${282 + i * 36}" font-family="DejaVu Sans, Arial, sans-serif" font-size="25" font-weight="600" fill="#F2EFE8">${escapeXml(l)}</text>`).join('')}
      `;
    }
  } else {
    body = `
      <rect x="52" y="136" width="856" height="296" rx="24" fill="#171C24" stroke="#2B3443" stroke-width="1.5" />
      <rect x="52" y="136" width="856" height="5" rx="2.5" fill="#FFC21A" />
      <text x="480" y="218" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="36" font-weight="800" fill="#F2EFE8">Actualiza en web y Android</text>
      <text x="480" y="264" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="24" font-weight="700" fill="#FFC21A">rutaquilla.me</text>
      <text x="480" y="314" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="18.5" fill="#B2B9C5">Usa tu mismo correo en Ko-fi para activar</text>
      <text x="480" y="344" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="18.5" fill="#4ADE80">Quilla-Pass e insignia Impulsor Quilla</text>
      <rect x="330" y="368" width="300" height="40" rx="20" fill="#FFC21A" />
      <text x="480" y="394" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="15.5" font-weight="800" fill="#14171C">GRACIAS POR APOYAR</text>
    `;
  }

  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
      ${bg}
      ${headerBar}
      ${body}
      ${dots}
    </svg>
  `;
}

/**
 * Renderiza la portada editorial PNG (1200x675) para Ko-fi.
 */
async function renderKofiReleaseBanner(appRelease) {
  const rel = normalizeReleaseInput(appRelease);
  const key = getReleaseCacheKey(rel);
  if (bannerCache.has(key)) return bannerCache.get(key);

  const svg = buildBannerSvg(rel);
  const buffer = await sharp(Buffer.from(svg))
    .png({ compressionLevel: 8 })
    .toBuffer();

  setBoundedCache(bannerCache, key, buffer);
  return buffer;
}

/**
 * Renderiza la animación de lanzamiento en GIF o MP4 (960x540).
 */
async function renderKofiReleaseAnimation(appRelease, format = 'gif') {
  const fmt = format === 'mp4' ? 'mp4' : 'gif';
  const rel = normalizeReleaseInput(appRelease);
  const cacheKey = `${getReleaseCacheKey(rel)}:${fmt}`;
  if (animationCache.has(cacheKey)) return animationCache.get(cacheKey);

  const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'rq-kofi-'));
  try {
    const framePaths = [];
    for (let i = 0; i < 4; i += 1) {
      const svg = buildAnimationFrameSvg(rel, i);
      const outPath = path.join(tmpDir, `frame_${i}.png`);
      await sharp(Buffer.from(svg)).png({ compressionLevel: 6 }).toFile(outPath);
      framePaths.push(outPath);
    }

    const outputPath = path.join(tmpDir, `release.${fmt}`);
    const frameDur = 2.0;
    const fadeDur = 0.45;
    const off1 = (frameDur - fadeDur).toFixed(2);
    const off2 = (frameDur * 2 - fadeDur * 2).toFixed(2);
    const off3 = (frameDur * 3 - fadeDur * 3).toFixed(2);

    const baseFilter =
      `[0:v][1:v]xfade=transition=fade:duration=${fadeDur}:offset=${off1}[v1];` +
      `[v1][2:v]xfade=transition=fade:duration=${fadeDur}:offset=${off2}[v2];` +
      `[v2][3:v]xfade=transition=fade:duration=${fadeDur}:offset=${off3}[v3]`;

    const args = [
      '-y',
      '-loop', '1', '-t', String(frameDur), '-i', framePaths[0],
      '-loop', '1', '-t', String(frameDur), '-i', framePaths[1],
      '-loop', '1', '-t', String(frameDur), '-i', framePaths[2],
      '-loop', '1', '-t', String(frameDur), '-i', framePaths[3],
    ];

    if (fmt === 'gif') {
      const gifFilter =
        `${baseFilter};` +
        `[v3]fps=10,split[s0][s1];` +
        `[s0]palettegen=max_colors=128:stats_mode=diff[p];` +
        `[s1][p]paletteuse=dither=bayer:bayer_scale=3[out]`;
      args.push(
        '-filter_complex', gifFilter,
        '-map', '[out]',
        '-loop', '0',
        outputPath
      );
    } else {
      args.push(
        '-filter_complex', `${baseFilter};[v3]format=yuv420p[out]`,
        '-map', '[out]',
        '-c:v', 'libx264',
        '-preset', 'veryfast',
        '-crf', '23',
        '-movflags', '+faststart',
        outputPath
      );
    }

    await execFileAsync(ffmpegPath, args, { timeout: 90000, maxBuffer: 10 * 1024 * 1024 });
    const buffer = await fs.promises.readFile(outputPath);
    setBoundedCache(animationCache, cacheKey, buffer);
    return buffer;
  } finally {
    await fs.promises.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}

module.exports = {
  buildKofiReleasePost,
  renderKofiReleaseBanner,
  renderKofiReleaseAnimation,
};
