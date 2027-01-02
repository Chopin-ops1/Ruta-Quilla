/**
 * RutaQuilla · Puerta de descargas del APK
 *
 * Sirve el APK desde https://app.rutaquilla.me sin redirecciones externas.
 * El archivo real sigue alojado en GitHub Releases; este proxy lo entrega
 * con HTTP 200 directo para que el actualizador de Android (incluidas las
 * versiones antiguas que solo permiten dominios de rutaquilla.me) pueda
 * descargarlo e instalar la actualización sin salir de la app.
 *
 * Rutas:
 *   GET /downloads/RutaQuilla.apk              -> última versión publicada
 *   GET /downloads/RutaQuilla-2.9.5.apk        -> versión específica (tag android-v2.9.5)
 */

const GITHUB_REPO = 'Chopin-ops1/Ruta-Quilla';
const APK_ASSET_NAME = 'RutaQuilla.apk';
const VERSION_ROUTE = /^\/downloads\/RutaQuilla(?:-(\d{1,4}\.\d{1,4}\.\d{1,4}))?\.apk$/;
const VALID_RANGE_HEADER = /^bytes=\d*-\d*(?:,\s*\d*-\d*)*$/;

const SECURITY_HEADERS = {
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
};

function buildApkHeaders(cacheControl, upstreamHeaders) {
  const headers = new Headers({
    'Content-Type': 'application/vnd.android.package-archive',
    'Content-Disposition': `attachment; filename="${APK_ASSET_NAME}"`,
    'Accept-Ranges': 'bytes',
    'Cache-Control': cacheControl,
    ...SECURITY_HEADERS,
  });

  for (const name of ['Content-Range', 'Content-Length', 'ETag']) {
    const value = upstreamHeaders?.get(name);
    if (value) headers.set(name, value);
  }

  return headers;
}

function buildUpstreamUrl(version) {
  if (!version) {
    return `https://github.com/${GITHUB_REPO}/releases/latest/download/${APK_ASSET_NAME}`;
  }
  return `https://github.com/${GITHUB_REPO}/releases/download/android-v${version}/${APK_ASSET_NAME}`;
}

function textResponse(message, status, extraHeaders = {}) {
  return new Response(message, {
    status,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      ...SECURITY_HEADERS,
      ...extraHeaders,
    },
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return textResponse('Método no permitido.', 405, { Allow: 'GET, HEAD' });
    }

    if (url.pathname === '/healthz') {
      return textResponse('ok', 200);
    }

    const match = url.pathname.match(VERSION_ROUTE);
    if (!match) {
      return textResponse('No encontrado.', 404);
    }

    const version = match[1] || '';
    const upstreamUrl = buildUpstreamUrl(version);
    const cacheControl = version
      ? 'public, max-age=31536000, immutable'
      : 'public, max-age=300, stale-while-revalidate=3600';

    const canonicalUrl = `${url.origin}${url.pathname}`;
    const cacheKey = new Request(canonicalUrl, { method: 'GET' });
    const cache = typeof caches !== 'undefined' ? caches.default : null;
    const rangeHeader = request.headers.get('Range');
    if (rangeHeader && !VALID_RANGE_HEADER.test(rangeHeader.trim())) {
      return textResponse('Encabezado Range inválido.', 400);
    }

    if (request.method === 'HEAD') {
      if (cache) {
        const cached = await cache.match(cacheKey);
        if (cached) {
          return new Response(null, { status: 200, headers: cached.headers });
        }
      }

      let upstream;
      try {
        upstream = await fetch(upstreamUrl, {
          method: 'HEAD',
          redirect: 'follow',
          headers: {
            'User-Agent': 'RutaQuilla-APK-Gateway/1.1',
            Accept: 'application/vnd.android.package-archive, application/octet-stream, */*',
          },
        });
      } catch {
        return textResponse('No se pudo contactar el origen de la actualización.', 502);
      }

      if (!upstream.ok) {
        if (upstream.status === 404) {
          return textResponse('Versión no encontrada.', 404);
        }
        return textResponse('No se pudo obtener la actualización.', 502);
      }

      const headers = buildApkHeaders(cacheControl, upstream.headers);

      return new Response(null, { status: 200, headers });
    }

    if (rangeHeader) {
      if (cache) {
        const rangeReq = new Request(canonicalUrl, {
          method: 'GET',
          headers: { Range: rangeHeader },
        });
        const cachedRange = await cache.match(rangeReq);
        if (cachedRange) {
          return cachedRange;
        }
      }

      let upstream;
      try {
        upstream = await fetch(upstreamUrl, {
          method: 'GET',
          redirect: 'follow',
          headers: {
            'User-Agent': 'RutaQuilla-APK-Gateway/1.1',
            Accept: 'application/vnd.android.package-archive, application/octet-stream, */*',
            Range: rangeHeader,
          },
        });
      } catch {
        return textResponse('No se pudo contactar el origen de la actualización.', 502);
      }

      if (upstream.status === 416) {
        return new Response(null, {
          status: 416,
          headers: {
            'Content-Range': upstream.headers.get('Content-Range') || 'bytes */*',
            'Cache-Control': 'no-store',
            ...SECURITY_HEADERS,
          },
        });
      }

      if (!upstream.ok && upstream.status !== 206) {
        if (upstream.status === 404) {
          return textResponse('Versión no encontrada.', 404);
        }
        return textResponse('No se pudo obtener la actualización.', 502);
      }

      const headers = buildApkHeaders(cacheControl, upstream.headers);

      return new Response(upstream.body, {
        status: upstream.status,
        headers,
      });
    }

    if (cache) {
      const cached = await cache.match(cacheKey);
      if (cached) {
        return cached;
      }
    }

    let upstream;
    try {
      upstream = await fetch(upstreamUrl, {
        method: 'GET',
        redirect: 'follow',
        headers: {
          'User-Agent': 'RutaQuilla-APK-Gateway/1.1',
          Accept: 'application/vnd.android.package-archive, application/octet-stream, */*',
        },
      });
    } catch {
      return textResponse('No se pudo contactar el origen de la actualización.', 502);
    }

    if (!upstream.ok) {
      if (upstream.status === 404) {
        return textResponse('Versión no encontrada.', 404);
      }
      return textResponse('No se pudo obtener la actualización.', 502);
    }

    const headers = buildApkHeaders(cacheControl, upstream.headers);
    const contentLength = upstream.headers.get('Content-Length');

    const response = new Response(upstream.body, {
      status: 200,
      headers,
    });

    if (cache && ctx && typeof ctx.waitUntil === 'function' && contentLength) {
      ctx.waitUntil(cache.put(cacheKey, response.clone()));
    }

    return response;
  },
};
