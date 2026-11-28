import { registerPlugin } from '@capacitor/core';
import { isNativeApp } from './platform';

const NativeGoogleAuth = registerPlugin('NativeGoogleAuth');

let gsiLoadPromise = null;

export function getGoogleClientId(publicConfig) {
  const envId = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
  const serverId = (publicConfig?.googleClientId || '').trim();
  return envId || serverId;
}

export function loadGoogleIdentityScript() {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.google?.accounts?.id) return Promise.resolve(true);
  if (gsiLoadPromise) return gsiLoadPromise;

  gsiLoadPromise = new Promise((resolve) => {
    const existing = document.getElementById('google-gsi-client-script');
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.google?.accounts?.id)), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.id = 'google-gsi-client-script';
    script.src = 'https://accounts.google.com/gsi/client?hl=es';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(Boolean(window.google?.accounts?.id));
    script.onerror = () => {
      gsiLoadPromise = null;
      resolve(false);
    };
    document.head.appendChild(script);
  });

  return gsiLoadPromise;
}

export async function signInWithGoogleNative(serverClientId) {
  if (!isNativeApp()) {
    throw new Error('Acceso nativo de Google disponible solo en Android');
  }
  const cleanId = String(serverClientId || '').trim();
  if (!cleanId) {
    throw new Error('El acceso con Google aún no está configurado.');
  }
  return NativeGoogleAuth.signIn({ serverClientId: cleanId });
}

export async function signOutGoogleNative(serverClientId) {
  if (!isNativeApp() || !serverClientId) return;
  try {
    await NativeGoogleAuth.signOut({ serverClientId: String(serverClientId).trim() });
  } catch {
    // Silencioso si no hay sesión previa
  }
}
