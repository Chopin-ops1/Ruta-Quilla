/**
 * ============================================
 * RutaQuilla - Modelo de Comentarios Rápidos por Ruta
 * ============================================
 */

const mongoose = require('mongoose');

const VALID_TAGS = ['dato', 'ojo', 'parche'];
const VALID_REPORT_REASONS = ['ofensivo', 'spam', 'falso', 'otro'];

const routeCommentReplySchema = new mongoose.Schema(
  {
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    authorName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    authorAvatar: {
      type: String,
      default: '',
    },
    authorNameColor: {
      type: String,
      default: '',
    },
    authorAvatarFrame: {
      type: String,
      default: 'none',
    },
    authorFlair: {
      type: String,
      default: '',
    },
    authorRole: {
      type: String,
      default: 'free',
    },
    authorLevel: {
      type: Number,
      default: 1,
    },
    body: {
      type: String,
      required: [true, 'La respuesta es obligatoria'],
      trim: true,
      minlength: [2, 'La respuesta es demasiado corta'],
      maxlength: [280, 'La respuesta no puede superar 280 caracteres'],
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const routeCommentReportSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    reason: {
      type: String,
      enum: VALID_REPORT_REASONS,
      required: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const routeCommentSchema = new mongoose.Schema(
  {
    routeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Route',
      required: true,
    },
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    authorName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    authorAvatar: {
      type: String,
      default: '',
    },
    authorNameColor: {
      type: String,
      default: '',
    },
    authorAvatarFrame: {
      type: String,
      default: 'none',
    },
    authorFlair: {
      type: String,
      default: '',
    },
    authorRole: {
      type: String,
      default: 'free',
    },
    authorLevel: {
      type: Number,
      default: 1,
    },
    tag: {
      type: String,
      enum: [...VALID_TAGS, null],
      default: null,
    },
    body: {
      type: String,
      required: [true, 'El comentario es obligatorio'],
      trim: true,
      minlength: [2, 'El comentario es demasiado corto'],
      maxlength: [400, 'El comentario no puede superar 400 caracteres'],
    },
    upvotes: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
      ],
      default: [],
    },
    upvoteCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    isPinned: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ['active', 'hidden'],
      default: 'active',
    },
    autoHidden: {
      type: Boolean,
      default: false,
    },
    reports: {
      type: [routeCommentReportSchema],
      default: [],
    },
    reportCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    replies: {
      type: [routeCommentReplySchema],
      default: [],
    },
  },
  { timestamps: true }
);

routeCommentSchema.index({ routeId: 1, status: 1, isPinned: -1, createdAt: -1 });
routeCommentSchema.index({ routeId: 1, status: 1, tag: 1, createdAt: -1 });
routeCommentSchema.index({ routeId: 1, status: 1, upvoteCount: -1, createdAt: -1 });
routeCommentSchema.index({ status: 1, reportCount: -1, createdAt: -1 });

const RouteComment = mongoose.model('RouteComment', routeCommentSchema);
RouteComment.VALID_TAGS = VALID_TAGS;
RouteComment.VALID_REPORT_REASONS = VALID_REPORT_REASONS;

module.exports = RouteComment;
