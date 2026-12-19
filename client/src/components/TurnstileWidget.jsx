import { useEffect, useRef, useState } from 'react';
import { Loader2, RefreshCw, ShieldAlert } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { loadTurnstileScript } from '../utils/turnstile';

export default function TurnstileWidget({
  siteKey,
  onTokenChange,
  resetSignal = 0,
  theme,
}) {
  const { isDark } = useTheme();
  const resolvedTheme = theme || (isDark ? 'dark' : 'light');

  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const onTokenChangeRef = useRef(onTokenChange);

  const [retryNonce, setRetryNonce] = useState(0);
  const loadKey = `${siteKey || ''}:${resolvedTheme}:${retryNonce}`;
  const [statusInfo, setStatusInfo] = useState({ key: '', state: 'loading' });
  const status = statusInfo.key === loadKey ? statusInfo.state : 'loading';
  const prevResetSignalRef = useRef(resetSignal);

  useEffect(() => {
    onTokenChangeRef.current = onTokenChange;
  }, [onTokenChange]);

  useEffect(() => {
    if (!siteKey) {
      onTokenChangeRef.current?.('');
      return undefined;
    }

    let cancelled = false;
    onTokenChangeRef.current?.('');

    loadTurnstileScript()
      .then((turnstile) => {
        if (cancelled || !containerRef.current || typeof turnstile?.render !== 'function') {
          return;
        }

        if (widgetIdRef.current !== null) {
          try {
            turnstile.remove(widgetIdRef.current);
          } catch {
            // ignore
          }
          widgetIdRef.current = null;
        }

        containerRef.current.innerHTML = '';

        let errored = false;
        widgetIdRef.current = turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme: resolvedTheme,
          language: 'es',
          appearance: 'always',
          callback: (token) => {
            if (cancelled) return;
            errored = false;
            setStatusInfo({ key: loadKey, state: 'ready' });
            onTokenChangeRef.current?.(token || '');
          },
          'expired-callback': () => {
            if (cancelled) return;
            onTokenChangeRef.current?.('');
          },
          'timeout-callback': () => {
            if (cancelled) return;
            onTokenChangeRef.current?.('');
          },
          'error-callback': () => {
            if (cancelled) return;
            errored = true;
            onTokenChangeRef.current?.('');
            setStatusInfo({ key: loadKey, state: 'error' });
          },
        });

        if (!cancelled && !errored) {
          setStatusInfo({ key: loadKey, state: 'ready' });
        }
      })
      .catch(() => {
        if (cancelled) return;
        onTokenChangeRef.current?.('');
        setStatusInfo({ key: loadKey, state: 'error' });
      });

    return () => {
      cancelled = true;
      const widgetId = widgetIdRef.current;
      widgetIdRef.current = null;
      if (widgetId !== null && typeof window !== 'undefined' && window.turnstile) {
        try {
          window.turnstile.remove(widgetId);
        } catch {
          // ignore
        }
      }
    };
  }, [siteKey, resolvedTheme, retryNonce, loadKey]);

  useEffect(() => {
    if (resetSignal === prevResetSignalRef.current) return;
    prevResetSignalRef.current = resetSignal;
    if (resetSignal <= 0) return;

    onTokenChangeRef.current?.('');
    const widgetId = widgetIdRef.current;
    if (widgetId !== null && typeof window !== 'undefined' && typeof window.turnstile?.reset === 'function') {
      try {
        window.turnstile.reset(widgetId);
        Promise.resolve().then(() => {
          setStatusInfo((prev) =>
            prev.key === loadKey && prev.state === 'ready' ? prev : { key: loadKey, state: 'ready' }
          );
        });
        return;
      } catch {
        // Fall through to full retry
      }
    }
    Promise.resolve().then(() => {
      setRetryNonce((n) => n + 1);
    });
  }, [resetSignal, loadKey]);

  if (!siteKey) return null;

  return (
    <div className="w-full flex flex-col items-center justify-center min-h-[65px] gap-1.5">
      <div
        ref={containerRef}
        className="flex justify-center w-full"
        style={{ display: status === 'error' ? 'none' : 'flex' }}
      />

      {status === 'loading' && (
        <div
          className="inline-flex items-center gap-2 text-[11px] font-medium px-3 py-1.5 rounded-lg"
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-color)',
            color: 'var(--text-muted)',
          }}
        >
          <Loader2 size={12} className="animate-spin" style={{ color: 'var(--brand)' }} />
          <span>Cargando verificación de seguridad...</span>
        </div>
      )}

      {status === 'error' && (
        <div
          className="flex flex-col items-center gap-2 text-center px-3 py-2.5 rounded-xl w-full"
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid color-mix(in srgb, var(--carnaval) 32%, var(--border-color))',
          }}
        >
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: 'var(--carnaval)' }}>
            <ShieldAlert size={13} />
            <span>No se pudo mostrar la verificación</span>
          </div>
          <button
            type="button"
            onClick={() => setRetryNonce((n) => n + 1)}
            className="rq-chip"
            style={{
              padding: '4px 10px',
              fontSize: 11,
              color: 'var(--brand)',
              borderColor: 'color-mix(in srgb, var(--brand) 42%, var(--border-color))',
            }}
          >
            <RefreshCw size={12} />
            <span>Reintentar verificación</span>
          </button>
        </div>
      )}
    </div>
  );
}
