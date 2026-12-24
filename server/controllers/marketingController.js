/**
 * ============================================
 * RutaQuilla - Controlador de Marketing IG
 * ============================================
 *
 * Administra la cola de publicaciones diarias, renderiza las piezas JPEG
 * con Sharp, genera planes semanales y expone endpoints para Zapier.
 */

const crypto = require('crypto');
const SocialPost = require('../models/SocialPostModel');
const { getSystemConfig, updateSystemConfig } = require('../models/SystemConfigModel');
const { logAdminAction } = require('../models/AdminLogModel');
const { renderSlideToJpeg, renderReelToMp4, generateWeeklyPlan } = require('../services/socialContentService');
const {
  buildKofiReleasePost,
  renderKofiReleaseBanner,
  renderKofiReleaseAnimation,
} = require('../services/kofiReleaseService');
const { buildPostPayload, publishPostViaZapier } = require('../services/socialScheduler');

function timingSafeCompare(a, b) {
  if (!a || !b || typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function ensureMarketingSecret(cfg) {
  if (cfg?.marketing?.zapierFeedSecret) return cfg;
  const updated = await updateSystemConfig(
    {
      marketing: {
        ...(cfg?.marketing || {}),
        rotateFeedSecret: true,
      },
    },
    'system'
  );
  return updated;
}

/**
 * GET /api/marketing/media/:id/:slideIdx.jpg
 * Público: devuelve el JPEG renderizado del slide para que Zapier/Meta lo descargue.
 */
async function getPostSlideMedia(req, res) {
  try {
    const rawSlide = String(req.params.slideIdx || '0').replace(/\.jpe?g$/i, '');
    const slideIdx = Math.max(0, Math.min(9, parseInt(rawSlide, 10) || 0));

    const post = await SocialPost.findById(req.params.id).lean();
    if (!post) {
      return res.status(404).send('Not found');
    }

    const jpegBuffer = await renderSlideToJpeg(post, slideIdx);
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Cache-Control', 'public, max-age=300');
    return res.status(200).send(jpegBuffer);
  } catch (error) {
    console.error('Error renderizando pieza social:', error);
    return res.status(500).send('Render error');
  }
}

/**
 * GET /api/marketing/media/:id/video.mp4
 * Público: genera/devuelve el MP4 vertical (720x1280) del Reel para Zapier / IG / FB.
 */
async function getPostReelVideo(req, res) {
  try {
    const post = await SocialPost.findById(req.params.id).lean();
    if (!post) {
      return res.status(404).send('Not found');
    }

    const mp4Buffer = await renderReelToMp4(post);
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Content-Length', mp4Buffer.length);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=600');
    return res.status(200).send(mp4Buffer);
  } catch (error) {
    console.error('Error renderizando Reel MP4:', error);
    return res.status(500).send('Video render error');
  }
}

/**
 * GET /api/marketing/zapier/next-due?key=...
 * Endpoint pull para Zapier Schedule / Webhooks by Zapier.
 */
async function getZapierNextDue(req, res) {
  try {
    const cfg = await getSystemConfig();
    const expected = cfg?.marketing?.zapierFeedSecret || '';
    const provided = String(req.query.key || req.headers['x-zapier-key'] || '').trim();

    if (!expected || !timingSafeCompare(provided, expected)) {
      void logAdminAction({
        req,
        action: 'ZAPIER_FEED_AUTH_FAILED',
        category: 'security',
        summary: 'Intento fallido de acceso a endpoint Zapier (next-due) con clave inválida',
        adminEmailOverride: 'zapier-feed',
      }).catch(() => {});
      return res.status(401).json({ success: false, message: 'Clave de feed Zapier inválida' });
    }

    if (!cfg?.marketing?.enabled) {
      return res.json({ success: true, hasDue: false, post: null });
    }

    const now = new Date();
    const duePost = await SocialPost.findOne({
      status: 'scheduled',
      scheduledFor: { $lte: now },
    })
      .sort({ scheduledFor: 1 })
      .lean();

    if (!duePost) {
      return res.json({ success: true, hasDue: false, post: null });
    }

    const payload = buildPostPayload(duePost, cfg);
    return res.json({ success: true, hasDue: true, post: payload });
  } catch (error) {
    console.error('Error en zapier/next-due:', error);
    return res.status(500).json({ success: false, message: 'Error consultando cola Zapier' });
  }
}

/**
 * POST /api/marketing/zapier/mark-published?key=...
 */
async function markZapierPublished(req, res) {
  try {
    const cfg = await getSystemConfig();
    const expected = cfg?.marketing?.zapierFeedSecret || '';
    const provided = String(req.query.key || req.headers['x-zapier-key'] || '').trim();

    if (!expected || !timingSafeCompare(provided, expected)) {
      void logAdminAction({
        req,
        action: 'ZAPIER_FEED_AUTH_FAILED',
        category: 'security',
        summary: 'Intento fallido de acceso a endpoint Zapier (mark-published) con clave inválida',
        adminEmailOverride: 'zapier-feed',
      }).catch(() => {});
      return res.status(401).json({ success: false, message: 'Clave de feed Zapier inválida' });
    }

    const { postId, externalPostId = '' } = req.body || {};
    if (!postId || !/^[a-f0-9]{24}$/i.test(String(postId))) {
      return res.status(400).json({ success: false, message: 'postId inválido' });
    }

    const post = await SocialPost.findByIdAndUpdate(
      postId,
      {
        $set: {
          status: 'published',
          publishedAt: new Date(),
          publishedVia: 'zapier',
          externalPostId: String(externalPostId || '').trim().slice(0, 120),
          lastError: '',
        },
      },
      { new: true }
    );

    if (!post) {
      return res.status(404).json({ success: false, message: 'Publicación no encontrada' });
    }

    return res.json({ success: true, data: post });
  } catch (error) {
    console.error('Error en markZapierPublished:', error);
    return res.status(500).json({ success: false, message: 'Error actualizando estado' });
  }
}

/**
 * GET /api/marketing/posts (Admin)
 */
async function listMarketingPosts(req, res) {
  try {
    let cfg = await getSystemConfig();
    cfg = await ensureMarketingSecret(cfg);

    const { status = 'all', kind = 'all' } = req.query;
    const filter = {};
    if (['draft', 'scheduled', 'published', 'failed'].includes(status)) filter.status = status;
    if (['post', 'carousel', 'story', 'reel'].includes(kind)) filter.kind = kind;

    const [posts, counts] = await Promise.all([
      SocialPost.find(filter).sort({ scheduledFor: 1, createdAt: -1 }).limit(80).lean(),
      Promise.all([
        SocialPost.countDocuments({ status: 'scheduled' }),
        SocialPost.countDocuments({ status: 'draft' }),
        SocialPost.countDocuments({ status: 'published' }),
        SocialPost.countDocuments({ status: 'failed' }),
      ]),
    ]);

    return res.json({
      success: true,
      data: {
        posts,
        stats: {
          scheduled: counts[0],
          draft: counts[1],
          published: counts[2],
          failed: counts[3],
        },
        config: cfg.marketing,
      },
    });
  } catch (error) {
    console.error('Error listando posts de marketing:', error);
    return res.status(500).json({ success: false, message: 'Error cargando estudio de marketing' });
  }
}

/**
 * POST /api/marketing/generate-week (Admin)
 */
async function generateWeekPosts(req, res) {
  try {
    const cfg = await getSystemConfig();
    const days = Math.max(1, Math.min(14, parseInt(req.body?.days, 10) || 7));
    const hourColombia = cfg?.marketing?.publishHourColombia ?? 10;

    // Iniciar desde mañana si ya hay algo hoy o desde hoy
    const startDate = new Date();
    const created = await generateWeeklyPlan({ startDate, days, hourColombia });

    await logAdminAction({
      req,
      action: 'MARKETING_GENERATE_WEEK',
      category: 'system',
      summary: `Generados ${created.length} contenidos de campaña para Instagram (@ruta.quilla)`,
    });

    return res.status(201).json({
      success: true,
      message: `Se generaron ${created.length} piezas variadas (Posts, Carruseles, Historias y guion Reel)`,
      data: created,
    });
  } catch (error) {
    console.error('Error generando semana social:', error);
    return res.status(500).json({ success: false, message: 'Error al generar el plan semanal' });
  }
}

/**
 * POST /api/marketing/posts (Admin)
 */
async function createMarketingPost(req, res) {
  try {
    const { kind = 'post', title, caption, scheduledFor, mediaUrl = '', status, slides, videoScript } = req.body || {};
    const safeKind = ['post', 'carousel', 'story', 'reel'].includes(kind) ? kind : 'post';
    const cleanTitle = typeof title === 'string' ? title.trim().slice(0, 140) : '';
    if (cleanTitle.length < 3) {
      return res.status(400).json({ success: false, message: 'Ingresa un título de al menos 3 caracteres' });
    }

    const cleanMedia = /^https:\/\//i.test(String(mediaUrl || '').trim()) ? String(mediaUrl).trim().slice(0, 500) : '';
    const cleanCaption = typeof caption === 'string' ? caption.trim().slice(0, 2200) : '';
    const schedDate = scheduledFor ? new Date(scheduledFor) : new Date(Date.now() + 3600 * 1000);
    const validStatus = ['draft', 'scheduled'].includes(status)
      ? status
      : (safeKind === 'reel' && !cleanMedia ? 'draft' : 'scheduled');

    const defaultSlide = [
      {
        badge: safeKind === 'story' ? 'HISTORIA RUTAQUILLA' : safeKind === 'reel' ? 'REEL RUTAQUILLA' : 'RUTAQUILLA',
        headline: cleanTitle,
        subheadline: cleanCaption.split('\n')[0]?.slice(0, 140) || 'Muévete fácil por Barranquilla',
        accentColor: '#FFC21A',
        highlights: [
          'Encuentra qué bus te sirve de A a B',
          'Tarifa actualizada automáticamente cada día',
          'Gratis en rutaquilla.me',
        ],
        cta: 'rutaquilla.me · @ruta.quilla',
      },
    ];

    const post = await SocialPost.create({
      kind: safeKind,
      template: safeKind === 'reel' ? 'custom_video' : 'app_promo',
      status: validStatus,
      scheduledFor: Number.isNaN(schedDate.getTime()) ? new Date() : schedDate,
      title: cleanTitle,
      caption: cleanCaption,
      mediaUrl: cleanMedia,
      slides: Array.isArray(slides) && slides.length > 0 ? slides.slice(0, 6) : defaultSlide,
      videoScript: videoScript && typeof videoScript === 'object' ? videoScript : undefined,
    });

    return res.status(201).json({ success: true, data: post, message: 'Pieza creada en la cola' });
  } catch (error) {
    console.error('Error creando post social:', error);
    return res.status(500).json({ success: false, message: 'No se pudo crear la publicación' });
  }
}

/**
 * PATCH /api/marketing/posts/:id (Admin)
 */
async function updateMarketingPost(req, res) {
  try {
    const post = await SocialPost.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Publicación no encontrada' });
    }

    const { title, caption, scheduledFor, mediaUrl, status } = req.body || {};
    if (typeof title === 'string' && title.trim().length >= 3) post.title = title.trim().slice(0, 140);
    if (typeof caption === 'string') post.caption = caption.trim().slice(0, 2200);
    if (scheduledFor) {
      const d = new Date(scheduledFor);
      if (!Number.isNaN(d.getTime())) post.scheduledFor = d;
    }
    if (mediaUrl !== undefined) {
      const raw = String(mediaUrl || '').trim();
      post.mediaUrl = /^https:\/\//i.test(raw) ? raw.slice(0, 500) : '';
    }
    if (typeof status === 'string' && ['draft', 'scheduled', 'published'].includes(status)) {
      post.status = status;
      if (status === 'published' && !post.publishedAt) {
        post.publishedAt = new Date();
        post.publishedVia = post.publishedVia || 'manual';
      }
    }

    await post.save();
    return res.json({ success: true, data: post, message: 'Publicación actualizada' });
  } catch (error) {
    console.error('Error actualizando post social:', error);
    return res.status(500).json({ success: false, message: 'No se pudo actualizar' });
  }
}

