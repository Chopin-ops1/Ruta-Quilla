/**
 * ============================================
 * RutaQuilla - Route Comment Controller
 * ============================================
 *
 * Comentarios rápidos por ruta con etiquetas opcionales,
 * respuestas, votos útiles, reportes con auto-ocultamiento y moderación.
 */

const mongoose = require('mongoose');
const RouteComment = require('../models/RouteCommentModel');
const Route = require('../models/RouteModel');
const { logAdminAction } = require('../models/AdminLogModel');
const { isValidObjectId, cleanPlainText } = require('../middleware/security');

const VALID_TAGS = new Set(RouteComment.VALID_TAGS || ['dato', 'ojo', 'parche']);
const VALID_REPORT_REASONS = new Set(RouteComment.VALID_REPORT_REASONS || ['ofensivo', 'spam', 'falso', 'otro']);
const MAX_REPLIES_PER_COMMENT = 25;
const AUTO_HIDE_REPORT_THRESHOLD = 3;

// Cache en memoria para GET /counts (60s TTL)
const COUNTS_TTL_MS = 60 * 1000;
let countsCache = { data: null, expiresAt: 0 };

function invalidateCountsCache() {
  countsCache = { data: null, expiresAt: 0 };
}

function formatReply(reply) {
  const obj = typeof reply?.toObject === 'function' ? reply.toObject() : reply;
  return {
    _id: obj._id,
    authorId: obj.authorId,
    authorName: obj.authorName,
    authorAvatar: obj.authorAvatar || '',
    authorNameColor: obj.authorNameColor || '',
    authorAvatarFrame: obj.authorAvatarFrame || 'none',
    authorFlair: obj.authorFlair || '',
    authorRole: obj.authorRole || 'free',
    authorLevel: obj.authorLevel || 1,
    body: obj.body,
    createdAt: obj.createdAt,
  };
}

function formatComment(comment, viewerId) {
  const obj = typeof comment?.toObject === 'function' ? comment.toObject() : comment;
  const upvotesArr = Array.isArray(obj.upvotes) ? obj.upvotes : [];
  const reportsArr = Array.isArray(obj.reports) ? obj.reports : [];
  const repliesArr = Array.isArray(obj.replies) ? obj.replies : [];

  return {
    _id: obj._id,
    routeId: obj.routeId,
    authorId: obj.authorId,
    authorName: obj.authorName,
    authorAvatar: obj.authorAvatar || '',
    authorNameColor: obj.authorNameColor || '',
    authorAvatarFrame: obj.authorAvatarFrame || 'none',
    authorFlair: obj.authorFlair || '',
    authorRole: obj.authorRole || 'free',
    authorLevel: obj.authorLevel || 1,
    tag: obj.tag || null,
    body: obj.body,
    upvoteCount: typeof obj.upvoteCount === 'number' ? obj.upvoteCount : upvotesArr.length,
    hasUpvoted: viewerId ? upvotesArr.some((id) => String(id) === viewerId) : false,
    hasReported: viewerId ? reportsArr.some((r) => String(r.userId) === viewerId) : false,
    isPinned: Boolean(obj.isPinned),
    replies: repliesArr.map(formatReply),
    createdAt: obj.createdAt,
  };
}

/**
 * GET /api/route-comments/counts
 * Público — conteo total de comentarios activos por routeId (cache 60s en RAM).
 */
async function getCounts(req, res) {
  try {
    const now = Date.now();
    if (countsCache.data && now < countsCache.expiresAt) {
      return res.json({ success: true, data: countsCache.data });
    }

    const rows = await RouteComment.aggregate([
      { $match: { status: 'active' } },
      { $group: { _id: '$routeId', count: { $sum: 1 } } },
    ]);

    const data = {};
    for (const row of rows) {
      if (row._id) {
        data[String(row._id)] = row.count;
      }
    }

    countsCache = { data, expiresAt: now + COUNTS_TTL_MS };
    return res.json({ success: true, data });
  } catch (error) {
    console.error('Error obteniendo conteos de comentarios:', error);
    return res.status(500).json({ success: false, message: 'Error al obtener conteos de comentarios' });
  }
}

