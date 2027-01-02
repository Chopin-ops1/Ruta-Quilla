/**
 * ============================================
 * RutaQuilla - Eliminación de Cuenta (Ley 1581/2012)
 * ============================================
 *
 * Permite al titular ejercer directamente su derecho de supresión
 * eliminando su cuenta y anonimizando su nombre en aportes comunitarios.
 */

import { useState, useEffect } from 'react';
import { X, Trash2, AlertTriangle, Loader2, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { fxTap } from '../utils/soundAndHaptics';

export default function AccountDeleteModal({ isOpen, onClose }) {
  if (!isOpen) return null;
  return <AccountDeleteModalContent onClose={onClose} />;
}

function AccountDeleteModalContent({ onClose }) {
  const { user, deleteAccount } = useAuth();
  const toast = useToast();
  const [confirmText, setConfirmText] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isLocal = user?.authProvider !== 'google';
  const canSubmit =
    confirmText.trim().toUpperCase() === 'ELIMINAR' &&
    (!isLocal || password.length > 0) &&
    !submitting;

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) {
        e.preventDefault();
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, submitting]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    setError('');
    setSubmitting(true);
    try {
      await deleteAccount({ confirmText: confirmText.trim(), password });
      toast.success('Tu cuenta y datos personales han sido eliminados.');
      onClose?.();
    } catch (err) {
      setError(err?.message || 'No pudimos eliminar tu cuenta. Verifica tus datos.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[2700] flex items-center justify-center rq-modal-backdrop animate-fade-in"
      style={{ background: 'rgba(13, 16, 20, 0.74)', backdropFilter: 'blur(6px)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="rq-delete-account-title"
    >
      <div
        className="w-full max-w-[430px] rounded-2xl rq-modal-dialog animate-slide-up"
        style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        <div style={{ display: 'flex', height: 3, flexShrink: 0 }}>
          <div style={{ width: '46%', background: 'var(--carnaval)' }} />
          <div style={{ width: '28%', background: 'var(--brand)' }} />
          <div style={{ width: '26%', background: 'var(--caribe)' }} />
        </div>

        <div
          className="px-5 py-4 flex items-start justify-between gap-3 flex-shrink-0"
          style={{ background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-color)' }}
        >
          <div className="min-w-0">
            <div
              className="font-mono inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider mb-1.5"
              style={{ background: 'var(--carnaval-soft)', color: 'var(--carnaval)' }}
            >
              <ShieldAlert size={11} />
              Derecho de supresión · Ley 1581
            </div>
            <h2
              id="rq-delete-account-title"
              className="font-display text-[17px] font-extrabold leading-snug m-0"
              style={{ color: 'var(--text-primary)' }}
            >
              Eliminar mi cuenta definitivamente
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              fxTap();
              onClose?.();
            }}
            disabled={submitting}
            aria-label="Cerrar ventana"
            className="rq-icon-btn"
            style={{ width: 32, height: 32 }}
          >
            <X size={15} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-3.5 rq-modal-body">
          <div
            className="p-3 rounded-xl text-[12px] leading-relaxed flex items-start gap-2.5"
            style={{
              background: 'var(--carnaval-soft)',
              border: '1px solid color-mix(in srgb, var(--carnaval) 35%, transparent)',
              color: 'var(--text-primary)',
            }}
          >
            <AlertTriangle size={16} color="var(--carnaval)" className="flex-shrink-0 mt-0.5" />
            <div>
              Esta acción es irreversible: se eliminarán tu perfil, correo, foto de perfil subida, Quilla XP y sesiones
              activas, y se anonimizará tu nombre en comentarios de rutas, reportes, capturas y publicaciones del foro.
            </div>
          </div>

          <div>
            <label htmlFor="rq-del-confirm" className="block text-[11px] font-bold mb-1" style={{ color: 'var(--text-secondary)' }}>
              Escribe <strong style={{ color: 'var(--carnaval)' }}>ELIMINAR</strong> para confirmar
            </label>
            <input
              id="rq-del-confirm"
              type="text"
              autoComplete="off"
              placeholder="ELIMINAR"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              className="rq-input w-full px-3 py-2 text-[16px] sm:text-xs font-mono"
            />
          </div>

          {isLocal && (
            <div>
              <label htmlFor="rq-del-password" className="block text-[11px] font-bold mb-1" style={{ color: 'var(--text-secondary)' }}>
                Contraseña actual
              </label>
              <input
                id="rq-del-password"
                type="password"
                autoComplete="current-password"
                placeholder="Tu contraseña"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="rq-input w-full px-3 py-2 text-[16px] sm:text-xs"
              />
            </div>
          )}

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
              disabled={submitting}
              className="rq-btn-secondary px-3.5 py-2 text-xs font-semibold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="px-4 py-2 rounded-xl text-xs font-bold flex-1 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              style={{
                background: 'var(--carnaval)',
                color: '#FFFFFF',
                border: 'none',
                opacity: canSubmit ? 1 : 0.45,
                cursor: canSubmit ? 'pointer' : 'not-allowed',
              }}
            >
              {submitting ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
              {submitting ? 'Eliminando...' : 'Eliminar cuenta'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
