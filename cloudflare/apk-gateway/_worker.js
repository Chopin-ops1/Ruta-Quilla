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
const VERSION_ROUTE = /^\/downloads\/RutaQuilla(?:-(\d+\.\d+\.\d+))?\.apk$/;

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
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders,
    },
  });
}

export default {
  async fetch(request) {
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

    let upstream;
    try {
      upstream = await fetch(upstreamUrl, {
        method: request.method,
        redirect: 'follow',
        headers: {
          'User-Agent': 'RutaQuilla-APK-Gateway/1.0',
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

    const headers = new Headers({
      'Content-Type': 'application/vnd.android.package-archive',
      'Content-Disposition': `attachment; filename="${APK_ASSET_NAME}"`,
      'Cache-Control': version
        ? 'public, max-age=31536000, immutable'
        : 'public, max-age=300, stale-while-revalidate=3600',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    });

    const contentLength = upstream.headers.get('Content-Length');
    if (contentLength) {
      headers.set('Content-Length', contentLength);
    }

    const etag = upstream.headers.get('ETag');
    if (etag) {
      headers.set('ETag', etag);
    }

    return new Response(request.method === 'HEAD' ? null : upstream.body, {
      status: 200,
      headers,
    });
  },
};