/**
 * GET /api/route-comments/route/:routeId
 * optionalAuth — lista paginada de comentarios activos por ruta + conteo por etiqueta.
 */
async function listByRoute(req, res) {
  try {
    const { routeId } = req.params;
    if (!isValidObjectId(routeId)) {
      return res.status(400).json({ success: false, message: 'ID de ruta inválido', code: 'INVALID_ID' });
    }

    const rawTag = String(req.query.tag || 'all').trim().toLowerCase();
    const tagFilter = rawTag !== 'all' && VALID_TAGS.has(rawTag) ? rawTag : null;
    const sortMode = String(req.query.sort || 'recent').trim().toLowerCase();
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(30, Math.max(1, parseInt(req.query.limit, 10) || 15));

    const routeObjectId = new mongoose.Types.ObjectId(routeId);
    const filter = { routeId: routeObjectId, status: 'active' };
    if (tagFilter) {
      filter.tag = tagFilter;
    }

    const sortSpec =
      sortMode === 'helpful'
        ? { isPinned: -1, upvoteCount: -1, createdAt: -1 }
        : { isPinned: -1, createdAt: -1 };

    const [comments, countRows] = await Promise.all([
      RouteComment.find(filter)
        .sort(sortSpec)
        .skip((page - 1) * limit)
        .limit(limit)
        .select('-__v')
        .lean(),
      RouteComment.aggregate([
        { $match: { routeId: routeObjectId, status: 'active' } },
        { $group: { _id: '$tag', count: { $sum: 1 } } },
      ]),
    ]);

    const counts = { all: 0, dato: 0, ojo: 0, parche: 0 };
    for (const row of countRows) {
      counts.all += row.count;
      if (row._id && Object.prototype.hasOwnProperty.call(counts, row._id)) {
        counts[row._id] = row.count;
      }
    }

    const total = tagFilter ? counts[tagFilter] || 0 : counts.all;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const viewerId = req.user?._id ? String(req.user._id) : null;

    return res.json({
      success: true,
      data: {
        comments: comments.map((c) => formatComment(c, viewerId)),
        counts,
        page,
        totalPages,
        total,
      },
    });
  } catch (error) {
    console.error('Error listando comentarios de ruta:', error);
    return res.status(500).json({ success: false, message: 'Error al cargar comentarios' });
  }
}

/**
 * POST /api/route-comments/route/:routeId
 * verifyToken — crea un nuevo comentario en una ruta.
 */
async function createComment(req, res) {
  try {
    const { routeId } = req.params;
    if (!isValidObjectId(routeId)) {
      return res.status(400).json({ success: false, message: 'ID de ruta inválido', code: 'INVALID_ID' });
    }

    const cleanBody = cleanPlainText(req.body?.body, 400, { stripAngles: true });
    if (cleanBody.length < 2 || cleanBody.length > 400) {
      return res.status(400).json({
        success: false,
        message: 'El comentario debe tener entre 2 y 400 caracteres',
      });
    }

    let cleanTag = null;
    if (req.body?.tag !== undefined && req.body?.tag !== null && req.body?.tag !== '') {
      const candidate = String(req.body.tag).trim().toLowerCase();
      if (!VALID_TAGS.has(candidate)) {
        return res.status(400).json({
          success: false,
          message: 'Etiqueta inválida',
        });
      }
      cleanTag = candidate;
    }

    const routeExists = await Route.findById(routeId).select('_id').lean();
    if (!routeExists) {
      return res.status(404).json({ success: false, message: 'Ruta no encontrada' });
    }

    const comment = await RouteComment.create({
      routeId: routeExists._id,
      authorId: req.user._id,
      authorName: req.user.name,
      authorAvatar: req.user.avatar || '',
      authorNameColor: req.user.nameColor || '',
      authorAvatarFrame: req.user.avatarFrame || 'none',
      authorFlair: req.user.profileFlair || '',
      authorRole: req.user.role || 'free',
      authorLevel: req.user.level || 1,
      tag: cleanTag,
      body: cleanBody,
    });

    invalidateCountsCache();

    return res.status(201).json({
      success: true,
      data: formatComment(comment, String(req.user._id)),
    });
  } catch (error) {
    console.error('Error creando comentario de ruta:', error);
    return res.status(500).json({ success: false, message: 'No se pudo publicar el comentario' });
  }
}

