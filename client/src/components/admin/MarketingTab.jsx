import { useState, useEffect, useCallback } from 'react';
import {
  Sparkles,
  Plus,
  Send,
  Trash2,
  Download,
  Copy,
  Check,
  RefreshCw,
  Video,
  Image as ImageIcon,
  Layers,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Save,
  KeyRound,
  Edit3,
  X,
} from 'lucide-react';
import { marketingAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';

const KIND_META = {
  post: { label: 'Post', color: 'var(--brand)', icon: ImageIcon },
  carousel: { label: 'Carrusel', color: 'var(--caribe)', icon: Layers },
  story: { label: 'Historia 9:16', color: 'var(--mangle)', icon: Sparkles },
  reel: { label: 'Reel / Video', color: 'var(--carnaval)', icon: Video },
};

const STATUS_META = {
  scheduled: { label: 'Programado', color: 'var(--caribe)' },
  draft: { label: 'Borrador', color: 'var(--brand)' },
  published: { label: 'Publicado', color: 'var(--mangle)' },
  failed: { label: 'Error', color: 'var(--carnaval)' },
};

export default function MarketingTab({ refreshTick = 0 }) {
  const toast = useToast();
  const [posts, setPosts] = useState([]);
  const [stats, setStats] = useState({ scheduled: 0, draft: 0, published: 0, failed: 0 });
  const [config, setConfig] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [kindFilter, setKindFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [publishingId, setPublishingId] = useState(null);
  const [slidePreviewIdx, setSlidePreviewIdx] = useState({});
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Crear / editar pieza
  const [showCreate, setShowCreate] = useState(false);
  const [newForm, setNewForm] = useState({
    kind: 'reel',
    title: '',
    caption: '',
    mediaUrl: '',
    scheduledFor: '',
  });
  const [editingPost, setEditingPost] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const res = await marketingAPI.getPosts({ status: statusFilter, kind: kindFilter });
      setPosts(res.data?.posts || []);
      setStats(res.data?.stats || { scheduled: 0, draft: 0, published: 0, failed: 0 });
      setConfig(res.data?.config || null);
    } catch (err) {
      toast.error(err.message || 'No se pudo cargar la cola de Marketing');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, kindFilter, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll, refreshTick]);

  const handleGenerateWeek = async () => {
    setGenerating(true);
    try {
      const res = await marketingAPI.generateWeek(7);
      toast.success(res.message || 'Semana de contenido generada');
      loadAll();
    } catch (err) {
      toast.error(err.message || 'Error al generar la semana');
    } finally {
      setGenerating(false);
    }
  };

  const handleCreatePost = async (e) => {
    e.preventDefault();
    try {
      await marketingAPI.createPost(newForm);
      toast.success('Pieza agregada a la cola');
      setShowCreate(false);
      setNewForm({ kind: 'reel', title: '', caption: '', mediaUrl: '', scheduledFor: '' });
      loadAll();
    } catch (err) {
      toast.error(err.message || 'No se pudo crear la pieza');
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingPost) return;
    try {
      await marketingAPI.updatePost(editingPost._id, {
        title: editingPost.title,
        caption: editingPost.caption,
        mediaUrl: editingPost.mediaUrl,
        status: editingPost.status,
        scheduledFor: editingPost.scheduledFor,
      });
      toast.success('Publicación actualizada');
      setEditingPost(null);
      loadAll();
    } catch (err) {
      toast.error(err.message || 'No se pudo actualizar');
    }
  };

  const handleDeletePost = async (id) => {
    try {
      await marketingAPI.deletePost(id);
      toast.success('Publicación eliminada');
      loadAll();
    } catch (err) {
      toast.error(err.message || 'No se pudo eliminar');
    }
  };

  const handlePublishNow = async (id) => {
    setPublishingId(id);
    try {
      const res = await marketingAPI.publishNow(id);
      toast.success(res.message || 'Enviado a Zapier');
      loadAll();
    } catch (err) {
      toast.error(err.message || 'Configura primero la URL del Webhook de Zapier');
    } finally {
      setPublishingId(null);
    }
  };

  const handleSaveConfig = async (rotateSecret = false) => {
    if (!config) return;
    setSavingConfig(true);
    try {
      const res = await marketingAPI.updateConfig({
        ...config,
        rotateFeedSecret: rotateSecret,
      });
      setConfig(res.data);
      toast.success(rotateSecret ? 'Clave Zapier rotada y guardada' : 'Configuración de Marketing guardada');
    } catch (err) {
      toast.error(err.message || 'Error guardando configuración');
    } finally {
      setSavingConfig(false);
    }
  };

  const feedUrl =
    config?.publicBaseUrl && config?.zapierFeedSecret
      ? `${config.publicBaseUrl.replace(/\/+$/, '')}/api/marketing/zapier/next-due?key=${config.zapierFeedSecret}`
      : '';

  const handleCopyFeed = async () => {
    if (!feedUrl) return;
    try {
      await navigator.clipboard?.writeText(feedUrl);
      setCopiedUrl(true);
      toast.success('URL de feed Zapier copiada');
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      toast.info(feedUrl);
    }
  };

  return (
    <div className="animate-fade-in p-3 sm:p-4 space-y-3.5 max-w-[1260px] mx-auto">
      {/* Cabecera de acciones y resumen */}
      <div className="rq-card p-3.5 flex items-center justify-between gap-3 flex-wrap">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles size={15} color="var(--brand)" />
            <span className="font-display text-[14.5px] font-bold" style={{ color: 'var(--text-primary)' }}>
              Estudio de Campaña Instagram (@ruta.quilla)
            </span>
          </div>
          <p className="text-[11px] m-0 mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Genera automáticamente Posts, Carruseles, Historias y guiones de Reels naturales con la estética RutaQuilla.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="rq-btn-ghost text-xs"
            style={{ padding: '7px 12px' }}
          >
            <Plus size={13} />
            <span>Nueva pieza / Reel</span>
          </button>

          <button
            type="button"
            disabled={generating}
            onClick={handleGenerateWeek}
            className="rq-btn-primary text-xs"
            style={{ padding: '7px 14px' }}
          >
            {generating ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
            <span>{generating ? 'Generando...' : 'Generar semana (7 días)'}</span>
          </button>
        </div>
      </div>

      {/* Mini KPIs de la cola */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {[
          { label: 'Programados', val: stats.scheduled, color: 'var(--caribe)' },
          { label: 'Borradores / Guiones', val: stats.draft, color: 'var(--brand)' },
          { label: 'Publicados', val: stats.published, color: 'var(--mangle)' },
          { label: 'Con error', val: stats.failed, color: 'var(--carnaval)' },
        ].map((item) => (
          <div
            key={item.label}
            className="rq-card p-3"
            style={{ borderLeft: `3px solid ${item.color}` }}
          >
            <div className="rq-section-label">{item.label}</div>
            <div className="font-mono text-xl font-extrabold tabular-nums mt-1" style={{ color: item.color }}>
              {item.val}
            </div>
          </div>
        ))}
      </div>

      {/* Formulario crear nueva pieza / video natural */}
      {showCreate && (
        <form onSubmit={handleCreatePost} className="rq-card p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-display text-[13px] font-bold" style={{ color: 'var(--text-primary)' }}>
              Agregar publicación o Reel natural
            </span>
            <button type="button" onClick={() => setShowCreate(false)} className="rq-icon-btn" style={{ width: 28, height: 28 }}>
              <X size={13} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div>
              <label className="block text-[10px] font-bold mb-1" style={{ color: 'var(--text-muted)' }}>Tipo</label>
              <select
                value={newForm.kind}
                onChange={(e) => setNewForm((p) => ({ ...p, kind: e.target.value }))}
                className="rq-input w-full px-2.5 py-1.5 text-xs"
              >
                <option value="reel">Reel / Video natural</option>
                <option value="post">Post (1080×1350)</option>
                <option value="story">Historia (1080×1920)</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold mb-1" style={{ color: 'var(--text-muted)' }}>Título / Tema</label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={140}
                placeholder="Ej. Cómo llegar a Buenavista en bus"
                value={newForm.title}
                onChange={(e) => setNewForm((p) => ({ ...p, title: e.target.value }))}
                className="rq-input w-full px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold mb-1" style={{ color: 'var(--text-muted)' }}>Programar para</label>
              <input
                type="datetime-local"
                value={newForm.scheduledFor}
                onChange={(e) => setNewForm((p) => ({ ...p, scheduledFor: e.target.value }))}
                className="rq-input w-full px-2.5 py-1.5 text-xs font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold mb-1" style={{ color: 'var(--text-muted)' }}>
              URL pública HTTPS del video MP4 (para Reels) o imagen externa (opcional)
            </label>
            <input
              type="url"
              maxLength={500}
              placeholder="https://res.cloudinary.com/.../video-bus-barranquilla.mp4"
              value={newForm.mediaUrl}
              onChange={(e) => setNewForm((p) => ({ ...p, mediaUrl: e.target.value }))}
              className="rq-input w-full px-2.5 py-1.5 text-xs font-mono"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold mb-1" style={{ color: 'var(--text-muted)' }}>
              Caption + Hashtags
            </label>
            <textarea
              rows={3}
              maxLength={2200}
              placeholder="Escribe el texto de la publicación..."
              value={newForm.caption}
              onChange={(e) => setNewForm((p) => ({ ...p, caption: e.target.value }))}
              className="rq-input w-full px-2.5 py-1.5 text-xs"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button type="submit" className="rq-btn-primary text-xs" style={{ padding: '7px 14px' }}>
              <Save size={13} />
              <span>Guardar en cola</span>
            </button>
          </div>
        </form>
      )}

      {/* Filtros de cola */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap">
          {[
            { id: 'all', label: 'Todos' },
            { id: 'scheduled', label: 'Programados' },
            { id: 'draft', label: 'Borradores' },
            { id: 'published', label: 'Publicados' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`rq-chip${statusFilter === f.id ? ' active' : ''}`}
              style={{ padding: '4px 10px', fontSize: 11 }}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {[
            { id: 'all', label: 'Todo formato' },
            { id: 'post', label: 'Posts' },
            { id: 'carousel', label: 'Carruseles' },
            { id: 'story', label: 'Historias' },
            { id: 'reel', label: 'Reels' },
          ].map((k) => (
            <button
              key={k.id}
              type="button"
              onClick={() => setKindFilter(k.id)}
              className={`rq-chip${kindFilter === k.id ? ' active' : ''}`}
              style={{ padding: '4px 10px', fontSize: 11 }}
            >
              {k.label}
            </button>
          ))}
        </div>
      </div>

      {/* Lista / Grid de piezas */}
      {loading ? (
        <div className="py-10 flex items-center justify-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
          <Loader2 size={15} className="animate-spin" color="var(--brand)" />
          <span>Cargando calendario de contenido...</span>
        </div>
      ) : posts.length === 0 ? (
        <div className="rq-card p-8 text-center space-y-2">
          <p className="text-xs m-0" style={{ color: 'var(--text-secondary)' }}>
            No hay publicaciones en este filtro. Haz clic en <strong>Generar semana (7 días)</strong> para crear piezas automáticas desde tus rutas reales.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {posts.map((post) => {
            const km = KIND_META[post.kind] || KIND_META.post;
            const sm = STATUS_META[post.status] || STATUS_META.scheduled;
            const KindIcon = km.icon;
            const slidesCount = Math.max(1, post.slides?.length || 1);
            const activeSlide = slidePreviewIdx[post._id] || 0;
            const previewUrl = `${marketingAPI.getSlideUrl(post._id, activeSlide)}?v=${new Date(post.updatedAt || Date.now()).getTime()}`;

            return (
              <div key={post._id} className="rq-card overflow-hidden flex flex-col justify-between">
                <div>
                  {/* Vista previa JPEG renderizada por Sharp */}
                  <div className="relative" style={{ background: '#0F1217', aspectRatio: post.kind === 'story' || post.kind === 'reel' ? '9 / 11' : '4 / 5' }}>
                    <img
                      src={previewUrl}
                      alt={post.title}
                      className="w-full h-full object-cover block"
                      loading="lazy"
                    />
                    <div className="absolute top-2 left-2 flex items-center gap-1.5">
                      <span
                        className="font-mono text-[10px] font-bold px-2 py-0.5 rounded inline-flex items-center gap-1"
                        style={{ background: 'rgba(20, 23, 28, 0.88)', color: km.color, border: '1px solid rgba(255,255,255,0.12)' }}
                      >
                        <KindIcon size={10} />
                        {km.label}
                      </span>
                      <span
                        className="font-mono text-[10px] font-bold px-2 py-0.5 rounded"
                        style={{ background: 'rgba(20, 23, 28, 0.88)', color: sm.color, border: '1px solid rgba(255,255,255,0.12)' }}
                      >
                        {sm.label}
                      </span>
                    </div>

                    {slidesCount > 1 && (
                      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1 px-2 py-1 rounded-full" style={{ background: 'rgba(20, 23, 28, 0.86)' }}>
                        {Array.from({ length: slidesCount }).map((_, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setSlidePreviewIdx((prev) => ({ ...prev, [post._id]: idx }))}
                            className="cursor-pointer border-none px-1.5 py-0.5 rounded font-mono text-[10px] font-bold"
                            style={{
                              background: activeSlide === idx ? 'var(--brand)' : 'transparent',
                              color: activeSlide === idx ? 'var(--brand-ink)' : '#CBD5E1',
                            }}
                          >
                            {idx + 1}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Metadata & Caption */}
                  <div className="p-3 space-y-2">
                    <div className="font-display text-[13px] font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                      {post.title}
                    </div>

                    <div className="flex items-center gap-1.5 text-[10.5px] font-mono" style={{ color: 'var(--text-muted)' }}>
                      <Clock size={11} />
                      <span>
                        {new Date(post.scheduledFor).toLocaleString('es-CO', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      {post.publishedVia && <span>· vía {post.publishedVia}</span>}
                    </div>

                    <p className="text-[11px] leading-relaxed m-0 line-clamp-3 whitespace-pre-line" style={{ color: 'var(--text-secondary)' }}>
                      {post.caption}
                    </p>

                    {post.kind === 'reel' && post.videoScript?.hook && (
                      <div className="p-2 rounded-lg text-[10.5px] space-y-1" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}>
                        <div className="font-mono font-bold uppercase text-[9.5px]" style={{ color: 'var(--brand)' }}>
                          Guion natural ({post.videoScript.durationSec || 15}s)
                        </div>
                        <div style={{ color: 'var(--text-primary)' }}>{post.videoScript.hook}</div>
                        {post.mediaUrl ? (
                          <div className="font-mono text-[10px] truncate" style={{ color: 'var(--mangle)' }}>
                            MP4 personalizado listo: {post.mediaUrl}
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="font-mono text-[10px]" style={{ color: 'var(--mangle)' }}>
                              MP4 automático listo (720×1280 · 12s)
                            </span>
                            <a
                              href={marketingAPI.getVideoUrl(post._id)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-mono text-[10px] font-bold underline"
                              style={{ color: 'var(--brand)' }}
                            >
                              Ver / descargar MP4
                            </a>
                          </div>
                        )}
                      </div>
                    )}

                    {post.lastError && (
                      <div className="text-[10.5px] flex items-center gap-1" style={{ color: 'var(--carnaval)' }}>
                        <AlertTriangle size={11} />
                        <span className="truncate">{post.lastError}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Acciones */}
                <div className="px-3 pb-3 pt-2 flex items-center justify-between gap-1.5" style={{ borderTop: '1px solid var(--border-color)' }}>
                  <div className="flex items-center gap-1">
                    <a
                      href={previewUrl}
                      download={`rutaquilla-${post.kind}-${activeSlide + 1}.jpg`}
                      className="rq-icon-btn"
                      style={{ width: 28, height: 28 }}
                      title="Descargar imagen JPEG"
                    >
                      <Download size={12} />
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingPost({
                          ...post,
                          scheduledFor: new Date(post.scheduledFor).toISOString().slice(0, 16),
                        })
                      }
                      className="rq-icon-btn"
                      style={{ width: 28, height: 28 }}
                      title="Editar caption / video / horario"
                    >
                      <Edit3 size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeletePost(post._id)}
                      className="rq-icon-btn"
                      style={{ width: 28, height: 28, color: 'var(--carnaval)' }}
                      title="Eliminar"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>

                  {post.status !== 'published' ? (
                    <button
                      type="button"
                      disabled={publishingId === post._id}
                      onClick={() => handlePublishNow(post._id)}
                      className="rq-chip active"
                      style={{ padding: '4px 10px', fontSize: 10.5 }}
                    >
                      {publishingId === post._id ? <Loader2 size={11} className="animate-spin" /> : <Send size={11} />}
                      <span>Publicar vía Zapier</span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold" style={{ color: 'var(--mangle)' }}>
                      <CheckCircle2 size={11} />
                      Publicado
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal edición rápida */}
      {editingPost && (
        <div
          className="fixed inset-0 z-[2300] flex items-center justify-center p-3"
          style={{ background: 'rgba(13, 16, 20, 0.72)', backdropFilter: 'blur(4px)' }}
        >
          <form onSubmit={handleSaveEdit} className="rq-card w-full max-w-[480px] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-display text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                Editar publicación
              </span>
              <button type="button" onClick={() => setEditingPost(null)} className="rq-icon-btn" style={{ width: 28, height: 28 }}>
                <X size={13} />
              </button>
            </div>

            <div>
              <label className="block text-[10px] font-bold mb-1" style={{ color: 'var(--text-muted)' }}>Título</label>
              <input
                type="text"
                required
                value={editingPost.title}
                onChange={(e) => setEditingPost((p) => ({ ...p, title: e.target.value }))}
                className="rq-input w-full px-2.5 py-1.5 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-bold mb-1" style={{ color: 'var(--text-muted)' }}>Estado</label>
                <select
                  value={editingPost.status}
                  onChange={(e) => setEditingPost((p) => ({ ...p, status: e.target.value }))}
                  className="rq-input w-full px-2.5 py-1.5 text-xs"
                >
                  <option value="scheduled">Programado</option>
                  <option value="draft">Borrador</option>
                  <option value="published">Publicado</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold mb-1" style={{ color: 'var(--text-muted)' }}>Programar para</label>
                <input
                  type="datetime-local"
                  value={editingPost.scheduledFor}
                  onChange={(e) => setEditingPost((p) => ({ ...p, scheduledFor: e.target.value }))}
                  className="rq-input w-full px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold mb-1" style={{ color: 'var(--text-muted)' }}>
                URL HTTPS de Video MP4 (para Reel)
              </label>
              <input
                type="url"
                placeholder="https://..."
                value={editingPost.mediaUrl || ''}
                onChange={(e) => setEditingPost((p) => ({ ...p, mediaUrl: e.target.value }))}
                className="rq-input w-full px-2.5 py-1.5 text-xs font-mono"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold mb-1" style={{ color: 'var(--text-muted)' }}>Caption</label>
              <textarea
                rows={4}
                maxLength={2200}
                value={editingPost.caption || ''}
                onChange={(e) => setEditingPost((p) => ({ ...p, caption: e.target.value }))}
                className="rq-input w-full px-2.5 py-1.5 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingPost(null)} className="rq-btn-ghost text-xs">
                Cancelar
              </button>
              <button type="submit" className="rq-btn-primary text-xs">
                <Save size={12} />
                <span>Guardar</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Configuración Zapier & Automatización */}
      {config && (
        <div className="rq-card p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <RefreshCw size={14} color="var(--caribe)" />
              <span className="font-display text-[13.5px] font-bold" style={{ color: 'var(--text-primary)' }}>
                Conexión Automática con Zapier
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfig((p) => ({ ...p, enabled: !p.enabled }))}
                className="rq-chip"
                style={{
                  padding: '4px 10px',
                  fontSize: 10.5,
                  background: config.enabled ? 'var(--mangle-soft)' : 'var(--bg-surface)',
                  color: config.enabled ? 'var(--mangle)' : 'var(--text-muted)',
                }}
              >
                {config.enabled ? 'Auto-publicación Activa' : 'Auto-publicación Pausada'}
              </button>
              <button
                type="button"
                disabled={savingConfig}
                onClick={() => handleSaveConfig(false)}
                className="rq-btn-primary text-xs"
                style={{ padding: '6px 12px' }}
              >
                {savingConfig ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
                <span>Guardar config</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div>
              <label className="block text-[10px] font-bold mb-1" style={{ color: 'var(--text-muted)' }}>
                Hora diaria (Colombia 0-23h)
              </label>
              <input
                type="number"
                min={0}
                max={23}
                value={config.publishHourColombia ?? 10}
                onChange={(e) => setConfig((p) => ({ ...p, publishHourColombia: Number(e.target.value) }))}
                className="rq-input w-full px-2.5 py-1.5 text-xs font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[10px] font-bold mb-1" style={{ color: 'var(--text-muted)' }}>
                URL pública del backend (Render) para servir imágenes JPEG a Instagram
              </label>
              <input
                type="url"
                value={config.publicBaseUrl || ''}
                onChange={(e) => setConfig((p) => ({ ...p, publicBaseUrl: e.target.value }))}
                placeholder="https://rutaquilla-api.onrender.com"
                className="rq-input w-full px-2.5 py-1.5 text-xs font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold mb-1" style={{ color: 'var(--text-muted)' }}>
              Zapier Catch Hook URL (opcional: si configuras un Zap con &quot;Webhooks by Zapier → Catch Hook&quot;, el servidor lo dispara automáticamente cada día)
            </label>
            <input
              type="url"
              value={config.zapierWebhookUrl || ''}
              onChange={(e) => setConfig((p) => ({ ...p, zapierWebhookUrl: e.target.value }))}
              placeholder="https://hooks.zapier.com/hooks/catch/..."
              className="rq-input w-full px-2.5 py-1.5 text-xs font-mono"
            />
          </div>

          {feedUrl && (
            <div className="p-2.5 rounded-lg space-y-1.5" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-bold" style={{ color: 'var(--text-primary)' }}>
                  Endpoint Pull para Zapier Schedule (GET)
                </span>
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={handleCopyFeed} className="rq-chip" style={{ padding: '3px 8px', fontSize: 10 }}>
                    {copiedUrl ? <Check size={10} /> : <Copy size={10} />}
                    <span>{copiedUrl ? 'Copiado' : 'Copiar'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveConfig(true)}
                    className="rq-chip"
                    style={{ padding: '3px 8px', fontSize: 10 }}
                    title="Generar una nueva clave secreta"
                  >
                    <KeyRound size={10} />
                    <span>Rotar clave</span>
                  </button>
                </div>
              </div>
              <div className="font-mono text-[10px] break-all" style={{ color: 'var(--text-muted)' }}>
                {feedUrl}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
