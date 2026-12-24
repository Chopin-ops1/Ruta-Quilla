/**
 * ============================================
 * RutaQuilla - Community Controller
 * ============================================
 *
 * Endpoints para el sistema comunitario Quilla XP:
 * - GET /api/community/leaderboard — Top 10 contribuidores (público)
 * - GET /api/community/me         — Perfil XP del usuario autenticado
 * - GET /api/community/levels     — Tabla de niveles y badges (pública)
 */

const User = require('../models/UserModel');
const ForumPost = require('../models/ForumPostModel');
const Notification = require('../models/NotificationModel');
const Route = require('../models/RouteModel');
const { isValidObjectId } = require('../middleware/security');

const FORUM_CATEGORIES = new Set(['desvio', 'pregunta', 'servicio', 'sugerencia', 'general']);

async function createSafeNotification(payload) {
  try {
    if (!payload?.userId) return;
    await Notification.create(payload);
  } catch (err) {
    console.warn('No se pudo guardar notificación:', err.message);
  }
}

async function broadcastForumPostNotification(post, actorUser) {
  try {
    const users = await User.find({
      isSuspended: { $ne: true },
      _id: { $ne: actorUser._id },
    })
      .select('_id')
      .lean();

    if (!users.length) return 0;

    const cleanSnippet = String(post.body || '').replace(/\s+/g, ' ').trim().slice(0, 180);
    const docs = users.map((u) => ({
      userId: u._id,
      type: 'system',
      title: String(post.title || 'Aviso de RutaQuilla').slice(0, 100),
      body: cleanSnippet,
      actorName: actorUser.name || 'RutaQuilla',
      actorAvatar: actorUser.avatar || '',
      actorColor: actorUser.nameColor || '',
      linkType: 'forum_post',
      linkId: String(post._id),
      isRead: false,
    }));

    const CHUNK = 500;
    for (let i = 0; i < docs.length; i += CHUNK) {
      await Notification.insertMany(docs.slice(i, i + CHUNK), { ordered: false });
    }
    return docs.length;
  } catch (err) {
    console.warn('Error en broadcast de notificaciones:', err.message);
    return 0;
  }
}

function formatReply(r, viewerId) {
  const obj = typeof r?.toObject === 'function' ? r.toObject() : r;
  const upvotesArr = Array.isArray(obj.upvotes) ? obj.upvotes : [];
  return {
    ...obj,
    upvoteCount: typeof obj.upvoteCount === 'number' ? obj.upvoteCount : upvotesArr.length,
    hasUpvoted: viewerId ? upvotesArr.some((u) => String(u) === viewerId) : false,
    upvotes: undefined,
  };
}

function formatForumPost(post, viewerId, { includeReplies = false } = {}) {
  const obj = typeof post?.toObject === 'function' ? post.toObject() : post;
  const repliesArr = Array.isArray(obj.replies) ? obj.replies : [];
  return {
    ...obj,
    replyCount: repliesArr.length,
    hasUpvoted: viewerId ? (obj.upvotes || []).some((u) => String(u) === viewerId) : false,
    replies: includeReplies ? repliesArr.map((r) => formatReply(r, viewerId)) : undefined,
    upvotes: undefined,
  };
}

async function awardCommunityXP(userId, amount) {
  if (!userId || !amount || amount <= 0) return;
  try {
    const targetUser = await User.findById(userId);
    if (targetUser && typeof targetUser.awardXP === 'function') {
      await targetUser.awardXP(amount);
    }
  } catch (err) {
    console.warn('No se pudo otorgar XP comunitario:', err.message);
  }
}

/**
 * GET /api/community/leaderboard
 * Retorna el top 10 usuarios ordenados por XP.
 * Endpoint público — no requiere autenticación.
 *
 * Query params:
 *   ?limit=10  (máximo 25)
 *   ?period=week|month|all  (por ahora solo 'all' implementado)
 */