/**
 * DELETE /api/marketing/posts/:id (Admin)
 */
async function deleteMarketingPost(req, res) {
  try {
    const deleted = await SocialPost.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Publicación no encontrada' });
    }
    return res.json({ success: true, message: 'Publicación eliminada de la cola' });
  } catch (error) {
    console.error('Error eliminando post social:', error);
    return res.status(500).json({ success: false, message: 'No se pudo eliminar' });
  }
}

/**
 * POST /api/marketing/posts/:id/publish-now (Admin)
 */
async function publishMarketingPostNow(req, res) {
  try {
    const post = await SocialPost.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Publicación no encontrada' });
    }

    const cfg = await getSystemConfig();
    const payload = await publishPostViaZapier(post, cfg);

    await logAdminAction({
      req,
      action: 'MARKETING_PUBLISH_NOW',
      category: 'system',
      targetType: 'SocialPost',
      targetId: post._id,
      summary: `Publicación enviada a Zapier: ${post.title}`,
    });

    return res.json({
      success: true,
      message: 'Enviado al Webhook de Zapier para publicación inmediata en @ruta.quilla',
      data: { post, payload },
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message || 'No se pudo enviar a Zapier',
    });
  }
}

/**
 * PUT /api/marketing/config (Admin)
 */
async function updateMarketingConfig(req, res) {
  try {
    const updated = await updateSystemConfig(
      { marketing: req.body || {} },
      req.user?.email || ''
    );

    await logAdminAction({
      req,
      action: 'MARKETING_CONFIG_UPDATE',
      category: 'system',
      summary: `Configuración de campaña IG actualizada (auto=${updated.marketing.enabled ? 'on' : 'off'}, hora=${updated.marketing.publishHourColombia}:00 CO)`,
    });

    return res.json({
      success: true,
      message: 'Configuración de Marketing guardada',
      data: updated.marketing,
    });
  } catch (error) {
    console.error('Error guardando config marketing:', error);
    return res.status(500).json({ success: false, message: 'Error al guardar configuración' });
  }
}