/**
 * POST /api/route-comments/:commentId/reply
 * verifyToken — agrega una respuesta (máx. 25 por comentario).
 */
async function addReply(req, res) {
  try {
    const cleanBody = cleanPlainText(req.body?.body, 280, { stripAngles: true });
    if (cleanBody.length < 2 || cleanBody.length > 280) {
      return res.status(400).json({
        success: false,
        message: 'La respuesta debe tener entre 2 y 280 caracteres',
      });
    }

    const comment = await RouteComment.findOne({ _id: req.params.commentId, status: 'active' });
    if (!comment) {
      return res.status(404).json({ success: false, message: 'Comentario no encontrado' });
    }

    if (comment.replies.length >= MAX_REPLIES_PER_COMMENT) {
      return res.status(400).json({
        success: false,
        message: `Este comentario alcanzó el límite de ${MAX_REPLIES_PER_COMMENT} respuestas`,
      });
    }

    comment.replies.push({
      authorId: req.user._id,
      authorName: req.user.name,
      authorAvatar: req.user.avatar || '',
      authorNameColor: req.user.nameColor || '',
      authorAvatarFrame: req.user.avatarFrame || 'none',
      authorFlair: req.user.profileFlair || '',
      authorRole: req.user.role || 'free',
      authorLevel: req.user.level || 1,
      body: cleanBody,
    });

    await comment.save();
    const addedReply = comment.replies[comment.replies.length - 1];

    return res.status(201).json({
      success: true,
      data: formatReply(addedReply),
    });
  } catch (error) {
    console.error('Error agregando respuesta:', error);
    return res.status(500).json({ success: false, message: 'No se pudo publicar la respuesta' });
  }
}

/**
 * POST /api/route-comments/:commentId/upvote
 * verifyToken — alterna el voto útil de un comentario.
 */
async function toggleUpvote(req, res) {
  try {
    const comment = await RouteComment.findOne({ _id: req.params.commentId, status: 'active' });
    if (!comment) {
      return res.status(404).json({ success: false, message: 'Comentario no encontrado' });
    }

    const viewerId = String(req.user._id);
    const idx = comment.upvotes.findIndex((id) => String(id) === viewerId);
    let hasUpvoted;

    if (idx >= 0) {
      comment.upvotes.splice(idx, 1);
      hasUpvoted = false;
    } else {
      comment.upvotes.push(req.user._id);
      hasUpvoted = true;
    }

    comment.upvoteCount = comment.upvotes.length;
    await comment.save();

    return res.json({
      success: true,
      data: {
        upvoteCount: comment.upvoteCount,
        hasUpvoted,
      },
    });
  } catch (error) {
    console.error('Error actualizando voto útil:', error);
    return res.status(500).json({ success: false, message: 'Error al registrar tu voto' });
  }
}

/**
 * POST /api/route-comments/:commentId/report
 * verifyToken — reporta un comentario (1 reporte por usuario). Con >= 3 reportes se auto-oculta.
 */
async function reportComment(req, res) {
  try {
    const reason = String(req.body?.reason || '').trim().toLowerCase();
    if (!VALID_REPORT_REASONS.has(reason)) {
      return res.status(400).json({
        success: false,
        message: 'Motivo de reporte inválido',
      });
    }

    const comment = await RouteComment.findOne({ _id: req.params.commentId, status: 'active' });
    if (!comment) {
      return res.status(404).json({ success: false, message: 'Comentario no encontrado' });
    }

    const viewerId = String(req.user._id);
    const alreadyReported = comment.reports.some((r) => String(r.userId) === viewerId);
    if (alreadyReported) {
      return res.status(409).json({
        success: false,
        code: 'ALREADY_REPORTED',
        message: 'Ya reportaste este comentario',
      });
    }

    comment.reports.push({
      userId: req.user._id,
      reason,
      createdAt: new Date(),
    });
    comment.reportCount = comment.reports.length;

    let autoHidden = false;
    if (comment.reportCount >= AUTO_HIDE_REPORT_THRESHOLD) {
      comment.status = 'hidden';
      comment.autoHidden = true;
      autoHidden = true;
      invalidateCountsCache();
    }

    await comment.save();

    return res.json({
      success: true,
      data: {
        reported: true,
        autoHidden,
      },
    });
  } catch (error) {
    console.error('Error reportando comentario:', error);
    return res.status(500).json({ success: false, message: 'Error al enviar el reporte' });
  }
}