async function getLeaderboard(req, res) {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 10, 25);

    const users = await User.find({ contributions: { $gt: 0 }, isSuspended: { $ne: true } })
      .select('name avatar nameColor avatarFrame profileBanner profileFlair profileTitle xp level badges contributions')
      .sort({ xp: -1, contributions: -1 })
      .limit(limit)
      .lean();

    // Enriquecer con info del nivel actual
    const { XP_LEVELS } = User;

    const enriched = users.map((u, idx) => {
      const levelInfo = XP_LEVELS.find(l => l.level === (u.level || 1)) || XP_LEVELS[0];
      const nextLevel = XP_LEVELS.find(l => l.level === (u.level || 1) + 1);
      return {
        rank: idx + 1,
        _id: u._id,
        name: u.name,
        avatar: u.avatar || '',
        nameColor: u.nameColor || '',
        avatarFrame: u.avatarFrame || 'none',
        profileBanner: u.profileBanner || 'none',
        profileFlair: u.profileFlair || '',
        profileTitle: u.profileTitle || '',
        xp: u.xp || 0,
        level: u.level || 1,
        levelName: levelInfo.name,
        levelColor: levelInfo.color,
        xpToNext: nextLevel ? nextLevel.minXP - (u.xp || 0) : 0,
        badges: (u.badges || []).slice(0, 3), // Top 3 badges en el leaderboard
        contributions: u.contributions || 0,
      };
    });

    res.json({
      success: true,
      count: enriched.length,
      data: enriched,
    });
  } catch (error) {
    console.error('Error en leaderboard:', error);
    res.status(500).json({ success: false, message: 'Error al obtener el ranking' });
  }
}

/**
 * GET /api/community/me
 * Perfil XP completo del usuario autenticado.
 * Incluye: XP, nivel, badges, rango global, XP necesario para el siguiente nivel.
 */
async function getMyProfile(req, res) {
  try {
    const { XP_LEVELS, BADGE_DEFINITIONS } = User;

    const user = await User.findById(req.user._id)
      .select('name email avatar googleAvatar nameColor avatarFrame profileBanner profileFlair bio favoriteSector profileTitle xp level badges contributions role isPremium createdAt')
      .lean();

    if (!user) {
      return res.status(404).json({ success: false, message: 'Usuario no encontrado' });
    }

    // Calcular rango global del usuario
    const rank = await User.countDocuments({ xp: { $gt: user.xp || 0 } }) + 1;

    const currentLevelInfo = XP_LEVELS.find(l => l.level === (user.level || 1)) || XP_LEVELS[0];
    const nextLevelInfo = XP_LEVELS.find(l => l.level === (user.level || 1) + 1);

    // Enriquecer badges con la definición completa
    const badgesDetail = (user.badges || []).map(id => {
      const def = BADGE_DEFINITIONS.find(b => b.id === id);
      return def || { id, label: id, desc: '', xpBonus: 0 };
    });

    res.json({
      success: true,
      data: {
        _id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar || '',
        googleAvatar: user.googleAvatar || '',
        nameColor: user.nameColor || '',
        avatarFrame: user.avatarFrame || 'none',
        profileBanner: user.profileBanner || 'none',
        profileFlair: user.profileFlair || '',
        bio: user.bio || '',
        favoriteSector: user.favoriteSector || '',
        profileTitle: user.profileTitle || '',
        role: user.role,
        isPremium: user.isPremium,
        contributions: user.contributions || 0,
        xp: user.xp || 0,
        level: user.level || 1,
        levelName: currentLevelInfo.name,
        levelColor: currentLevelInfo.color,
        xpToNext: nextLevelInfo ? nextLevelInfo.minXP - (user.xp || 0) : 0,
        nextLevelName: nextLevelInfo ? nextLevelInfo.name : null,
        rank,
        badges: badgesDetail,
        memberSince: user.createdAt,
      },
    });
  } catch (error) {
    console.error('Error en perfil comunitario:', error);
    res.status(500).json({ success: false, message: 'Error al obtener el perfil' });
  }
}

