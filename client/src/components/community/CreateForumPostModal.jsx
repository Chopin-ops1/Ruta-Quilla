import { useState, useMemo } from 'react';
import { motion as Motion } from 'motion/react';
import { X, Send, BusFront, Loader2, BellRing } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { communityAPI } from '../../services/api';
import { FORUM_CATEGORIES } from './communityMeta';

export default function CreateForumPostModal({ routes = [], onClose, onCreated }) {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [category, setCategory] = useState('pregunta');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [routeSearch, setRouteSearch] = useState('');
  const [selectedRoute, setSelectedRoute] = useState(null);
  const [notifyAll, setNotifyAll] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const matchingRoutes = useMemo(() => {
    const q = routeSearch.trim().toLowerCase();
    if (!q) return [];
    return routes
      .filter(
        (r) =>
          (r.codigo || '').toLowerCase().includes(q) ||
          (r.nombre || '').toLowerCase().includes(q) ||
          (r.operador || '').toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [routes, routeSearch]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanBody = body.trim();
    if (cleanTitle.length < 4) {
      toast.warning('El título debe tener al menos 4 caracteres');
      return;
    }
    if (cleanBody.length < 8) {
      toast.warning('Cuéntanos un poco más en el mensaje (mínimo 8 caracteres)');
      return;
    }

    setSubmitting(true);
    try {
      const res = await communityAPI.createForumPost({
        category,
        title: cleanTitle,
        body: cleanBody,
        routeId: selectedRoute?._id || undefined,
        ...(isAdmin && notifyAll ? { notifyAll: true } : {}),
      });
      toast.success(res?.message || 'Publicación creada (+10 XP)');
      if (res?.data) onCreated(res.data);
    } catch (err) {
      toast.error(err?.message || 'No se pudo publicar tu mensaje');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="rq-modal-backdrop"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 2050,
        background: 'rgba(13, 16, 20, 0.72)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Motion.div
        initial={{ opacity: 0, y: 16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
        className="rq-card"
        style={{
          width: '100%',
          maxWidth: 480,
          maxHeight: 'calc(100dvh - 32px - var(--safe-top) - var(--safe-bottom))',
          overflowY: 'auto',
          overscrollBehavior: 'contain',
          padding: 18,
          background: 'var(--bg-card)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 14,
          }}
        >
          <div>
            <h3
              className="font-display m-0"
              style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}
            >
              Nueva conversación
            </h3>
            <p className="m-0" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              Aporta a la comunidad y gana +10 XP
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rq-icon-btn"
            style={{ width: 28, height: 28 }}
            aria-label="Cerrar"
          >
            <X size={14} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <label className="rq-section-label" style={{ display: 'block', marginBottom: 6 }}>
              Categoría
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {FORUM_CATEGORIES.filter((c) => c.id !== 'all').map((cat) => {
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    style={{
                      padding: '5px 10px',
                      borderRadius: 999,
                      border: `1px solid ${active ? cat.color : 'var(--border-color)'}`,
                      background: active ? `${cat.color}1E` : 'var(--bg-surface)',
                      color: active ? cat.color : 'var(--text-secondary)',
                      fontSize: 11.5,
                      fontWeight: active ? 700 : 500,
                      cursor: 'pointer',
                    }}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="rq-section-label" style={{ display: 'block', marginBottom: 6 }}>
              Título
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              placeholder="Ej: ¿La ruta A8-2 está pasando por la Cra 46 hoy?"
              className="rq-input"
              style={{ fontSize: 13 }}
              required
            />
          </div>

          <div>
            <label className="rq-section-label" style={{ display: 'block', marginBottom: 6 }}>
              Ruta relacionada (opcional)
            </label>
            {selectedRoute ? (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 10px',
                  borderRadius: 8,
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-surface)',
                  fontSize: 12,
                }}
              >
                <BusFront size={13} color="var(--brand)" />
                <strong className="font-mono">{selectedRoute.codigo}</strong>
                <span style={{ color: 'var(--text-secondary)' }}>{selectedRoute.nombre}</span>
                <button
                  type="button"
                  onClick={() => setSelectedRoute(null)}
                  style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                  aria-label="Quitar ruta"
                >
                  <X size={13} />
                </button>
              </div>
            ) : (
              <div>
                <input
                  type="text"
                  value={routeSearch}
                  onChange={(e) => setRouteSearch(e.target.value)}
                  placeholder="Busca por código o nombre de bus..."
                  className="rq-input"
                  style={{ fontSize: 12.5 }}
                />
                {matchingRoutes.length > 0 && (
                  <div
                    style={{
                      marginTop: 4,
                      borderRadius: 8,
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-surface)',
                      overflow: 'hidden',
                    }}
                  >
                    {matchingRoutes.map((r) => (
                      <button
                        key={r._id}
                        type="button"
                        onClick={() => {
                          setSelectedRoute(r);
                          setRouteSearch('');
                        }}
                        style={{
                          width: '100%',
                          padding: '7px 10px',
                          border: 'none',
                          borderBottom: '1px solid var(--border-color)',
                          background: 'transparent',
                          color: 'var(--text-primary)',
                          textAlign: 'left',
                          fontSize: 12,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                        }}
                      >
                        <BusFront size={12} color="var(--brand)" />
                        <strong className="font-mono">{r.codigo}</strong>
                        <span className="truncate" style={{ color: 'var(--text-secondary)' }}>
                          {r.nombre}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div>
            <label className="rq-section-label" style={{ display: 'block', marginBottom: 6 }}>
              Mensaje
            </label>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={1500}
              rows={4}
              placeholder="Comparte detalles útiles (calle, hora aproximada, punto de referencia...)"
              className="rq-input"
              style={{ resize: 'vertical', minHeight: 96, fontSize: 13, padding: '10px 12px' }}
              required
            />
          </div>

          {isAdmin && (
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 9,
                padding: '9px 11px',
                borderRadius: 10,
                background: notifyAll ? 'color-mix(in srgb, var(--brand) 12%, var(--bg-surface))' : 'var(--bg-surface)',
                border: `1px solid ${notifyAll ? 'rgba(255, 194, 26, 0.45)' : 'var(--border-color)'}`,
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={notifyAll}
                onChange={(e) => setNotifyAll(e.target.checked)}
                style={{ accentColor: 'var(--brand)', width: 15, height: 15 }}
              />
              <BellRing size={14} color={notifyAll ? 'var(--brand)' : 'var(--text-muted)'} />
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>
                Notificar en la campana de todos los usuarios (sin correo)
              </span>
            </label>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="rq-btn-primary rq-pressable"
            style={{
              width: '100%',
              padding: '11px 0',
              fontSize: 13,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
            }}
          >
            {submitting ? <Loader2 size={15} className="animate-spin" /> : <Send size={14} />}
            {submitting ? 'Publicando...' : 'Publicar en el foro (+10 XP)'}
          </button>
        </form>
      </Motion.div>
    </div>
  );
}
