import { useRef, useMemo } from 'react';
import {
  ArrowLeft,
  ThumbsUp,
  Pin,
  CheckCircle2,
  Send,
  Trash2,
  BusFront,
  Loader2,
  CornerDownRight,
  Award,
  X,
  BellRing,
} from 'lucide-react';
import { getCategoryMeta, formatRelativeTime } from './communityMeta';
import { UserAvatar, StyledUserName } from '../UserAvatar';

export default function ForumThreadDetail({
  post,
  loading,
  viewerId,
  isAuthenticated,
  isAdmin,
  replyText,
  onReplyTextChange,
  replySending,
  replyTarget = null,
  onSelectReplyTarget,
  onClearReplyTarget,
  onToggleReplyUpvote,
  onToggleVerifiedReply,
  onOpenUserProfile,
  onBack,
  onSendReply,
  onToggleUpvote,
  onToggleResolved,
  onTogglePinned,
  onBroadcastPost,
  broadcastSending = false,
  onDeletePost,
  onDeleteReply,
  onSelectRoute,
  onRequireLogin,
}) {
  const composerRef = useRef(null);
  const cat = getCategoryMeta(post.category);
  const canModerate = Boolean(
    isAdmin || (viewerId && String(post.authorId) === String(viewerId))
  );

  const { topReplies, childrenByParent } = useMemo(() => {
    const raw = Array.isArray(post.replies) ? post.replies : [];
    const idSet = new Set(raw.map((r) => String(r._id)));
    const roots = [];
    const childMap = new Map();

    for (const r of raw) {
      const pid = r.parentReplyId ? String(r.parentReplyId) : null;
      if (pid && idSet.has(pid) && pid !== String(r._id)) {
        const list = childMap.get(pid) || [];
        list.push(r);
        childMap.set(pid, list);
      } else {
        roots.push(r);
      }
    }

    if (post.verifiedReplyId) {
      const vId = String(post.verifiedReplyId);
      roots.sort((a, b) => {
        if (String(a._id) === vId) return -1;
        if (String(b._id) === vId) return 1;
        return 0;
      });
    }

    return { topReplies: roots, childrenByParent: childMap };
  }, [post.replies, post.verifiedReplyId]);

  const replyCount = Array.isArray(post.replies) ? post.replies.length : 0;

  const focusReplyComposer = (reply) => {
    onSelectReplyTarget?.(reply);
    setTimeout(() => composerRef.current?.focus(), 40);
  };

  const renderReplyCard = (r, isChild = false) => {
    const canDelReply = Boolean(
      isAdmin || (viewerId && String(r.authorId) === String(viewerId))
    );
    const isVerified = post.verifiedReplyId && String(post.verifiedReplyId) === String(r._id);

    return (
      <div
        key={r._id}
        style={{
          padding: isChild ? '9px 11px' : '11px 12px',
          borderRadius: 10,
          background: isVerified
            ? 'color-mix(in srgb, var(--mangle) 10%, var(--bg-surface))'
            : 'var(--bg-surface)',
          border: `1px solid ${isVerified ? 'rgba(31, 157, 107, 0.48)' : 'var(--border-color)'}`,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            marginBottom: 5,
          }}
        >
          <button
            type="button"
            onClick={() => {
              if (r.authorId) onOpenUserProfile?.(r.authorId);
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              background: 'none',
              border: 'none',
              padding: 0,
              cursor: r.authorId ? 'pointer' : 'default',
              minWidth: 0,
            }}
          >
            <UserAvatar
              avatar={r.authorAvatar}
              name={r.authorName}
              frame={r.authorAvatarFrame}
              size={isChild ? 22 : 25}
              radius={7}
            />
            <StyledUserName
              name={r.authorName}
              color={r.authorNameColor}
              flair={r.authorFlair}
              flairSize={11}
              className="truncate"
              style={{ fontSize: 12, fontWeight: 700 }}
            />
            {r.authorLevel > 1 && (
              <span
                className="font-mono"
                style={{ fontSize: 9.5, fontWeight: 700, color: 'var(--text-muted)', flexShrink: 0 }}
              >
                Nv.{r.authorLevel}
              </span>
            )}
            <span style={{ fontSize: 10.5, color: 'var(--text-muted)', flexShrink: 0 }}>
              · {formatRelativeTime(r.createdAt)}
            </span>
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
            {isVerified && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 3,
                  fontSize: 9.5,
                  fontWeight: 700,
                  color: 'var(--mangle)',
                  background: 'var(--mangle-soft)',
                  padding: '2px 7px',
                  borderRadius: 999,
                }}
              >
                <Award size={10} /> Verificada
              </span>
            )}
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
        </div>

        {isChild && r.replyToAuthorName && (
          <div
            style={{
              fontSize: 10.5,
              color: 'var(--caribe)',
              fontWeight: 600,
              marginBottom: 3,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <CornerDownRight size={10} /> Respondiendo a {r.replyToAuthorName}
          </div>
        )}

        <p
          style={{
            margin: '0 0 8px',
            fontSize: 12.5,
            color: 'var(--text-secondary)',
            lineHeight: 1.48,
            whiteSpace: 'pre-wrap',
          }}
        >
          {r.body}
        </p>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => onToggleReplyUpvote?.(r._id)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: '3px 8px',
              borderRadius: 999,
              border: `1px solid ${r.hasUpvoted ? 'rgba(59, 139, 240, 0.45)' : 'var(--border-color)'}`,
              background: r.hasUpvoted ? 'rgba(59, 139, 240, 0.14)' : 'var(--bg-card)',
              color: r.hasUpvoted ? 'var(--caribe)' : 'var(--text-muted)',
              fontSize: 10.5,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <ThumbsUp size={10} />
            <span className="tabular-nums">{r.upvoteCount || 0}</span>
          </button>

          {isAuthenticated && (
            <button
              type="button"
              onClick={() => focusReplyComposer(r)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '3px 8px',
                borderRadius: 999,
                border: '1px solid var(--border-color)',
                background: 'var(--bg-card)',
                color: 'var(--text-secondary)',
                fontSize: 10.5,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <CornerDownRight size={10} /> Responder
            </button>
          )}

          {canModerate && !isChild && (
            <button
              type="button"
              onClick={() => onToggleVerifiedReply?.(r._id)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '3px 8px',
                borderRadius: 999,
                border: `1px solid ${isVerified ? 'rgba(31, 157, 107, 0.45)' : 'var(--border-color)'}`,
                background: isVerified ? 'var(--mangle-soft)' : 'var(--bg-card)',
                color: isVerified ? 'var(--mangle)' : 'var(--text-muted)',
                fontSize: 10.5,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <Award size={10} />
              {isVerified ? 'Quitar verificada' : 'Marcar útil (+10 XP)'}
            </button>
          )}
        </div>
      </div>
    );
  };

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
          {isAdmin && onBroadcastPost && (
            <button
              type="button"
              onClick={onBroadcastPost}
              disabled={broadcastSending}
              className="rq-chip"
              style={{
                height: 30,
                padding: '0 10px',
                fontSize: 11.5,
                fontWeight: 600,
                borderColor: 'rgba(59, 139, 240, 0.42)',
                color: 'var(--caribe)',
                opacity: broadcastSending ? 0.6 : 1,
              }}
              title="Enviar esta publicación a la campana de todos los usuarios (sin correo)"
            >
              {broadcastSending ? <Loader2 size={13} className="animate-spin" /> : <BellRing size={13} />}
              {broadcastSending ? 'Enviando...' : 'Avisar a todos'}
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

          <button
            type="button"
            onClick={() => {
              if (post.authorId) onOpenUserProfile?.(post.authorId);
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: 'none',
              border: 'none',
              padding: 0,
              cursor: post.authorId ? 'pointer' : 'default',
            }}
          >
            <UserAvatar
              avatar={post.authorAvatar}
              name={post.authorName}
              frame={post.authorAvatarFrame}
              size={22}
              radius={6}
            />
            <StyledUserName
              name={post.authorName}
              color={post.authorNameColor}
              flair={post.authorFlair}
              flairSize={11}
              style={{ fontSize: 11.5, fontWeight: 700 }}
            />
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              · {formatRelativeTime(post.createdAt)}
            </span>
          </button>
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
            {replyCount} {replyCount === 1 ? 'respuesta' : 'respuestas'}
          </span>
        </div>
      </div>

      {/* Respuestas con hilos */}
      <div className="rq-card" style={{ padding: '14px 16px', background: 'var(--bg-card)' }}>
        <p className="rq-section-label" style={{ margin: '0 0 10px' }}>
          Respuestas ({replyCount})
        </p>

        {loading && replyCount === 0 ? (
          <div style={{ textAlign: 'center', padding: 18 }}>
            <Loader2 size={18} className="animate-spin mx-auto" color="var(--brand)" />
          </div>
        ) : replyCount === 0 ? (
          <p style={{ margin: '6px 0 14px', fontSize: 12.5, color: 'var(--text-muted)' }}>
            Sé el primero en aportar una respuesta útil (+5 XP).
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 14 }}>
            {topReplies.map((root) => {
              const nested = childrenByParent.get(String(root._id)) || [];
              return (
                <div key={root._id} style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                  {renderReplyCard(root, false)}
                  {nested.length > 0 && (
                    <div
                      style={{
                        marginLeft: 14,
                        paddingLeft: 11,
                        borderLeft: '2px solid color-mix(in srgb, var(--caribe) 35%, var(--border-color))',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 7,
                      }}
                    >
                      {nested.map((child) => renderReplyCard(child, true))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Compositor de respuesta */}
        {isAuthenticated ? (
          <form onSubmit={onSendReply} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {replyTarget && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: '6px 10px',
                  borderRadius: 8,
                  background: 'color-mix(in srgb, var(--caribe) 12%, var(--bg-surface))',
                  border: '1px solid rgba(59, 139, 240, 0.3)',
                  fontSize: 11.5,
                  color: 'var(--caribe)',
                  fontWeight: 600,
                }}
              >
                <span className="inline-flex items-center gap-1.5 truncate">
                  <CornerDownRight size={12} /> Respondiendo a {replyTarget.authorName}
                </span>
                <button
                  type="button"
                  onClick={onClearReplyTarget}
                  aria-label="Cancelar respuesta dirigida"
                  style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 2 }}
                >
                  <X size={13} />
                </button>
              </div>
            )}

            <textarea
              ref={composerRef}
              value={replyText}
              onChange={(e) => onReplyTextChange(e.target.value)}
              placeholder={
                replyTarget
                  ? `Escribe tu respuesta para ${replyTarget.authorName}...`
                  : 'Escribe tu respuesta o consejo para la comunidad...'
              }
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