/**
 * GET /api/community/levels
 * Devuelve la tabla pública de niveles y todas las insignias disponibles.
 * Útil para que el frontend muestre la progresión sin hardcodear.
 */
async function getLevelsInfo(req, res) {
  try {
    const { XP_LEVELS, BADGE_DEFINITIONS } = User;
    res.json({ success: true, data: { levels: XP_LEVELS, badges: BADGE_DEFINITIONS } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error al obtener info de niveles' });
  }
}

/**
 * GET /api/community/user/:id
 * Perfil público de cualquier usuario (solo info comunitaria).
 */
async function getPublicProfile(req, res) {
  try {
    const { XP_LEVELS, BADGE_DEFINITIONS } = User;

    const user = await User.findOne({ _id: req.params.id, isSuspended: { $ne: true } })
      .select('name avatar nameColor avatarFrame profileBanner profileFlair bio favoriteSector profileTitle xp level badges contributions createdAt')
      .lean();

    if (!user) {
      return res.status(404).json({ success: false, message: 'Usuario no encontrado' });
    }

    const [rank, recentPosts] = await Promise.all([
      User.countDocuments({ xp: { $gt: user.xp || 0 } }).then((c) => c + 1),
      ForumPost.find({ authorId: user._id, status: 'active' })
        .select('_id category title upvoteCount isResolved verifiedReplyId createdAt')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
    ]);
    const levelInfo = XP_LEVELS.find(l => l.level === (user.level || 1)) || XP_LEVELS[0];

    const badgesDetail = (user.badges || []).map(id => {
      const def = BADGE_DEFINITIONS.find(b => b.id === id);
      return def || { id, label: id, desc: '', xpBonus: 0 };
    });

    res.json({
      success: true,
      data: {
        _id: user._id,
        name: user.name,
        avatar: user.avatar || '',
        nameColor: user.nameColor || '',
        avatarFrame: user.avatarFrame || 'none',
        profileBanner: user.profileBanner || 'none',
        profileFlair: user.profileFlair || '',
        bio: user.bio || '',
        favoriteSector: user.favoriteSector || '',
        profileTitle: user.profileTitle || '',
        xp: user.xp || 0,
        level: user.level || 1,
        levelName: levelInfo.name,
        levelColor: levelInfo.color,
        contributions: user.contributions || 0,
        rank,
        badges: badgesDetail,
        recentPosts,
        memberSince: user.createdAt,
      },
    });
  } catch (error) {
    console.error('Error en perfil público:', error);
    res.status(500).json({ success: false, message: 'Error al obtener el perfil' });
  }
}

/**
 * GET /api/community/feed?limit=20
 * Feed de actividad reciente: reportes + capturas aprobadas.
 * Público.
 */
async function getActivityFeed(req, res) {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 20, 50);
    const feed = [];

    // Recent reports (active)
    const Report = require('../models/ReportModel');
    const reports = await Report.find({ expiresAt: { $gt: new Date() } })
      .select('type description locationName routeName userName confirmations createdAt')
      .sort({ createdAt: -1 })
      .limit(Math.ceil(limit / 2))
      .lean();

    for (const r of reports) {
      const typeLabels = {
        desvio: '🔀 Desvío', cancelada: '🚫 Cancelada', trafico: '🚗 Tráfico',
        peligro: '⚠️ Peligro', inundacion: '🌊 Inundación', accidente: '💥 Accidente', otro: '📌 Otro',
      };
      feed.push({
        feedType: 'report',
        icon: '📡',
        text: `${r.userName} reportó: ${typeLabels[r.type] || r.type}`,
        detail: r.description || r.locationName || '',
        confirmations: r.confirmations,
        createdAt: r.createdAt,
      });
    }

    // Recent approved captures
    const CapturedRoute = require('../models/CapturedRouteModel');
    const captures = await CapturedRoute.find({ status: 'approved' })
      .select('routeName company userName createdAt')
      .sort({ createdAt: -1 })
      .limit(Math.ceil(limit / 2))
      .lean();

    for (const c of captures) {
      feed.push({
        feedType: 'capture',
        icon: '🗺️',
        text: `${c.userName} capturó la ruta ${c.routeName}`,
        detail: c.company || '',
        createdAt: c.createdAt,
      });
    }

    // Sort by date descending and limit
    feed.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json({
      success: true,
      count: Math.min(feed.length, limit),
      data: feed.slice(0, limit),
    });
  } catch (error) {
    console.error('Error en feed:', error);
    res.status(500).json({ success: false, message: 'Error al obtener el feed' });
  }
}

