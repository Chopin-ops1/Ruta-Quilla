/**
 * ============================================
 * RutaQuilla - Real Map Tile & Route Renderer
 * ============================================
 *
 * Descarga mosaicos reales de CartoDB Voyager (OpenStreetMap) en proyección
 * Web Mercator, los ensambla con proporción geográfica 1:1 y traza el recorrido
 * exacto de la ruta con pines A/B y atribución oficial.
 */

const axios = require('axios');
const sharp = require('sharp');

const TILE_PX = 256;
const MAX_TILE_CACHE = 80;
const tileCache = new Map();

// Área Metropolitana de Barranquilla (incluye Soledad, Puerto Colombia, Malambo, Galapa)
const BAQ_BOUNDS = {
  minLng: -75.05,
  maxLng: -74.65,
  minLat: 10.80,
  maxLat: 11.12,
};

function filterBarranquillaCoords(coords = []) {
  if (!Array.isArray(coords)) return [];
  const valid = [];
  for (const pt of coords) {
    if (!Array.isArray(pt) || pt.length < 2) continue;
    const lng = Number(pt[0]);
    const lat = Number(pt[1]);
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) continue;
    if (
      lng < BAQ_BOUNDS.minLng ||
      lng > BAQ_BOUNDS.maxLng ||
      lat < BAQ_BOUNDS.minLat ||
      lat > BAQ_BOUNDS.maxLat
    ) {
      continue;
    }
    valid.push([lng, lat]);
  }
  return valid;
}

function lngToNormX(lng) {
  return (lng + 180) / 360;
}

function latToNormY(lat) {
  const rad = (lat * Math.PI) / 180;
  const sinLat = Math.sin(rad);
  return 0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI);
}

function samplePoints(points, maxPoints = 120) {
  if (points.length <= maxPoints) return points;
  const out = [];
  const step = (points.length - 1) / (maxPoints - 1);
  for (let i = 0; i < maxPoints; i += 1) {
    out.push(points[Math.round(i * step)]);
  }
  return out;
}

function cacheSet(key, buf) {
  if (tileCache.size >= MAX_TILE_CACHE) {
    const oldest = tileCache.keys().next().value;
    if (oldest) tileCache.delete(oldest);
  }
  tileCache.set(key, buf);
}

async function fetchStreetTile(z, x, y) {
  const n = Math.pow(2, z);
  const wrapX = ((x % n) + n) % n;
  if (y < 0 || y >= n) return null;

  const key = `${z}/${wrapX}/${y}`;
  const cached = tileCache.get(key);
  if (cached) return cached;

  const headers = {
    'User-Agent': 'RutaQuilla/2.4 (+https://rutaquilla.me)',
    Accept: 'image/png,image/jpeg,image/*;q=0.8',
  };

  // Esri World Street Map (calidad editorial cálida, sin marca API Key) + fallback OSM
  const urls = [
    `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${z}/${y}/${wrapX}`,
    `https://tile.openstreetmap.org/${z}/${wrapX}/${y}.png`,
  ];

  for (const url of urls) {
    try {
      const resp = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: 4500,
        headers,
      });
      if (resp.status >= 200 && resp.status < 300 && resp.data?.byteLength > 300) {
        const normalized = await sharp(Buffer.from(resp.data))
          .resize(TILE_PX, TILE_PX)
          .png()
          .toBuffer();
        cacheSet(key, normalized);
        return normalized;
      }
    } catch {
      // Intentar fallback URL
    }
  }
  return null;
}

