import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Render puede restaurar archivos de builds anteriores desde su caché.
// Eliminamos cualquier APK legado antes de compilar para que nunca vuelva a
// copiarse a dist/ ni incrustarse en el APK de Android.
const clientRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const downloadsDir = path.join(clientRoot, 'public', 'downloads');

if (fs.existsSync(downloadsDir)) {
  for (const entry of fs.readdirSync(downloadsDir)) {
    if (entry.toLowerCase().endsWith('.apk')) {
      fs.rmSync(path.join(downloadsDir, entry), { force: true });
      console.log(`[clean-legacy-apk] APK legado eliminado de public/downloads: ${entry}`);
    }
  }
}

const distDownloadsDir = path.join(clientRoot, 'dist', 'downloads');
if (fs.existsSync(distDownloadsDir)) {
  fs.rmSync(distDownloadsDir, { recursive: true, force: true });
  console.log('[clean-legacy-apk] Carpeta dist/downloads eliminada');
}
