import { registerPlugin } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { isNativeApp } from '../utils/platform';

const NativeUpdater = registerPlugin('NativeUpdater');

export const LOCAL_APP_VERSION = '2.9.3';
export const LOCAL_ANDROID_VERSION_CODE = 30;
export const DEFAULT_APK_DOWNLOAD_URL = 'https://rutaquilla.me/downloads/RutaQuilla.apk';

export const DEFAULT_RELEASE_NOTES = {
  versionName: LOCAL_APP_VERSION,
  androidVersionCode: LOCAL_ANDROID_VERSION_CODE,
  title: 'RutaQuilla 2.9.3 · Nuevas rutas, tarifas 2026 y más lugares en el mapa',
  summary: 'Sumamos nuevas rutas y paraderos Transmetro, actualizamos trazados y tarifas intermunicipales 2026, y ampliamos el buscador y mapa con cientos de barrios y lugares clave.',
  downloadUrl: DEFAULT_APK_DOWNLOAD_URL,
  publishedAt: '2026-12-18',
  highlights: [
    {
      category: 'Rutas',
      text: 'Nuevas rutas disponibles: Transmetro VM (Ventana al Mundo) y A4-1 (Malambo), A16 Miramar Express y B9, junto con 35 paraderos nuevos de la ruta A3-31.',
    },
    {
      category: 'Tarifas',
      text: 'Tarifas 2026 actualizadas para rutas intermunicipales (Excolcar Puerto Colombia, Cootransoriente y Cootransa Manatí), manteniendo el ajuste automático urbano en domingos y festivos.',
    },
    {
      category: 'Mapa',
      text: 'Más de 50 nuevos puntos de interés curados en el mapa (entidades públicas, terminales intermunicipales, sedes SENA, universidades, hospitales, CAMINOs y centros comerciales).',
    },
    {
      category: 'Búsqueda',
      text: 'Buscador local ampliado con cientos de barrios, clínicas, colegios, nevadas y lugares del Área Metropolitana para encontrar tu destino al instante.',
    },
  ],
};

export function compareSemver(a, b) {
  const partsA = String(a || '0.0.0').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const partsB = String(b || '0.0.0').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(partsA.length, partsB.length, 3);
  for (let i = 0; i < len; i += 1) {
    const va = partsA[i] || 0;
    const vb = partsB[i] || 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

export async function getInstalledVersionInfo() {
  if (!isNativeApp()) {
    return {
      isNative: false,
      versionName: LOCAL_APP_VERSION,
      versionCode: LOCAL_ANDROID_VERSION_CODE,
    };
  }
  try {
    const info = await CapacitorApp.getInfo();
    const versionName = String(info?.version || LOCAL_APP_VERSION).trim() || LOCAL_APP_VERSION;
    const parsedCode = Number.parseInt(info?.build, 10);
    return {
      isNative: true,
      versionName,
      versionCode: Number.isFinite(parsedCode) && parsedCode > 0 ? parsedCode : LOCAL_ANDROID_VERSION_CODE,
    };
  } catch {
    return {
      isNative: true,
      versionName: LOCAL_APP_VERSION,
      versionCode: LOCAL_ANDROID_VERSION_CODE,
    };
  }
}

export function isAndroidUpdateAvailable(installedInfo, appRelease) {
  if (!isNativeApp() || !appRelease) return false;
  const localCode = Number(installedInfo?.versionCode) || LOCAL_ANDROID_VERSION_CODE;
  const remoteCode = Number(appRelease.androidVersionCode) || 0;
  if (remoteCode > localCode) return true;
  if (remoteCode === localCode) {
    return compareSemver(appRelease.versionName, installedInfo?.versionName || LOCAL_APP_VERSION) > 0;
  }
  return false;
}

export async function checkCanInstallPackages() {
  if (!isNativeApp()) {
    return { supported: false, granted: true };
  }
  try {
    const res = await NativeUpdater.canInstallPackages();
    return { supported: true, granted: Boolean(res?.granted) };
  } catch (err) {
    const msg = String(err?.message || err || '');
    if (/not implemented|UNIMPLEMENTED|does not have/i.test(msg)) {
      return { supported: false, granted: false };
    }
    return { supported: false, granted: false };
  }
}

export async function openAndroidInstallPermissionSettings() {
  if (!isNativeApp()) return;
  try {
    await NativeUpdater.openInstallPermissionSettings();
  } catch {
    // Ignorado en versiones antiguas sin el plugin nativo
  }
}

export async function startInAppAndroidUpdate(url, onProgress) {
  if (!isNativeApp()) {
    return { status: 'unsupported' };
  }
  let listenerHandle = null;
  try {
    if (typeof onProgress === 'function') {
      listenerHandle = await NativeUpdater.addListener('updateProgress', onProgress);
    }
    const result = await NativeUpdater.downloadAndInstallUpdate({ url });
    return result || { status: 'installing' };
  } catch (err) {
    const msg = String(err?.message || err || '');
    if (/not implemented|UNIMPLEMENTED|does not have/i.test(msg)) {
      return { status: 'unsupported' };
    }
    throw err;
  } finally {
    if (listenerHandle && typeof listenerHandle.remove === 'function') {
      try {
        await listenerHandle.remove();
      } catch {
        // Ignorado
      }
    }
  }
}

export async function retryInstallDownloadedUpdate() {
  if (!isNativeApp()) return { status: 'unsupported' };
  return NativeUpdater.installDownloadedUpdate();
}
