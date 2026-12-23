import { useState, useEffect } from 'react';
import { motion as Motion, AnimatePresence } from 'motion/react';
import {
  X,
  ShieldCheck,
  Download,
  FolderOpen,
  Settings,
  CheckCircle2,
  Smartphone,
  Globe,
  ExternalLink,
  Copy,
  Check,
  AlertTriangle,
} from 'lucide-react';
import { fxRouteFound, fxTap } from '../utils/soundAndHaptics';
import { isGoogleInAppBrowser } from '../utils/platform';
import { DEFAULT_APK_DOWNLOAD_URL } from '../config/appVersion';
import { mapsAPI } from '../services/api';
import { trackEvent } from '../utils/analytics';

export const INSTALL_GUIDE_SKIP_KEY = 'rutaquilla_skip_install_guide_v1';

export function shouldSkipInstallGuide() {
  try {
    return localStorage.getItem(INSTALL_GUIDE_SKIP_KEY) === 'true';
  } catch {
    return false;
  }
}

export function triggerApkDownload(url = DEFAULT_APK_DOWNLOAD_URL) {
  mapsAPI.trackEvent('apk_download');
  trackEvent('apk_download_triggered');
  try {
    const a = document.createElement('a');
    a.href = url || DEFAULT_APK_DOWNLOAD_URL;
    a.setAttribute('download', 'RutaQuilla.apk');
    a.rel = 'noopener noreferrer';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } catch {
    window.open(url || DEFAULT_APK_DOWNLOAD_URL, '_blank', 'noopener,noreferrer');
  }
}

const CHROME_STEPS = [
  {
    num: 1,
    icon: Download,
    title: 'Descarga el archivo oficial (RutaQuilla.apk)',
    desc: 'Toca "Descargar RutaQuilla APK" abajo. Si Google Chrome pregunta "¿Descargar archivo posiblemente dañino?", toca "Descargar de todos modos" (es un aviso estándar para apps fuera de Play Store).',
  },
  {
    num: 2,
    icon: FolderOpen,
    title: 'Abre el archivo desde Chrome',
    desc: 'Cuando termine la descarga, toca "Abrir" en la barra de Chrome. Si desapareció, toca el menú ⋮ (arriba a la derecha) → Descargas → toca RutaQuilla.apk.',
  },
  {
    num: 3,
    icon: Settings,
    title: 'Activa el permiso para Chrome (solo 1.ª vez)',
    desc: 'Si Android indica que no puede instalar apps desconocidas desde Chrome, toca Configuración, enciende "Permitir desde esta fuente" y presiona Atrás.',
    showTogglePreview: true,
  },
  {
    num: 4,
    icon: CheckCircle2,
    title: 'Confirma Instalar y Play Protect',
    desc: 'Toca Instalar. Si aparece Google Play Protect ("No se reconoce el desarrollador"), toca "Más detalles → Instalar de todas formas". Después se actualizará sola dentro de la app.',
    showPlayProtectTip: true,
  },
];

const GOOGLE_APP_STEPS = [
  {
    num: 1,
    icon: ExternalLink,
    title: 'Abre en Google Chrome si vienes desde Google',
    desc: 'Si entraste desde el buscador de Google, Discover, WhatsApp o Instagram, el visor interno suele pausar descargas .apk. Toca ⋮ (arriba a la derecha) → "Abrir en Chrome" o "Abrir en el navegador".',
  },
  {
    num: 2,
    icon: FolderOpen,
    title: 'Descarga y abre la app Files / Archivos',
    desc: 'Toca "Descargar RutaQuilla APK" abajo. Si no ves el aviso al finalizar, abre la app Files de Google (o Mis Archivos) en tu teléfono y entra a la carpeta Descargas (Downloads).',
  },
  {
    num: 3,
    icon: Settings,
    title: 'Autoriza la fuente (Archivos o Google)',
    desc: 'Al tocar RutaQuilla.apk, si Android pide permiso, entra a Configuración, activa "Permitir desde esta fuente" para Files / Archivos (o Google) y regresa atrás.',
    showTogglePreview: true,
  },
  {
    num: 4,
    icon: CheckCircle2,
    title: 'Instala y acepta Play Protect',
    desc: 'Toca Instalar. Si Play Protect muestra un aviso preventivo, elige "Más detalles → Instalar de todas formas". Luego las nuevas versiones se actualizan directo desde la app.',
    showPlayProtectTip: true,
  },
];

export default function AndroidInstallGuideModal({
  isOpen,
  downloadUrl = DEFAULT_APK_DOWNLOAD_URL,
  onClose,
}) {
  if (!isOpen) return null;
  return <AndroidInstallGuideContent downloadUrl={downloadUrl} onClose={onClose} />;
}