/**
 * GET /api/community/forum
 * Lista publicaciones activas del foro con filtro por categoría, búsqueda y orden.
 */
async function listForumPosts(req, res) {
  try {
    const category = String(req.query.category || 'all').trim().toLowerCase();
    const search = String(req.query.q || '').trim().slice(0, 80);
    const sortMode = String(req.query.sort || 'recent').trim();
    const listFilter = String(req.query.filter || 'all').trim().toLowerCase();
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(30, Math.max(1, parseInt(req.query.limit, 10) || 15));

    const filter = { status: 'active' };
    if (category !== 'all' && FORUM_CATEGORIES.has(category)) {
      filter.category = category;
    }
    if (listFilter === 'mine' && req.user?._id) {
      filter.authorId = req.user._id;
    } else if (listFilter === 'unanswered') {
      filter['replies.0'] = { $exists: false };
    }
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [
        { title: regex },
        { body: regex },
        { 'routeRef.nombre': regex },
        { 'routeRef.codigo': regex },
        { authorName: regex },
      ];
    }

    const sortSpec =
      sortMode === 'popular'
        ? { isPinned: -1, upvoteCount: -1, createdAt: -1 }
        : { isPinned: -1, createdAt: -1 };

    const [posts, total] = await Promise.all([
      ForumPost.find(filter)
        .sort(sortSpec)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      ForumPost.countDocuments(filter),
    ]);

    const viewerId = req.user?._id ? String(req.user._id) : null;
    const formatted = posts.map((p) => formatForumPost(p, viewerId));

    res.json({
      success: true,
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      data: formatted,
    });
  } catch (error) {
    console.error('Error listando foro:', error);
    res.status(500).json({ success: false, message: 'Error al cargar publicaciones del foro' });
  }
}

/**
 * GET /api/community/forum/:id
 * Obtiene un hilo completo del foro con sus respuestas.
 */
async function getForumPost(req, res) {
  try {
    const post = await ForumPost.findOne({ _id: req.params.id, status: 'active' }).lean();
    if (!post) {
      return res.status(404).json({ success: false, message: 'Publicación no encontrada' });
    }
    const viewerId = req.user?._id ? String(req.user._id) : null;
    res.json({
      success: true,
      data: formatForumPost(post, viewerId, { includeReplies: true }),
    });
  } catch (error) {
    console.error('Error obteniendo hilo del foro:', error);
    res.status(500).json({ success: false, message: 'Error al cargar la publicación' });
  }
}

/**
 * POST /api/community/forum
 * Crea un nuevo hilo en el foro (+10 XP).
 */
