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
import { createPortal } from 'react-dom';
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
  MapPin,
  Award,
  Star,
  Share2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { communityAPI } from '../services/api';
import { fxTap } from '../utils/soundAndHaptics';
import { trackEvent } from '../utils/analytics';
import { FORUM_CATEGORIES, formatRelativeTime } from './community/communityMeta';
import ForumPostCard from './community/ForumPostCard';
import ForumThreadDetail from './community/ForumThreadDetail';
import CreateForumPostModal from './community/CreateForumPostModal';
import { RankingTab, FeedTab, ProfileTab } from './community/CommunityTabs';
import { UserAvatar, StyledUserName } from './UserAvatar';
import SocialNetworksShowcase from './SocialNetworksShowcase';
import {
  AletaTiburonBannerSvg,
  ProfileBannerSvg,
  ParaderoEmptySvg,
} from './BarranquillaIllustrations';

export default function CommunityHub({
  isOpen,
  onClose,
  routes = [],
  onSelectRouteFromForum,
  onRequireLogin,
  initialPostId = null,
  onClearInitialPost,
  onOpenProfile,
}) {
  const { user, isAuthenticated, isAdmin, publicConfig } = useAuth();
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
  const [forumFilter, setForumFilter] = useState('all'); // 'all' | 'unanswered' | 'mine'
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
  const [replyTarget, setReplyTarget] = useState(null);
  const [replySending, setReplySending] = useState(false);

  // Perfil público modal ligero
  const [viewingUserProfile, setViewingUserProfile] = useState(null);
  const [viewingUserLoading, setViewingUserLoading] = useState(false);

  // Modal de crear publicación
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [broadcastSending, setBroadcastSending] = useState(false);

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
          filter: forumFilter,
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
    [forumCategory, forumFilter, forumSearchQuery, forumSort, toast]
  );

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    trackEvent('community_opened', { tab });
    loadCommunityMeta();
    return () => {
      setActivePost(null);
      setReplyTarget(null);
      setViewingUserProfile(null);
      setShowCreateModal(false);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, loadCommunityMeta]);

  useEffect(() => {
    if (!isOpen || !initialPostId) return;
    let cancelled = false;
    setTab('forum');
    setDetailLoading(true);
    setReplyText('');
    setReplyTarget(null);
    communityAPI
      .getForumPost(initialPostId)
      .then((res) => {
        if (!cancelled && res?.data) {
          setActivePost(res.data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) {
          setDetailLoading(false);
          onClearInitialPost?.();
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, initialPostId, onClearInitialPost]);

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
    setReplyTarget(null);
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

  const handleOpenUserProfile = async (targetUserId) => {
    if (!targetUserId) return;
    fxTap();
    setViewingUserLoading(true);
    setViewingUserProfile({ _id: targetUserId });
    try {
      const res = await communityAPI.getPublicProfile(targetUserId);
      if (res?.data) {
        setViewingUserProfile(res.data);
      } else {
        setViewingUserProfile(null);
      }
    } catch {
      toast.error('No se pudo cargar el perfil del pasajero');
      setViewingUserProfile(null);
    } finally {
      setViewingUserLoading(false);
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
      const res = await communityAPI.replyForumPost(activePost._id, clean, replyTarget?._id || null);
      if (res?.data) {
        setActivePost(res.data);
        syncPostInList({
          _id: activePost._id,
          replyCount: res.data.replyCount,
        });
      }
      setReplyText('');
      setReplyTarget(null);
      toast.success('Respuesta publicada (+5 XP)');
      loadCommunityMeta();
    } catch (err) {
      toast.error(err?.message || 'No se pudo enviar tu respuesta');
    } finally {
      setReplySending(false);
    }
  };

  const handleToggleReplyUpvote = async (postId, replyId) => {
    if (!isAuthenticated) {
      toast.info('Inicia sesión para votar respuestas útiles');
      onRequireLogin?.();
      return;
    }
    fxTap();
    try {
      const res = await communityAPI.toggleReplyUpvote(postId, replyId);
      if (res?.data) {
        setActivePost((prev) => {
          if (!prev || prev._id !== postId) return prev;
          return {
            ...prev,
            replies: (prev.replies || []).map((r) =>
              r._id === replyId
                ? { ...r, upvoteCount: res.data.upvoteCount, hasUpvoted: res.data.hasUpvoted }
                : r
            ),
          };
        });
      }
    } catch (err) {
      toast.error(err?.message || 'No se pudo votar esta respuesta');
    }
  };

  const handleToggleVerifiedReply = async (postId, replyId) => {
    fxTap();
    try {
      const res = await communityAPI.toggleVerifiedReply(postId, replyId);
      if (res?.data) {
        syncPostInList({
          _id: postId,
          verifiedReplyId: res.data.verifiedReplyId,
          isResolved: res.data.isResolved,
        });
        toast.success(res.data.verifiedReplyId ? 'Respuesta marcada como verificada' : 'Verificación removida');
      }
    } catch (err) {
      toast.error(err?.message || 'No se pudo actualizar la verificación');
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

  const handleBroadcastPost = async (postId) => {
    if (broadcastSending) return;
    if (!window.confirm('¿Enviar esta publicación a la campana de notificaciones de todos los usuarios? (No envía correos)')) {
      return;
    }
    fxTap();
    setBroadcastSending(true);
    try {
      const res = await communityAPI.broadcastForumPost(postId);
      toast.success(res?.message || 'Notificación enviada a la comunidad');
    } catch (err) {
      toast.error(err?.message || 'No se pudo enviar la notificación masiva');
    } finally {
      setBroadcastSending(false);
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
    { id: 'social', label: 'Redes', icon: Share2 },
    { id: 'profile', label: 'Perfil', icon: User },
  ];

  return (
    <section
      aria-label="Comunidad y Foro de RutaQuilla"
      className="animate-fade-in"
      style={{
        position: 'fixed',
        inset: 0,
        top: 'var(--header-total)',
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
                    minWidth: 62,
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
          {!activePost && (
            <div
              className="rounded-2xl overflow-hidden mb-3.5"
              style={{
                border: '1px solid var(--border-color)',
                background: 'var(--bg-surface)',
              }}
            >
              <AletaTiburonBannerSvg compact />
            </div>
          )}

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

              <div className="flex items-center gap-1.5 mb-3 flex-wrap">
                {[
                  { id: 'all', label: 'Todos los hilos' },
                  { id: 'unanswered', label: 'Sin responder' },
                  ...(isAuthenticated ? [{ id: 'mine', label: 'Mis hilos' }] : []),
                ].map((flt) => {
                  const active = forumFilter === flt.id;
                  return (
                    <button
                      key={flt.id}
                      type="button"
                      onClick={() => {
                        fxTap();
                        setForumFilter(flt.id);
                      }}
                      style={{
                        padding: '4px 10px',
                        borderRadius: 999,
                        border: `1px solid ${active ? 'var(--caribe)' : 'var(--border-color)'}`,
                        background: active ? 'color-mix(in srgb, var(--caribe) 14%, transparent)' : 'transparent',
                        color: active ? 'var(--caribe)' : 'var(--text-muted)',
                        fontSize: 11,
                        fontWeight: active ? 700 : 600,
                        cursor: 'pointer',
                      }}
                    >
                      {flt.label}
                    </button>
                  );
                })}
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
                    padding: '24px 18px 28px',
                    textAlign: 'center',
                    background: 'var(--bg-card)',
                  }}
                >
                  <ParaderoEmptySvg
                    title="Aún no hay publicaciones aquí"
                    subtitle="Pregunta qué bus tomar, reporta un desvío o comparte un tip con otros pasajeros."
                  />
                  <button
                    type="button"
                    onClick={handleOpenComposer}
                    className="rq-btn-primary rq-pressable"
                    style={{ padding: '8px 14px', fontSize: 12.5, display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 6 }}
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
                      onOpenUserProfile={handleOpenUserProfile}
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
              replyTarget={replyTarget}
              onSelectReplyTarget={setReplyTarget}
              onClearReplyTarget={() => setReplyTarget(null)}
              onToggleReplyUpvote={(replyId) => handleToggleReplyUpvote(activePost._id, replyId)}
              onToggleVerifiedReply={(replyId) => handleToggleVerifiedReply(activePost._id, replyId)}
              onOpenUserProfile={handleOpenUserProfile}
              onBack={() => {
                setActivePost(null);
                setReplyTarget(null);
              }}
              onSendReply={handleSendReply}
              onToggleUpvote={() => handleToggleUpvote(activePost._id)}
              onToggleResolved={() => handleToggleResolved(activePost._id)}
              onTogglePinned={() => handleTogglePinned(activePost._id)}
              onBroadcastPost={() => handleBroadcastPost(activePost._id)}
              broadcastSending={broadcastSending}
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
                <RankingTab data={leaderboard} onOpenUserProfile={handleOpenUserProfile} />
              )}
            </div>
          )}

          {tab === 'social' && (
            <div className="space-y-4">
              <div
                className="rq-card overflow-hidden"
                style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)' }}
              >
                <div style={{ display: 'flex', height: 3 }}>
                  <div style={{ width: '40%', background: 'var(--brand)' }} />
                  <div style={{ width: '30%', background: 'var(--mangle)' }} />
                  <div style={{ width: '30%', background: 'var(--caribe)' }} />
                </div>
                <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div
                      className="font-mono inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider mb-1"
                      style={{ color: 'var(--brand)' }}
                    >
                      <Share2 size={11} />
                      Canales oficiales · Barranquilla
                    </div>
                    <h3 className="font-display text-[17px] font-extrabold m-0" style={{ color: 'var(--text-primary)' }}>
                      Sigue a RutaQuilla en redes
                    </h3>
                    <p className="text-[12px] m-0 mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                      Novedades de rutas, reels con tips y avisos de movilidad hechos para La Arenosa.
                    </p>
                  </div>
                </div>
              </div>

              <SocialNetworksShowcase socialConfig={publicConfig?.socialLinks} layout="grid" />
            </div>
          )}

          {tab === 'profile' && (
            isAuthenticated && profile ? (
              <ProfileTab
                data={profile}
                onOpenEditProfile={() => {
                  fxTap();
                  onOpenProfile?.();
                }}
              />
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

      {showCreateModal && createPortal(
        <CreateForumPostModal
          routes={routes}
          onClose={() => setShowCreateModal(false)}
          onCreated={(newPost) => {
            trackEvent('forum_post_created');
            setShowCreateModal(false);
            setTab('forum');
            setActivePost(null);
            setPosts((prev) => [newPost, ...prev]);
            loadCommunityMeta();
          }}
        />,
        document.body
      )}

      {viewingUserProfile && createPortal(
        <div className="fixed inset-0 z-[2050] flex items-center justify-center p-3 sm:p-4">
          <div
            className="fixed inset-0"
            onClick={() => setViewingUserProfile(null)}
            style={{ background: 'rgba(13, 16, 20, 0.72)', backdropFilter: 'blur(4px)' }}
          />
          <div
            className="relative z-10 w-full rq-card animate-spring-up"
            style={{
              maxWidth: 400,
              maxHeight: 'calc(100dvh - 40px)',
              borderRadius: 20,
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              boxShadow: 'var(--shadow-lg)',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <button
              type="button"
              onClick={() => setViewingUserProfile(null)}
              className="rq-icon-btn"
              style={{
                position: 'absolute',
                top: 10,
                right: 10,
                zIndex: 10,
                width: 28,
                height: 28,
                background: 'color-mix(in srgb, var(--bg-card) 85%, transparent)',
                backdropFilter: 'blur(6px)',
              }}
              aria-label="Cerrar perfil público"
            >
              <X size={14} />
            </button>

            {viewingUserLoading ? (
              <div className="py-12 text-center">
                <Loader2 size={22} className="animate-spin mx-auto" color="var(--brand)" />
              </div>
            ) : (
              <div className="overflow-y-auto">
                {/* Banner SVG arquitectónico de Barranquilla (Passport Quilla M1) */}
                <div style={{ position: 'relative' }}>
                  <ProfileBannerSvg bannerId={viewingUserProfile.profileBanner || 'none'} height={90} />
                  <span
                    className="font-mono uppercase"
                    style={{
                      position: 'absolute',
                      top: 10,
                      left: 12,
                      fontSize: 9,
                      fontWeight: 700,
                      letterSpacing: '0.08em',
                      padding: '2.5px 7px',
                      borderRadius: 6,
                      background: 'rgba(13, 16, 20, 0.72)',
                      color: '#FFC21A',
                      border: '1px solid rgba(255, 194, 26, 0.32)',
                    }}
                  >
                    Passport Quilla
                  </span>
                </div>

                <div style={{ padding: '0 18px 18px' }}>
                  <div className="flex flex-col items-center text-center">
                    <div style={{ marginTop: -32, position: 'relative', zIndex: 2 }}>
                      <UserAvatar
                        avatar={viewingUserProfile.avatar}
                        name={viewingUserProfile.name}
                        frame={viewingUserProfile.avatarFrame}
                        size={64}
                        radius={17}
                        style={{ boxShadow: '0 4px 14px rgba(0, 0, 0, 0.36)' }}
                      />
                    </div>
                    <h3 className="font-display mt-2.5 mb-1 text-[16.5px] font-extrabold max-w-full">
                      <StyledUserName
                        name={viewingUserProfile.name}
                        color={viewingUserProfile.nameColor}
                        flair={viewingUserProfile.profileFlair}
                        flairSize={14}
                      />
                    </h3>
                    <div className="flex items-center justify-center gap-1.5 flex-wrap">
                      <span
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold"
                        style={{
                          background: `${viewingUserProfile.levelColor || 'var(--brand)'}1E`,
                          color: viewingUserProfile.levelColor || 'var(--brand)',
                        }}
                      >
                        <Star size={10} /> {viewingUserProfile.levelName || `Nivel ${viewingUserProfile.level || 1}`}
                      </span>
                      {viewingUserProfile.profileTitle && (
                        <span
                          className="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold"
                          style={{
                            background: 'color-mix(in srgb, var(--brand) 16%, transparent)',
                            color: 'var(--brand)',
                          }}
                        >
                          {viewingUserProfile.profileTitle}
                        </span>
                      )}
                    </div>

                    {viewingUserProfile.bio && (
                      <p className="mt-2.5 mb-0 text-[12px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                        {viewingUserProfile.bio}
                      </p>
                    )}

                    {viewingUserProfile.favoriteSector && (
                      <p className="mt-1.5 mb-0 text-[11px] font-semibold inline-flex items-center gap-1" style={{ color: 'var(--caribe)' }}>
                        <MapPin size={11} /> {viewingUserProfile.favoriteSector}
                      </p>
                    )}
                  </div>

                  {/* Franja estilo pase de abordaje */}
                  <div
                    className="grid grid-cols-3 gap-2 mt-4 p-2 rounded-2xl"
                    style={{
                      background: 'var(--bg-surface)',
                      border: '1px dashed var(--border-color)',
                    }}
                  >
                    <div className="p-1.5 rounded-xl text-center" style={{ background: 'var(--bg-card)' }}>
                      <div className="font-mono text-[13.5px] font-bold" style={{ color: 'var(--brand)' }}>{viewingUserProfile.xp || 0}</div>
                      <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Quilla XP</div>
                    </div>
                    <div className="p-1.5 rounded-xl text-center" style={{ background: 'var(--bg-card)' }}>
                      <div className="font-mono text-[13.5px] font-bold" style={{ color: 'var(--caribe)' }}>#{viewingUserProfile.rank || '-'}</div>
                      <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Rango</div>
                    </div>
                    <div className="p-1.5 rounded-xl text-center" style={{ background: 'var(--bg-card)' }}>
                      <div className="font-mono text-[13.5px] font-bold" style={{ color: 'var(--mangle)' }}>{viewingUserProfile.contributions || 0}</div>
                      <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Aportes</div>
                    </div>
                  </div>

                  {viewingUserProfile.badges?.length > 0 && (
                    <div className="mt-3.5">
                      <span className="block text-[10.5px] font-bold uppercase mb-1.5 inline-flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                        <Award size={11} /> Insignias
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {viewingUserProfile.badges.map((b) => (
                          <span
                            key={b.id}
                            className="px-2 py-1 rounded-lg text-[10.5px]"
                            style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}
                          >
                            {b.label}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {viewingUserProfile.recentPosts?.length > 0 && (
                    <div className="mt-3.5">
                      <span className="block text-[10.5px] font-bold uppercase mb-1.5" style={{ color: 'var(--text-muted)' }}>
                        Publicaciones recientes
                      </span>
                      <div className="space-y-1.5">
                        {viewingUserProfile.recentPosts.map((rp) => (
                          <button
                            key={rp._id}
                            type="button"
                            onClick={() => {
                              setViewingUserProfile(null);
                              setTab('forum');
                              handleOpenPost(rp);
                            }}
                            className="w-full text-left px-2.5 py-2 rounded-xl flex items-center justify-between gap-2"
                            style={{
                              background: 'var(--bg-surface)',
                              border: '1px solid var(--border-color)',
                              cursor: 'pointer',
                            }}
                          >
                            <span className="text-[11.5px] font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                              {rp.title}
                            </span>
                            <span className="text-[10px] font-mono flex-shrink-0" style={{ color: 'var(--text-muted)' }}>
                              {formatRelativeTime(rp.createdAt)}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>,
        document.body
      )}
    </section>
  );
}
