/**
 * ============================================
 * RutaQuilla - Modelo de Publicaciones del Foro Comunitario
 * ============================================
 */

const mongoose = require('mongoose');

const forumReplySchema = new mongoose.Schema(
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
    parentReplyId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    replyToAuthorName: {
      type: String,
      default: '',
      trim: true,
      maxlength: 100,
    },
    upvotes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    upvoteCount: {
      type: Number,
      default: 0,
    },
    body: {
      type: String,
      required: [true, 'El mensaje de respuesta es obligatorio'],
      trim: true,
      minlength: [2, 'La respuesta es demasiado corta'],
      maxlength: [800, 'La respuesta no puede superar 800 caracteres'],
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const forumPostSchema = new mongoose.Schema(
  {
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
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
    authorTitle: {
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
    verifiedReplyId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    category: {
      type: String,
      enum: ['desvio', 'pregunta', 'servicio', 'sugerencia', 'general'],
      default: 'general',
      index: true,
    },
    title: {
      type: String,
      required: [true, 'El título es obligatorio'],
      trim: true,
      minlength: [4, 'El título debe tener al menos 4 caracteres'],
      maxlength: [120, 'El título no puede exceder 120 caracteres'],
    },
    body: {
      type: String,
      required: [true, 'El contenido es obligatorio'],
      trim: true,
      minlength: [8, 'Cuéntanos un poco más (mínimo 8 caracteres)'],
      maxlength: [1500, 'El contenido no puede exceder 1500 caracteres'],
    },
    routeRef: {
      routeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Route', default: null },
      codigo: { type: String, default: '', trim: true, maxlength: 24 },
      nombre: { type: String, default: '', trim: true, maxlength: 100 },
      operador: { type: String, default: '', trim: true, maxlength: 100 },
      color: { type: String, default: '' },
    },
    upvotes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    rewardedUpvoters: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
      ],
      default: [],
      select: false,
    },
    rewardedVerifiedReplies: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
        },
      ],
      default: [],
      select: false,
    },
    upvoteCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    replies: {
      type: [forumReplySchema],
      default: [],
    },
    isPinned: {
      type: Boolean,
      default: false,
      index: true,
    },
    isResolved: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ['active', 'hidden'],
      default: 'active',
      index: true,
    },
  },
  { timestamps: true }
);

forumPostSchema.index({ status: 1, isPinned: -1, createdAt: -1 });
forumPostSchema.index({ status: 1, upvoteCount: -1, createdAt: -1 });

module.exports = mongoose.model('ForumPost', forumPostSchema);
