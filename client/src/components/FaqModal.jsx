/**
 * ============================================
 * RutaQuilla - Preguntas Frecuentes (FAQ)
 * ============================================
 *
 * Centro de ayuda interactivo con buscador, filtros por tema
 * y accesos directos a la guía Android, legalidad y donaciones.
 */

import { useState, useMemo, useEffect } from 'react';
import {
  X,
  HelpCircle,
  Search,
  ChevronDown,
  Smartphone,
  Shield,
  Heart,
  Bus,
  AlertTriangle,
  DollarSign,
  Compass,
} from 'lucide-react';
import { fxTap } from '../utils/soundAndHaptics';
import { getTodayBarranquillaFare } from '../utils/colombiaFare';

const CATEGORIES = [
  { id: 'all', label: 'Todas' },
  { id: 'rutas', label: 'Rutas y Mapa' },
  { id: 'tarifas', label: 'Tarifas' },
  { id: 'android', label: 'App Android / iOS' },
  { id: 'riesgos', label: 'Zonas y Reportes' },
  { id: 'cuenta', label: 'Cuenta y Legal' },
];

export default function FaqModal({
  isOpen,
  onClose,
  onOpenInstallGuide,
  onOpenIOSInstallGuide,
  onShowLegal,
  onOpenDonation,
  onStartTutorial,
}) {
  if (!isOpen) return null;
  return (
    <FaqModalContent
      onClose={onClose}
      onOpenInstallGuide={onOpenInstallGuide}
      onOpenIOSInstallGuide={onOpenIOSInstallGuide}
      onShowLegal={onShowLegal}
      onOpenDonation={onOpenDonation}
      onStartTutorial={onStartTutorial}
    />
  );
}

