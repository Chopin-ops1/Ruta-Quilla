/**
 * ============================================
 * RutaQuilla - Servicio de Retención de Datos
 * ============================================
 *
 * Depura automáticamente cuentas no verificadas y abandonadas sin aportes
 * (Ley 1581 de 2012 — principio de temporalidad y finalidad).
 */

const mongoose = require('mongoose');
const User = require('../models/UserModel');
const Notification = require('../models/NotificationModel');
const { logAdminAction } = require('../models/AdminLogModel');

const INITIAL_DELAY_MS = 60 * 1000;
const INTERVAL_MS = 24 * 60 * 60 * 1000;

let initialTimer = null;
let intervalTimer = null;

async function purgeExpiredUnverifiedAccounts({ maxAgeDays = 7 } = {}) {
  if (mongoose.connection.readyState !== 1) {
    return { purged: 0 };
  }

  const safeDays = Number.isFinite(maxAgeDays) && maxAgeDays > 0 ? maxAgeDays : 7;
  const cutoff = new Date(Date.now() - safeDays * 24 * 60 * 60 * 1000);

  const candidates = await User.find({
    isVerified: false,
    role: 'free',
    contributions: { $lte: 0 },
    createdAt: { $lt: cutoff },
  })
    .select('_id')
    .lean();

  if (!candidates.length) {
    return { purged: 0 };
  }

  const ids = candidates.map((u) => u._id);

  await Notification.deleteMany({ userId: { $in: ids } });
  const result = await User.deleteMany({
    _id: { $in: ids },
    isVerified: false,
    role: 'free',
    contributions: { $lte: 0 },
  });

  const purged = result.deletedCount || 0;
  if (purged > 0) {
    await logAdminAction({
      action: 'AUTO_RETENTION_PURGE',
      category: 'system',
      summary: `Retención automática: ${purged} cuenta(s) no verificada(s) >${safeDays}d sin aportes eliminada(s)`,
      metadata: { purged, maxAgeDays: safeDays },
      adminEmailOverride: 'retention-scheduler',
    }).catch(() => {});
  }

  return { purged };
}

function startDataRetentionScheduler() {
  if (initialTimer || intervalTimer) return;

  const runSafely = () => {
    purgeExpiredUnverifiedAccounts().catch((err) => {
      console.error('Error en retención automática de datos:', err.message);
    });
  };

  initialTimer = setTimeout(() => {
    initialTimer = null;
    runSafely();
  }, INITIAL_DELAY_MS);
  if (typeof initialTimer.unref === 'function') initialTimer.unref();

  intervalTimer = setInterval(runSafely, INTERVAL_MS);
  if (typeof intervalTimer.unref === 'function') intervalTimer.unref();
}

function stopDataRetentionScheduler() {
  if (initialTimer) {
    clearTimeout(initialTimer);
    initialTimer = null;
  }
  if (intervalTimer) {
    clearInterval(intervalTimer);
    intervalTimer = null;
  }
}

module.exports = {
  purgeExpiredUnverifiedAccounts,
  startDataRetentionScheduler,
  stopDataRetentionScheduler,
};
