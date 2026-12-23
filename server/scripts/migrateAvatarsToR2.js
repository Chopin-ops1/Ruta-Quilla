/**
 * ============================================
 * RutaQuilla - Migración de Avatares Base64 a Cloudflare R2
 * ============================================
 *
 * Script idempotente para migrar avatares `data:image/*` almacenados en MongoDB
 * Atlas hacia Cloudflare R2 y sincronizar las referencias públicas en:
 *   - User.avatar
 *   - ForumPost.authorAvatar
 *   - ForumPost.replies.$.authorAvatar
 *   - Notification.actorAvatar
 *
 * Uso (desde server/):
 *   Dry-run (por defecto, no modifica BD ni sube archivos):
 *     node scripts/migrateAvatarsToR2.js
 *     node scripts/migrateAvatarsToR2.js --dry-run
 *
 *   Aplicar migración real (requiere R2_* y MONGODB_URI configurados):
 *     node scripts/migrateAvatarsToR2.js --apply
 */

const path = require('path');
const crypto = require('crypto');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const User = require('../models/UserModel');
const ForumPost = require('../models/ForumPostModel');
const Notification = require('../models/NotificationModel');
const { isR2Configured, uploadObject } = require('../services/r2StorageService');

const DATA_IMAGE_REGEX = /^data:image\//i;
const DATA_IMAGE_PARSE_REGEX = /^data:(image\/(webp|jpeg|jpg|png));base64,([A-Za-z0-9+/=]+)$/i;

function parseArgs(argv) {
  const hasApply = argv.includes('--apply');
  const hasDryRun = argv.includes('--dry-run');
  return {
    apply: hasApply && !hasDryRun,
    dryRun: !hasApply || hasDryRun,
  };
}

function bytesToMB(bytes) {
  return (bytes / (1024 * 1024)).toFixed(2);
}

function extFromMime(rawSubtype) {
  const sub = String(rawSubtype || '').toLowerCase();
  if (sub === 'jpeg' || sub === 'jpg') return 'jpg';
  if (sub === 'png') return 'png';
  return 'webp';
}

function parseDataUrl(dataUrl) {
  const match = String(dataUrl || '').trim().match(DATA_IMAGE_PARSE_REGEX);
  if (!match) return null;
  const contentType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  const ext = extFromMime(match[2]);
  const buffer = Buffer.from(match[3], 'base64');
  if (!buffer.length) return null;
  return { contentType, ext, buffer };
}

async function computeAudit() {
  const users = await User.find({ avatar: DATA_IMAGE_REGEX })
    .select('_id name avatar')
    .lean();

  const posts = await ForumPost.find({ authorAvatar: DATA_IMAGE_REGEX })
    .select('_id authorId authorAvatar')
    .lean();

  const postsWithReplyAvatars = await ForumPost.find({ 'replies.authorAvatar': DATA_IMAGE_REGEX })
    .select('_id replies._id replies.authorId replies.authorAvatar')
    .lean();

  const notifications = await Notification.find({ actorAvatar: DATA_IMAGE_REGEX })
    .select('_id actorAvatar')
    .lean();

  let userBytes = 0;
  for (const u of users) userBytes += Buffer.byteLength(u.avatar || '', 'utf8');

  let postBytes = 0;
  for (const p of posts) postBytes += Buffer.byteLength(p.authorAvatar || '', 'utf8');

  let replyCount = 0;
  let replyBytes = 0;
  for (const p of postsWithReplyAvatars) {
    for (const r of p.replies || []) {
      if (DATA_IMAGE_REGEX.test(r.authorAvatar || '')) {
        replyCount += 1;
        replyBytes += Buffer.byteLength(r.authorAvatar || '', 'utf8');
      }
    }
  }

  let notifBytes = 0;
  for (const n of notifications) notifBytes += Buffer.byteLength(n.actorAvatar || '', 'utf8');

  const totalBytes = userBytes + postBytes + replyBytes + notifBytes;

  return {
    users,
    counts: {
      users: users.length,
      forumPosts: posts.length,
      forumReplies: replyCount,
      notifications: notifications.length,
    },
    bytes: {
      users: userBytes,
      forumPosts: postBytes,
      forumReplies: replyBytes,
      notifications: notifBytes,
      total: totalBytes,
    },
  };
}

