const TURNSTILE_SCRIPT_ID = 'cf-turnstile-script';
const TURNSTILE_SCRIPT_SRC =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const LOAD_TIMEOUT_MS = 12000;
const POLL_INTERVAL_MS = 150;

let turnstilePromise = null;

function resolveWhenReady(resolve, reject) {
  const startedAt = Date.now();
  let timer = null;

  const cleanup = () => {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };

  const check = () => {
    if (typeof window !== 'undefined' && typeof window.turnstile?.render === 'function') {
      cleanup();
      if (typeof window.turnstile.ready === 'function') {
        try {
          window.turnstile.ready(() => resolve(window.turnstile));
          return;
        } catch {
          // Fall through to immediate resolve
        }
      }
      resolve(window.turnstile);
      return;
    }

    if (Date.now() - startedAt >= LOAD_TIMEOUT_MS) {
      cleanup();
      const stale = document.getElementById(TURNSTILE_SCRIPT_ID);
      if (stale) stale.remove();
      turnstilePromise = null;
      reject(new Error('Tiempo de espera agotado al cargar Cloudflare Turnstile.'));
    }
  };

  check();
  if (typeof window !== 'undefined' && typeof window.turnstile?.render !== 'function') {
    timer = setInterval(check, POLL_INTERVAL_MS);
  }
}

export function loadTurnstileScript() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Turnstile solo está disponible en el navegador.'));
  }

  if (typeof window.turnstile?.render === 'function') {
    return Promise.resolve(window.turnstile);
  }

  if (turnstilePromise) {
    return turnstilePromise;
  }

  turnstilePromise = new Promise((resolve, reject) => {
    let settled = false;
    const safeResolve = (api) => {
      if (settled) return;
      settled = true;
      resolve(api);
    };
    const safeReject = (err) => {
      if (settled) return;
      settled = true;
      const stale = document.getElementById(TURNSTILE_SCRIPT_ID);
      if (stale) stale.remove();
      turnstilePromise = null;
      reject(err);
    };

    const existing = document.getElementById(TURNSTILE_SCRIPT_ID);
    if (existing) {
      const onLoad = () => resolveWhenReady(safeResolve, safeReject);
      const onError = () =>
        safeReject(new Error('No se pudo cargar la verificación de seguridad.'));

      existing.addEventListener('load', onLoad, { once: true });
      existing.addEventListener('error', onError, { once: true });
      // Also poll in case the load event already fired before attaching listeners
      resolveWhenReady(safeResolve, safeReject);
      return;
    }

    const script = document.createElement('script');
    script.id = TURNSTILE_SCRIPT_ID;
    script.src = TURNSTILE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolveWhenReady(safeResolve, safeReject);
    script.onerror = () =>
      safeReject(new Error('No se pudo cargar la verificación de seguridad.'));
    document.head.appendChild(script);
  });

  return turnstilePromise;
}
