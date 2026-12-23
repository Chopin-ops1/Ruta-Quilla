import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'

// Evita que un APK dentro de client/public/downloads se copie al APK de Android
// (auto-anidamiento que inflaba RutaQuilla.apk de ~5 MB a >23 MB).
function excludeDownloadsFromAndroidBuild() {
  return {
    name: 'rutaquilla-exclude-downloads-android',
    apply: 'build',
    closeBundle() {
      if (process.env.VITE_BUILD_TARGET !== 'android') return;
      const downloadsDir = fileURLToPath(new URL('./dist/downloads', import.meta.url));
      if (fs.existsSync(downloadsDir)) {
        fs.rmSync(downloadsDir, { recursive: true, force: true });
      }
      for (const cfFile of ['./dist/_headers', './dist/_redirects']) {
        const cfPath = fileURLToPath(new URL(cfFile, import.meta.url));
        if (fs.existsSync(cfPath)) {
          fs.rmSync(cfPath, { force: true });
        }
      }
    },
  };
}

function rutaquillaCspPlugin() {
  return {
    name: 'rutaquilla-csp-meta',
    apply: 'build',
    transformIndexHtml(html) {
      const isAndroidBuild = process.env.VITE_BUILD_TARGET === 'android';
      const scriptSrc = isAndroidBuild
        ? "'self' 'unsafe-inline' https://challenges.cloudflare.com https://accounts.google.com"
        : "'self' https://challenges.cloudflare.com https://accounts.google.com";

      const csp = [
        "default-src 'self'",
        `script-src ${scriptSrc}`,
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com",
        "font-src 'self' data: https://fonts.gstatic.com https://tiles.openfreemap.org",
        "img-src 'self' data: blob: *.openstreetmap.org *.tile.openstreetmap.org tiles.stadiamaps.com https://tiles.openfreemap.org *.cartocdn.com *.googleapis.com *.gstatic.com *.google.com https://*.googleusercontent.com https://*.onrender.com https://media.rutaquilla.me https://*.r2.dev",
        "media-src 'self' blob: data: https://*.onrender.com https://media.rutaquilla.me https://*.r2.dev",
        "worker-src 'self' blob:",
        "child-src 'self' blob:",
        "connect-src 'self' blob: data: https://challenges.cloudflare.com https://accounts.google.com https://tiles.openfreemap.org https://photon.komoot.io https://nominatim.openstreetmap.org https://geocode.arcgis.com https://router.project-osrm.org https://routing.openstreetmap.de https://valhalla1.openstreetmap.de https://overpass-api.de https://basemaps.cartocdn.com https://maps.googleapis.com https://roads.googleapis.com https://places.googleapis.com https://*.onrender.com https://rutaquilla.me https://app.rutaquilla.me https://us.i.posthog.com https://eu.i.posthog.com https://media.rutaquilla.me https://*.r2.dev",
        "frame-src https://challenges.cloudflare.com https://accounts.google.com",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ].join('; ');

      return html.replace(
        '<meta charset="UTF-8" />',
        `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${csp}" />`
      );
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), rutaquillaCspPlugin(), excludeDownloadsFromAndroidBuild()],
  build: {
    sourcemap: false,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'maplibre-gl', test: /node_modules[\\/]maplibre-gl[\\/]/ },
            { name: 'motion', test: /node_modules[\\/](motion|framer-motion|motion-dom|motion-utils)[\\/]/ },
            { name: 'react-vendor', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
          ],
        },
      },
    },
  },
  // Load .env from the root directory (parent of client/)
  envDir: '..',
  server: {
    host: true,
    port: 5173,
    // Proxy para redirigir requests /api al backend Express
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        secure: false,
      },
    },
  },
})
