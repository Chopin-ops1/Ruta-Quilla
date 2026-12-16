import {
  ArrowLeft,
  ThumbsUp,
  Pin,
  CheckCircle2,
  Send,
  Trash2,
  BusFront,
  Loader2,
} from 'lucide-react';
import { getCategoryMeta, formatRelativeTime } from './communityMeta';

export default function ForumThreadDetail({
  post,
  loading,
  viewerId,
  isAuthenticated,
  isAdmin,
  replyText,
  onReplyTextChange,
  replySending,
  onBack,
  onSendReply,
  onToggleUpvote,
  onToggleResolved,
  onTogglePinned,
  onDeletePost,
  onDeleteReply,
  onSelectRoute,
  onRequireLogin,
}) {
  const cat = getCategoryMeta(post.category);
  const canModerate = Boolean(
    isAdmin || (viewerId && String(post.authorId) === String(viewerId))
  );
  const replies = Array.isArray(post.replies) ? post.replies : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
      {/* Barra superior del hilo */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          flexWrap: 'wrap',
        }}
      >
        <button
          type="button"
          onClick={onBack}
          className="rq-chip"
          style={{ height: 30, padding: '0 10px', fontSize: 11.5, fontWeight: 600 }}
        >
          <ArrowLeft size={13} /> Todos los temas
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          {canModerate && (
            <button
              type="button"
              onClick={onToggleResolved}
              className="rq-chip"
              style={{
                height: 30,
                padding: '0 10px',
                fontSize: 11.5,
                fontWeight: 600,
                borderColor: post.isResolved ? 'rgba(31, 157, 107, 0.45)' : undefined,
                color: post.isResolved ? 'var(--mangle)' : undefined,
              }}
            >
              <CheckCircle2 size={13} />
              {post.isResolved ? 'Resuelto' : 'Marcar resuelto'}
            </button>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={onTogglePinned}
              className="rq-chip"
              style={{
                height: 30,
                padding: '0 10px',
                fontSize: 11.5,
                fontWeight: 600,
                borderColor: post.isPinned ? 'rgba(255, 194, 26, 0.45)' : undefined,
                color: post.isPinned ? 'var(--fare-fg)' : undefined,
              }}
            >
              <Pin size={13} />
              {post.isPinned ? 'Fijado' : 'Fijar'}
            </button>
          )}
          {canModerate && (
            <button
              type="button"
              onClick={onDeletePost}
              className="rq-chip"
              style={{
                height: 30,
                padding: '0 9px',
                fontSize: 11.5,
                color: 'var(--carnaval)',
              }}
              aria-label="Eliminar publicación"
            >
              <Trash2 size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Contenido principal */}
      <div className="rq-card" style={{ padding: '16px 18px', background: 'var(--bg-card)' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            marginBottom: 10,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span
              style={{
                fontSize: 10.5,
                fontWeight: 700,
                color: cat.color,
                background: `${cat.color}18`,
                border: `1px solid ${cat.color}38`,
                borderRadius: 6,
                padding: '2px 8px',
              }}
            >
              {cat.label}
            </span>
            {post.isPinned && (
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  color: 'var(--fare-fg)',
                  background: 'rgba(255, 194, 26, 0.14)',
                  borderRadius: 6,
                  padding: '2px 8px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <Pin size={10} /> Fijado
              </span>
            )}
            {post.isResolved && (
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  color: 'var(--mangle)',
                  background: 'var(--mangle-soft)',
                  borderRadius: 6,
                  padding: '2px 8px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <CheckCircle2 size={10} /> Resuelto
              </span>
            )}
          </div>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            {post.authorName} · {formatRelativeTime(post.createdAt)}
          </span>
        </div>

        <h3
          className="font-display"
          style={{
            margin: '0 0 10px',
            fontSize: 17,
            fontWeight: 700,
            color: 'var(--text-primary)',
            lineHeight: 1.35,
          }}
        >
          {post.title}
        </h3>

        <p
          style={{
            margin: '0 0 14px',
            fontSize: 13.5,
            color: 'var(--text-secondary)',
            lineHeight: 1.55,
            whiteSpace: 'pre-wrap',
          }}
        >
          {post.body}
        </p>

        {(post.routeRef?.routeId || post.routeRef?.codigo) && (
          <div style={{ marginBottom: 14 }}>
            <button
              type="button"
              onClick={() => {
                if (post.routeRef?.routeId) onSelectRoute(post.routeRef.routeId);
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 11px',
                borderRadius: 8,
                border: '1px solid var(--border-color)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontSize: 12,
                fontWeight: 600,
                cursor: post.routeRef?.routeId ? 'pointer' : 'default',
              }}
            >
              <BusFront size={13} color={post.routeRef?.color || 'var(--brand)'} />
              <span className="font-mono" style={{ fontWeight: 700, color: 'var(--fare-fg)' }}>
                {post.routeRef.codigo || 'Ruta'}
              </span>
              {post.routeRef.nombre && (
                <span style={{ color: 'var(--text-secondary)' }}>· {post.routeRef.nombre}</span>
              )}
              {post.routeRef?.routeId && (
                <span style={{ fontSize: 11, color: 'var(--caribe)', marginLeft: 4 }}>
                  Ver en el mapa →
                </span>
              )}
            </button>
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            type="button"
            onClick={onToggleUpvote}
            className="rq-pressable"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 12px',
              borderRadius: 999,
              border: `1px solid ${post.hasUpvoted ? 'rgba(59, 139, 240, 0.45)' : 'var(--border-color)'}`,
              background: post.hasUpvoted ? 'rgba(59, 139, 240, 0.14)' : 'var(--bg-surface)',
              color: post.hasUpvoted ? 'var(--caribe)' : 'var(--text-primary)',
              fontSize: 12,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <ThumbsUp size={13} />
            <span>Útil ({post.upvoteCount || 0})</span>
          </button>

          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {replies.length} {replies.length === 1 ? 'respuesta' : 'respuestas'}
          </span>
        </div>
      </div>

      {/* Respuestas */}
      <div className="rq-card" style={{ padding: '14px 16px', background: 'var(--bg-card)' }}>
        <p className="rq-section-label" style={{ margin: '0 0 10px' }}>
          Respuestas ({replies.length})
        </p>

        {loading && replies.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 18 }}>
            <Loader2 size={18} className="animate-spin mx-auto" color="var(--brand)" />
          </div>
        ) : replies.length === 0 ? (
          <p style={{ margin: '6px 0 14px', fontSize: 12.5, color: 'var(--text-muted)' }}>
            Sé el primero en aportar una respuesta útil (+5 XP).
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 14 }}>
            {replies.map((r) => {
              const canDelReply = Boolean(
                isAdmin || (viewerId && String(r.authorId) === String(viewerId))
              );
              return (
                <div
                  key={r._id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 9,
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      marginBottom: 4,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>
                        {r.authorName}
                      </span>
                      {r.authorLevel > 1 && (
                        <span
                          className="font-mono"
                          style={{ fontSize: 9.5, fontWeight: 700, color: 'var(--text-muted)' }}
                        >
                          Nv.{r.authorLevel}
                        </span>
                      )}
                      <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                        · {formatRelativeTime(r.createdAt)}
                      </span>
                    </div>
                    {canDelReply && (
                      <button
                        type="button"
                        onClick={() => onDeleteReply(r._id)}
                        aria-label="Eliminar respuesta"
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--text-muted)',
                          cursor: 'pointer',
                          padding: 2,
                        }}
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                  <p
                    style={{
                      margin: 0,
                      fontSize: 12.5,
                      color: 'var(--text-secondary)',
                      lineHeight: 1.45,
                      whiteSpace: 'pre-wrap',
                    }}
                  >
                    {r.body}
                  </p>
                </div>
              );
            })}
          </div>
        )}

        {/* Compositor de respuesta */}
        {isAuthenticated ? (
          <form onSubmit={onSendReply} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <textarea
              value={replyText}
              onChange={(e) => onReplyTextChange(e.target.value)}
              placeholder="Escribe tu respuesta o consejo para la comunidad..."
              maxLength={800}
              rows={2}
              className="rq-input"
              style={{ resize: 'vertical', minHeight: 62, fontSize: 12.5, padding: '9px 11px' }}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                {replyText.length}/800 · Ganas +5 XP por aportar
              </span>
              <button
                type="submit"
                disabled={replySending || replyText.trim().length < 2}
                className="rq-btn-primary rq-pressable"
                style={{
                  padding: '7px 14px',
                  fontSize: 12,
                  borderRadius: 8,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  opacity: replySending || replyText.trim().length < 2 ? 0.5 : 1,
                }}
              >
                {replySending ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                Responder
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => onRequireLogin?.()}
            className="rq-chip"
            style={{ width: '100%', justifyContent: 'center', height: 36, fontSize: 12, fontWeight: 600 }}
          >
            Inicia sesión para responder y ganar +5 XP
          </button>
        )}
      </div>
    </div>
  );
}