async function run() {
  const { apply, dryRun } = parseArgs(process.argv.slice(2));
  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;

  if (!mongoUri) {
    console.error('❌ Falta MONGO_URI (o MONGODB_URI) en el entorno o en .env');
    process.exit(1);
  }

  if (apply && !isR2Configured()) {
    console.error('❌ Para usar --apply debes configurar R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME y R2_PUBLIC_URL.');
    process.exit(1);
  }

  console.log(`🔎 Modo: ${apply ? 'APPLY (migración real)' : 'DRY-RUN (solo lectura)'}`);

  await mongoose.connect(mongoUri);
  try {
    const audit = await computeAudit();

    console.log('\n📊 Inventario de avatares base64 (data:image/*):');
    console.log(`   - User.avatar:                  ${audit.counts.users} (${bytesToMB(audit.bytes.users)} MB)`);
    console.log(`   - ForumPost.authorAvatar:       ${audit.counts.forumPosts} (${bytesToMB(audit.bytes.forumPosts)} MB)`);
    console.log(`   - ForumPost.replies.$.avatar:   ${audit.counts.forumReplies} (${bytesToMB(audit.bytes.forumReplies)} MB)`);
    console.log(`   - Notification.actorAvatar:     ${audit.counts.notifications} (${bytesToMB(audit.bytes.notifications)} MB)`);
    console.log(`   - Total aproximado a liberar:   ${bytesToMB(audit.bytes.total)} MB\n`);

    if (dryRun) {
      console.log('ℹ️ Ejecuta con --apply para subir los avatares a Cloudflare R2 y actualizar MongoDB.');
      return;
    }

    const uploadedByKey = new Map();
    let migratedUsers = 0;
    let skippedUsers = 0;
    let updatedPosts = 0;
    let updatedReplies = 0;
    let updatedNotifications = 0;

    for (const user of audit.users) {
      const oldAvatar = user.avatar;
      const parsed = parseDataUrl(oldAvatar);
      if (!parsed) {
        skippedUsers += 1;
        console.warn(`⚠️ Usuario ${user._id}: data URL con formato no soportado, omitido.`);
        continue;
      }

      const hash12 = crypto.createHash('sha256').update(parsed.buffer).digest('hex').slice(0, 12);
      const r2Key = `avatars/${user._id}/${hash12}.${parsed.ext}`;

      let publicUrl = uploadedByKey.get(r2Key);
      if (!publicUrl) {
        const uploaded = await uploadObject({
          key: r2Key,
          body: parsed.buffer,
          contentType: parsed.contentType,
          cacheControl: 'public, max-age=31536000, immutable',
        });
        publicUrl = uploaded.url;
        uploadedByKey.set(r2Key, publicUrl);
      }

      await User.updateOne(
        { _id: user._id },
        { $set: { avatar: publicUrl } }
      );
      migratedUsers += 1;

      const postRes = await ForumPost.updateMany(
        { authorId: user._id, authorAvatar: DATA_IMAGE_REGEX },
        { $set: { authorAvatar: publicUrl } }
      );
      updatedPosts += postRes.modifiedCount || 0;

      const replyRes = await ForumPost.updateMany(
        { 'replies.authorId': user._id },
        { $set: { 'replies.$[elem].authorAvatar': publicUrl } },
        { arrayFilters: [{ 'elem.authorId': user._id, 'elem.authorAvatar': DATA_IMAGE_REGEX }] }
      );
      updatedReplies += replyRes.modifiedCount || 0;

      const notifRes = await Notification.updateMany(
        { actorAvatar: oldAvatar },
        { $set: { actorAvatar: publicUrl } }
      );
      updatedNotifications += notifRes.modifiedCount || 0;
    }

    console.log('✅ Migración finalizada:');
    console.log(`   - Usuarios migrados:            ${migratedUsers}`);
    console.log(`   - Usuarios omitidos:            ${skippedUsers}`);
    console.log(`   - Objetos únicos subidos a R2:  ${uploadedByKey.size}`);
    console.log(`   - ForumPost actualizados:       ${updatedPosts}`);
    console.log(`   - Posts con replies sync:       ${updatedReplies}`);
    console.log(`   - Notifications actualizadas:   ${updatedNotifications}`);
  } finally {
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error('❌ Error en migración de avatares a R2:', err);
  process.exit(1);
});