function escapeXmlMap(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Renderiza un mapa real de Barranquilla (CartoDB Voyager) con el trazado exacto
 * de una ruta sobre Web Mercator. Devuelve Buffer PNG o null si no hay coords válidas
 * o fallan los tiles.
 */
async function renderRealRouteMapBuffer(
  coords,
  { width = 984, height = 660, accentColor = '#1F9D6B' } = {}
) {
  const cleanCoords = filterBarranquillaCoords(coords);
  if (cleanCoords.length < 2) return null;

  const normPts = cleanCoords.map(([lng, lat]) => [lngToNormX(lng), latToNormY(lat)]);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [nx, ny] of normPts) {
    if (nx < minX) minX = nx;
    if (nx > maxX) maxX = nx;
    if (ny < minY) minY = ny;
    if (ny > maxY) maxY = ny;
  }

  const spanX = Math.max(maxX - minX, 0.00001);
  const spanY = Math.max(maxY - minY, 0.00001);
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;

  const targetW = Math.max(200, width - 116);
  const targetH = Math.max(200, height - 116);

  let chosenZoom = 11;
  for (let z = 15; z >= 11; z -= 1) {
    const worldPx = TILE_PX * Math.pow(2, z);
    const fitsRoute = spanX * worldPx <= targetW && spanY * worldPx <= targetH;
    const vLeft = Math.round(midX * worldPx - width / 2);
    const vTop = Math.round(midY * worldPx - height / 2);
    const cols = Math.floor((vLeft + width - 1) / TILE_PX) - Math.floor(vLeft / TILE_PX) + 1;
    const rows = Math.floor((vTop + height - 1) / TILE_PX) - Math.floor(vTop / TILE_PX) + 1;
    if (fitsRoute && cols <= 6 && rows <= 6) {
      chosenZoom = z;
      break;
    }
  }

  const worldPx = TILE_PX * Math.pow(2, chosenZoom);
  const viewLeft = Math.round(midX * worldPx - width / 2);
  const viewTop = Math.round(midY * worldPx - height / 2);

  const txMin = Math.floor(viewLeft / TILE_PX);
  const txMax = Math.floor((viewLeft + width - 1) / TILE_PX);
  const tyMin = Math.floor(viewTop / TILE_PX);
  const tyMax = Math.floor((viewTop + height - 1) / TILE_PX);

  const cols = txMax - txMin + 1;
  const rows = tyMax - tyMin + 1;
  if (cols > 7 || rows > 7) return null;

  const tileRequests = [];
  for (let ty = tyMin; ty <= tyMax; ty += 1) {
    for (let tx = txMin; tx <= txMax; tx += 1) {
      tileRequests.push(
        fetchStreetTile(chosenZoom, tx, ty).then((buf) => ({ tx, ty, buf }))
      );
    }
  }

  const tiles = await Promise.all(tileRequests);
  const successCount = tiles.filter((t) => Boolean(t.buf)).length;
  if (successCount < Math.ceil(tiles.length * 0.5)) {
    return null;
  }

  const composites = tiles
    .filter((t) => Boolean(t.buf))
    .map((t) => ({
      input: t.buf,
      left: (t.tx - txMin) * TILE_PX,
      top: (t.ty - tyMin) * TILE_PX,
    }));

  const stitched = await sharp({
    create: {
      width: cols * TILE_PX,
      height: rows * TILE_PX,
      channels: 4,
      background: { r: 238, g: 234, b: 224, alpha: 1 },
    },
  })
    .composite(composites)
    .extract({
      left: viewLeft - txMin * TILE_PX,
      top: viewTop - tyMin * TILE_PX,
      width,
      height,
    })
    .png()
    .toBuffer();

  const sampled = samplePoints(normPts, 140);
  const pxPoints = sampled.map(([nx, ny]) => [
    Math.round((nx * worldPx - viewLeft) * 10) / 10,
    Math.round((ny * worldPx - viewTop) * 10) / 10,
  ]);

  const pointsAttr = pxPoints.map(([px, py]) => `${px},${py}`).join(' ');
  const start = pxPoints[0];
  const end = pxPoints[pxPoints.length - 1];
  const routeColor = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(String(accentColor || ''))
    ? accentColor
    : '#1F9D6B';

  const overlaySvg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <filter id="pinShadow" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="#14171C" flood-opacity="0.32"/>
    </filter>
  </defs>

  <!-- Sombra suave del trazado -->
  <polyline points="${pointsAttr}" fill="none" stroke="#14171C" stroke-opacity="0.24" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>
  <!-- Contorno blanco editorial -->
  <polyline points="${pointsAttr}" fill="none" stroke="#FFFFFF" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
  <!-- Trazado principal exacto -->
  <polyline points="${pointsAttr}" fill="none" stroke="${escapeXmlMap(routeColor)}" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>

  <!-- Pin A (Origen) -->
  <g filter="url(#pinShadow)">
    <circle cx="${start[0]}" cy="${start[1]}" r="16" fill="#1F9D6B" stroke="#FFFFFF" stroke-width="4"/>
    <text x="${start[0]}" y="${start[1] + 5.5}" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="15" font-weight="800" fill="#FFFFFF">A</text>
  </g>

  <!-- Pin B (Destino) -->
  <g filter="url(#pinShadow)">
    <circle cx="${end[0]}" cy="${end[1]}" r="16" fill="#E5484D" stroke="#FFFFFF" stroke-width="4"/>
    <text x="${end[0]}" y="${end[1] + 5.5}" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="15" font-weight="800" fill="#FFFFFF">B</text>
  </g>

  <!-- Atribución cartográfica sutil -->
  <rect x="${width - 200}" y="${height - 34}" width="186" height="22" rx="6" fill="#14171C" fill-opacity="0.72"/>
  <text x="${width - 107}" y="${height - 19}" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="11" font-weight="600" fill="#F7F3EA">© Esri · OpenStreetMap</text>
</svg>`;

  return sharp(stitched)
    .composite([{ input: Buffer.from(overlaySvg), top: 0, left: 0 }])
    .png()
    .toBuffer();
}

module.exports = {
  filterBarranquillaCoords,
  renderRealRouteMapBuffer,
};