/**
 * DELETE /api/route-comments/:commentId
 * verifyToken — elimina un comentario (autor o admin).
 */
async function deleteComment(req, res) {
  try {
    const comment = await RouteComment.findById(req.params.commentId).select('authorId status').lean();
    if (!comment) {
      return res.status(404).json({ success: false, message: 'Comentario no encontrado' });
    }

    const isOwner = String(comment.authorId) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ success: false, message: 'No tienes permiso para eliminar este comentario' });
    }

    await RouteComment.deleteOne({ _id: comment._id });
    invalidateCountsCache();

    if (isAdmin && !isOwner) {
      await logAdminAction({
        req,
        action: 'ROUTE_COMMENT_DELETE',
        category: 'moderation',
        targetType: 'RouteComment',
        targetId: comment._id,
        summary: `Comentario de ruta eliminado por administrador (estado previo: ${comment.status})`,
      });
    }

    return res.json({ success: true, message: 'Comentario eliminado' });
  } catch (error) {
    console.error('Error eliminando comentario:', error);
    return res.status(500).json({ success: false, message: 'Error al eliminar el comentario' });
  }
}

/**
 * DELETE /api/route-comments/:commentId/reply/:replyId
 * verifyToken — elimina una respuesta (autor de la respuesta o admin).
 */
async function deleteReply(req, res) {
  try {
    const comment = await RouteComment.findById(req.params.commentId);
    if (!comment) {
      return res.status(404).json({ success: false, message: 'Comentario no encontrado' });
    }

    const reply = comment.replies.id(req.params.replyId);
    if (!reply) {
      return res.status(404).json({ success: false, message: 'Respuesta no encontrada' });
    }

    const isOwner = String(reply.authorId) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ success: false, message: 'No tienes permiso para eliminar esta respuesta' });
    }

    reply.deleteOne();
    await comment.save();

    if (isAdmin && !isOwner) {
      await logAdminAction({
        req,
        action: 'ROUTE_COMMENT_REPLY_DELETE',
        category: 'moderation',
        targetType: 'RouteComment',
        targetId: comment._id,
        summary: `Respuesta eliminada por administrador en comentario ${comment._id}`,
        metadata: { replyId: String(req.params.replyId) },
      });
    }

    return res.json({ success: true, message: 'Respuesta eliminada' });
  } catch (error) {
    console.error('Error eliminando respuesta:', error);
    return res.status(500).json({ success: false, message: 'Error al eliminar la respuesta' });
  }
}

/**
 * PATCH /api/route-comments/:commentId/pin
 * verifyToken + requireAdmin — fija o desfija un comentario.
 */
async function togglePin(req, res) {
  try {
    const comment = await RouteComment.findById(req.params.commentId);
    if (!comment) {
      return res.status(404).json({ success: false, message: 'Comentario no encontrado' });
    }

    comment.isPinned = !comment.isPinned;
    await comment.save();

    await logAdminAction({
      req,
      action: 'ROUTE_COMMENT_PIN_TOGGLE',
      category: 'moderation',
      targetType: 'RouteComment',
      targetId: comment._id,
      summary: `Comentario ${comment.isPinned ? 'fijado' : 'desfijado'} en ruta ${comment.routeId}`,
      metadata: { isPinned: comment.isPinned },
    });

    return res.json({
      success: true,
      data: { isPinned: comment.isPinned },
    });
  } catch (error) {
    console.error('Error fijando comentario:', error);
    return res.status(500).json({ success: false, message: 'Error al actualizar el estado fijado' });
  }
}