/**
 * GET /api/marketing/kofi-release (Admin)
 * Kit completo del post de actualización de Ko-fi para la versión vigente.
 */
async function getKofiReleaseKit(req, res) {
  try {
    const cfg = await getSystemConfig();
    const post = buildKofiReleasePost(cfg.appRelease, cfg.donation);
    const vTag = encodeURIComponent(post.versionName);
    return res.json({
      success: true,
      data: {
        post,
        versionName: post.versionName,
        bannerPath: `/api/marketing/kofi-release/banner.png?v=${vTag}`,
        gifPath: `/api/marketing/kofi-release/animation.gif?v=${vTag}`,
        mp4Path: `/api/marketing/kofi-release/animation.mp4?v=${vTag}`,
      },
    });
  } catch (error) {
    console.error('Error generando kit Ko-fi:', error);
    return res.status(500).json({ success: false, message: 'Error al generar el kit de actualización para Ko-fi' });
  }
}

/**
 * GET /api/marketing/kofi-release/banner.png
 */
async function getKofiReleaseBanner(req, res) {
  try {
    const cfg = await getSystemConfig();
    const pngBuffer = await renderKofiReleaseBanner(cfg.appRelease);
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Cache-Control', 'public, max-age=300');
    return res.status(200).send(pngBuffer);
  } catch (error) {
    console.error('Error renderizando banner Ko-fi:', error);
    return res.status(500).send('Banner render error');
  }
}

