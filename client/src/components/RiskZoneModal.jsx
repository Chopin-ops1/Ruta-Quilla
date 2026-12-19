/**
 * ============================================
 * RutaQuilla - Modal de Zona de Riesgo
 * ============================================
 *
 * Permite a los usuarios registrados marcar en el mapa zonas
 * de precaución o riesgo en Barranquilla y su área metropolitana
 * (arroyos/inundación, inseguridad, riesgo vial, obras/cierres).
 */

import { useState } from 'react';
import {
  X,
  AlertTriangle,
  CloudRain,
  ShieldAlert,
  Car,
  Construction,
  MapPin,
  Crosshair,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { mapsAPI } from '../services/api';
import { useToast } from '../context/ToastContext';
import { fxTap, fxRouteFound } from '../utils/soundAndHaptics';

const RISK_CATEGORIES = [
  { id: 'inundacion', label: 'Arroyo / Inundación', icon: CloudRain },
  { id: 'inseguridad', label: 'Inseguridad', icon: ShieldAlert },
  { id: 'vial', label: 'Riesgo vial', icon: Car },
  { id: 'obra', label: 'Obra / Cierre', icon: Construction },
  { id: 'otro', label: 'Otro', icon: AlertTriangle },
];

const SEVERITIES = [
  { id: 'bajo', label: 'Bajo', color: 'var(--caribe)', bg: 'var(--caribe-soft)' },
  { id: 'medio', label: 'Medio', color: 'var(--brand)', bg: 'var(--brand-soft)' },
  { id: 'alto', label: 'Alto', color: 'var(--carnaval)', bg: 'var(--carnaval-soft)' },
];

export default function RiskZoneModal({
  isOpen,
  initialCoords,
  userPosition,
  onPickOnMap,
  onClose,
  onCreated,
}) {
  if (!isOpen) return null;
  return (
    <RiskZoneModalContent
      key={initialCoords ? `${initialCoords.lat}-${initialCoords.lng}` : 'default'}
      initialCoords={initialCoords}
      userPosition={userPosition}
      onPickOnMap={onPickOnMap}
      onClose={onClose}
      onCreated={onCreated}
    />
  );
}

function RiskZoneModalContent({
  initialCoords,
  userPosition,
  onPickOnMap,
  onClose,
  onCreated,
}) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [category, setCategory] = useState('inundacion');
  const [severity, setSeverity] = useState('medio');
  const [radiusMeters, setRadiusMeters] = useState(180);
  const [scheduleNote, setScheduleNote] = useState('');
  const [description, setDescription] = useState('');
  const [coords, setCoords] = useState(() => initialCoords || userPosition || null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleUseCurrentLocation = () => {
    fxTap();
    if (userPosition && Number.isFinite(userPosition.lat) && Number.isFinite(userPosition.lng)) {
      setCoords({ lat: userPosition.lat, lng: userPosition.lng });
      setError('');
    } else {
      toast.warning('Tu ubicación GPS aún no está disponible. Toca un punto en el mapa.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!coords || !Number.isFinite(coords.lat) || !Number.isFinite(coords.lng)) {
      setError('Selecciona primero un punto en el mapa o usa tu ubicación GPS.');
      return;
    }
    if (name.trim().length < 3) {
      setError('Escribe un nombre o sector de al menos 3 caracteres.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await mapsAPI.createRiskZone({
        name: name.trim(),
        category,
        severity,
        radiusMeters,
        scheduleNote: scheduleNote.trim(),
        description: description.trim(),
        lat: coords.lat,
        lng: coords.lng,
      });
      fxRouteFound();
      toast.success('Zona de riesgo agregada al mapa');
      onCreated?.(res?.data);
      onClose?.();
    } catch (err) {
      setError(err?.message || 'No se pudo guardar la zona de riesgo');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1350] flex items-center justify-center rq-modal-backdrop animate-fade-in"
      style={{ background: 'rgba(13, 16, 20, 0.72)', backdropFilter: 'blur(6px)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="rq-risk-zone-title"
    >
      <div
        className="w-full max-w-[440px] rounded-2xl rq-modal-dialog animate-slide-up"
        style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        {/* Barra superior de señalética */}
        <div style={{ display: 'flex', height: 3, flexShrink: 0 }}>
          <div style={{ width: '48%', background: 'var(--carnaval)' }} />
          <div style={{ width: '28%', background: 'var(--brand)' }} />
          <div style={{ width: '24%', background: 'var(--caribe)' }} />
        </div>

        {/* Header */}
        <div
          className="px-5 py-3.5 flex items-center justify-between gap-3 flex-shrink-0"
          style={{ background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-color)' }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
              style={{ background: 'var(--carnaval-soft)', color: 'var(--carnaval)' }}
            >
              <AlertTriangle size={16} />
            </div>
            <div className="min-w-0">
              <h2
                id="rq-risk-zone-title"
                className="font-display text-[15.5px] font-extrabold m-0 truncate"
                style={{ color: 'var(--text-primary)' }}
              >
                Agregar zona de riesgo
              </h2>
              <p className="text-[11px] m-0" style={{ color: 'var(--text-muted)' }}>
                Barranquilla y área metropolitana · Capa comunitaria
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              fxTap();
              onClose?.();
            }}
            aria-label="Cerrar modal"
            className="rq-icon-btn"
            style={{ width: 30, height: 30 }}
          >
            <X size={14} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-3 rq-modal-body">
          {/* Ubicación */}
          <div
            className="p-2.5 rounded-xl flex items-center justify-between gap-2"
            style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
          >
            <div className="min-w-0 flex items-center gap-2">
              <MapPin size={14} color="var(--carnaval)" className="flex-shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] font-bold" style={{ color: 'var(--text-primary)' }}>
                  Ubicación marcada
                </div>
                <div className="font-mono text-[10.5px] truncate" style={{ color: 'var(--text-muted)' }}>
                  {coords ? `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}` : 'Sin punto seleccionado'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              {userPosition && (
                <button
                  type="button"
                  onClick={handleUseCurrentLocation}
                  className="rq-chip"
                  style={{ padding: '4px 8px', fontSize: 10.5 }}
                  title="Usar mi ubicación GPS"
                >
                  <Crosshair size={11} />
                  GPS
                </button>
              )}
              {onPickOnMap && (
                <button
                  type="button"
                  onClick={() => {
                    fxTap();
                    onPickOnMap();
                  }}
                  className="rq-chip"
                  style={{ padding: '4px 8px', fontSize: 10.5, color: 'var(--brand)' }}
                >
                  Cambiar en mapa
                </button>
              )}
            </div>
          </div>

          {/* Nombre o sector */}
          <div>
            <label className="rq-section-label block mb-1" htmlFor="rz-name">
              Sector o intersección *
            </label>
            <input
              id="rz-name"
              type="text"
              maxLength={90}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Arroyo Calle 84 con Cra 51B"
              className="w-full px-3 py-2 rounded-lg text-[13px] outline-none"
              style={{
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-color)',
              }}
            />
          </div>

          {/* Categoría */}
          <div>
            <span className="rq-section-label block mb-1.5">Tipo de riesgo</span>
            <div className="flex flex-wrap gap-1.5">
              {RISK_CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      fxTap();
                      setCategory(cat.id);
                    }}
                    className={`rq-chip${active ? ' active' : ''}`}
                    style={{ padding: '5px 9px', fontSize: 11 }}
                  >
                    <Icon size={12} />
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Severidad + Radio */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="rq-section-label block mb-1.5">Nivel</span>
              <div className="flex gap-1">
                {SEVERITIES.map((sev) => {
                  const active = severity === sev.id;
                  return (
                    <button
                      key={sev.id}
                      type="button"
                      onClick={() => {
                        fxTap();
                        setSeverity(sev.id);
                      }}
                      className="flex-1 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer"
                      style={{
                        background: active ? sev.bg : 'var(--bg-surface)',
                        color: active ? sev.color : 'var(--text-muted)',
                        border: `1px solid ${active ? sev.color : 'var(--border-color)'}`,
                      }}
                    >
                      {sev.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="rq-section-label">Radio</span>
                <span className="font-mono text-[10.5px] font-bold" style={{ color: 'var(--brand)' }}>
                  {radiusMeters} m
                </span>
              </div>
              <input
                type="range"
                min={80}
                max={800}
                step={20}
                value={radiusMeters}
                onChange={(e) => setRadiusMeters(Number(e.target.value))}
                className="w-full cursor-pointer"
                style={{ accentColor: 'var(--carnaval)' }}
              />
            </div>
          </div>

          {/* Horario o condición */}
          <div>
            <label className="rq-section-label block mb-1" htmlFor="rz-schedule">
              Horario o condición (opcional)
            </label>
            <input
              id="rz-schedule"
              type="text"
              maxLength={100}
              value={scheduleNote}
              onChange={(e) => setScheduleNote(e.target.value)}
              placeholder="Ej. Cuando llueve fuerte / Noches después de las 8 p.m."
              className="w-full px-3 py-2 rounded-lg text-[12.5px] outline-none"
              style={{
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-color)',
              }}
            />
          </div>

          {/* Descripción */}
          <div>
            <label className="rq-section-label block mb-1" htmlFor="rz-desc">
              Detalle preventivo (opcional)
            </label>
            <textarea
              id="rz-desc"
              rows={2}
              maxLength={260}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe brevemente qué deben tener en cuenta otros pasajeros..."
              className="w-full px-3 py-2 rounded-lg text-[12.5px] outline-none resize-none"
              style={{
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-color)',
              }}
            />
          </div>

          <p className="text-[10.5px] leading-snug m-0" style={{ color: 'var(--text-muted)' }}>
            Información comunitaria de carácter preventivo y referencial. Evita incluir datos personales o acusaciones contra terceros.
          </p>

          {error && (
            <div
              className="p-2.5 rounded-lg text-[11.5px] font-medium"
              style={{
                background: 'var(--carnaval-soft)',
                color: 'var(--carnaval)',
                border: '1px solid color-mix(in srgb, var(--carnaval) 35%, transparent)',
              }}
            >
              {error}
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                fxTap();
                onClose?.();
              }}
              className="rq-btn-secondary px-3.5 py-2 text-xs font-semibold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rq-btn-primary px-4 py-2 text-xs font-bold flex-1 inline-flex items-center justify-center gap-1.5"
            >
              {submitting ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
              {submitting ? 'Guardando...' : 'Publicar zona de riesgo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
