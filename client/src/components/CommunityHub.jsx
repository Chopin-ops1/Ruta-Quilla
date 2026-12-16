/**
 * ============================================
 * RutaQuilla - Comunidad & Foro (Pantalla Secundaria Modular)
 * ============================================
 *
 * Pantalla secundaria minimalista de crowdsourcing y conversación ciudadana:
 * - Foro abierto: desvíos, "¿qué bus tomo?", reportes de servicio y sugerencias
 * - Actualización optimista al votar como útil
 * - Vinculación directa con rutas del catálogo (salta al mapa en 1 toque)
 * - Actividad en vivo, Ranking Quilla XP y Perfil comunitario
 */

import { useState, useEffect, useCallback } from 'react';
import {
  Trophy,
  X,
  Users,
  Activity,
  User,
  MessageSquare,
  ArrowLeft,
  Plus,
  Search,
  Loader2,
  Flame,
  Clock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { communityAPI } from '../services/api';
import { fxTap } from '../utils/soundAndHaptics';
import { FORUM_CATEGORIES } from './community/communityMeta';
import ForumPostCard from './community/ForumPostCard';
import ForumThreadDetail from './community/ForumThreadDetail';
import CreateForumPostModal from './community/CreateForumPostModal';
import { RankingTab, FeedTab, ProfileTab } from './community/CommunityTabs';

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
  const [forumSort, setForumSort] = useState('recent');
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
      return undefined;
    }
    loadCommunityMeta();
    return () => {
      setActivePost(null);
      setShowCreateModal(false);
    };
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

    const target = posts.find((p) => p._id === postId) || (activePost?._id === postId ? activePost : null);
    const prevUpvoted = Boolean(target?.hasUpvoted);
    const prevCount = Number(target?.upvoteCount) || 0;

    // Actualización optimista inmediata
    syncPostInList({
      _id: postId,
      hasUpvoted: !prevUpvoted,
      upvoteCount: Math.max(0, prevCount + (prevUpvoted ? -1 : 1)),
    });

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
      // Revertir en caso de error
      syncPostInList({
        _id: postId,
        hasUpvoted: prevUpvoted,
        upvoteCount: prevCount,
      });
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
              className="rq-btn-primary rq-pressable"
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
                    color: active ? 'var(--fare-fg)' : 'var(--text-muted)',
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
        <div style={{ maxWidth: 820, margin: '0 auto', padding: '14px 14px calc(48px + env(safe-area-inset-bottom, 0px))' }}>
          {tab === 'forum' && !activePost && (
            <div>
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
                          color: active ? 'var(--fare-fg)' : 'var(--text-muted)',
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
                    className="rq-btn-primary rq-pressable"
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
                    className="rq-btn-primary rq-pressable"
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