async function createForumPost(req, res) {
  try {
    const { category = 'general', title, body, routeId } = req.body || {};
    const cleanCat = FORUM_CATEGORIES.has(String(category).trim()) ? String(category).trim() : 'general';
    const cleanTitle = typeof title === 'string' ? title.trim() : '';
    const cleanBody = typeof body === 'string' ? body.trim() : '';

    if (cleanTitle.length < 4 || cleanTitle.length > 120) {
      return res.status(400).json({
        success: false,
        message: 'El título debe tener entre 4 y 120 caracteres',
      });
    }
    if (cleanBody.length < 8 || cleanBody.length > 1500) {
      return res.status(400).json({
        success: false,
        message: 'El mensaje debe tener entre 8 y 1500 caracteres',
      });
    }

    let routeRef = { routeId: null, codigo: '', nombre: '', operador: '', color: '' };
    if (routeId && isValidObjectId(routeId)) {
      const routeDoc = await Route.findById(routeId).select('codigo nombre operador color').lean();
      if (routeDoc) {
        routeRef = {
          routeId: routeDoc._id,
          codigo: routeDoc.codigo || '',
          nombre: routeDoc.nombre || '',
          operador: routeDoc.operador || '',
          color: routeDoc.color || '',
        };
      }
    }

    const post = await ForumPost.create({
      authorId: req.user._id,
      authorName: req.user.name,
      authorAvatar: req.user.avatar || '',
      authorNameColor: req.user.nameColor || '',
      authorAvatarFrame: req.user.avatarFrame || 'none',
      authorTitle: req.user.profileTitle || '',
      authorFlair: req.user.profileFlair || '',
      authorRole: req.user.role || 'free',
      authorLevel: req.user.level || 1,
      category: cleanCat,
      title: cleanTitle,
      body: cleanBody,
      routeRef,
    });

    await awardCommunityXP(req.user._id, 10);

    let notifiedCount = 0;
    if (req.user.role === 'admin' && req.body?.notifyAll === true) {
      notifiedCount = await broadcastForumPostNotification(post, req.user);
    }

    res.status(201).json({
      success: true,
      message: notifiedCount > 0
        ? `Publicación creada y notificada a ${notifiedCount} usuarios (+10 XP)`
        : 'Publicación creada (+10 XP)',
      notifiedCount,
      data: formatForumPost(post, String(req.user._id)),
    });
  } catch (error) {
    console.error('Error creando publicación:', error);
    res.status(500).json({ success: false, message: 'No se pudo publicar en el foro' });
  }
}

/**
 * POST /api/community/forum/:id/reply
 * Agrega una respuesta a un hilo (+5 XP).
 */
async function replyForumPost(req, res) {
  try {
    const cleanBody = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
    const rawParentReplyId = req.body?.parentReplyId;
    if (cleanBody.length < 2 || cleanBody.length > 800) {
      return res.status(400).json({
        success: false,
        message: 'La respuesta debe tener entre 2 y 800 caracteres',
      });
    }

    const post = await ForumPost.findOne({ _id: req.params.id, status: 'active' });
    if (!post) {
      return res.status(404).json({ success: false, message: 'Publicación no encontrada' });
    }

    let resolvedParentId = null;
    let replyToAuthorName = '';
    let parentAuthorId = null;
    if (rawParentReplyId && isValidObjectId(rawParentReplyId)) {
      const targetReply = post.replies.id(rawParentReplyId);
      if (targetReply) {
        resolvedParentId = targetReply.parentReplyId || targetReply._id;
        replyToAuthorName = targetReply.authorName || '';
        parentAuthorId = targetReply.authorId;
      }
    }

    post.replies.push({
      authorId: req.user._id,
      authorName: req.user.name,
      authorAvatar: req.user.avatar || '',
      authorNameColor: req.user.nameColor || '',
      authorAvatarFrame: req.user.avatarFrame || 'none',
      authorFlair: req.user.profileFlair || '',
      authorRole: req.user.role || 'free',
      authorLevel: req.user.level || 1,
      parentReplyId: resolvedParentId,
      replyToAuthorName,
      body: cleanBody,
    });
    await post.save();
    await awardCommunityXP(req.user._id, 5);

    const viewerId = String(req.user._id);
    const snippet = cleanBody.slice(0, 120);
    if (parentAuthorId && String(parentAuthorId) !== viewerId) {
      await createSafeNotification({
        userId: parentAuthorId,
        type: 'reply_mention',
        title: `${req.user.name} respondió tu comentario`,
        body: snippet,
        actorName: req.user.name,
        actorAvatar: req.user.avatar || '',
        actorColor: req.user.nameColor || '',
        linkType: 'forum_post',
        linkId: String(post._id),
      });
    }
    if (String(post.authorId) !== viewerId && String(post.authorId) !== String(parentAuthorId || '')) {
      await createSafeNotification({
        userId: post.authorId,
        type: 'forum_reply',
        title: `${req.user.name} comentó en "${post.title.slice(0, 46)}"`,
        body: snippet,
        actorName: req.user.name,
        actorAvatar: req.user.avatar || '',
        actorColor: req.user.nameColor || '',
        linkType: 'forum_post',
        linkId: String(post._id),
      });
    }

    res.status(201).json({
      success: true,
      message: 'Respuesta publicada (+5 XP)',
      data: formatForumPost(post, viewerId, { includeReplies: true }),
    });
  } catch (error) {
    console.error('Error respondiendo hilo:', error);
    res.status(500).json({ success: false, message: 'No se pudo enviar tu respuesta' });
  }
}

