import { useState, useEffect, useCallback } from 'react';
import {
  MessageSquareWarning,
  RefreshCw,
  CheckCircle2,
  EyeOff,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import { routeCommentsAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';

const FILTER_OPTIONS = [
  { id: 'reported', label: 'Reportados' },
  { id: 'hidden', label: 'Ocultos' },
  { id: 'all', label: 'Todos' },
];

const TAG_META = {
  dato: { label: 'Dato útil', color: '#3B8BF0', bg: 'rgba(59, 139, 240, 0.14)' },
  ojo: { label: 'Ojo', color: '#E5484D', bg: 'rgba(229, 72, 77, 0.14)' },
  parche: { label: 'Parche', color: '#FFC21A', bg: 'rgba(255, 194, 26, 0.16)' },
};

const REASON_LABELS = {
  ofensivo: 'Ofensivo',
  spam: 'Spam',
  falso: 'Info falsa',
  otro: 'Otro',
};

function getStatusMeta(comment) {
  if (comment?.status === 'hidden' && comment?.autoHidden) {
    return { label: 'Auto-oculto', color: 'var(--carnaval)', bg: 'var(--carnaval-soft)' };
  }
  if (comment?.status === 'hidden') {
    return { label: 'Oculto', color: 'var(--brand)', bg: 'var(--brand-soft)' };
  }
  return { label: 'Activo', color: 'var(--mangle)', bg: 'var(--mangle-soft)' };
}

function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('es-CO', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function RouteCommentsModerationTab({ refreshTick = 0 }) {
  const toast = useToast();
  const [filter, setFilter] = useState('reported');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const loadComments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await routeCommentsAPI.adminList({ filter, page, limit: 20 });
      const payload = res?.data;
      const list = Array.isArray(payload?.comments)
        ? payload.comments
        : Array.isArray(payload)
        ? payload
        : [];
      setComments(list);
      setTotalPages(Number(payload?.totalPages ?? res?.totalPages) || 1);
      setTotal(Number(payload?.total ?? res?.total ?? list.length) || 0);
    } catch (err) {
      toast.error(err?.message || 'Error al cargar comentarios');
    } finally {
      setLoading(false);
    }
  }, [filter, page, toast]);

  useEffect(() => {
    loadComments();
  }, [loadComments, refreshTick]);

  const handleRestore = async (comment) => {
    setBusyId(comment._id);
    try {
      await routeCommentsAPI.adminUpdateStatus(comment._id, {
        status: 'active',
        clearReports: true,
      });
      toast.success('Comentario aprobado y restaurado');
      loadComments();
    } catch (err) {
      toast.error(err?.message || 'No se pudo restaurar el comentario');
    } finally {
      setBusyId(null);
    }
  };

  const handleHide = async (comment) => {
    setBusyId(comment._id);
    try {
      await routeCommentsAPI.adminUpdateStatus(comment._id, {
        status: 'hidden',
      });
      toast.success('Comentario ocultado');
      loadComments();
    } catch (err) {
      toast.error(err?.message || 'No se pudo ocultar el comentario');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (commentId) => {
    setBusyId(commentId);
    try {
      await routeCommentsAPI.remove(commentId);
      toast.success('Comentario eliminado');
      setConfirmDeleteId(null);
      loadComments();
    } catch (err) {
      toast.error(err?.message || 'No se pudo eliminar el comentario');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="animate-fade-in p-3 sm:p-4 space-y-3.5 max-w-[1000px] mx-auto">
      {/* Header / Filtros */}
      <div className="rq-card p-3.5 flex items-center justify-between gap-2.5 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <MessageSquareWarning size={16} color="var(--brand)" className="flex-shrink-0" />
          <div className="flex items-center gap-1.5 flex-wrap">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setFilter(opt.id);
                  setPage(1);
                  setConfirmDeleteId(null);
                }}
                className={`rq-chip${filter === opt.id ? ' active' : ''}`}
                style={{ padding: '5px 10px', fontSize: 11.5 }}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <span
            className="font-mono text-[10.5px] font-semibold tabular-nums px-2 py-0.5 rounded-full"
            style={{
              background: 'var(--bg-surface)',
              color: 'var(--text-muted)',
              border: '1px solid var(--border-color)',
            }}
          >
            {total} {total === 1 ? 'resultado' : 'resultados'}
          </span>
        </div>

        <button
          type="button"
          onClick={loadComments}
          className="rq-chip"
          style={{ padding: '6px 10px', fontSize: 11.5 }}
          disabled={loading}
        >
          <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
          <span>Actualizar</span>
        </button>
      </div>

      {/* Lista */}
      {loading ? (
        <div className="rq-card p-10 text-center">
          <Loader2 size={24} className="animate-spin mx-auto" color="var(--brand)" />
          <p className="text-xs font-medium mt-2 mb-0" style={{ color: 'var(--text-secondary)' }}>
            Cargando comentarios para moderación...
          </p>
        </div>
      ) : comments.length === 0 ? (
        <div className="rq-card p-10 text-center space-y-1.5">
          <CheckCircle2 size={26} color="var(--mangle)" className="mx-auto opacity-80" />
          <p className="text-sm font-semibold m-0" style={{ color: 'var(--text-primary)' }}>
            {filter === 'reported'
              ? 'No hay comentarios reportados'
              : filter === 'hidden'
              ? 'No hay comentarios ocultos'
              : 'No hay comentarios registrados'}
          </p>
          <p className="text-xs m-0" style={{ color: 'var(--text-muted)' }}>
            Todo se encuentra en orden en esta vista.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {comments.map((comment) => {
            const statusMeta = getStatusMeta(comment);
            const tagMeta = comment.tag ? TAG_META[comment.tag] : null;
            const isBusy = busyId === comment._id;
            const isConfirmingDelete = confirmDeleteId === comment._id;
            const reports = Array.isArray(comment.reports) ? comment.reports : [];
            const reportCount = Number(comment.reportCount ?? reports.length) || 0;
            const routeLabel =
              [comment.routeCodigo, comment.routeName].filter(Boolean).join(' · ') || 'Ruta sin nombre';

            return (
              <div
                key={comment._id}
                className="rq-card p-3.5 space-y-2.5"
                style={{
                  borderLeft: `3px solid ${
                    comment.status === 'hidden' ? 'var(--carnaval)' : reportCount > 0 ? 'var(--brand)' : 'var(--border-color)'
                  }`,
                }}
              >
                {/* Fila superior: Ruta + Estado + Tag */}
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                    {comment.routeCodigo && (
                      <span className="transit-code" style={{ fontSize: 10 }}>
                        {comment.routeCodigo}
                      </span>
                    )}
                    <span
                      className="text-xs font-bold truncate"
                      style={{ color: 'var(--text-primary)' }}
                      title={routeLabel}
                    >
                      {comment.routeName || 'Ruta'}
                    </span>
                    {comment.routeOperador && (
                      <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        · {comment.routeOperador}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap flex-shrink-0">
                    {tagMeta && (
                      <span
                        className="font-mono text-[9.5px] font-bold uppercase px-2 py-0.5 rounded"
                        style={{
                          background: tagMeta.bg,
                          color: tagMeta.color,
                          border: `1px solid color-mix(in srgb, ${tagMeta.color} 32%, transparent)`,
                        }}
                      >
                        {tagMeta.label}
                      </span>
                    )}
                    <span
                      className="font-mono text-[9.5px] font-bold uppercase px-2 py-0.5 rounded"
                      style={{ background: statusMeta.bg, color: statusMeta.color }}
                    >
                      {statusMeta.label}
                    </span>
                    {reportCount > 0 && (
                      <span
                        className="inline-flex items-center gap-1 font-mono text-[9.5px] font-bold tabular-nums px-2 py-0.5 rounded"
                        style={{ background: 'var(--carnaval-soft)', color: 'var(--carnaval)' }}
                      >
                        <AlertTriangle size={10} />
                        {reportCount} {reportCount === 1 ? 'reporte' : 'reportes'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Cuerpo */}
                <p
                  className="text-[13px] leading-relaxed m-0 whitespace-pre-wrap break-words"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {comment.body}
                </p>

                {/* Autor y fecha */}
                <div
                  className="flex items-center gap-2 flex-wrap text-[11px]"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <span className="font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    {comment.authorName || 'Usuario'}
                  </span>
                  {comment.authorLevel != null && (
                    <span className="font-mono text-[10px]">Nv. {comment.authorLevel}</span>
                  )}
                  <span>·</span>
                  <span>{formatDateTime(comment.createdAt)}</span>
                </div>

                {/* Lista de motivos de reporte */}
                {reports.length > 0 && (
                  <div
                    className="p-2 rounded-lg flex items-center gap-1.5 flex-wrap"
                    style={{
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <span className="rq-section-label mr-1">Motivos:</span>
                    {reports.map((rep, idx) => (
                      <span
                        key={rep._id || `${comment._id}-rep-${idx}`}
                        className="text-[10.5px] font-semibold px-2 py-0.5 rounded"
                        style={{
                          background: 'var(--carnaval-soft)',
                          color: 'var(--carnaval)',
                        }}
                      >
                        {REASON_LABELS[rep.reason] || rep.reason || 'Otro'}
                      </span>
                    ))}
                  </div>
                )}

                {/* Acciones */}
                <div
                  className="flex items-center justify-end gap-1.5 flex-wrap pt-2"
                  style={{ borderTop: '1px solid var(--border-color)' }}
                >
                  {(comment.status === 'hidden' || reportCount > 0) && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleRestore(comment)}
                      className="rq-chip"
                      style={{
                        padding: '5px 10px',
                        fontSize: 11,
                        background: 'var(--mangle-soft)',
                        color: 'var(--mangle)',
                        borderColor: 'color-mix(in srgb, var(--mangle) 35%, transparent)',
                      }}
                    >
                      <CheckCircle2 size={12} />
                      <span>Aprobar / Restaurar</span>
                    </button>
                  )}

                  {comment.status !== 'hidden' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleHide(comment)}
                      className="rq-chip"
                      style={{
                        padding: '5px 10px',
                        fontSize: 11,
                        color: 'var(--brand)',
                        borderColor: 'color-mix(in srgb, var(--brand) 35%, transparent)',
                      }}
                    >
                      <EyeOff size={12} />
                      <span>Ocultar</span>
                    </button>
                  )}

                  {isConfirmingDelete ? (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDelete(comment._id)}
                        className="rq-chip"
                        style={{
                          padding: '5px 10px',
                          fontSize: 11,
                          background: 'var(--carnaval)',
                          color: '#FFFFFF',
                          borderColor: 'var(--carnaval)',
                        }}
                      >
                        {isBusy ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
                        <span>Confirmar</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(null)}
                        className="rq-chip"
                        style={{ padding: '5px 8px', fontSize: 11 }}
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setConfirmDeleteId(comment._id)}
                      className="rq-chip"
                      style={{
                        padding: '5px 10px',
                        fontSize: 11,
                        color: 'var(--carnaval)',
                        borderColor: 'color-mix(in srgb, var(--carnaval) 35%, transparent)',
                      }}
                    >
                      <Trash2 size={12} />
                      <span>Eliminar</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Paginación */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-1">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rq-icon-btn"
            style={{ width: 32, height: 32 }}
            aria-label="Página anterior"
          >
            <ChevronLeft size={15} />
          </button>
          <span className="font-mono text-xs tabular-nums" style={{ color: 'var(--text-secondary)' }}>
            {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages || loading}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="rq-icon-btn"
            style={{ width: 32, height: 32 }}
            aria-label="Página siguiente"
          >
            <ChevronRight size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
