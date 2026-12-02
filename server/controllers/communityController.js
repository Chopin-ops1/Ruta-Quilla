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
const Route = require('../models/RouteModel');
const { isValidObjectId } = require('../middleware/security');

const FORUM_CATEGORIES = new Set(['desvio', 'pregunta', 'servicio', 'sugerencia', 'general']);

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

    const users = await User.find({ contributions: { $gt: 0 } })
      .select('name avatar xp level badges contributions')
      .sort({ xp: -1, contributions: -1 })
      .limit(limit)
      .lean();

    // Enriquecer con info del nivel actual
    const { XP_LEVELS, BADGE_DEFINITIONS } = User;

    const enriched = users.map((u, idx) => {
      const levelInfo = XP_LEVELS.find(l => l.level === (u.level || 1)) || XP_LEVELS[0];
      const nextLevel = XP_LEVELS.find(l => l.level === (u.level || 1) + 1);
      return {
        rank: idx + 1,
        _id: u._id,
        name: u.name,
        avatar: u.avatar || '',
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
      .select('name email avatar xp level badges contributions role isPremium createdAt')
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
        avatar: user.avatar,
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

    const user = await User.findById(req.params.id)
      .select('name avatar xp level badges contributions createdAt')
      .lean();

    if (!user) {
      return res.status(404).json({ success: false, message: 'Usuario no encontrado' });
    }

    const rank = await User.countDocuments({ xp: { $gt: user.xp || 0 } }) + 1;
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
        xp: user.xp || 0,
        level: user.level || 1,
        levelName: levelInfo.name,
        levelColor: levelInfo.color,
        contributions: user.contributions || 0,
        rank,
        badges: badgesDetail,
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
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(30, Math.max(1, parseInt(req.query.limit, 10) || 15));

    const filter = { status: 'active' };
    if (category !== 'all' && FORUM_CATEGORIES.has(category)) {
      filter.category = category;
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
    const formatted = posts.map((p) => ({
      ...p,
      replyCount: Array.isArray(p.replies) ? p.replies.length : 0,
      hasUpvoted: viewerId ? (p.upvotes || []).some((u) => String(u) === viewerId) : false,
      replies: undefined,
      upvotes: undefined,
    }));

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
      data: {
        ...post,
        replyCount: Array.isArray(post.replies) ? post.replies.length : 0,
        hasUpvoted: viewerId ? (post.upvotes || []).some((u) => String(u) === viewerId) : false,
        upvotes: undefined,
      },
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
      authorRole: req.user.role || 'free',
      authorLevel: req.user.level || 1,
      category: cleanCat,
      title: cleanTitle,
      body: cleanBody,
      routeRef,
    });

    await awardCommunityXP(req.user._id, 10);

    const obj = post.toObject();
    res.status(201).json({
      success: true,
      message: 'Publicación creada (+10 XP)',
      data: {
        ...obj,
        replyCount: 0,
        hasUpvoted: false,
        upvotes: undefined,
      },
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

    post.replies.push({
      authorId: req.user._id,
      authorName: req.user.name,
      authorAvatar: req.user.avatar || '',
      authorRole: req.user.role || 'free',
      authorLevel: req.user.level || 1,
      body: cleanBody,
    });
    await post.save();
    await awardCommunityXP(req.user._id, 5);

    const obj = post.toObject();
    const viewerId = String(req.user._id);
    res.status(201).json({
      success: true,
      message: 'Respuesta publicada (+5 XP)',
      data: {
        ...obj,
        replyCount: obj.replies.length,
        hasUpvoted: (obj.upvotes || []).some((u) => String(u) === viewerId),
        upvotes: undefined,
      },
    });
  } catch (error) {
    console.error('Error respondiendo hilo:', error);
    res.status(500).json({ success: false, message: 'No se pudo enviar tu respuesta' });
  }
}

/**
 * POST /api/community/forum/:id/upvote
 * Alterna voto útil. Si otro usuario vota positivamente por primera vez, el autor gana +2 XP.
 */
async function toggleForumUpvote(req, res) {
  try {
    const post = await ForumPost.findOne({ _id: req.params.id, status: 'active' }).select('+rewardedUpvoters');
    if (!post) {
      return res.status(404).json({ success: false, message: 'Publicación no encontrada' });
    }

    const viewerId = String(req.user._id);
    const idx = post.upvotes.findIndex((u) => String(u) === viewerId);
    let hasUpvoted = false;

    if (idx >= 0) {
      post.upvotes.splice(idx, 1);
      hasUpvoted = false;
    } else {
      post.upvotes.push(req.user._id);
      hasUpvoted = true;
      const alreadyRewarded = (post.rewardedUpvoters || []).some((u) => String(u) === viewerId);
      if (String(post.authorId) !== viewerId && !alreadyRewarded) {
        post.rewardedUpvoters = [...(post.rewardedUpvoters || []), req.user._id];
        await awardCommunityXP(post.authorId, 2);
      }
    }
    post.upvoteCount = post.upvotes.length;
    await post.save();

    res.json({
      success: true,
      data: {
        id: post._id,
        upvoteCount: post.upvoteCount,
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

module.exports = {
  getLeaderboard,
  getMyProfile,
  getLevelsInfo,
  getPublicProfile,
  getActivityFeed,
  listForumPosts,
  getForumPost,
  createForumPost,
  replyForumPost,
  toggleForumUpvote,
  toggleForumResolved,
  toggleForumPinned,
  deleteForumPost,
  deleteForumReply,
};