/**
 * POST /api/community/forum/:id/upvote
 * Alterna voto útil de forma atómica. Si otro usuario vota positivamente por primera vez, el autor gana +2 XP.
 */
async function toggleForumUpvote(req, res) {
  try {
    const postId = req.params.id;
    const viewerObjId = req.user._id;

    let post = await ForumPost.findOneAndUpdate(
      { _id: postId, status: 'active', upvotes: viewerObjId },
      { $pull: { upvotes: viewerObjId } },
      { new: true }
    );
    let hasUpvoted = false;

    if (!post) {
      post = await ForumPost.findOneAndUpdate(
        { _id: postId, status: 'active', upvotes: { $ne: viewerObjId } },
        { $addToSet: { upvotes: viewerObjId } },
        { new: true }
      );
      if (!post) {
        return res.status(404).json({ success: false, message: 'Publicación no encontrada' });
      }
      hasUpvoted = true;

      const rewardedPost = await ForumPost.findOneAndUpdate(
        { _id: postId, status: 'active', authorId: { $ne: viewerObjId }, rewardedUpvoters: { $ne: viewerObjId } },
        { $addToSet: { rewardedUpvoters: viewerObjId } },
        { new: false }
      );
      if (rewardedPost) {
        await awardCommunityXP(rewardedPost.authorId, 2);
        await createSafeNotification({
          userId: rewardedPost.authorId,
          type: 'forum_upvote',
          title: `A ${req.user.name} le pareció útil tu aporte`,
          body: String(rewardedPost.title || '').slice(0, 120),
          actorName: req.user.name,
          actorAvatar: req.user.avatar || '',
          actorColor: req.user.nameColor || '',
          linkType: 'forum_post',
          linkId: String(rewardedPost._id),
        });
      }
    }

    const upvoteCount = Array.isArray(post.upvotes) ? post.upvotes.length : 0;
    if (post.upvoteCount !== upvoteCount) {
      await ForumPost.updateOne({ _id: post._id }, { $set: { upvoteCount } });
    }

    res.json({
      success: true,
      data: {
        id: post._id,
        upvoteCount,
        hasUpvoted,
      },
    });
  } catch (error) {
    console.error('Error en voto útil:', error);
    res.status(500).json({ success: false, message: 'Error al registrar voto' });
  }
}

/**
 * PATCH /api/community/forum/:id/resolve
 * Marca/desmarca un hilo como resuelto (autor o admin).
 */
async function toggleForumResolved(req, res) {
  try {
    const post = await ForumPost.findOne({ _id: req.params.id, status: 'active' });
    if (!post) {
      return res.status(404).json({ success: false, message: 'Publicación no encontrada' });
    }
    if (String(post.authorId) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Solo el autor o un administrador puede hacer esto' });
    }
    post.isResolved = !post.isResolved;
    await post.save();
    res.json({ success: true, data: { id: post._id, isResolved: post.isResolved } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'No se pudo actualizar estado' });
  }
}

/**
 * PATCH /api/community/forum/:id/pin
 * Fija o desfija una publicación en el foro (solo admin).
 */
