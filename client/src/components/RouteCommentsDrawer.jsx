import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  motion as Motion,
  AnimatePresence,
  useReducedMotion,
  useDragControls,
} from 'motion/react';
import {
  X,
  Send,
  ThumbsUp,
  MessageSquare,
  MoreHorizontal,
  Pin,
  Trash2,
  Flag,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Loader2,
  BusFront,
  RefreshCw,
} from 'lucide-react';
import { routeCommentsAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { UserAvatar, StyledUserName } from './UserAvatar';
import { formatRelativeTime } from './community/communityMeta';
import { fxTap } from '../utils/soundAndHaptics';

const MAX_COMMENT_LENGTH = 400;
const MAX_REPLY_LENGTH = 280;
const PAGE_LIMIT = 15;

const COMMENT_TAGS = [
  { id: 'dato', label: 'Dato útil', emoji: '💡', color: 'var(--caribe)', bg: 'var(--caribe-soft)' },
  { id: 'ojo', label: 'Ojo', emoji: '⚠️', color: 'var(--carnaval)', bg: 'var(--carnaval-soft)' },
  { id: 'parche', label: 'Parche', emoji: '😄', color: 'var(--brand)', bg: 'var(--brand-soft)' },
];

const TAG_MAP = Object.fromEntries(COMMENT_TAGS.map((t) => [t.id, t]));

const FILTER_TABS = [
  { id: 'all', label: 'Todos', emoji: null, color: 'var(--brand)' },
  ...COMMENT_TAGS,
];

const REPORT_REASONS = [
  { id: 'ofensivo', label: 'Ofensivo' },
  { id: 'spam', label: 'Spam' },
  { id: 'falso', label: 'Info falsa' },
  { id: 'otro', label: 'Otro' },
];

function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return true;
    return window.matchMedia('(min-width: 768px)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = (e) => setIsDesktop(e.matches);
    onChange(mq);
    if (mq.addEventListener) {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);

  return isDesktop;
}

function CommentSkeleton({ index = 0 }) {
  return (
    <div
      style={{
        padding: '13px 14px',
        borderRadius: 12,
        background: 'var(--bg-card)',
        border: '1px solid var(--border-color)',
        opacity: Math.max(0.45, 1 - index * 0.16),
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
        <div
          className="animate-pulse"
          style={{ width: 28, height: 28, borderRadius: 8, background: 'var(--bg-surface)', flexShrink: 0 }}
        />
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 5 }}>
          <div
            className="animate-pulse"
            style={{ width: '42%', height: 10, borderRadius: 5, background: 'var(--bg-surface)' }}
          />
          <div
            className="animate-pulse"
            style={{ width: '24%', height: 8, borderRadius: 4, background: 'var(--bg-surface)' }}
          />
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div
          className="animate-pulse"
          style={{ width: '96%', height: 10, borderRadius: 5, background: 'var(--bg-surface)' }}
        />
        <div
          className="animate-pulse"
          style={{ width: '68%', height: 10, borderRadius: 5, background: 'var(--bg-surface)' }}
        />
      </div>
    </div>
  );
}

function CommentItem({
  comment,
  currentUserId,
  isAdmin,
  isAuthenticated,
  reduceMotion,
  isMenuOpen,
  onToggleMenu,
  onCloseMenu,
  onToggleUpvote,
  onReport,
  onDelete,
  onTogglePin,
  onCreateReply,
  onDeleteReply,
  onRequireLogin,
}) {
  const [showReplies, setShowReplies] = useState(false);
  const [showReportReasons, setShowReportReasons] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [submittingReply, setSubmittingReply] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [upvotePulse, setUpvotePulse] = useState(0);
  const menuRef = useRef(null);

  const tagMeta = comment.tag ? TAG_MAP[comment.tag] : null;
  const replies = Array.isArray(comment.replies) ? comment.replies : [];
  const isOwner = Boolean(currentUserId && String(comment.authorId) === String(currentUserId));
  const canDelete = isOwner || isAdmin;

  useEffect(() => {
    if (!isMenuOpen) {
      setShowReportReasons(false);
      setConfirmDelete(false);
    }
  }, [isMenuOpen]);

  useEffect(() => {
    if (!isMenuOpen) return undefined;
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        onCloseMenu();
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [isMenuOpen, onCloseMenu]);

  const handleUpvoteClick = () => {
    fxTap();
    if (!isAuthenticated) {
      onRequireLogin?.('Inicia sesión para marcar comentarios como útiles');
      return;
    }
    setUpvotePulse((n) => n + 1);
    onToggleUpvote(comment._id);
  };

  const handleReplySubmit = async (e) => {
    e.preventDefault();
    const trimmed = replyText.trim();
    if (!isAuthenticated) {
      onRequireLogin?.('Inicia sesión para responder en esta ruta');
      return;
    }
    if (trimmed.length < 2 || submittingReply) return;
    fxTap();
    setSubmittingReply(true);
    try {
      const ok = await onCreateReply(comment._id, trimmed);
      if (ok) {
        setReplyText('');
        setShowReplies(true);
      }
    } finally {
      setSubmittingReply(false);
    }
  };

  return (
    <Motion.article
      layout={!reduceMotion ? 'position' : false}
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
      animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
      exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
      transition={reduceMotion ? { duration: 0.12 } : { duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      style={{
        position: 'relative',
        padding: '12px 13px',
        borderRadius: 12,
        background: 'var(--bg-card)',
        border: `1px solid ${comment.isPinned ? 'rgba(255, 194, 26, 0.42)' : 'var(--border-color)'}`,
        borderLeft: comment.isPinned ? '3px solid var(--brand)' : undefined,
      }}
    >
      {/* Cabecera autor + tag + menú */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 8,
          marginBottom: 8,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1 }}>
          <UserAvatar
            avatar={comment.authorAvatar}
            name={comment.authorName}
            frame={comment.authorAvatarFrame}
            size={28}
            radius={8}
          />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
              <StyledUserName
                name={comment.authorName || 'Pasajero'}
                color={comment.authorNameColor}
                flair={comment.authorFlair}
                flairSize={11}
                className="truncate"
                style={{ fontSize: 12.5, fontWeight: 700, maxWidth: 160 }}
              />
              {comment.authorRole === 'admin' && (
                <span
                  style={{
                    fontSize: 9,
                    fontWeight: 700,
                    color: 'var(--brand-ink)',
                    background: 'var(--brand)',
                    padding: '1px 5px',
                    borderRadius: 4,
                    lineHeight: 1.35,
                  }}
                >
                  Admin
                </span>
              )}
              {comment.authorLevel > 1 && (
                <span
                  className="font-mono"
                  style={{
                    fontSize: 9.5,
                    fontWeight: 700,
                    color: 'var(--text-muted)',
                    background: 'var(--bg-surface)',
                    padding: '1px 5px',
                    borderRadius: 4,
                    lineHeight: 1.35,
                  }}
                >
                  Nv.{comment.authorLevel}
                </span>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                {formatRelativeTime(comment.createdAt)}
              </span>
              {comment.isPinned && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 3,
                    fontSize: 9.5,
                    fontWeight: 700,
                    color: 'var(--fare-fg)',
                    background: 'var(--brand-soft)',
                    padding: '1px 6px',
                    borderRadius: 5,
                  }}
                >
                  <Pin size={9} /> Fijado
                </span>
              )}
              {tagMeta && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 3,
                    fontSize: 9.5,
                    fontWeight: 700,
                    color: tagMeta.id === 'parche' ? 'var(--fare-fg)' : tagMeta.color,
                    background: tagMeta.bg,
                    padding: '1px 6px',
                    borderRadius: 5,
                  }}
                >
                  <span aria-hidden="true">{tagMeta.emoji}</span>
                  {tagMeta.label}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Menú de acciones */}
        <div ref={menuRef} style={{ position: 'relative', flexShrink: 0 }}>
          <button
            type="button"
            onClick={() => {
              fxTap();
              onToggleMenu(comment._id);
            }}
            aria-label="Opciones del comentario"
            aria-expanded={isMenuOpen}
            style={{
              width: 28,
              height: 28,
              borderRadius: 8,
              border: 'none',
              background: isMenuOpen ? 'var(--bg-surface)' : 'transparent',
              color: 'var(--text-muted)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <MoreHorizontal size={16} />
          </button>

          <AnimatePresence>
            {isMenuOpen && (
              <Motion.div
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: -4 }}
                animate={reduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: -4 }}
                transition={{ duration: 0.12 }}
                style={{
                  position: 'absolute',
                  top: 32,
                  right: 0,
                  zIndex: 40,
                  minWidth: 168,
                  padding: 5,
                  borderRadius: 11,
                  background: 'var(--dropdown-bg)',
                  border: '1px solid var(--border-color)',
                  boxShadow: 'var(--shadow-lg)',
                }}
              >
                {!showReportReasons ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <button
                      type="button"
                      disabled={comment.hasReported}
                      onClick={() => {
                        fxTap();
                        if (!isAuthenticated) {
                          onCloseMenu();
                          onRequireLogin?.('Inicia sesión para reportar un comentario');
                          return;
                        }
                        if (!comment.hasReported) setShowReportReasons(true);
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        width: '100%',
                        padding: '8px 10px',
                        borderRadius: 7,
                        border: 'none',
                        background: 'transparent',
                        color: comment.hasReported ? 'var(--text-muted)' : 'var(--text-primary)',
                        fontSize: 12.5,
                        fontWeight: 500,
                        textAlign: 'left',
                        cursor: comment.hasReported ? 'default' : 'pointer',
                        opacity: comment.hasReported ? 0.65 : 1,
                      }}
                    >
                      <Flag size={13} color={comment.hasReported ? 'var(--text-muted)' : 'var(--carnaval)'} />
                      <span>{comment.hasReported ? 'Ya reportado' : 'Reportar'}</span>
                    </button>

                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          fxTap();
                          onCloseMenu();
                          onTogglePin(comment._id);
                        }}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          width: '100%',
                          padding: '8px 10px',
                          borderRadius: 7,
                          border: 'none',
                          background: 'transparent',
                          color: 'var(--text-primary)',
                          fontSize: 12.5,
                          fontWeight: 500,
                          textAlign: 'left',
                          cursor: 'pointer',
                        }}
                      >
                        <Pin size={13} color="var(--brand)" />
                        <span>{comment.isPinned ? 'Desfijar' : 'Fijar'}</span>
                      </button>
                    )}

                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => {
                          fxTap();
                          if (!confirmDelete) {
                            setConfirmDelete(true);
                            return;
                          }
                          onCloseMenu();
                          onDelete(comment._id);
                        }}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          width: '100%',
                          padding: '8px 10px',
                          borderRadius: 7,
                          border: 'none',
                          background: confirmDelete ? 'var(--carnaval-soft)' : 'transparent',
                          color: 'var(--carnaval)',
                          fontSize: 12.5,
                          fontWeight: confirmDelete ? 700 : 500,
                          textAlign: 'left',
                          cursor: 'pointer',
                        }}
                      >
                        <Trash2 size={13} />
                        <span>{confirmDelete ? 'Confirmar eliminar' : 'Eliminar'}</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <div
                      style={{
                        padding: '4px 8px 6px',
                        fontSize: 10.5,
                        fontWeight: 700,
                        color: 'var(--text-muted)',
                        borderBottom: '1px solid var(--border-color)',
                        marginBottom: 2,
                      }}
                    >
                      Motivo del reporte
                    </div>
                    {REPORT_REASONS.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          fxTap();
                          onCloseMenu();
                          onReport(comment._id, r.id);
                        }}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          width: '100%',
                          padding: '7px 10px',
                          borderRadius: 7,
                          border: 'none',
                          background: 'transparent',
                          color: 'var(--text-primary)',
                          fontSize: 12.5,
                          fontWeight: 500,
                          textAlign: 'left',
                          cursor: 'pointer',
                        }}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                )}
              </Motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Cuerpo del comentario */}
      <p
        style={{
          margin: '0 0 10px',
          fontSize: 13.5,
          lineHeight: 1.48,
          color: 'var(--text-primary)',
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
        }}
      >
        {comment.body}
      </p>

      {/* Pie: útil + respuestas */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <Motion.button
          type="button"
          whileTap={reduceMotion ? undefined : { scale: 0.92 }}
          onClick={handleUpvoteClick}
          aria-pressed={Boolean(comment.hasUpvoted)}
          aria-label="Marcar como útil"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            padding: '5px 10px',
            borderRadius: 999,
            border: `1px solid ${comment.hasUpvoted ? 'rgba(59, 139, 240, 0.45)' : 'var(--border-color)'}`,
            background: comment.hasUpvoted ? 'var(--caribe-soft)' : 'var(--bg-surface)',
            color: comment.hasUpvoted ? 'var(--caribe)' : 'var(--text-secondary)',
            fontSize: 11.5,
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          <Motion.span
            key={upvotePulse}
            initial={upvotePulse > 0 && !reduceMotion ? { scale: 0.65, rotate: -14 } : false}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 520, damping: 18 }}
            style={{ display: 'inline-flex' }}
          >
            <ThumbsUp size={12} fill={comment.hasUpvoted ? 'currentColor' : 'none'} />
          </Motion.span>
          <span className="tabular-nums">{comment.upvoteCount || 0}</span>
        </Motion.button>

        <button
          type="button"
          onClick={() => {
            fxTap();
            setShowReplies((prev) => !prev);
          }}
          aria-expanded={showReplies}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            padding: '5px 10px',
            borderRadius: 999,
            border: '1px solid transparent',
            background: showReplies ? 'var(--bg-surface)' : 'transparent',
            color: showReplies ? 'var(--text-primary)' : 'var(--text-secondary)',
            fontSize: 11.5,
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          <MessageSquare size={12} />
          <span className="tabular-nums">
            {replies.length === 0 ? 'Responder' : replies.length === 1 ? '1 respuesta' : `${replies.length} respuestas`}
          </span>
          {showReplies ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
        </button>
      </div>

      {/* Respuestas colapsables (1 nivel) */}
      <AnimatePresence initial={false}>
        {showReplies && (
          <Motion.div
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            animate={reduceMotion ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={reduceMotion ? { duration: 0.1 } : { duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            style={{ overflow: 'hidden' }}
          >
            <div
              style={{
                marginTop: 10,
                paddingTop: 10,
                paddingLeft: 12,
                borderTop: '1px solid var(--border-color)',
                borderLeft: '2px solid var(--border-color)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              {replies.map((reply) => {
                const canDeleteReply =
                  isAdmin || (currentUserId && String(reply.authorId) === String(currentUserId));
                return (
                  <div
                    key={reply._id}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 7,
                      padding: '7px 9px',
                      borderRadius: 9,
                      background: 'var(--bg-surface)',
                    }}
                  >
                    <UserAvatar
                      avatar={reply.authorAvatar}
                      name={reply.authorName}
                      frame={reply.authorAvatarFrame}
                      size={22}
                      radius={6}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
                          <StyledUserName
                            name={reply.authorName || 'Pasajero'}
                            color={reply.authorNameColor}
                            flair={reply.authorFlair}
                            flairSize={10}
                            className="truncate"
                            style={{ fontSize: 11.5, fontWeight: 700, maxWidth: 130 }}
                          />
                          <span style={{ fontSize: 10, color: 'var(--text-muted)', flexShrink: 0 }}>
                            {formatRelativeTime(reply.createdAt)}
                          </span>
                        </div>
                        {canDeleteReply && (
                          <button
                            type="button"
                            onClick={() => {
                              fxTap();
                              onDeleteReply(comment._id, reply._id);
                            }}
                            aria-label="Eliminar respuesta"
                            style={{
                              border: 'none',
                              background: 'transparent',
                              color: 'var(--text-muted)',
                              cursor: 'pointer',
                              padding: 2,
                              display: 'inline-flex',
                            }}
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </div>
                      <p
                        style={{
                          margin: '3px 0 0',
                          fontSize: 12.5,
                          lineHeight: 1.4,
                          color: 'var(--text-primary)',
                          whiteSpace: 'pre-wrap',
                          wordBreak: 'break-word',
                        }}
                      >
                        {reply.body}
                      </p>
                    </div>
                  </div>
                );
              })}

              {isAuthenticated ? (
                <form onSubmit={handleReplySubmit} style={{ display: 'flex', alignItems: 'flex-end', gap: 6 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <textarea
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value.slice(0, MAX_REPLY_LENGTH))}
                      onKeyDown={(e) => {
                        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                          handleReplySubmit(e);
                        }
                      }}
                      rows={1}
                      maxLength={MAX_REPLY_LENGTH}
                      placeholder="Escribe una respuesta..."
                      style={{
                        width: '100%',
                        minHeight: 38,
                        maxHeight: 88,
                        padding: '8px 10px',
                        borderRadius: 9,
                        border: '1px solid var(--border-color)',
                        background: 'var(--bg-surface)',
                        color: 'var(--text-primary)',
                        fontSize: '16px',
                        lineHeight: 1.35,
                        resize: 'none',
                        outline: 'none',
                      }}
                    />
                  </div>
                  <Motion.button
                    type="submit"
                    whileTap={reduceMotion ? undefined : { scale: 0.92 }}
                    disabled={replyText.trim().length < 2 || submittingReply}
                    aria-label="Enviar respuesta"
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 9,
                      border: 'none',
                      background:
                        replyText.trim().length >= 2 && !submittingReply
                          ? 'var(--brand)'
                          : 'var(--bg-surface)',
                      color:
                        replyText.trim().length >= 2 && !submittingReply
                          ? 'var(--brand-ink)'
                          : 'var(--text-muted)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: replyText.trim().length >= 2 && !submittingReply ? 'pointer' : 'not-allowed',
                      flexShrink: 0,
                    }}
                  >
                    {submittingReply ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                  </Motion.button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    fxTap();
                    onRequireLogin?.('Inicia sesión para responder en esta ruta');
                  }}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    borderRadius: 9,
                    border: '1px dashed var(--border-color)',
                    background: 'transparent',
                    color: 'var(--text-secondary)',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                    textAlign: 'center',
                  }}
                >
                  Inicia sesión para responder
                </button>
              )}
            </div>
          </Motion.div>
        )}
      </AnimatePresence>
    </Motion.article>
  );
}

