/**
 * ============================================
 * RutaQuilla - Bóveda Offline Privada (Android)
 * ============================================
 *
 * Almacena el paquete de rutas y paraderos dentro de IndexedDB en el sandbox
 * privado de la app Android (no genera archivos .json/.geojson descargables).
 * Persiste entre cierres de sesión y actualizaciones del APK.
 */

const DB_NAME = 'rutaquilla_offline_vault_v1';
const DB_VERSION = 1;
const STORE_NAME = 'packages';
const PACK_KEY = 'barranquilla_pack';
const META_KEY = 'rutaquilla_offline_pack_meta_v1';

function openVaultDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB no está disponible en este dispositivo.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('No se pudo abrir la bóveda offline.'));
  });
}

/**
 * Lee metadatos livianos de forma síncrona para decidir si ocultar el botón de descarga.
 */
export function getOfflinePackMeta() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(META_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.downloadedAt || !parsed.routeCount) {
      return null;
    }
    return {
      packVersion: String(parsed.packVersion || 'v1'),
      routeCount: Number(parsed.routeCount) || 0,
      stopCount: Number(parsed.stopCount) || 0,
      downloadedAt: String(parsed.downloadedAt),
    };
  } catch {
    return null;
  }
}

/**
 * Guarda el paquete completo en IndexedDB y actualiza sus metadatos locales.
 */
export async function saveOfflinePack(pack) {
  if (!pack || !Array.isArray(pack.routes) || pack.routes.length === 0) {
    throw new Error('El paquete offline recibido no contiene rutas válidas.');
  }

  const record = {
    packVersion: String(pack.packVersion || 'v1'),
    generatedAt: String(pack.generatedAt || new Date().toISOString()),
    routes: pack.routes,
    transmetroStops: Array.isArray(pack.transmetroStops) ? pack.transmetroStops : [],
  };

  const db = await openVaultDb();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const putReq = store.put(record, PACK_KEY);
      putReq.onerror = () => reject(putReq.error || new Error('Error guardando datos offline.'));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Transacción offline fallida.'));
    });
  } finally {
    db.close();
  }

  const meta = {
    packVersion: record.packVersion,
    routeCount: record.routes.length,
    stopCount: record.transmetroStops.length,
    downloadedAt: new Date().toISOString(),
  };

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(META_KEY, JSON.stringify(meta));
    }
  } catch {
    // Si localStorage está lleno, el paquete igual quedó guardado en IndexedDB
  }

  return meta;
}

/**
 * Lee el paquete offline completo desde IndexedDB o `null` si no existe.
 */
export async function getOfflinePack() {
  try {
    const db = await openVaultDb();
    try {
      return await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const getReq = store.get(PACK_KEY);
        getReq.onsuccess = () => resolve(getReq.result || null);
        getReq.onerror = () => resolve(null);
      });
    } finally {
      db.close();
    }
  } catch {
    return null;
  }
}

/**
 * Busca una ruta específica por `_id` dentro del paquete offline privado.
 */
export async function getOfflineRouteById(id) {
  if (!id) return null;
  const pack = await getOfflinePack();
  if (!pack || !Array.isArray(pack.routes)) return null;
  const target = String(id);
  return pack.routes.find((r) => String(r?._id) === target) || null;
}