/**
 * GET /api/marketing/kofi-release/animation.gif
 */
async function getKofiReleaseGif(req, res) {
  try {
    const cfg = await getSystemConfig();
    const gifBuffer = await renderKofiReleaseAnimation(cfg.appRelease, 'gif');
    res.setHeader('Content-Type', 'image/gif');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Cache-Control', 'public, max-age=600');
    return res.status(200).send(gifBuffer);
  } catch (error) {
    console.error('Error renderizando GIF Ko-fi:', error);
    return res.status(500).send('GIF render error');
  }
}

/**
 * GET /api/marketing/kofi-release/animation.mp4
 */
async function getKofiReleaseMp4(req, res) {
  try {
    const cfg = await getSystemConfig();
    const mp4Buffer = await renderKofiReleaseAnimation(cfg.appRelease, 'mp4');
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Content-Length', mp4Buffer.length);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=600');
    return res.status(200).send(mp4Buffer);
  } catch (error) {
    console.error('Error renderizando MP4 Ko-fi:', error);
    return res.status(500).send('MP4 render error');
  }
}

module.exports = {
  getPostSlideMedia,
  getPostReelVideo,
  getZapierNextDue,
  markZapierPublished,
  listMarketingPosts,
  generateWeekPosts,
  createMarketingPost,
  updateMarketingPost,
  deleteMarketingPost,
  publishMarketingPostNow,
  updateMarketingConfig,
  getKofiReleaseKit,
  getKofiReleaseBanner,
  getKofiReleaseGif,
  getKofiReleaseMp4,
};