function AndroidInstallGuideContent({ downloadUrl, onClose }) {
  const [downloadStarted, setDownloadStarted] = useState(false);
  const [dontShowAgain, setDontShowAgain] = useState(() => shouldSkipInstallGuide());
  const [activeTab, setActiveTab] = useState(() => (isGoogleInAppBrowser() ? 'google' : 'chrome'));
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    trackEvent('apk_guide_opened', { in_app_browser: isGoogleInAppBrowser() });
  }, []);

  const steps = activeTab === 'google' ? GOOGLE_APP_STEPS : CHROME_STEPS;

  const absoluteDownloadUrl = (() => {
    if (/^https?:\/\//i.test(downloadUrl)) return downloadUrl;
    if (typeof window !== 'undefined' && window.location?.origin) {
      return `${window.location.origin}${downloadUrl.startsWith('/') ? '' : '/'}${downloadUrl}`;
    }
    return `https://rutaquilla.me${downloadUrl.startsWith('/') ? '' : '/'}${downloadUrl}`;
  })();

  const handleToggleSkip = (checked) => {
    setDontShowAgain(checked);
    try {
      if (checked) {
        localStorage.setItem(INSTALL_GUIDE_SKIP_KEY, 'true');
      } else {
        localStorage.removeItem(INSTALL_GUIDE_SKIP_KEY);
      }
    } catch {
      // Ignorado si almacenamiento restringido
    }
  };

  const handleStartDownload = () => {
    fxRouteFound();
    triggerApkDownload(downloadUrl);
    setDownloadStarted(true);
  };

  const handleCopyDownloadUrl = async () => {
    fxTap();
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(absoluteDownloadUrl);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2500);
      }
    } catch {
      // Ignorado si no hay permisos de portapapeles
    }
  };

  const handleClose = () => {
    fxTap();
    onClose?.();
  };

  return (
    <div
      className="fixed inset-0 z-[2250] flex items-center justify-center rq-modal-backdrop animate-fade-in"
      style={{ background: 'rgba(13, 16, 20, 0.72)', backdropFilter: 'blur(6px)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="rq-install-guide-title"
    >
      <Motion.div
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 380, damping: 28 }}
        className="w-full max-w-[460px] rounded-2xl shadow-2xl rq-modal-dialog"
        style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        {/* Barra superior de señalética */}
        <Motion.div
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          style={{ display: 'flex', height: 3, flexShrink: 0, transformOrigin: 'left center' }}
        >
          <div style={{ width: '46%', background: 'var(--brand)' }} />
          <div style={{ width: '28%', background: 'var(--mangle)' }} />
          <div style={{ width: '26%', background: 'var(--caribe)' }} />
        </Motion.div>

        {/* Cabecera de confianza */}
        <div
          className="px-5 pt-4 pb-3.5 flex items-start justify-between gap-3 flex-shrink-0"
          style={{
            background: 'var(--bg-surface)',
            borderBottom: '1px solid var(--border-color)',
          }}
        >
          <div className="min-w-0">
            <div
              className="font-mono inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10.5px] font-bold uppercase tracking-wider mb-2"
              style={{
                background: 'var(--mangle-soft)',
                color: 'var(--mangle)',
                border: '1px solid color-mix(in srgb, var(--mangle) 30%, transparent)',
              }}
            >
              <ShieldCheck size={13} />
              App oficial · rutaquilla.me
            </div>
            <h2
              id="rq-install-guide-title"
              className="font-display text-[17px] font-extrabold leading-snug m-0 flex items-center gap-2"
              style={{ color: 'var(--text-primary)' }}
            >
              <Smartphone size={17} color="var(--brand)" className="flex-shrink-0" />
              <span>Cómo instalar RutaQuilla en Android</span>
            </h2>
            <p className="text-[12px] leading-snug m-0 mt-1" style={{ color: 'var(--text-secondary)' }}>
              Sigue los pasos según desde dónde abriste la página. Solo toma un minuto la primera vez:
            </p>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Cerrar guía de instalación"
            className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 cursor-pointer border-0"
            style={{ background: 'var(--bg-card)', color: 'var(--text-muted)', border: '1px solid var(--border-color)' }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Selector de navegador / origen */}
        <div
          className="px-4 sm:px-5 pt-3 pb-2.5 flex items-center gap-2 flex-shrink-0"
          style={{ borderBottom: '1px solid var(--border-color)', background: 'var(--bg-card)' }}
        >
          {[
            { id: 'chrome', label: 'Google Chrome', icon: Globe },
            { id: 'google', label: 'App de Google / Otros', icon: ExternalLink },
          ].map((tab) => {
            const TabIcon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  fxTap();
                  setActiveTab(tab.id);
                }}
                className="relative flex-1 py-1.5 px-2.5 rounded-lg text-[11.5px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                style={{
                  background: 'var(--bg-surface)',
                  color: active ? 'var(--plate-fg)' : 'var(--text-secondary)',
                  border: `1px solid ${active ? 'rgba(255, 194, 26, 0.45)' : 'var(--border-color)'}`,
                  overflow: 'hidden',
                }}
              >
                {active && (
                  <Motion.span
                    layoutId="rq-install-tab-bg"
                    transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      borderRadius: 7,
                      background: 'var(--plate-bg)',
                      zIndex: 0,
                    }}
                  />
                )}
                <TabIcon size={13} style={{ position: 'relative', zIndex: 1 }} />
                <span style={{ position: 'relative', zIndex: 1 }}>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Pasos */}
        <div className="p-4 sm:p-5 space-y-2.5 rq-modal-body">
          <AnimatePresence mode="wait">
            <Motion.div
              key={activeTab}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14 }}
              className="space-y-2.5"
            >
              {steps.map((step, idx) => {
                const Icon = step.icon;
                return (
                  <Motion.div
                    key={`${activeTab}-${step.num}`}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{
                      duration: 0.22,
                      delay: idx * 0.055,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="flex items-start gap-3 p-2.5 rounded-xl"
                    style={{
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <div
                      className="w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0 text-[11px] font-extrabold mt-0.5 font-mono"
                      style={{ background: 'var(--brand)', color: 'var(--brand-ink)' }}
                    >
                      {step.num}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <Icon size={13} color="var(--mangle)" className="flex-shrink-0" />
                        <span className="text-[12.5px] font-bold" style={{ color: 'var(--text-primary)' }}>
                          {step.title}
                        </span>
                      </div>
                      <p className="text-[11.5px] leading-snug m-0 mt-1" style={{ color: 'var(--text-secondary)' }}>
                        {step.desc}
                      </p>
                      {step.showTogglePreview && (
                        <div
                          className="mt-2 px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2"
                          style={{
                            background: 'var(--bg-card)',
                            border: '1px solid color-mix(in srgb, var(--mangle) 35%, var(--border-color))',
                          }}
                        >
                          <span className="text-[11px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                            Permitir desde esta fuente
                          </span>
                          <span
                            className="inline-flex items-center rounded-full p-0.5"
                            style={{ width: 32, height: 18, background: 'var(--mangle)', justifyContent: 'flex-end' }}
                            aria-hidden="true"
                          >
                            <Motion.span
                              initial={{ x: -12 }}
                              animate={{ x: 0 }}
                              transition={{ type: 'spring', stiffness: 360, damping: 24, delay: 0.35 }}
                              style={{ width: 14, height: 14, borderRadius: '50%', background: '#FFFFFF' }}
                            />
                          </span>
                        </div>
                      )}
                      {step.showPlayProtectTip && (
                        <div
                          className="mt-2 px-2.5 py-1.5 rounded-lg flex items-center gap-2 text-[11px]"
                          style={{
                            background: 'var(--brand-soft)',
                            border: '1px solid color-mix(in srgb, var(--brand) 32%, transparent)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          <AlertTriangle size={13} color="var(--fare-fg)" className="flex-shrink-0" />
                          <span>
                            <strong>Play Protect:</strong> toca <em>Más detalles</em> → <em>Instalar de todas formas</em>.
                          </span>
                        </div>
                      )}
                    </div>
                  </Motion.div>
                );
              })}
            </Motion.div>
          </AnimatePresence>

          {downloadStarted && (
            <div
              className="p-2.5 rounded-xl flex items-center gap-2 text-[12px] font-semibold animate-fade-in"
              style={{
                background: 'var(--mangle-soft)',
                color: 'var(--mangle)',
                border: '1px solid color-mix(in srgb, var(--mangle) 40%, transparent)',
              }}
            >
              <CheckCircle2 size={15} className="flex-shrink-0" />
              <span>Descarga iniciada · Si no ves el archivo, revisa Descargas en Chrome o Files.</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={dontShowAgain}
                onChange={(e) => handleToggleSkip(e.target.checked)}
                className="rounded cursor-pointer"
                style={{ accentColor: 'var(--brand)' }}
              />
              <span className="text-[11.5px]" style={{ color: 'var(--text-muted)' }}>
                No volver a mostrar esta guía al descargar
              </span>
            </label>

            <button
              type="button"
              onClick={handleCopyDownloadUrl}
              className="inline-flex items-center gap-1 text-[11px] font-semibold bg-transparent border-0 cursor-pointer p-0"
              style={{ color: copiedLink ? 'var(--mangle)' : 'var(--caribe)' }}
              title="Copiar enlace directo del APK para abrirlo en Chrome"
            >
              {copiedLink ? <Check size={12} /> : <Copy size={12} />}
              {copiedLink ? 'Enlace copiado' : 'Copiar enlace APK'}
            </button>
          </div>
        </div>

        {/* Acciones */}
        <div
          className="px-5 py-3.5 flex items-center justify-between gap-2.5 flex-shrink-0"
          style={{ borderTop: '1px solid var(--border-color)', background: 'var(--bg-surface)' }}
        >
          <button
            type="button"
            onClick={handleClose}
            className="rq-btn-secondary px-3.5 py-2 text-xs font-semibold"
          >
            Cerrar
          </button>
          <button
            type="button"
            onClick={handleStartDownload}
            className="rq-btn-primary px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 flex-1 justify-center"
          >
            <Download size={14} />
            {downloadStarted ? 'Volver a descargar APK' : 'Descargar RutaQuilla APK'}
          </button>
        </div>
      </Motion.div>
    </div>
  );
}
