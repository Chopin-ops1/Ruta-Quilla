/**
 * ============================================
 * RutaQuilla - Programador Social (Instagram)
 * ============================================
 *
 * Revisa periódicamente los posts programados vencidos y los envía
 * al Webhook configurado de Zapier para su publicación automática en @ruta.quilla.
 */

const axios = require('axios');
const mongoose = require('mongoose');
const SocialPost = require('../models/SocialPostModel');
const { getSystemConfig } = require('../models/SystemConfigModel');

const CHECK_INTERVAL_MS = 15 * 60 * 1000; // cada 15 minutos
let schedulerTimer = null;
let runningCheck = false;

function buildPostPayload(post, cfg) {
  const baseUrl = String(cfg?.marketing?.publicBaseUrl || 'https://ruta-quilla2.onrender.com').replace(/\/+$/, '');
  const slidesCount = Array.isArray(post.slides) && post.slides.length > 0 ? post.slides.length : 1;
  const mediaUrls = [];
  for (let i = 0; i < slidesCount; i += 1) {
    mediaUrls.push(`${baseUrl}/api/marketing/media/${post._id}/${i}.jpg`);
  }

  const hasExternalVideo = /^https:\/\//i.test(String(post.mediaUrl || '').trim());
  const autoVideoUrl = post.kind === 'reel'
    ? (hasExternalVideo ? String(post.mediaUrl).trim() : `${baseUrl}/api/marketing/media/${post._id}/video.mp4`)
    : (hasExternalVideo ? String(post.mediaUrl).trim() : '');

  return {
    id: String(post._id),
    kind: post.kind,
    template: post.template,
    title: post.title,
    caption: post.caption,
    handle: cfg?.dailyReminder?.instagramHandle || '@ruta.quilla',
    primaryMediaUrl: post.kind === 'reel' ? autoVideoUrl : mediaUrls[0],
    mediaUrls,
    videoUrl: autoVideoUrl,
    scheduledFor: post.scheduledFor,
  };
}

function isAllowedZapierWebhookUrl(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname.toLowerCase() === 'hooks.zapier.com' &&
      parsed.pathname.startsWith('/hooks/')
    );
  } catch {
    return false;
  }
}

/**
 * Envía una publicación al Webhook de Zapier configurado.
 */
async function publishPostViaZapier(post, cfg) {
  const hookUrl = String(cfg?.marketing?.zapierWebhookUrl || '').trim();
  if (!isAllowedZapierWebhookUrl(hookUrl)) {
    throw new Error('No hay URL HTTPS oficial de Zapier Webhook (hooks.zapier.com) configurada');
  }

  const payload = buildPostPayload(post, cfg);
  await axios.post(hookUrl, payload, {
    timeout: 12000,
    maxRedirects: 0,
    headers: { 'Content-Type': 'application/json' },
  });

  post.status = 'published';
  post.publishedAt = new Date();
  post.publishedVia = 'zapier';
  post.lastError = '';
  await post.save();
  return payload;
}

/**
 * Busca el próximo post programado vencido y lo dispara si Zapier Webhook está configurado.
 */
async function checkAndPublishDuePosts() {
  if (runningCheck) return { checked: false };
  if (mongoose.connection.readyState !== 1) return { checked: false };

  runningCheck = true;
  try {
    const cfg = await getSystemConfig();
    if (!cfg?.marketing?.enabled || !isAllowedZapierWebhookUrl(cfg?.marketing?.zapierWebhookUrl)) {
      return { checked: true, published: 0 };
    }

    const now = new Date();
    const duePost = await SocialPost.findOne({
      status: 'scheduled',
      scheduledFor: { $lte: now },
    }).sort({ scheduledFor: 1 });

    if (!duePost) {
      return { checked: true, published: 0 };
    }

    try {
      await publishPostViaZapier(duePost, cfg);
      return { checked: true, published: 1, postId: String(duePost._id) };
    } catch (err) {
      duePost.status = 'failed';
      duePost.lastError = String(err.message || 'Error enviando a Zapier').slice(0, 280);
      await duePost.save();
      console.warn('⚠️ Error publicando post programado vía Zapier:', duePost.lastError);
      return { checked: true, published: 0, error: duePost.lastError };
    }
  } finally {
    runningCheck = false;
  }
}

function startSocialScheduler() {
  if (schedulerTimer) return;
  schedulerTimer = setInterval(() => {
    void checkAndPublishDuePosts();
  }, CHECK_INTERVAL_MS);
  if (typeof schedulerTimer.unref === 'function') {
    schedulerTimer.unref();
  }
}

module.exports = {
  buildPostPayload,
  publishPostViaZapier,
  checkAndPublishDuePosts,
  startSocialScheduler,
};
