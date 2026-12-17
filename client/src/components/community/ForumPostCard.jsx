import { motion as Motion } from 'motion/react';
import {
  MessageSquare,
  ThumbsUp,
  Pin,
  CheckCircle2,
  BusFront,
  ChevronRight,
  Award,
} from 'lucide-react';
import { getCategoryMeta, formatRelativeTime } from './communityMeta';
import { UserAvatar, StyledUserName } from '../UserAvatar';

export default function ForumPostCard({
  post,
  onOpen,
  onToggleUpvote,
  onSelectRoute,
  onOpenUserProfile,
}) {
  const cat = getCategoryMeta(post.category);

  return (
    <Motion.article
      whileHover={{ y: -1 }}
      onClick={onOpen}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen();
        }
      }}
      className="rq-card"
      style={{
        padding: '13px 15px',
        background: 'var(--bg-card)',
        borderColor: post.isPinned ? 'rgba(255, 194, 26, 0.35)' : 'var(--border-color)',
        borderLeft: post.isPinned ? '3px solid var(--brand)' : undefined,
        cursor: 'pointer',
        transition: 'border-color 0.15s ease',
      }}
    >
      {/* Cabecera: categoría + estado + tiempo */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          marginBottom: 8,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span
            style={{
              fontSize: 10,
              fontWeight: 700,
              color: cat.color,
              background: `${cat.color}18`,
              border: `1px solid ${cat.color}38`,
              borderRadius: 6,
              padding: '2px 7px',
            }}
          >
            {cat.label}
          </span>
          {post.isPinned && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 3,
                fontSize: 10,
                fontWeight: 700,
                color: 'var(--fare-fg)',
                background: 'rgba(255, 194, 26, 0.14)',
                borderRadius: 6,
                padding: '2px 7px',
              }}
            >
              <Pin size={10} /> Fijado
            </span>
          )}
          {post.verifiedReplyId ? (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 3,
                fontSize: 10,
                fontWeight: 700,
                color: 'var(--mangle)',
                background: 'var(--mangle-soft)',
                borderRadius: 6,
                padding: '2px 7px',
              }}
            >
              <Award size={10} /> Verificada
            </span>
          ) : post.isResolved ? (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 3,
                fontSize: 10,
                fontWeight: 700,
                color: 'var(--mangle)',
                background: 'var(--mangle-soft)',
                borderRadius: 6,
                padding: '2px 7px',
              }}
            >
              <CheckCircle2 size={10} /> Resuelto
            </span>
          ) : null}
        </div>

        <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
          {formatRelativeTime(post.createdAt)}
        </span>
      </div>

      {/* Título y extracto */}
      <h3
        style={{
          margin: '0 0 5px',
          fontSize: 14,
          fontWeight: 700,
          color: 'var(--text-primary)',
          lineHeight: 1.35,
        }}
      >
        {post.title}
      </h3>
      <p
        style={{
          margin: '0 0 10px',
          fontSize: 12.5,
          color: 'var(--text-secondary)',
          lineHeight: 1.45,
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
        }}
      >
        {post.body}
      </p>

      {/* Chip opcional de ruta vinculada */}
      {(post.routeRef?.routeId || post.routeRef?.codigo) && (
        <div style={{ marginBottom: 10 }}>
          <button
            type="button"
            onClick={(e) => {
              if (post.routeRef?.routeId) onSelectRoute(post.routeRef.routeId, e);
            }}
            title="Ver ruta en el mapa"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '4px 9px',
              borderRadius: 7,
              border: '1px solid var(--border-color)',
              background: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              fontSize: 11,
              fontWeight: 600,
              cursor: post.routeRef?.routeId ? 'pointer' : 'default',
            }}
          >
            <BusFront size={12} color={post.routeRef?.color || 'var(--brand)'} />
            <span className="font-mono" style={{ fontWeight: 700, color: 'var(--fare-fg)' }}>
              {post.routeRef.codigo || 'Ruta'}
            </span>
            {post.routeRef.nombre && (
              <span className="truncate" style={{ maxWidth: 200, color: 'var(--text-secondary)' }}>
                · {post.routeRef.nombre}
              </span>
            )}
            {post.routeRef?.routeId && <ChevronRight size={12} color="var(--text-muted)" />}
          </button>
        </div>
      )}

      {/* Pie: autor + botones */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          paddingTop: 8,
          borderTop: '1px solid var(--border-color)',
        }}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (post.authorId) onOpenUserProfile?.(post.authorId);
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 7,
            minWidth: 0,
            background: 'none',
            border: 'none',
            padding: 0,
            cursor: post.authorId ? 'pointer' : 'default',
            textAlign: 'left',
          }}
        >
          <UserAvatar
            avatar={post.authorAvatar}
            name={post.authorName}
            frame={post.authorAvatarFrame}
            size={24}
            radius={7}
          />
          <StyledUserName
            name={post.authorName}
            color={post.authorNameColor}
            flair={post.authorFlair}
            flairSize={11}
            className="truncate"
            style={{ fontSize: 11.5, fontWeight: 700 }}
          />
          {post.authorTitle && (
            <span
              className="hidden sm:inline"
              style={{
                fontSize: 9.5,
                fontWeight: 700,
                color: 'var(--brand)',
                background: 'color-mix(in srgb, var(--brand) 14%, transparent)',
                padding: '1px 6px',
                borderRadius: 999,
                flexShrink: 0,
              }}
            >
              {post.authorTitle}
            </span>
          )}
          {post.authorLevel > 1 && (
            <span
              className="font-mono"
              style={{
                fontSize: 9.5,
                fontWeight: 700,
                color: 'var(--text-muted)',
                background: 'var(--bg-surface)',
                padding: '1px 5px',
                borderRadius: 4,
                flexShrink: 0,
              }}
            >
              Nv.{post.authorLevel}
            </span>
          )}
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          <button
            type="button"
            onClick={onToggleUpvote}
            aria-label="Marcar como útil"
            className="rq-pressable"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: '4px 9px',
              borderRadius: 999,
              border: `1px solid ${post.hasUpvoted ? 'rgba(59, 139, 240, 0.45)' : 'var(--border-color)'}`,
              background: post.hasUpvoted ? 'rgba(59, 139, 240, 0.14)' : 'var(--bg-surface)',
              color: post.hasUpvoted ? 'var(--caribe)' : 'var(--text-secondary)',
              fontSize: 11,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <ThumbsUp size={11} />
            <span className="tabular-nums">{post.upvoteCount || 0}</span>
          </button>

          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              fontSize: 11,
              fontWeight: 600,
              color: 'var(--text-muted)',
            }}
          >
            <MessageSquare size={12} />
            <span className="tabular-nums">{post.replyCount || 0}</span>
          </span>
        </div>
      </div>
    </Motion.article>
  );
}