/**
 * GET /api/route-comments/admin/moderation
 * verifyToken + requireAdmin — lista comentarios para moderación.
 */
async function adminListModeration(req, res) {
  try {
    const filterMode = String(req.query.filter || 'reported').trim().toLowerCase();
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));

    let query = {};
    if (filterMode === 'reported') {
      query = { reportCount: { $gt: 0 } };
    } else if (filterMode === 'hidden') {
      query = { status: 'hidden' };
    }

    const [items, total] = await Promise.all([
      RouteComment.find(query)
        .sort({ reportCount: -1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('routeId', 'nombre codigo operador')
        .select('-upvotes -__v')
        .lean(),
      RouteComment.countDocuments(query),
    ]);

    const comments = items.map((item) => {
      const routeDoc = item.routeId && typeof item.routeId === 'object' ? item.routeId : null;
      return {
        _id: item._id,
        routeId: routeDoc ? routeDoc._id : item.routeId,
        routeName: routeDoc?.nombre || '',
        routeCodigo: routeDoc?.codigo || '',
        routeOperador: routeDoc?.operador || '',
        authorId: item.authorId,
        authorName: item.authorName,
        authorAvatar: item.authorAvatar || '',
        authorRole: item.authorRole || 'free',
        tag: item.tag || null,
        body: item.body,
        upvoteCount: item.upvoteCount || 0,
        isPinned: Boolean(item.isPinned),
        status: item.status,
        autoHidden: Boolean(item.autoHidden),
        reportCount: item.reportCount || 0,
        reports: item.reports || [],
        replyCount: Array.isArray(item.replies) ? item.replies.length : 0,
        createdAt: item.createdAt,
      };
    });

    const totalPages = Math.max(1, Math.ceil(total / limit));

    return res.json({
      success: true,
      data: {
        comments,
        page,
        totalPages,
        total,
      },
    });
  } catch (error) {
    console.error('Error listando moderación de comentarios:', error);
    return res.status(500).json({ success: false, message: 'Error al cargar moderación de comentarios' });
  }
}

/**
 * PATCH /api/route-comments/admin/:commentId/status
 * verifyToken + requireAdmin — oculta o restaura un comentario.
 */
async function adminUpdateStatus(req, res) {
  try {
    const nextStatus = String(req.body?.status || '').trim().toLowerCase();
    const clearReports = req.body?.clearReports === true;

    if (nextStatus !== 'active' && nextStatus !== 'hidden') {
      return res.status(400).json({
        success: false,
        message: 'Estado inválido (debe ser "active" o "hidden")',
      });
    }

    const comment = await RouteComment.findById(req.params.commentId);
    if (!comment) {
      return res.status(404).json({ success: false, message: 'Comentario no encontrado' });
    }

    comment.status = nextStatus;
    if (nextStatus === 'active') {
      comment.autoHidden = false;
      if (clearReports) {
        comment.reports = [];
        comment.reportCount = 0;
      }
    }

    await comment.save();
    invalidateCountsCache();

    await logAdminAction({
      req,
      action: 'ROUTE_COMMENT_STATUS_UPDATE',
      category: 'moderation',
      targetType: 'RouteComment',
      targetId: comment._id,
      summary: `Estado de comentario actualizado a ${comment.status}${clearReports ? ' (reportes limpiados)' : ''}`,
      metadata: { status: comment.status, clearReports },
    });

    return res.json({
      success: true,
      data: {
        _id: comment._id,
        status: comment.status,
        autoHidden: comment.autoHidden,
        reportCount: comment.reportCount,
      },
    });
  } catch (error) {
    console.error('Error actualizando estado del comentario:', error);
    return res.status(500).json({ success: false, message: 'Error al actualizar el estado del comentario' });
  }
}

module.exports = {
  getCounts,
  listByRoute,
  createComment,
  addReply,
  toggleUpvote,
  reportComment,
  deleteComment,
  deleteReply,
  togglePin,
  adminListModeration,
  adminUpdateStatus,
};