async function toggleForumPinned(req, res) {
  try {
    const post = await ForumPost.findOne({ _id: req.params.id, status: 'active' });
    if (!post) {
      return res.status(404).json({ success: false, message: 'Publicación no encontrada' });
    }
    post.isPinned = !post.isPinned;
    await post.save();
    res.json({ success: true, data: { id: post._id, isPinned: post.isPinned } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'No se pudo fijar la publicación' });
  }
}

/**
 * DELETE /api/community/forum/:id
 * Oculta/elimina una publicación (autor o admin).
 */
async function deleteForumPost(req, res) {
  try {
    const post = await ForumPost.findOne({ _id: req.params.id, status: 'active' });
    if (!post) {
      return res.status(404).json({ success: false, message: 'Publicación no encontrada' });
    }
    if (String(post.authorId) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'No tienes permiso para eliminar esta publicación' });
    }
    post.status = 'hidden';
    await post.save();
    res.json({ success: true, message: 'Publicación eliminada' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'No se pudo eliminar la publicación' });
  }
}

/**
 * DELETE /api/community/forum/:id/reply/:replyId
 * Elimina una respuesta del hilo (autor de la respuesta o admin).
 */
async function deleteForumReply(req, res) {
  try {
    if (!isValidObjectId(req.params.replyId)) {
      return res.status(400).json({ success: false, message: 'ID de respuesta inválido', code: 'INVALID_ID' });
    }
    const post = await ForumPost.findOne({ _id: req.params.id, status: 'active' });
    if (!post) {
      return res.status(404).json({ success: false, message: 'Publicación no encontrada' });
    }
    const reply = post.replies.id(req.params.replyId);
    if (!reply) {
      return res.status(404).json({ success: false, message: 'Respuesta no encontrada' });
    }
    if (String(reply.authorId) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'No tienes permiso para eliminar esta respuesta' });
    }
    reply.deleteOne();
    await post.save();
    res.json({ success: true, message: 'Respuesta eliminada', data: { replyCount: post.replies.length } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'No se pudo eliminar la respuesta' });
  }
}

/**
 * POST /api/community/forum/:id/reply/:replyId/upvote
 * Votar útil una respuesta individual dentro de un hilo (atómico).
 */
async function toggleReplyUpvote(req, res) {
  try {
    if (!isValidObjectId(req.params.replyId)) {
      return res.status(400).json({ success: false, message: 'ID de respuesta inválido', code: 'INVALID_ID' });
    }
    const postId = req.params.id;
    const replyId = req.params.replyId;
    const viewerObjId = req.user._id;

    let post = await ForumPost.findOneAndUpdate(
      { _id: postId, status: 'active', replies: { $elemMatch: { _id: replyId, upvotes: viewerObjId } } },
      { $pull: { 'replies.$.upvotes': viewerObjId } },
      { new: true }
    );
    let hasUpvoted = false;

    if (!post) {
      post = await ForumPost.findOneAndUpdate(
        { _id: postId, status: 'active', replies: { $elemMatch: { _id: replyId, upvotes: { $ne: viewerObjId } } } },
        { $addToSet: { 'replies.$.upvotes': viewerObjId } },
        { new: true }
      );
      if (!post) {
        return res.status(404).json({ success: false, message: 'Publicación o respuesta no encontrada' });
      }
      hasUpvoted = true;
    }

    const reply = post.replies.id(replyId);
    const upvoteCount = Array.isArray(reply?.upvotes) ? reply.upvotes.length : 0;
    if (reply && reply.upvoteCount !== upvoteCount) {
      await ForumPost.updateOne(
        { _id: post._id, 'replies._id': reply._id },
        { $set: { 'replies.$.upvoteCount': upvoteCount } }
      );
    }

    res.json({
      success: true,
      data: {
        replyId: reply ? reply._id : replyId,
        upvoteCount,
        hasUpvoted,
      },
    });
  } catch (error) {
    console.error('Error votando respuesta:', error);
    res.status(500).json({ success: false, message: 'Error al registrar voto en la respuesta' });
  }
}

