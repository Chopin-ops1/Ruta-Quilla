/**
 * ============================================
 * RutaQuilla - Comunidad & Foro (Pantalla Secundaria)
 * ============================================
 *
 * Pantalla secundaria minimalista de crowdsourcing y conversación ciudadana:
 * - Foro abierto: desvíos, "¿qué bus tomo?", reportes de servicio y sugerencias
 * - Vinculación directa con rutas del catálogo (salta al mapa en 1 toque)
 * - Actividad en vivo, Ranking Quilla XP y Perfil comunitario
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Trophy,
  X,
  Star,
  Users,
  Zap,
  Award,
  Activity,
  User,
  MessageSquare,
  ArrowLeft,
  Plus,
  Search,
  ThumbsUp,
  Pin,
  CheckCircle2,
  Send,
  Trash2,
  BusFront,
  Loader2,
  Flame,
  Clock,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { communityAPI } from '../services/api';
import { fxTap } from '../utils/soundAndHaptics';

const FORUM_CATEGORIES = [
  { id: 'all', label: 'Todos', color: 'var(--brand)' },
  { id: 'desvio', label: 'Desvíos', color: '#E5484D' },
  { id: 'pregunta', label: '¿Qué bus tomo?', color: '#3B8BF0' },
  { id: 'servicio', label: 'Servicio', color: '#FFC21A' },
  { id: 'sugerencia', label: 'Sugerencias', color: '#1F9D6B' },
  { id: 'general', label: 'General', color: '#9CA3AF' },
];

const CATEGORY_MAP = Object.fromEntries(FORUM_CATEGORIES.map((c) => [c.id, c]));

function formatRelativeTime(dateInput) {
  if (!dateInput) return '';
  const mins = Math.max(0, Math.round((Date.now() - new Date(dateInput).getTime()) / 60000));
  if (mins < 1) return 'ahora';
  if (mins < 60) return `hace ${mins} min`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `hace ${hrs}h`;
  const days = Math.round(hrs / 24);
  if (days < 30) return `hace ${days}d`;
  return new Date(dateInput).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
}

function getCategoryMeta(catId) {
  return CATEGORY_MAP[catId] || CATEGORY_MAP.general;
}

export default function CommunityHub({
  isOpen,
  onClose,
  routes = [],
  onSelectRouteFromForum,
  onRequireLogin,
}) {
  const { user, isAuthenticated, isAdmin } = useAuth();
  const toast = useToast();
  const viewerId = user?._id || user?.id || null;

  const [tab, setTab] = useState('forum'); // 'forum' | 'feed' | 'ranking' | 'profile'
  const [leaderboard, setLeaderboard] = useState([]);
  const [feed, setFeed] = useState([]);
  const [profile, setProfile] = useState(null);
  const [metaLoading, setMetaLoading] = useState(false);

  // Estado del Foro
  const [posts, setPosts] = useState([]);
  const [forumCategory, setForumCategory] = useState('all');
  const [forumSearchInput, setForumSearchInput] = useState('');
  const [forumSearchQuery, setForumSearchQuery] = useState('');
  const [forumSort, setForumSort] = useState('recent'); // 'recent' | 'popular'
  const [forumPage, setForumPage] = useState(1);
  const [forumTotalPages, setForumTotalPages] = useState(1);
  const [forumLoading, setForumLoading] = useState(false);
  const [forumLoadingMore, setForumLoadingMore] = useState(false);

  // Vista de detalle de hilo
  const [activePost, setActivePost] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [replySending, setReplySending] = useState(false);

  // Modal de crear publicación
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Debounce de búsqueda
  useEffect(() => {
    const t = setTimeout(() => setForumSearchQuery(forumSearchInput.trim()), 280);
    return () => clearTimeout(t);
  }, [forumSearchInput]);

  const loadCommunityMeta = useCallback(async () => {
    setMetaLoading(true);
    try {
      const [lbRes, feedRes] = await Promise.all([
        communityAPI.getLeaderboard(15),
        communityAPI.getFeed(20),
      ]);
      setLeaderboard(lbRes?.data || []);
      setFeed(feedRes?.data || []);

      if (isAuthenticated) {
        try {
          const profRes = await communityAPI.getProfile();
          setProfile(profRes?.data || null);
        } catch {
          // Silencioso si no hay perfil
        }
      } else {
        setProfile(null);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setMetaLoading(false);
    }
  }, [isAuthenticated]);

  const loadForumPosts = useCallback(
    async (pageNum = 1, append = false) => {
      if (append) {
        setForumLoadingMore(true);
      } else {
        setForumLoading(true);
      }
      try {
        const res = await communityAPI.getForumPosts({
          category: forumCategory,
          q: forumSearchQuery,
          sort: forumSort,
          page: pageNum,
          limit: 15,
        });
        const items = res?.data || [];
        setPosts((prev) => (append ? [...prev, ...items] : items));
        setForumPage(res?.page || pageNum);
        setForumTotalPages(res?.totalPages || 1);
      } catch (err) {
        console.error(err);
        if (!append) toast.error('No se pudieron cargar las conversaciones');
      } finally {
        setForumLoading(false);
        setForumLoadingMore(false);
      }
    },
    [forumCategory, forumSearchQuery, forumSort, toast]
  );

  useEffect(() => {
    if (!isOpen) {
      setActivePost(null);
      setShowCreateModal(false);
      return;
    }
    loadCommunityMeta();
  }, [isOpen, loadCommunityMeta]);

  useEffect(() => {
    if (!isOpen) return;
    loadForumPosts(1, false);
  }, [isOpen, loadForumPosts]);

  const handleOpenPost = async (post) => {
    if (!post?._id) return;
    fxTap();
    setActivePost(post);
    setDetailLoading(true);
    setReplyText('');
    try {
      const res = await communityAPI.getForumPost(post._id);
      if (res?.data) {
        setActivePost(res.data);
      }
    } catch (err) {
      toast.error(err?.message || 'No se pudo cargar este hilo');
      setActivePost(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const syncPostInList = (updatedPartial) => {
    if (!updatedPartial?._id) return;
    setPosts((prev) =>
      prev.map((p) => (p._id === updatedPartial._id ? { ...p, ...updatedPartial } : p))
    );
    setActivePost((prev) =>
      prev && prev._id === updatedPartial._id ? { ...prev, ...updatedPartial } : prev
    );
  };

  const handleToggleUpvote = async (postId, e) => {
    e?.stopPropagation();
    if (!isAuthenticated) {
      toast.info('Inicia sesión para votar aportes útiles');
      onRequireLogin?.();
      return;
    }
    fxTap();
    try {
      const res = await communityAPI.toggleForumUpvote(postId);
      if (res?.data) {
        syncPostInList({
          _id: postId,
          upvoteCount: res.data.upvoteCount,
          hasUpvoted: res.data.hasUpvoted,
        });
      }
    } catch (err) {
      toast.error(err?.message || 'No se pudo registrar tu voto');
    }
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!activePost?._id || replySending) return;
    if (!isAuthenticated) {
      onRequireLogin?.();
      return;
    }
    const clean = replyText.trim();
    if (clean.length < 2) {
      toast.warning('Escribe una respuesta un poco más larga');
      return;
    }

    setReplySending(true);
    try {
      const res = await communityAPI.replyForumPost(activePost._id, clean);
      if (res?.data) {
        setActivePost(res.data);
        syncPostInList({
          _id: activePost._id,
          replyCount: res.data.replyCount,
        });
      }
      setReplyText('');
      toast.success('Respuesta publicada (+5 XP)');
      loadCommunityMeta();
    } catch (err) {
      toast.error(err?.message || 'No se pudo enviar tu respuesta');
    } finally {
      setReplySending(false);
    }
  };

  const handleToggleResolved = async (postId) => {
    fxTap();
    try {
      const res = await communityAPI.toggleForumResolved(postId);
      if (res?.data) {
        syncPostInList({ _id: postId, isResolved: res.data.isResolved });
        toast.success(res.data.isResolved ? 'Marcado como resuelto' : 'Reabierto');
      }
    } catch (err) {
      toast.error(err?.message || 'No se pudo cambiar el estado');
    }
  };

  const handleTogglePinned = async (postId) => {
    fxTap();
    try {
      const res = await communityAPI.toggleForumPinned(postId);
      if (res?.data) {
        syncPostInList({ _id: postId, isPinned: res.data.isPinned });
        toast.success(res.data.isPinned ? 'Publicación fijada' : 'Publicación desfijada');
        loadForumPosts(1, false);
      }
    } catch (err) {
      toast.error(err?.message || 'No se pudo fijar la publicación');
    }
  };

  const handleDeletePost = async (postId) => {
    if (!window.confirm('¿Eliminar esta publicación del foro?')) return;
    try {
      await communityAPI.deleteForumPost(postId);
      setPosts((prev) => prev.filter((p) => p._id !== postId));
      setActivePost(null);
      toast.success('Publicación eliminada');
    } catch (err) {
      toast.error(err?.message || 'No se pudo eliminar');
    }
  };

  const handleDeleteReply = async (postId, replyId) => {
    if (!window.confirm('¿Eliminar este comentario?')) return;
    try {
      const res = await communityAPI.deleteForumReply(postId, replyId);
      setActivePost((prev) => {
        if (!prev || prev._id !== postId) return prev;
        const nextReplies = (prev.replies || []).filter((r) => r._id !== replyId);
        return {
          ...prev,
          replies: nextReplies,
          replyCount: res?.data?.replyCount ?? nextReplies.length,
        };
      });
      syncPostInList({
        _id: postId,
        replyCount: res?.data?.replyCount,
      });
      toast.success('Comentario eliminado');
    } catch (err) {
      toast.error(err?.message || 'No se pudo eliminar el comentario');
    }
  };

  const handleOpenComposer = () => {
    fxTap();
    if (!isAuthenticated) {
      toast.info('Inicia sesión para publicar en el foro y ganar XP');
      onRequireLogin?.();
      return;
    }
    setShowCreateModal(true);
  };

  if (!isOpen) return null;

  const TABS = [
    { id: 'forum', label: 'Foro', icon: MessageSquare },
    { id: 'feed', label: 'En vivo', icon: Activity },
    { id: 'ranking', label: 'Ranking', icon: Trophy },
    { id: 'profile', label: 'Perfil', icon: User },
  ];

  return (
    <section
      aria-label="Comunidad y Foro de RutaQuilla"
      className="animate-fade-in"
      style={{
        position: 'fixed',
        inset: 0,
        top: 56,
        zIndex: 1180,
        background: 'var(--bg-dark)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      {/* Cabecera secundaria */}
      <div
        style={{
          background: 'var(--bg-surface)',
          borderBottom: '1px solid var(--border-color)',
          flexShrink: 0,
        }}
      >
        <div
          style={{
            maxWidth: 820,
            margin: '0 auto',
            padding: '10px 14px 0',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              marginBottom: 10,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
              <button
                type="button"
                onClick={() => {
                  fxTap();
                  onClose();
                }}
                id="community-back-to-map-btn"
                className="rq-chip"
                style={{
                  height: 32,
                  padding: '0 10px',
                  fontSize: 12,
                  fontWeight: 600,
                }}
              >
                <ArrowLeft size={14} />
                <span className="hidden xs:inline sm:inline">Volver al mapa</span>
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                <div
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 8,
                    background: 'rgba(255, 194, 26, 0.14)',
                    border: '1px solid rgba(255, 194, 26, 0.32)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--brand)',
                    flexShrink: 0,
                  }}
                >
                  <Users size={14} />
                </div>
                <div className="min-w-0">
                  <h2
                    className="font-display m-0 truncate"
                    style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}
                  >
                    Comunidad Quilla
                  </h2>
                </div>
              </div>
            </div>

            <button
              type="button"
              id="forum-new-post-btn"
              onClick={handleOpenComposer}
              className="rq-btn-primary"
              style={{
                padding: '7px 12px',
                fontSize: 12,
                borderRadius: 9,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                flexShrink: 0,
              }}
            >
              <Plus size={14} />
              <span>Publicar</span>
            </button>
          </div>

          {/* Barra de pestañas */}
          <div style={{ display: 'flex', gap: 4, overflowX: 'auto' }}>
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    fxTap();
                    setTab(t.id);
                    if (t.id !== 'forum') setActivePost(null);
                  }}
                  style={{
                    flex: 1,
                    minWidth: 74,
                    padding: '9px 6px',
                    border: 'none',
                    cursor: 'pointer',
                    background: 'transparent',
                    fontSize: 12,
                    fontWeight: active ? 700 : 500,
                    color: active ? 'var(--brand)' : 'var(--text-muted)',
                    borderBottom: active ? '2px solid var(--brand)' : '2px solid transparent',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 5,
                    transition: 'color 0.15s, border-color 0.15s',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Icon size={13} />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Cuerpo con scroll */}
      <div style={{ flex: 1, overflowY: 'auto' }}>
        <div style={{ maxWidth: 820, margin: '0 auto', padding: '14px 14px 48px' }}>
          {tab === 'forum' && !activePost && (
            <div>
              {/* Filtros de categoría */}
              <div
                style={{
                  display: 'flex',
                  gap: 6,
                  overflowX: 'auto',
                  paddingBottom: 8,
                  marginBottom: 8,
                }}
              >
                {FORUM_CATEGORIES.map((cat) => {
                  const selected = forumCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setForumCategory(cat.id)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: 999,
                        border: `1px solid ${selected ? cat.color : 'var(--border-color)'}`,
                        background: selected ? `${cat.color}1E` : 'var(--bg-surface)',
                        color: selected ? cat.color : 'var(--text-secondary)',
                        fontSize: 11.5,
                        fontWeight: selected ? 700 : 500,
                        whiteSpace: 'nowrap',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>

              {/* Buscador + Orden */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  marginBottom: 14,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ position: 'relative', flex: '1 1 220px' }}>
                  <Search
                    size={14}
                    style={{
                      position: 'absolute',
                      left: 11,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--text-muted)',
                      pointerEvents: 'none',
                    }}
                  />
                  <input
                    type="text"
                    value={forumSearchInput}
                    onChange={(e) => setForumSearchInput(e.target.value)}
                    placeholder="Buscar tema, ruta o usuario..."
                    className="rq-input"
                    style={{
                      paddingLeft: 32,
                      paddingRight: forumSearchInput ? 30 : 12,
                      height: 36,
                      fontSize: 12.5,
                    }}
                  />
                  {forumSearchInput && (
                    <button
                      type="button"
                      onClick={() => setForumSearchInput('')}
                      aria-label="Limpiar búsqueda"
                      style={{
                        position: 'absolute',
                        right: 8,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        color: 'var(--text-muted)',
                        cursor: 'pointer',
                        padding: 2,
                      }}
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>

                <div
                  style={{
                    display: 'inline-flex',
                    borderRadius: 9,
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-surface)',
                    padding: 3,
                    gap: 2,
                  }}
                >
                  {[
                    { id: 'recent', label: 'Recientes', icon: Clock },
                    { id: 'popular', label: 'Populares', icon: Flame },
                  ].map((s) => {
                    const Icon = s.icon;
                    const active = forumSort === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setForumSort(s.id)}
                        style={{
                          padding: '5px 10px',
                          borderRadius: 6,
                          border: 'none',
                          background: active ? 'var(--bg-card)' : 'transparent',
                          color: active ? 'var(--brand)' : 'var(--text-muted)',
                          fontSize: 11.5,
                          fontWeight: active ? 700 : 500,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <Icon size={12} />
                        {s.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Listado de hilos */}
              {forumLoading ? (
                <div style={{ textAlign: 'center', padding: '44px 16px' }}>
                  <Loader2 size={22} className="animate-spin mx-auto mb-2" color="var(--brand)" />
                  <p style={{ fontSize: 12.5, color: 'var(--text-muted)', margin: 0 }}>
                    Cargando conversaciones...
                  </p>
                </div>
              ) : posts.length === 0 ? (
                <div
                  className="rq-card"
                  style={{
                    padding: '36px 20px',
                    textAlign: 'center',
                    background: 'var(--bg-card)',
                  }}
                >
                  <MessageSquare
                    size={28}
                    color="var(--text-muted)"
                    style={{ margin: '0 auto 10px' }}
                  />
                  <p
                    style={{
                      margin: '0 0 6px',
                      fontSize: 14,
                      fontWeight: 700,
                      color: 'var(--text-primary)',
                    }}
                  >
                    Aún no hay publicaciones aquí
                  </p>
                  <p
                    style={{
                      margin: '0 0 14px',
                      fontSize: 12,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    Pregunta qué bus tomar, reporta un desvío o comparte un tip con otros usuarios.
                  </p>
                  <button
                    type="button"
                    onClick={handleOpenComposer}
                    className="rq-btn-primary"
                    style={{ padding: '8px 14px', fontSize: 12.5, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  >
                    <Plus size={14} /> Abrir primer tema
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {posts.map((post) => (
                    <ForumPostCard
                      key={post._id}
                      post={post}
                      onOpen={() => handleOpenPost(post)}
                      onToggleUpvote={(e) => handleToggleUpvote(post._id, e)}
                      onSelectRoute={(routeId, e) => {
                        e.stopPropagation();
                        fxTap();
                        onSelectRouteFromForum?.(routeId);
                      }}
                    />
                  ))}

                  {forumPage < forumTotalPages && (
                    <button
                      type="button"
                      onClick={() => loadForumPosts(forumPage + 1, true)}
                      disabled={forumLoadingMore}
                      className="rq-chip"
                      style={{
                        alignSelf: 'center',
                        marginTop: 6,
                        padding: '8px 16px',
                        fontSize: 12,
                        fontWeight: 600,
                      }}
                    >
                      {forumLoadingMore ? (
                        <>
                          <Loader2 size={13} className="animate-spin" /> Cargando...
                        </>
                      ) : (
                        'Cargar más publicaciones'
                      )}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {tab === 'forum' && activePost && (
            <ForumThreadDetail
              post={activePost}
              loading={detailLoading}
              viewerId={viewerId}
              isAuthenticated={isAuthenticated}
              isAdmin={isAdmin}
              replyText={replyText}
              onReplyTextChange={setReplyText}
              replySending={replySending}
              onBack={() => setActivePost(null)}
              onSendReply={handleSendReply}
              onToggleUpvote={() => handleToggleUpvote(activePost._id)}
              onToggleResolved={() => handleToggleResolved(activePost._id)}
              onTogglePinned={() => handleTogglePinned(activePost._id)}
              onDeletePost={() => handleDeletePost(activePost._id)}
              onDeleteReply={(replyId) => handleDeleteReply(activePost._id, replyId)}
              onSelectRoute={(routeId) => {
                fxTap();
                onSelectRouteFromForum?.(routeId);
              }}
              onRequireLogin={onRequireLogin}
            />
          )}

          {tab === 'feed' && (
            <div className="rq-card" style={{ padding: '12px 16px', background: 'var(--bg-card)' }}>
              {metaLoading ? (
                <div style={{ textAlign: 'center', padding: 32 }}>
                  <Loader2 size={20} className="animate-spin mx-auto mb-2" color="var(--brand)" />
                  <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: 0 }}>Cargando actividad...</p>
                </div>
              ) : (
                <FeedTab data={feed} />
              )}
            </div>
          )}

          {tab === 'ranking' && (
            <div className="rq-card" style={{ padding: '12px 16px', background: 'var(--bg-card)' }}>
              {metaLoading ? (
                <div style={{ textAlign: 'center', padding: 32 }}>
                  <Loader2 size={20} className="animate-spin mx-auto mb-2" color="var(--brand)" />
                  <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: 0 }}>Cargando ranking...</p>
                </div>
              ) : (
                <RankingTab data={leaderboard} />
              )}
            </div>
          )}

          {tab === 'profile' && (
            isAuthenticated && profile ? (
              <ProfileTab data={profile} />
            ) : (
              <div
                className="rq-card"
                style={{
                  padding: '32px 20px',
                  textAlign: 'center',
                  background: 'var(--bg-card)',
                }}
              >
                <User size={28} color="var(--brand)" style={{ margin: '0 auto 10px' }} />
                <p style={{ margin: '0 0 6px', fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                  Tu perfil comunitario Quilla XP
                </p>
                <p style={{ margin: '0 0 14px', fontSize: 12, color: 'var(--text-secondary)' }}>
                  Inicia sesión para sumar puntos publicando en el foro, respondiendo dudas y capturando rutas.
                </p>
                {!isAuthenticated && (
                  <button
                    type="button"
                    onClick={() => onRequireLogin?.()}
                    className="rq-btn-primary"
                    style={{ padding: '8px 16px', fontSize: 12.5 }}
                  >
                    Iniciar sesión
                  </button>
                )}
              </div>
            )
          )}
        </div>
      </div>

      {showCreateModal && (
        <CreateForumPostModal
          routes={routes}
          onClose={() => setShowCreateModal(false)}
          onCreated={(newPost) => {
            setShowCreateModal(false);
            setTab('forum');
            setActivePost(null);
            setPosts((prev) => [newPost, ...prev]);
            loadCommunityMeta();
          }}
        />
      )}
    </section>
  );
}

/* ---- Tarjeta de hilo en listado ---- */
function ForumPostCard({ post, onOpen, onToggleUpvote, onSelectRoute }) {
  const cat = getCategoryMeta(post.category);
  const initials = (post.authorName || '?')
    .split(' ')
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase();

  return (
    <article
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
        transition: 'border-color 0.15s ease, transform 0.15s ease',
      }}
    >
      {/* Cabecera: categoría + estado + autor */}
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
                color: 'var(--brand)',
                background: 'rgba(255, 194, 26, 0.14)',
                borderRadius: 6,
                padding: '2px 7px',
              }}
            >
              <Pin size={10} /> Fijado
            </span>
          )}
          {post.isResolved && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 3,
                fontSize: 10,
                fontWeight: 700,
                color: '#1F9D6B',
                background: 'rgba(31, 157, 107, 0.14)',
                borderRadius: 6,
                padding: '2px 7px',
              }}
            >
              <CheckCircle2 size={10} /> Resuelto
            </span>
          )}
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
            <span className="font-mono" style={{ fontWeight: 700, color: 'var(--brand)' }}>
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
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
          <div
            style={{
              width: 22,
              height: 22,
              borderRadius: 6,
              background: 'rgba(255, 194, 26, 0.14)',
              border: '1px solid rgba(255, 194, 26, 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 9.5,
              fontWeight: 800,
              color: 'var(--brand)',
              flexShrink: 0,
            }}
          >
            {initials}
          </div>
          <span
            className="truncate"
            style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-secondary)' }}
          >
            {post.authorName}
          </span>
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
              }}
            >
              Nv.{post.authorLevel}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          <button
            type="button"
            onClick={onToggleUpvote}
            aria-label="Marcar como útil"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: '4px 9px',
              borderRadius: 999,
              border: `1px solid ${post.hasUpvoted ? 'rgba(59, 139, 240, 0.45)' : 'var(--border-color)'}`,
              background: post.hasUpvoted ? 'rgba(59, 139, 240, 0.14)' : 'var(--bg-surface)',
              color: post.hasUpvoted ? '#3B8BF0' : 'var(--text-secondary)',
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
    </article>
  );
}

/* ---- Vista de detalle del hilo ---- */
function ForumThreadDetail({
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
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
                color: post.isResolved ? '#1F9D6B' : undefined,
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
                color: post.isPinned ? 'var(--brand)' : undefined,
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
                color: '#E5484D',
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
                  color: 'var(--brand)',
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
                  color: '#1F9D6B',
                  background: 'rgba(31, 157, 107, 0.14)',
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
              <span className="font-mono" style={{ fontWeight: 700, color: 'var(--brand)' }}>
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
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 12px',
              borderRadius: 999,
              border: `1px solid ${post.hasUpvoted ? 'rgba(59, 139, 240, 0.45)' : 'var(--border-color)'}`,
              background: post.hasUpvoted ? 'rgba(59, 139, 240, 0.14)' : 'var(--bg-surface)',
              color: post.hasUpvoted ? '#3B8BF0' : 'var(--text-primary)',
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
                className="rq-btn-primary"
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

/* ---- Modal para crear nuevo hilo ---- */
function CreateForumPostModal({ routes = [], onClose, onCreated }) {
  const toast = useToast();
  const [category, setCategory] = useState('pregunta');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [routeSearch, setRouteSearch] = useState('');
  const [selectedRoute, setSelectedRoute] = useState(null);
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
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1250,
        background: 'rgba(13, 16, 20, 0.72)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 14,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="rq-card animate-scale-in"
        style={{
          width: '100%',
          maxWidth: 480,
          maxHeight: '90vh',
          overflowY: 'auto',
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

          <button
            type="submit"
            disabled={submitting}
            className="rq-btn-primary"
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
      </div>
    </div>
  );
}

/* ---- Leaderboard Tab ---- */
function RankingTab({ data }) {
  if (!data.length) {
    return (
      <div style={{ textAlign: 'center', padding: 30 }}>
        <Trophy size={28} color="var(--text-muted)" style={{ marginBottom: 8 }} />
        <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0 }}>
          Aún no hay contribuidores en el ranking
        </p>
      </div>
    );
  }

  const maxXP = data[0]?.xp || 1;
  const rankBadgeStyle = (rank) => {
    if (rank === 1) return { bg: 'rgba(255, 194, 26, 0.16)', color: '#FFC21A', border: 'rgba(255, 194, 26, 0.4)' };
    if (rank === 2) return { bg: 'rgba(156, 163, 175, 0.14)', color: '#D1D5DB', border: 'rgba(156, 163, 175, 0.35)' };
    if (rank === 3) return { bg: 'rgba(217, 119, 6, 0.14)', color: '#F59E0B', border: 'rgba(217, 119, 6, 0.35)' };
    return { bg: 'var(--bg-surface)', color: 'var(--text-muted)', border: 'var(--border-color)' };
  };

  return data.map((u, i) => {
    const badge = rankBadgeStyle(u.rank);
    const barW = Math.max(8, Math.round((u.xp / maxXP) * 100));
    const initials = (u.name || '?')
      .split(' ')
      .slice(0, 2)
      .map((n) => n[0])
      .join('')
      .toUpperCase();

    return (
      <div
        key={u.rank}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '10px 4px',
          borderBottom: i < data.length - 1 ? '1px solid var(--border-color)' : 'none',
        }}
      >
        <div
          className="font-mono"
          style={{
            width: 26,
            height: 26,
            borderRadius: 7,
            flexShrink: 0,
            background: badge.bg,
            border: `1px solid ${badge.border}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 11,
            fontWeight: 800,
            color: badge.color,
          }}
        >
          #{u.rank}
        </div>
        <div
          style={{
            width: 32,
            height: 32,
            borderRadius: 9,
            flexShrink: 0,
            background: `${u.levelColor}1E`,
            border: `1.5px solid ${u.levelColor}55`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 12.5,
            fontWeight: 800,
            color: u.levelColor,
          }}
        >
          {initials}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
            <span
              style={{
                fontSize: 13,
                fontWeight: 600,
                color: 'var(--text-primary)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {u.name}
            </span>
            <span className="tabular-nums font-mono" style={{ fontSize: 11, fontWeight: 700, color: u.levelColor, flexShrink: 0 }}>
              {u.xp} XP
            </span>
          </div>
          <div style={{ height: 4, borderRadius: 2, background: 'var(--bg-surface)', overflow: 'hidden' }}>
            <div style={{ width: `${barW}%`, height: '100%', borderRadius: 2, background: u.levelColor, transition: 'width 0.4s ease' }} />
          </div>
        </div>
        <div
          style={{
            fontSize: 9.5,
            fontWeight: 700,
            color: u.levelColor,
            background: `${u.levelColor}15`,
            border: `1px solid ${u.levelColor}30`,
            borderRadius: 6,
            padding: '3px 8px',
            flexShrink: 0,
            whiteSpace: 'nowrap',
          }}
        >
          {u.levelName}
        </div>
      </div>
    );
  });
}

/* ---- Feed Tab ---- */
function FeedTab({ data }) {
  if (!data.length) {
    return (
      <div style={{ textAlign: 'center', padding: 30 }}>
        <Zap size={28} color="var(--text-muted)" style={{ marginBottom: 8 }} />
        <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0 }}>Sin actividad reciente</p>
      </div>
    );
  }

  return data.map((item, i) => (
    <div
      key={i}
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 10,
        padding: '10px 0',
        borderBottom: i < data.length - 1 ? '1px solid var(--border-color)' : 'none',
      }}
    >
      <span style={{ fontSize: 18, flexShrink: 0, lineHeight: 1.3 }}>{item.icon}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-primary)', lineHeight: 1.4 }}>{item.text}</p>
        {item.detail && (
          <p style={{ margin: '3px 0 0', fontSize: 11.5, color: 'var(--text-secondary)' }}>{item.detail}</p>
        )}
      </div>
      <span style={{ fontSize: 10.5, color: 'var(--text-muted)', flexShrink: 0, paddingTop: 2 }}>
        {formatRelativeTime(item.createdAt)}
      </span>
    </div>
  ));
}

/* ---- Profile Tab ---- */
function ProfileTab({ data }) {
  const nextXP = data.xpToNext > 0 ? data.xpToNext : 0;
  const levelProgress = data.nextLevelName
    ? Math.max(5, 100 - Math.round((nextXP / (data.xp + nextXP)) * 100))
    : 100;

  return (
    <div>
      <div
        className="rq-card"
        style={{
          padding: 18,
          background: 'var(--bg-card)',
          borderColor: 'var(--border-color)',
          borderTop: `3px solid ${data.levelColor}`,
          marginBottom: 16,
          textAlign: 'center',
        }}
      >
        <div
          style={{
            width: 52,
            height: 52,
            borderRadius: 14,
            margin: '0 auto 10px',
            background: `${data.levelColor}1E`,
            border: `1.5px solid ${data.levelColor}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 20,
            fontWeight: 800,
            color: data.levelColor,
          }}
        >
          {data.name?.charAt(0)?.toUpperCase() || '?'}
        </div>

        <h3 className="font-display" style={{ margin: '0 0 6px', fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>
          {data.name}
        </h3>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            padding: '4px 10px',
            borderRadius: 6,
            background: `${data.levelColor}1C`,
            color: data.levelColor,
            fontSize: 11.5,
            fontWeight: 700,
          }}
        >
          <Star size={11} />
          {data.levelName}
        </div>

        <div style={{ marginTop: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
            <span className="tabular-nums font-mono" style={{ fontSize: 19, fontWeight: 700, color: data.levelColor }}>
              {data.xp} XP
            </span>
            <span className="tabular-nums font-mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              Rango #{data.rank}
            </span>
          </div>
          <div style={{ height: 6, borderRadius: 3, background: 'var(--bg-surface)', border: '1px solid var(--border-color)', overflow: 'hidden' }}>
            <div
              style={{
                width: `${levelProgress}%`,
                height: '100%',
                borderRadius: 3,
                background: data.levelColor,
                transition: 'width 0.6s ease-out',
              }}
            />
          </div>
          {data.nextLevelName && (
            <p style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 6 }}>
              {nextXP} XP para <strong style={{ color: data.levelColor }}>{data.nextLevelName}</strong>
            </p>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', gap: 28, marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border-color)' }}>
          {[
            { label: 'Capturas', value: data.contributions },
            { label: 'Miembro desde', value: new Date(data.memberSince).toLocaleDateString('es-CO', { month: 'short', year: 'numeric' }) },
          ].map((s) => (
            <div key={s.label}>
              <p className="tabular-nums font-mono" style={{ margin: 0, fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>
                {s.value}
              </p>
              <p style={{ margin: '2px 0 0', fontSize: 10, color: 'var(--text-muted)' }}>{s.label}</p>
            </div>
          ))}
        </div>
      </div>

      {data.badges?.length > 0 && (
        <div>
          <p className="rq-section-label" style={{ marginBottom: 8, display: 'flex', alignItems: 'center', gap: 5 }}>
            <Award size={12} />
            Insignias ({data.badges.length})
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {data.badges.map((b) => (
              <div
                key={b.id}
                title={b.desc}
                style={{
                  padding: '6px 10px',
                  borderRadius: 8,
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  fontSize: 11.5,
                  color: 'var(--text-primary)',
                }}
              >
                {b.label}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