function FaqModalContent({
  onClose,
  onOpenInstallGuide,
  onOpenIOSInstallGuide,
  onShowLegal,
  onOpenDonation,
  onStartTutorial,
}) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [openId, setOpenId] = useState('buscar-ruta');
  const todayFare = getTodayBarranquillaFare();

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const items = useMemo(
    () => [
      {
        id: 'buscar-ruta',
        category: 'rutas',
        title: '¿Cómo busco qué bus me sirve en Barranquilla?',
        body: 'Abre el panel lateral en la pestaña Navegar, elige tu punto de partida (puedes escribir una dirección, usar el botón Mi Ubicación o tocar un punto en el mapa) y tu destino. RutaQuilla calcula opciones directas y con transbordo, indicando cuánto caminar, dónde abordar y el tiempo estimado.',
      },
      {
        id: 'paradas-buses',
        category: 'rutas',
        title: '¿Los buses de Barranquilla tienen paraderos fijos?',
        body: 'En Transmetro (sistema masivo) el abordaje y descenso es únicamente en estaciones y paraderos oficiales (puedes activar la capa "Paraderos TM" en el mapa). En el Transporte Público Colectivo tradicional (buses urbanos), el pasajero puede subir y bajar en puntos habilitados a lo largo del corredor vial indicado.',
      },
      {
        id: 'tarifa-hoy',
        category: 'tarifas',
        title: '¿Por qué cambia el valor del pasaje según el día?',
        body: `En Barranquilla y su área metropolitana la tarifa urbana estándar es de $3.700 COP de lunes a sábado y de $3.800 COP los domingos y días festivos oficiales de Colombia. Hoy (${todayFare.label}) la plataforma muestra ${todayFare.formatted} COP automáticamente. Algunas rutas intermunicipales pueden manejar tarifas diferenciales.`,
      },
      {
        id: 'transbordo-pasaje',
        category: 'tarifas',
        title: '¿Si hago transbordo pago uno o dos pasajes?',
        body: 'Los buses colectivos tradicionales de distintas empresas no cuentan con integración tarifaria entre sí, por lo que al cambiar de bus se paga cada pasaje por separado (la plataforma te avisa con la etiqueta "2 pasajes" cuando aplica). En Transmetro los transbordos internos dentro del sistema cubren el mismo pasaje.',
      },
      {
        id: 'app-android',
        category: 'android',
        title: '¿Cómo instalo la App Oficial Android si no está en Play Store?',
        body: 'Puedes descargar el archivo oficial RutaQuilla.apk directamente desde rutaquilla.me usando Google Chrome. Solo debes autorizar una vez el permiso "Permitir desde esta fuente" en Ajustes y, si aparece Play Protect, tocar "Más detalles → Instalar de todas formas". Después las actualizaciones llegan dentro de la propia app.',
        action: onOpenInstallGuide
          ? { label: 'Abrir guía de instalación Android', icon: Smartphone, onClick: () => { onClose?.(); onOpenInstallGuide(); } }
          : null,
      },
      {
        id: 'app-ios',
        category: 'android',
        title: '¿Puedo instalar RutaQuilla en mi iPhone (iOS)?',
        body: 'Sí, gratis y sin pasar por la App Store. Abre rutaquilla.me en Safari, toca el botón Compartir y selecciona "Agregar a pantalla de inicio". RutaQuilla quedará con su ícono propio, se abrirá en pantalla completa como una app y se actualizará automáticamente cada vez que lancemos mejoras.',
        action: onOpenIOSInstallGuide
          ? { label: 'Abrir guía para instalar en iPhone', icon: Smartphone, onClick: () => { onClose?.(); onOpenIOSInstallGuide(); } }
          : null,
      },
      {
        id: 'zonas-riesgo',
        category: 'riesgos',
        title: '¿Qué son las Zonas de Riesgo y cómo agrego una en el mapa?',
        body: 'Son áreas marcadas por la comunidad (arroyos peligrosos cuando llueve, sectores con baja iluminación/inseguridad, cierres por obras o riesgos viales). Activa la capa "Zonas de riesgo" desde el botón de Capas (arriba a la derecha en el mapa) y toca "+ Agregar zona de riesgo" para ubicar el punto en Barranquilla.',
      },
      {
        id: 'reportes-vivo',
        category: 'riesgos',
        title: '¿Cómo funcionan los reportes en vivo y la captura GPS?',
        body: 'Los usuarios registrados pueden reportar desvíos, tráfico pesado, calles inundadas o rutas suspendidas, y confirmar reportes de otros pasajeros para extender su vigencia. También puedes grabar recorridos con "Capturar" para ayudar a mejorar el trazado de rutas y ganar XP en la Comunidad.',
      },
      {
        id: 'busquedas-cuenta',
        category: 'cuenta',
        title: '¿Es obligatorio registrarse? ¿Puedo usar mi cuenta de Google?',
        body: 'No es obligatorio para explorar el catálogo de rutas y cuentas con 3 búsquedas de navegación gratuitas sin registro. Al iniciar sesión (con tu correo o con un clic usando Google) obtienes búsquedas ilimitadas, favoritos, reportes en vivo, zonas de riesgo y acceso al Foro comunitario.',
      },
      {
        id: 'privacidad-datos',
        category: 'cuenta',
        title: '¿Cómo protege RutaQuilla mis datos y mi ubicación GPS?',
        body: 'Tus datos personales se tratan conforme a la Ley 1581 de 2012 (Habeas Data de Colombia). La ubicación GPS se procesa en tiempo real para centrar el mapa o calcular tu ruta (y solo se guarda un trazado cuando tú activas voluntariamente "Capturar ruta"). No vendemos ni compartimos tu información con terceros publicitarios.',
        action: onShowLegal
          ? { label: 'Ver Política de Privacidad y Términos', icon: Shield, onClick: () => { onClose?.(); onShowLegal('privacy'); } }
          : null,
      },
      {
        id: 'donaciones-proyecto',
        category: 'cuenta',
        title: '¿Cómo puedo apoyar o donar para mantener RutaQuilla en línea?',
        body: 'RutaQuilla es un proyecto independiente para la movilidad de Barranquilla. Los servidores, mapas, bases de datos y correos tienen costos mensuales; cualquier aporte voluntario ayuda a mantener la plataforma gratuita y en constante mejora.',
        action: onOpenDonation
          ? { label: 'Ir al apartado de donaciones', icon: Heart, onClick: () => { onClose?.(); onOpenDonation(); } }
          : null,
      },
    ],
    [todayFare, onClose, onOpenInstallGuide, onOpenIOSInstallGuide, onShowLegal, onOpenDonation]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.body.toLowerCase().includes(q)
      );
    });
  }, [items, category, search]);

  return (
    <div
      className="fixed inset-0 z-[2200] flex items-center justify-center rq-modal-backdrop animate-fade-in"
      style={{ background: 'rgba(13, 16, 20, 0.72)', backdropFilter: 'blur(6px)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="rq-faq-title"
    >
      <div
        className="w-full max-w-[600px] rounded-2xl rq-modal-dialog animate-slide-up"
        style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        {/* Barra superior de señalética */}
        <div style={{ display: 'flex', height: 3, flexShrink: 0 }}>
          <div style={{ width: '46%', background: 'var(--brand)' }} />
          <div style={{ width: '28%', background: 'var(--mangle)' }} />
          <div style={{ width: '26%', background: 'var(--caribe)' }} />
        </div>

        {/* Header */}
        <div
          className="px-5 py-3.5 flex items-center justify-between gap-3 flex-shrink-0"
          style={{ background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-color)' }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{
                background: 'var(--plate-bg)',
                color: 'var(--plate-fg)',
                border: '1px solid rgba(255, 194, 26, 0.3)',
                borderLeft: '3px solid var(--brand)',
              }}
            >
              <HelpCircle size={18} />
            </div>
            <div className="min-w-0">
              <h2
                id="rq-faq-title"
                className="font-display text-[16.5px] font-extrabold m-0 truncate"
                style={{ color: 'var(--text-primary)' }}
              >
                Preguntas frecuentes
              </h2>
              <p className="text-[11.5px] m-0" style={{ color: 'var(--text-muted)' }}>
                Guía de uso, tarifas, app Android, zonas de riesgo y respaldo legal
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              fxTap();
              onClose?.();
            }}
            aria-label="Cerrar preguntas frecuentes"
            className="rq-icon-btn"
            style={{ width: 32, height: 32 }}
          >
            <X size={15} />
          </button>
        </div>

        {/* Buscador y categorías */}
        <div
          className="px-4 sm:px-5 py-3 space-y-2.5 flex-shrink-0"
          style={{ borderBottom: '1px solid var(--border-color)', background: 'var(--bg-card)' }}
        >
          <div
            className="flex items-center gap-2 px-3 py-2 rounded-xl"
            style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
          >
            <Search size={14} color="var(--text-muted)" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar duda (ej. tarifa, festivo, Chrome, arroyos, Google)..."
              className="w-full bg-transparent border-0 outline-none text-[12.5px]"
              style={{ color: 'var(--text-primary)' }}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="bg-transparent border-0 cursor-pointer p-0 text-[11px]"
                style={{ color: 'var(--text-muted)' }}
              >
                Limpiar
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {CATEGORIES.map((c) => {
              const active = category === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    fxTap();
                    setCategory(c.id);
                  }}
                  className={`rq-chip flex-shrink-0${active ? ' active' : ''}`}
                  style={{ padding: '4px 10px', fontSize: 11 }}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Lista de acordeones */}
        <div className="p-4 sm:p-5 space-y-2 rq-modal-body">
          {filtered.length === 0 ? (
            <div className="text-center py-10 px-4">
              <Bus size={26} style={{ color: 'var(--text-muted)', margin: '0 auto 8px', opacity: 0.6 }} />
              <p className="text-xs font-medium m-0" style={{ color: 'var(--text-secondary)' }}>
                No encontramos preguntas que coincidan con "{search}".
              </p>
            </div>
          ) : (
            filtered.map((item) => {
              const isOpenItem = openId === item.id;
              const ActionIcon = item.action?.icon;
              return (
                <div
                  key={item.id}
                  className="rounded-xl overflow-hidden transition-colors"
                  style={{
                    background: 'var(--bg-surface)',
                    border: `1px solid ${isOpenItem ? 'color-mix(in srgb, var(--brand) 42%, var(--border-color))' : 'var(--border-color)'}`,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      fxTap();
                      setOpenId(isOpenItem ? null : item.id);
                    }}
                    className="w-full px-3.5 py-3 flex items-center justify-between gap-2 text-left bg-transparent border-0 cursor-pointer"
                    aria-expanded={isOpenItem}
                  >
                    <span
                      className="text-[13px] font-bold leading-snug"
                      style={{ color: isOpenItem ? 'var(--brand)' : 'var(--text-primary)' }}
                    >
                      {item.title}
                    </span>
                    <ChevronDown
                      size={15}
                      color="var(--text-muted)"
                      style={{
                        flexShrink: 0,
                        transform: isOpenItem ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.16s ease',
                      }}
                    />
                  </button>

                  {isOpenItem && (
                    <div
                      className="px-3.5 pb-3.5 pt-0.5 text-[12.5px] leading-relaxed animate-fade-in"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      <p className="m-0">{item.body}</p>
                      {item.action && (
                        <button
                          type="button"
                          onClick={item.action.onClick}
                          className="mt-2.5 rq-chip"
                          style={{
                            padding: '5px 10px',
                            fontSize: 11.5,
                            color: 'var(--brand)',
                            borderColor: 'color-mix(in srgb, var(--brand) 40%, var(--border-color))',
                          }}
                        >
                          {ActionIcon && <ActionIcon size={13} />}
                          {item.action.label}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}

          {/* Resumen rápido de tarifa de hoy */}
          <div
            className="mt-3 p-3 rounded-xl flex items-center justify-between gap-2 flex-wrap"
            style={{
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-color)',
            }}
          >
            <div className="flex items-center gap-2 text-[11.5px]" style={{ color: 'var(--text-secondary)' }}>
              <DollarSign size={14} color="var(--brand)" />
              <span>
                Tarifa de referencia hoy ({todayFare.label}):
              </span>
            </div>
            <span className="font-mono text-xs font-bold tabular-nums" style={{ color: 'var(--brand)' }}>
              {todayFare.formatted} COP
            </span>
          </div>
        </div>

        {/* Footer */}
        <div
          className="px-5 py-3 flex items-center justify-between gap-2 flex-wrap flex-shrink-0"
          style={{ background: 'var(--bg-surface)', borderTop: '1px solid var(--border-color)' }}
        >
          <div className="flex items-center gap-2">
            {onShowLegal && (
              <button
                type="button"
                onClick={() => {
                  fxTap();
                  onClose?.();
                  onShowLegal('privacy');
                }}
                className="rq-chip"
                style={{ padding: '5px 10px', fontSize: 11 }}
              >
                <Shield size={12} />
                Privacidad y Términos
              </button>
            )}
            {onOpenDonation && (
              <button
                type="button"
                onClick={() => {
                  fxTap();
                  onClose?.();
                  onOpenDonation();
                }}
                className="rq-chip"
                style={{ padding: '5px 10px', fontSize: 11, color: 'var(--mangle)' }}
              >
                <Heart size={12} />
                Apoyar proyecto
              </button>
            )}
            {onStartTutorial && (
              <button
                type="button"
                onClick={() => {
                  fxTap();
                  onClose?.();
                  onStartTutorial();
                }}
                className="rq-chip"
                style={{ padding: '5px 10px', fontSize: 11, color: 'var(--brand)' }}
              >
                <Compass size={12} />
                Repetir tutorial
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              fxTap();
              onClose?.();
            }}
            className="rq-btn-primary px-4 py-1.5 text-xs font-bold"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}