/**
 * PATCH /api/community/forum/:id/reply/:replyId/verify
 * Marca o desmarca una respuesta como útil/verificada por el autor del hilo o admin (+10 XP atómico).
 */
async function toggleVerifiedReply(req, res) {
  try {
    if (!isValidObjectId(req.params.replyId)) {
      return res.status(400).json({ success: false, message: 'ID de respuesta inválido', code: 'INVALID_ID' });
    }
    const post = await ForumPost.findOne({ _id: req.params.id, status: 'active' });
    if (!post) {
      return res.status(404).json({ success: false, message: 'Publicación no encontrada' });
    }
    if (String(post.authorId) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Solo el autor o un administrador puede verificar una respuesta' });
    }
    const reply = post.replies.id(req.params.replyId);
    if (!reply) {
      return res.status(404).json({ success: false, message: 'Respuesta no encontrada' });
    }

    const clearing = post.verifiedReplyId && String(post.verifiedReplyId) === String(reply._id);
    if (clearing) {
      await ForumPost.updateOne({ _id: post._id }, { $set: { verifiedReplyId: null } });
      post.verifiedReplyId = null;
    } else {
      await ForumPost.updateOne(
        { _id: post._id },
        { $set: { verifiedReplyId: reply._id, isResolved: true } }
      );
      post.verifiedReplyId = reply._id;
      post.isResolved = true;

      if (String(reply.authorId) !== String(req.user._id)) {
        const rewarded = await ForumPost.findOneAndUpdate(
          { _id: post._id, rewardedVerifiedReplies: { $ne: reply._id } },
          { $addToSet: { rewardedVerifiedReplies: reply._id } },
          { new: false }
        );
        if (rewarded) {
          await awardCommunityXP(reply.authorId, 10);
          await createSafeNotification({
            userId: reply.authorId,
            type: 'reply_verified',
            title: '¡Tu respuesta fue marcada como verificada! (+10 XP)',
            body: String(post.title || '').slice(0, 120),
            actorName: req.user.name,
            actorAvatar: req.user.avatar || '',
            actorColor: req.user.nameColor || '',
            linkType: 'forum_post',
            linkId: String(post._id),
          });
        }
      }
    }

    res.json({
      success: true,
      data: {
        id: post._id,
        verifiedReplyId: post.verifiedReplyId,
        isResolved: post.isResolved,
      },
    });
  } catch (error) {
    console.error('Error verificando respuesta:', error);
    res.status(500).json({ success: false, message: 'No se pudo actualizar la respuesta verificada' });
  }
}

/**
 * POST /api/community/forum/:id/broadcast
 * Envía un aviso masivo a la campana in-app de todos los usuarios (solo admin, sin correo).
 */
async function broadcastForumPost(req, res) {
  try {
    const post = await ForumPost.findOne({ _id: req.params.id, status: 'active' }).lean();
    if (!post) {
      return res.status(404).json({ success: false, message: 'Publicación no encontrada' });
    }
    const sentCount = await broadcastForumPostNotification(post, req.user);
    return res.json({
      success: true,
      message: sentCount > 0
        ? `Aviso enviado a la campana de ${sentCount} usuarios`
        : 'No hay otros usuarios activos para notificar aún',
      data: { sentCount },
    });
  } catch (error) {
    console.error('Error enviando aviso masivo:', error);
    return res.status(500).json({ success: false, message: 'No se pudo enviar el aviso masivo' });
  }
}

module.exports = {
  getLeaderboard,
  getMyProfile,
  getLevelsInfo,
  getPublicProfile,
  getActivityFeed,
  listForumPosts,
  getForumPost,
  createForumPost,
  broadcastForumPost,
  replyForumPost,
  toggleForumUpvote,
  toggleReplyUpvote,
  toggleVerifiedReply,
  toggleForumResolved,
  toggleForumPinned,
  deleteForumPost,
  deleteForumReply,
};