export default function RouteCommentsDrawer({
  isOpen,
  route,
  secondaryRoute = null,
  onSelectRouteTab,
  onClose,
  onRequireLogin,
  onCountChange,
}) {
  const { user, isAuthenticated, isAdmin } = useAuth();
  const toast = useToast();
  const isDesktop = useIsDesktop();
  const reduceMotion = useReducedMotion();
  const dragControls = useDragControls();

  const currentUserId = user?._id || user?.id || null;

  const [activeTabKey, setActiveTabKey] = useState('primary');
  const [selectedTag, setSelectedTag] = useState('all');
  const [sortBy, setSortBy] = useState('recent');
  const [comments, setComments] = useState([]);
  const [counts, setCounts] = useState({ all: 0, dato: 0, ojo: 0, parche: 0 });
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [openMenuId, setOpenMenuId] = useState(null);

  // Composer state
  const [draft, setDraft] = useState('');
  const [draftTag, setDraftTag] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchSeqRef = useRef(0);
  const scrollContainerRef = useRef(null);

  const hasSecondary = Boolean(secondaryRoute?._id && secondaryRoute._id !== route?._id);
  const activeRoute = useMemo(() => {
    if (hasSecondary && activeTabKey === 'secondary') return secondaryRoute;
    return route;
  }, [hasSecondary, activeTabKey, route, secondaryRoute]);
  const activeRouteId = activeRoute?._id || null;

  useEffect(() => {
    if (!hasSecondary && activeTabKey !== 'primary') {
      setActiveTabKey('primary');
    }
  }, [hasSecondary, activeTabKey]);

  // Reset tab when drawer closes or primary route changes
  useEffect(() => {
    if (!isOpen) {
      setOpenMenuId(null);
      setActiveTabKey('primary');
    }
  }, [isOpen, route?._id]);

  // Load comments
  const fetchComments = useCallback(
    async ({ targetPage = 1, append = false } = {}) => {
      if (!activeRouteId) return;
      const seq = ++fetchSeqRef.current;
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setError('');
      }
      try {
        const res = await routeCommentsAPI.listByRoute(activeRouteId, {
          tag: selectedTag,
          sort: sortBy,
          page: targetPage,
          limit: PAGE_LIMIT,
        });
        if (seq !== fetchSeqRef.current) return;
        const payload = res?.data || {};
        const nextComments = Array.isArray(payload.comments) ? payload.comments : [];
        setComments((prev) => (append ? [...prev, ...nextComments] : nextComments));
        if (payload.counts) {
          setCounts({
            all: Number(payload.counts.all) || 0,
            dato: Number(payload.counts.dato) || 0,
            ojo: Number(payload.counts.ojo) || 0,
            parche: Number(payload.counts.parche) || 0,
          });
        }
        setPage(Number(payload.page) || targetPage);
        setTotalPages(Number(payload.totalPages) || 1);
      } catch (err) {
        if (seq !== fetchSeqRef.current) return;
        setError(err?.message || 'No pudimos cargar los comentarios de esta ruta');
      } finally {
        if (seq === fetchSeqRef.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [activeRouteId, selectedTag, sortBy]
  );

  useEffect(() => {
    if (!isOpen || !activeRouteId) return;
    fetchComments({ targetPage: 1, append: false });
  }, [isOpen, activeRouteId, selectedTag, sortBy, fetchComments]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (openMenuId) {
          setOpenMenuId(null);
        } else {
          onClose?.();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, openMenuId, onClose]);

  // Lock body scroll while drawer/sheet is open
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  const handleSwitchRouteTab = (tabKey, routeObj) => {
    if (tabKey === activeTabKey) return;
    fxTap();
    setActiveTabKey(tabKey);
    setSelectedTag('all');
    setOpenMenuId(null);
    onSelectRouteTab?.(routeObj);
  };

  const handleCreateComment = async (e) => {
    e?.preventDefault?.();
    if (!isAuthenticated) {
      onRequireLogin?.('Inicia sesión para comentar en esta ruta');
      return;
    }
    const trimmed = draft.trim();
    if (!activeRouteId || trimmed.length < 2 || submitting) return;

    fxTap();
    setSubmitting(true);
    try {
      const res = await routeCommentsAPI.create(activeRouteId, {
        body: trimmed,
        tag: draftTag || null,
      });
      const created = res?.data;
      if (created) {
        setDraft('');
        const nextTag = created.tag || draftTag || null;
        setDraftTag(null);

        setCounts((prev) => {
          const updated = {
            ...prev,
            all: prev.all + 1,
            ...(nextTag && Object.prototype.hasOwnProperty.call(prev, nextTag)
              ? { [nextTag]: prev[nextTag] + 1 }
              : {}),
          };
          onCountChange?.(activeRouteId, updated.all);
          return updated;
        });

        const matchesFilter = selectedTag === 'all' || selectedTag === nextTag;
        if (matchesFilter) {
          setComments((prev) => {
            const pinned = prev.filter((c) => c.isPinned);
            const rest = prev.filter((c) => !c.isPinned);
            return [...pinned, created, ...rest];
          });
        } else {
          setSelectedTag('all');
        }
        toast.success('Comentario publicado');
        if (scrollContainerRef.current) {
          scrollContainerRef.current.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
        }
      }
    } catch (err) {
      toast.error(err?.message || 'No pudimos publicar tu comentario');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleUpvote = async (commentId) => {
    let prevSnapshot = null;
    setComments((prev) =>
      prev.map((c) => {
        if (c._id !== commentId) return c;
        prevSnapshot = { upvoteCount: c.upvoteCount || 0, hasUpvoted: Boolean(c.hasUpvoted) };
        const nextHas = !prevSnapshot.hasUpvoted;
        return {
          ...c,
          hasUpvoted: nextHas,
          upvoteCount: Math.max(0, prevSnapshot.upvoteCount + (nextHas ? 1 : -1)),
        };
      })
    );
    try {
      const res = await routeCommentsAPI.toggleUpvote(commentId);
      if (res?.data) {
        setComments((prev) =>
          prev.map((c) =>
            c._id === commentId
              ? {
                  ...c,
                  upvoteCount: Number(res.data.upvoteCount) || 0,
                  hasUpvoted: Boolean(res.data.hasUpvoted),
                }
              : c
          )
        );
      }
    } catch (err) {
      if (prevSnapshot) {
        setComments((prev) =>
          prev.map((c) => (c._id === commentId ? { ...c, ...prevSnapshot } : c))
        );
      }
      toast.error(err?.message || 'No pudimos actualizar tu voto');
    }
  };

  const handleReport = async (commentId, reason) => {
    try {
      const res = await routeCommentsAPI.report(commentId, reason);
      const autoHidden = Boolean(res?.data?.autoHidden);
      if (autoHidden) {
        const target = comments.find((c) => c._id === commentId);
        setComments((prev) => prev.filter((c) => c._id !== commentId));
        setCounts((prev) => {
          const updated = {
            ...prev,
            all: Math.max(0, prev.all - 1),
            ...(target?.tag && Object.prototype.hasOwnProperty.call(prev, target.tag)
              ? { [target.tag]: Math.max(0, prev[target.tag] - 1) }
              : {}),
          };
          onCountChange?.(activeRouteId, updated.all);
          return updated;
        });
        toast.info('Comentario ocultado para revisión');
      } else {
        setComments((prev) =>
          prev.map((c) => (c._id === commentId ? { ...c, hasReported: true } : c))
        );
        toast.success('Reporte enviado. Gracias por cuidar la comunidad');
      }
    } catch (err) {
      toast.error(err?.message || 'No pudimos enviar el reporte');
    }
  };

  const handleDelete = async (commentId) => {
    const target = comments.find((c) => c._id === commentId);
    try {
      await routeCommentsAPI.remove(commentId);
      setComments((prev) => prev.filter((c) => c._id !== commentId));
      setCounts((prev) => {
        const updated = {
          ...prev,
          all: Math.max(0, prev.all - 1),
          ...(target?.tag && Object.prototype.hasOwnProperty.call(prev, target.tag)
            ? { [target.tag]: Math.max(0, prev[target.tag] - 1) }
            : {}),
        };
        onCountChange?.(activeRouteId, updated.all);
        return updated;
      });
      toast.success('Comentario eliminado');
    } catch (err) {
      toast.error(err?.message || 'No pudimos eliminar el comentario');
    }
  };

  const handleTogglePin = async (commentId) => {
    try {
      const res = await routeCommentsAPI.togglePin(commentId);
      const nextPinned =
        typeof res?.data?.isPinned === 'boolean' ? res.data.isPinned : null;
      setComments((prev) => {
        const mapped = prev.map((c) =>
          c._id === commentId
            ? { ...c, isPinned: nextPinned !== null ? nextPinned : !c.isPinned }
            : c
        );
        return [...mapped].sort((a, b) => {
          if (Boolean(b.isPinned) !== Boolean(a.isPinned)) {
            return b.isPinned ? 1 : -1;
          }
          if (sortBy === 'helpful') {
            const diff = (b.upvoteCount || 0) - (a.upvoteCount || 0);
            if (diff !== 0) return diff;
          }
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        });
      });
      toast.success(nextPinned === false ? 'Comentario desfijado' : 'Comentario fijado');
    } catch (err) {
      toast.error(err?.message || 'No pudimos fijar el comentario');
    }
  };

  const handleCreateReply = async (commentId, body) => {
    try {
      const res = await routeCommentsAPI.reply(commentId, { body });
      const createdReply = res?.data;
      if (createdReply) {
        setComments((prev) =>
          prev.map((c) =>
            c._id === commentId
              ? { ...c, replies: [...(Array.isArray(c.replies) ? c.replies : []), createdReply] }
              : c
          )
        );
        return true;
      }
      return false;
    } catch (err) {
      toast.error(err?.message || 'No pudimos publicar tu respuesta');
      return false;
    }
  };

  const handleDeleteReply = async (commentId, replyId) => {
    try {
      await routeCommentsAPI.removeReply(commentId, replyId);
      setComments((prev) =>
        prev.map((c) =>
          c._id === commentId
            ? { ...c, replies: (c.replies || []).filter((r) => r._id !== replyId) }
            : c
        )
      );
      toast.success('Respuesta eliminada');
    } catch (err) {
      toast.error(err?.message || 'No pudimos eliminar la respuesta');
    }
  };

  if (typeof document === 'undefined') return null;

  const panelMotionProps = reduceMotion
    ? {
        initial: { opacity: 0 },
        animate: { opacity: 1 },
        exit: { opacity: 0 },
        transition: { duration: 0.14 },
      }
    : isDesktop
      ? {
          initial: { x: '100%' },
          animate: { x: 0 },
          exit: { x: '100%' },
          transition: { type: 'spring', stiffness: 390, damping: 36, mass: 0.9 },
        }
      : {
          initial: { y: '100%' },
          animate: { y: 0 },
          exit: { y: '100%' },
          transition: { type: 'spring', stiffness: 380, damping: 34, mass: 0.9 },
        };

  const activeRouteColor = activeRoute?.color || 'var(--brand)';

  return createPortal(
    <AnimatePresence>
      {isOpen && activeRoute && (
        <div
          key="route-comments-portal"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 2100,
            display: 'flex',
            justifyContent: isDesktop ? 'flex-end' : 'center',
            alignItems: isDesktop ? 'stretch' : 'flex-end',
          }}
        >
          {/* Backdrop */}
          <Motion.div
            key="route-comments-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0.1 : 0.18 }}
            onClick={() => onClose?.()}
            aria-hidden="true"
            style={{
              position: 'fixed',
              inset: 0,
              background: 'var(--overlay-bg)',
              backdropFilter: 'blur(3px)',
              WebkitBackdropFilter: 'blur(3px)',
            }}
          />

          {/* Drawer (Desktop) / Bottom Sheet (Mobile & PWA) */}
          <Motion.section
            key="route-comments-panel"
            role="dialog"
            aria-modal="true"
            aria-label={`Comentarios de la ruta ${activeRoute.codigo || activeRoute.nombre || ''}`}
            {...panelMotionProps}
            drag={!isDesktop && !reduceMotion ? 'y' : false}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.04, bottom: 0.45 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 500) {
                onClose?.();
              }
            }}
            style={
              isDesktop
                ? {
                    position: 'relative',
                    zIndex: 1,
                    width: 420,
                    maxWidth: '92vw',
                    height: '100dvh',
                    display: 'flex',
                    flexDirection: 'column',
                    background: 'var(--panel-bg)',
                    borderLeft: '1px solid var(--border-color)',
                    boxShadow: 'var(--shadow-lg)',
                  }
                : {
                    position: 'relative',
                    zIndex: 1,
                    width: '100%',
                    maxHeight: '86dvh',
                    display: 'flex',
                    flexDirection: 'column',
                    background: 'var(--panel-bg)',
                    borderTop: '1px solid var(--border-color)',
                    borderTopLeftRadius: 18,
                    borderTopRightRadius: 18,
                    boxShadow: 'var(--shadow-lg)',
                    overflow: 'hidden',
                  }
            }
          >
            {/* Header + Mobile Drag Handle */}
            <header
              onPointerDown={!isDesktop ? (e) => dragControls.start(e) : undefined}
              style={{
                paddingTop: isDesktop ? 'calc(14px + env(safe-area-inset-top, 0px))' : 8,
                paddingBottom: 10,
                paddingLeft: 16,
                paddingRight: 12,
                borderBottom: '1px solid var(--border-color)',
                background: 'var(--panel-bg)',
                flexShrink: 0,
                touchAction: !isDesktop ? 'none' : undefined,
              }}
            >
              {!isDesktop && (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'center',
                    paddingBottom: 8,
                    cursor: 'grab',
                  }}
                >
                  <span
                    style={{
                      width: 38,
                      height: 4,
                      borderRadius: 999,
                      background: 'var(--border-color)',
                    }}
                  />
                </div>
              )}

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                  <span
                    className="font-mono"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '4px 8px',
                      borderRadius: 8,
                      background: 'var(--plate-bg)',
                      color: 'var(--plate-fg)',
                      fontSize: 12,
                      fontWeight: 700,
                      borderLeft: `3px solid ${activeRouteColor}`,
                      flexShrink: 0,
                    }}
                  >
                    <BusFront size={13} color={activeRouteColor} />
                    {activeRoute.codigo || 'Ruta'}
                  </span>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <h2
                      className="truncate"
                      style={{
                        margin: 0,
                        fontSize: 14.5,
                        fontWeight: 700,
                        color: 'var(--text-primary)',
                        lineHeight: 1.25,
                      }}
                    >
                      {activeRoute.nombre || 'Comentarios de la ruta'}
                    </h2>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        fontSize: 11,
                        color: 'var(--text-muted)',
                        marginTop: 1,
                      }}
                    >
                      {activeRoute.operador && (
                        <span className="truncate">{activeRoute.operador}</span>
                      )}
                      {activeRoute.operador && <span>·</span>}
                      <span className="tabular-nums">
                        {counts.all} {counts.all === 1 ? 'comentario' : 'comentarios'}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    fxTap();
                    onClose?.();
                  }}
                  aria-label="Cerrar comentarios"
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 10,
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-surface)',
                    color: 'var(--text-secondary)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  <X size={17} />
                </button>
              </div>

              {/* Transfer route 2-tab switcher */}
              {hasSecondary && (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: 6,
                    marginTop: 10,
                    padding: 3,
                    borderRadius: 10,
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  {[
                    { key: 'primary', item: route, label: '1er bus' },
                    { key: 'secondary', item: secondaryRoute, label: '2do bus' },
                  ].map(({ key, item, label }) => {
                    const active = activeTabKey === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => handleSwitchRouteTab(key, item)}
                        style={{
                          position: 'relative',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 6,
                          padding: '6px 8px',
                          borderRadius: 7,
                          border: 'none',
                          background: active ? 'var(--bg-card)' : 'transparent',
                          color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: 'pointer',
                          boxShadow: active ? 'var(--shadow-sm)' : 'none',
                        }}
                      >
                        <span
                          style={{
                            width: 7,
                            height: 7,
                            borderRadius: 999,
                            background: item.color || 'var(--brand)',
                            flexShrink: 0,
                          }}
                        />
                        <span className="truncate font-mono">{item.codigo || label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Filter Tabs + Sort Toggle */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  marginTop: 10,
                  overflowX: 'auto',
                  scrollbarWidth: 'none',
                  paddingBottom: 2,
                }}
              >
                {FILTER_TABS.map((tab) => {
                  const isActive = selectedTag === tab.id;
                  const count = counts[tab.id] ?? 0;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        fxTap();
                        setSelectedTag(tab.id);
                      }}
                      style={{
                        position: 'relative',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        padding: '5px 10px',
                        borderRadius: 999,
                        border: 'none',
                        background: 'transparent',
                        color: isActive
                          ? tab.id === 'parche'
                            ? 'var(--brand-ink)'
                            : tab.id === 'all'
                              ? 'var(--brand-ink)'
                              : '#FFFFFF'
                          : 'var(--text-secondary)',
                        fontSize: 11.5,
                        fontWeight: 700,
                        whiteSpace: 'nowrap',
                        cursor: 'pointer',
                        flexShrink: 0,
                      }}
                    >
                      {isActive && (
                        <Motion.span
                          layoutId={reduceMotion ? undefined : 'route-comment-filter-pill'}
                          transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                          style={{
                            position: 'absolute',
                            inset: 0,
                            borderRadius: 999,
                            background: tab.color,
                            zIndex: 0,
                          }}
                        />
                      )}
                      {!isActive && (
                        <span
                          aria-hidden="true"
                          style={{
                            position: 'absolute',
                            inset: 0,
                            borderRadius: 999,
                            background: 'var(--bg-surface)',
                            border: '1px solid var(--border-color)',
                            zIndex: 0,
                          }}
                        />
                      )}
                      <span style={{ position: 'relative', zIndex: 1, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        {tab.emoji && <span aria-hidden="true">{tab.emoji}</span>}
                        {tab.label}
                        <span
                          className="tabular-nums"
                          style={{
                            fontSize: 10,
                            opacity: isActive ? 0.88 : 0.72,
                            fontWeight: 700,
                          }}
                        >
                          {count}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginTop: 8,
                }}
              >
                <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 500 }}>
                  {selectedTag === 'all'
                    ? 'Aportes de la comunidad'
                    : `Filtrando por ${TAG_MAP[selectedTag]?.label || selectedTag}`}
                </span>
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    padding: 2,
                    borderRadius: 8,
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-color)',
                    gap: 2,
                  }}
                >
                  {[
                    { id: 'recent', label: 'Recientes' },
                    { id: 'helpful', label: 'Útiles' },
                  ].map((opt) => {
                    const active = sortBy === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          fxTap();
                          setSortBy(opt.id);
                        }}
                        style={{
                          padding: '3px 8px',
                          borderRadius: 6,
                          border: 'none',
                          background: active ? 'var(--bg-card)' : 'transparent',
                          color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                          fontSize: 11,
                          fontWeight: 700,
                          cursor: 'pointer',
                          boxShadow: active ? 'var(--shadow-sm)' : 'none',
                        }}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </header>

            {/* Body: Comments List */}
            <div
              ref={scrollContainerRef}
              style={{
                flex: 1,
                overflowY: 'auto',
                overscrollBehavior: 'contain',
                padding: '12px 14px',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              {loading ? (
                <>
                  <CommentSkeleton index={0} />
                  <CommentSkeleton index={1} />
                  <CommentSkeleton index={2} />
                </>
              ) : error ? (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center',
                    padding: '36px 20px',
                    gap: 10,
                  }}
                >
                  <AlertCircle size={28} color="var(--carnaval)" />
                  <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-secondary)', maxWidth: 260 }}>
                    {error}
                  </p>
                  <button
                    type="button"
                    onClick={() => fetchComments({ targetPage: 1, append: false })}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '8px 14px',
                      borderRadius: 10,
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-card)',
                      color: 'var(--text-primary)',
                      fontSize: 12.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <RefreshCw size={13} />
                    Reintentar
                  </button>
                </div>
              ) : comments.length === 0 ? (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center',
                    padding: '42px 20px',
                    gap: 8,
                  }}
                >
                  <div
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: 14,
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-color)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--text-muted)',
                      marginBottom: 2,
                    }}
                  >
                    <MessageSquare size={22} />
                  </div>
                  <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                    {selectedTag === 'all'
                      ? 'Sé el primero en comentar'
                      : `No hay comentarios con "${TAG_MAP[selectedTag]?.label || selectedTag}"`}
                  </p>
                  <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-muted)', maxWidth: 260, lineHeight: 1.45 }}>
                    {selectedTag === 'all'
                      ? 'Cuenta por dónde pasa rápido, horarios reales o cualquier dato útil de este bus.'
                      : 'Prueba con otro filtro o comparte un aporte nuevo para ayudar a otros pasajeros.'}
                  </p>
                </div>
              ) : (
                <>
                  <AnimatePresence initial={false}>
                    {comments.map((comment) => (
                      <CommentItem
                        key={comment._id}
                        comment={comment}
                        currentUserId={currentUserId}
                        isAdmin={isAdmin}
                        isAuthenticated={isAuthenticated}
                        reduceMotion={reduceMotion}
                        isMenuOpen={openMenuId === comment._id}
                        onToggleMenu={(id) => setOpenMenuId((prev) => (prev === id ? null : id))}
                        onCloseMenu={() => setOpenMenuId(null)}
                        onToggleUpvote={handleToggleUpvote}
                        onReport={handleReport}
                        onDelete={handleDelete}
                        onTogglePin={handleTogglePin}
                        onCreateReply={handleCreateReply}
                        onDeleteReply={handleDeleteReply}
                        onRequireLogin={onRequireLogin}
                      />
                    ))}
                  </AnimatePresence>

                  {page < totalPages && (
                    <button
                      type="button"
                      disabled={loadingMore}
                      onClick={() => {
                        fxTap();
                        fetchComments({ targetPage: page + 1, append: true });
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: 10,
                        border: '1px solid var(--border-color)',
                        background: 'var(--bg-surface)',
                        color: 'var(--text-primary)',
                        fontSize: 12.5,
                        fontWeight: 700,
                        cursor: loadingMore ? 'wait' : 'pointer',
                        marginTop: 2,
                      }}
                    >
                      {loadingMore ? (
                        <>
                          <Loader2 size={14} className="animate-spin" />
                          Cargando...
                        </>
                      ) : (
                        'Cargar más'
                      )}
                    </button>
                  )}
                </>
              )}
            </div>

            {/* Footer Composer */}
            <footer
              style={{
                borderTop: '1px solid var(--border-color)',
                background: 'var(--panel-bg)',
                paddingTop: 10,
                paddingLeft: 14,
                paddingRight: 14,
                paddingBottom: isDesktop ? 14 : 'calc(12px + env(safe-area-inset-bottom, 0px))',
                flexShrink: 0,
              }}
            >
              {isAuthenticated ? (
                <form onSubmit={handleCreateComment} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {/* Optional tag chips */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, overflowX: 'auto', scrollbarWidth: 'none' }}>
                    {COMMENT_TAGS.map((tag) => {
                      const active = draftTag === tag.id;
                      return (
                        <Motion.button
                          key={tag.id}
                          type="button"
                          whileTap={reduceMotion ? undefined : { scale: 0.94 }}
                          onClick={() => {
                            fxTap();
                            setDraftTag((prev) => (prev === tag.id ? null : tag.id));
                          }}
                          aria-pressed={active}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            padding: '4px 9px',
                            borderRadius: 999,
                            border: `1px solid ${active ? tag.color : 'var(--border-color)'}`,
                            background: active ? tag.bg : 'var(--bg-surface)',
                            color: active
                              ? tag.id === 'parche'
                                ? 'var(--fare-fg)'
                                : tag.color
                              : 'var(--text-secondary)',
                            fontSize: 11.5,
                            fontWeight: 700,
                            whiteSpace: 'nowrap',
                            cursor: 'pointer',
                            flexShrink: 0,
                          }}
                        >
                          <span aria-hidden="true">{tag.emoji}</span>
                          {tag.label}
                        </Motion.button>
                      );
                    })}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}>
                    <div style={{ flex: 1, minWidth: 0, position: 'relative' }}>
                      <textarea
                        value={draft}
                        onChange={(e) => setDraft(e.target.value.slice(0, MAX_COMMENT_LENGTH))}
                        onKeyDown={(e) => {
                          if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                            handleCreateComment(e);
                          }
                        }}
                        rows={2}
                        maxLength={MAX_COMMENT_LENGTH}
                        placeholder="Comparte un dato útil de esta ruta o echa un cuento con respeto..."
                        style={{
                          width: '100%',
                          minHeight: 54,
                          maxHeight: 110,
                          padding: '9px 11px 22px',
                          borderRadius: 12,
                          border: '1px solid var(--border-color)',
                          background: 'var(--bg-surface)',
                          color: 'var(--text-primary)',
                          fontSize: '16px',
                          lineHeight: 1.38,
                          resize: 'none',
                          outline: 'none',
                          display: 'block',
                        }}
                      />
                      <span
                        className="tabular-nums font-mono"
                        style={{
                          position: 'absolute',
                          right: 10,
                          bottom: 6,
                          fontSize: 10,
                          color:
                            draft.length >= MAX_COMMENT_LENGTH
                              ? 'var(--carnaval)'
                              : draft.length > MAX_COMMENT_LENGTH - 50
                                ? 'var(--fare-fg)'
                                : 'var(--text-muted)',
                          pointerEvents: 'none',
                        }}
                      >
                        {draft.length}/{MAX_COMMENT_LENGTH}
                      </span>
                    </div>

                    <Motion.button
                      type="submit"
                      whileTap={reduceMotion ? undefined : { scale: 0.93 }}
                      disabled={draft.trim().length < 2 || submitting}
                      aria-label="Publicar comentario"
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 12,
                        border: 'none',
                        background:
                          draft.trim().length >= 2 && !submitting
                            ? 'var(--brand)'
                            : 'var(--bg-surface)',
                        color:
                          draft.trim().length >= 2 && !submitting
                            ? 'var(--brand-ink)'
                            : 'var(--text-muted)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: draft.trim().length >= 2 && !submitting ? 'pointer' : 'not-allowed',
                        flexShrink: 0,
                      }}
                    >
                      {submitting ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                    </Motion.button>
                  </div>
                </form>
              ) : (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '10px 12px',
                    borderRadius: 12,
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <span style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.35 }}>
                    Inicia sesión para compartir un dato o comentar en esta ruta.
                  </span>
                  <Motion.button
                    type="button"
                    whileTap={reduceMotion ? undefined : { scale: 0.95 }}
                    onClick={() => {
                      fxTap();
                      onRequireLogin?.('Inicia sesión para compartir un dato o comentar en esta ruta');
                    }}
                    style={{
                      padding: '8px 13px',
                      borderRadius: 9,
                      border: 'none',
                      background: 'var(--brand)',
                      color: 'var(--brand-ink)',
                      fontSize: 12.5,
                      fontWeight: 700,
                      whiteSpace: 'nowrap',
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    Entrar
                  </Motion.button>
                </div>
              )}
            </footer>
          </Motion.section>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
