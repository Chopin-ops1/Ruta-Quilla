/**
 * ============================================
 * RutaQuilla - Modelo de Notificaciones In-App
 * ============================================
 */

const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['forum_reply', 'reply_mention', 'forum_upvote', 'reply_verified', 'system'],
      default: 'system',
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    body: {
      type: String,
      default: '',
      trim: true,
      maxlength: 200,
    },
    actorName: {
      type: String,
      default: '',
      trim: true,
      maxlength: 80,
    },
    actorAvatar: {
      type: String,
      default: '',
    },
    actorColor: {
      type: String,
      default: '',
      trim: true,
      maxlength: 20,
    },
    linkType: {
      type: String,
      enum: ['forum_post', 'changelog', 'profile', 'none'],
      default: 'none',
    },
    linkId: {
      type: String,
      default: '',
      trim: true,
      maxlength: 64,
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      expires: 2592000, // Expiración automática a los 30 días
    },
  },
  { timestamps: false }
);

notificationSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
