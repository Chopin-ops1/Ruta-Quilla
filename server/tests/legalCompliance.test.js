/**
 * ============================================
 * RutaQuilla - Suite Local de Cumplimiento Habeas Data (Ley 1581/2012)
 * ============================================
 *
 * 100% LOCAL:
 * - node:test + node:assert/strict
 * - Express efímero en 127.0.0.1:0
 * - MongoMemoryServer
 */

const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const crypto = require('node:crypto');
const express = require('express');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
delete process.env.MONGO_URI;
delete process.env.TELEGRAM_BOT_TOKEN;
delete process.env.TELEGRAM_CHAT_ID;
delete process.env.R2_ACCOUNT_ID;
delete process.env.R2_ACCESS_KEY_ID;
delete process.env.R2_SECRET_ACCESS_KEY;
delete process.env.R2_BUCKET_NAME;
delete process.env.R2_PUBLIC_URL;

const { JWT_SECRET } = require('../config/jwt');
const User = require('../models/UserModel');
const Report = require('../models/ReportModel');
const CapturedRoute = require('../models/CapturedRouteModel');
const RouteComment = require('../models/RouteCommentModel');
const ForumPost = require('../models/ForumPostModel');
const RiskZone = require('../models/RiskZoneModel');
const Donation = require('../models/DonationModel');
const Notification = require('../models/NotificationModel');
const { AdminLog } = require('../models/AdminLogModel');
const userRoutes = require('../routes/userRoutes');
const { purgeExpiredUnverifiedAccounts } = require('../services/dataRetentionService');

function makeToken(user) {
  return jwt.sign({ id: user._id, tv: user.tokenVersion || 0 }, JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: '1h',
  });
}

function startEphemeralServer(app) {
  return new Promise((resolve, reject) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
    server.on('error', reject);
  });
}

function closeServer(server) {
  return new Promise((resolve) => {
    if (!server) return resolve();
    server.close(() => resolve());
  });
}

function rawRequest({ port, method = 'GET', path = '/', headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const payload = body === null || body === undefined ? null : JSON.stringify(body);
    const reqHeaders = { ...headers };
    if (payload !== null) {
      reqHeaders['Content-Type'] = 'application/json';
      reqHeaders['Content-Length'] = Buffer.byteLength(payload);
    }
    const req = http.request({ hostname: '127.0.0.1', port, method, path, headers: reqHeaders }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        let json = null;
        try {
          json = JSON.parse(text);
        } catch {
          json = null;
        }
        resolve({ status: res.statusCode, headers: res.headers, text, json });
      });
    });
    req.on('error', reject);
    if (payload !== null) req.write(payload);
    req.end();
  });
}

describe('Habeas Data & Retención Legal (100% Local)', () => {
  let mongod;
  let server;
  let port;

  before(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());

    const app = express();
    app.use(express.json());
    app.use('/api/users', userRoutes);
    const started = await startEphemeralServer(app);
    server = started.server;
    port = started.port;
  });

  after(async () => {
    await closeServer(server);
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Report.deleteMany({}),
      CapturedRoute.deleteMany({}),
      RouteComment.deleteMany({}),
      ForumPost.deleteMany({}),
      RiskZone.deleteMany({}),
      Donation.deleteMany({}),
      Notification.deleteMany({}),
      AdminLog.deleteMany({}),
    ]);
  });

  it('GET /api/users/me/data-export rechaza solicitudes sin token', async () => {
    const res = await rawRequest({ port, method: 'GET', path: '/api/users/me/data-export' });
    assert.equal(res.status, 401);
  });

  it('GET /api/users/me/data-export devuelve perfil, consentHistory y actividad sin secretos', async () => {
    const routeId = new mongoose.Types.ObjectId();
    const otherUserId = new mongoose.Types.ObjectId();

    const user = await User.create({
      name: 'Titular Habeas',
      email: 'habeas@example.com',
      password: 'PasswordSegura123!',
      isVerified: true,
      verificationCode: 'hash-otp-secret',
      verificationAttempts: 2,
      resetCode: 'hash-reset-secret',
      loginOtpCode: 'hash-2fa-secret',
      failedLoginAttempts: 1,
      legalConsent: {
        accepted: true,
        version: '2027-01-02',
        acceptedAt: new Date(),
        terms: { accepted: true, version: '2027-01-02', acceptedAt: new Date() },
        privacy: { accepted: true, version: '2027-01-02', acceptedAt: new Date() },
      },
      consentHistory: [
        { document: 'terms', accepted: true, version: '2027-01-02', method: 'register_form' },
        { document: 'privacy', accepted: true, version: '2027-01-02', method: 'register_form' },
      ],
    });

    await Promise.all([
      Report.create({
        type: 'desvio',
        description: 'Desvío por la 72',
        location: { type: 'Point', coordinates: [-74.8, 10.98] },
        routeId,
        routeName: 'A1',
        userId: user._id,
        userName: user.name,
      }),
      CapturedRoute.create({
        routeName: 'R10',
        company: 'Sobusa',
        direction: 'ida',
        boardingPoint: { type: 'Point', coordinates: [-74.8, 10.98] },
        geometry: { type: 'LineString', coordinates: [[-74.8, 10.98], [-74.81, 10.99], [-74.82, 11.0]] },
        pointCount: 3,
        userId: user._id,
        userName: user.name,
      }),
      RouteComment.create({
        routeId,
        authorId: user._id,
        authorName: user.name,
        body: 'Pasa cada 10 minutos',
      }),
      RouteComment.create({
        routeId,
        authorId: otherUserId,
        authorName: 'Otro',
        body: 'Comentario ajeno',
        replies: [{ authorId: user._id, authorName: user.name, body: 'Respuesta propia' }],
      }),
      ForumPost.create({
        authorId: user._id,
        authorName: user.name,
        title: 'Duda de ruta',
        body: 'Por dónde pasa la ruta hoy?',
      }),
      ForumPost.create({
        authorId: otherUserId,
        authorName: 'Otro',
        title: 'Post ajeno',
        body: 'Cuerpo de post ajeno suficientemente largo',
        replies: [{ authorId: user._id, authorName: user.name, body: 'Mi respuesta en foro' }],
      }),
      RiskZone.create({
        name: 'Arroyo calle 84',
        category: 'inundacion',
        severity: 'alto',
        location: { type: 'Point', coordinates: [-74.8, 10.99] },
        createdBy: user._id,
        createdByName: user.name,
      }),
      Donation.create({
        channel: 'nequi',
        status: 'approved',
        amount: 10000,
        currency: 'COP',
        donorName: user.name,
        donorEmail: user.email,
        userId: user._id,
        userEmail: user.email,
        userName: user.name,
      }),
    ]);

    const res = await rawRequest({
      port,
      method: 'GET',
      path: '/api/users/me/data-export',
      headers: { Authorization: `Bearer ${makeToken(user)}` },
    });

    assert.equal(res.status, 200);
    assert.match(String(res.headers['cache-control'] || ''), /no-store/i);
    assert.equal(res.json.success, true);

    const { meta, profile, activity } = res.json.data;
    assert.equal(meta.responsible, 'RutaQuilla');
    assert.equal(meta.contact, 'privacidad@rutaquilla.me');
    assert.equal(meta.policyVersion, '2027-01-02');
    assert.ok(meta.exportedAt);

    // Perfil y consentimientos presentes, secretos ausentes
    assert.equal(profile.email, user.email);
    assert.equal(profile.consentHistory.length, 2);
    assert.equal(profile.password, undefined);
    assert.equal(profile.verificationCode, undefined);
    assert.equal(profile.verificationAttempts, undefined);
    assert.equal(profile.resetCode, undefined);
    assert.equal(profile.loginOtpCode, undefined);
    assert.equal(profile.failedLoginAttempts, undefined);
    assert.equal(profile.lockUntil, undefined);
    assert.equal(profile.__v, undefined);

    // Actividad completa sin geometrías pesadas
    assert.equal(activity.reports.length, 1);
    assert.equal(activity.capturedRoutes.length, 1);
    assert.equal(activity.capturedRoutes[0].pointCount, 3);
    assert.equal(activity.capturedRoutes[0].geometry, undefined);
    assert.equal(activity.routeComments.length, 1);
    assert.equal(activity.routeCommentReplies.length, 1);
    assert.equal(activity.forumPosts.length, 1);
    assert.equal(activity.forumReplies.length, 1);
    assert.equal(activity.riskZones.length, 1);
    assert.equal(activity.donations.length, 1);

    const log = await AdminLog.findOne({ action: 'USER_DATA_EXPORT', targetId: user._id }).lean();
    assert.ok(log, 'Debe registrar USER_DATA_EXPORT en AdminLog');
    assert.equal(log.category, 'user');
  });

  it('DELETE /api/users/me anonimiza RouteComment, votos/reportes, Donation y elimina usuario', async () => {
    const routeId = new mongoose.Types.ObjectId();
    const otherUserId = new mongoose.Types.ObjectId();

    const user = await User.create({
      name: 'Usuario Borrable',
      email: 'borrable@example.com',
      password: 'PasswordSegura123!',
      isVerified: true,
      nameColor: '#FFC21A',
      avatarFrame: 'gold',
      profileFlair: 'star',
    });

    const ownComment = await RouteComment.create({
      routeId,
      authorId: user._id,
      authorName: user.name,
      authorAvatar: 'https://media.rutaquilla.me/avatars/test/abc.webp',
      authorNameColor: '#FFC21A',
      authorAvatarFrame: 'gold',
      authorFlair: 'star',
      body: 'Comentario propio',
    });

    const otherComment = await RouteComment.create({
      routeId,
      authorId: otherUserId,
      authorName: 'Otro Usuario',
      body: 'Comentario con voto, reporte y respuesta del usuario a borrar',
      upvotes: [user._id, otherUserId],
      upvoteCount: 2,
      reports: [
        { userId: user._id, reason: 'spam' },
        { userId: otherUserId, reason: 'otro' },
      ],
      reportCount: 2,
      replies: [
        {
          authorId: user._id,
          authorName: user.name,
          authorAvatar: 'https://media.rutaquilla.me/avatars/test/abc.webp',
          authorNameColor: '#FFC21A',
          authorAvatarFrame: 'gold',
          authorFlair: 'star',
          body: 'Respuesta a anonimizar',
        },
      ],
    });

    const donation = await Donation.create({
      channel: 'breb',
      status: 'approved',
      amount: 15000,
      currency: 'COP',
      donorName: user.name,
      donorEmail: user.email,
      userId: user._id,
      userEmail: user.email,
      userName: user.name,
      legalConsent: { termsAccepted: true, privacyAccepted: true, version: '2027-01-02', ip: '198.51.100.12' },
    });

    await Notification.create({
      userId: user._id,
      title: 'Notificación de prueba',
      body: 'Debe eliminarse',
    });

    const res = await rawRequest({
      port,
      method: 'DELETE',
      path: '/api/users/me',
      headers: { Authorization: `Bearer ${makeToken(user)}` },
      body: { confirmText: 'ELIMINAR', password: 'PasswordSegura123!' },
    });

    assert.equal(res.status, 200);
    assert.equal(res.json.success, true);

    assert.equal(await User.findById(user._id), null);
    assert.equal(await Notification.countDocuments({ userId: user._id }), 0);

    const updatedOwn = await RouteComment.findById(ownComment._id).lean();
    assert.equal(updatedOwn.authorName, 'Usuario eliminado');
    assert.equal(updatedOwn.authorAvatar, '');
    assert.equal(updatedOwn.authorNameColor, '');
    assert.equal(updatedOwn.authorAvatarFrame, 'none');
    assert.equal(updatedOwn.authorFlair, '');

    const updatedOther = await RouteComment.findById(otherComment._id).lean();
    assert.equal(updatedOther.replies[0].authorName, 'Usuario eliminado');
    assert.equal(updatedOther.replies[0].authorAvatar, '');
    assert.equal(updatedOther.replies[0].authorNameColor, '');
    assert.equal(updatedOther.replies[0].authorAvatarFrame, 'none');
    assert.equal(updatedOther.replies[0].authorFlair, '');
    assert.equal(updatedOther.upvotes.length, 1);
    assert.equal(updatedOther.upvoteCount, 1);
    assert.equal(updatedOther.reports.length, 1);
    assert.equal(updatedOther.reportCount, 1);

    const updatedDonation = await Donation.findById(donation._id).lean();
    assert.equal(updatedDonation.userId, null);
    assert.equal(updatedDonation.userEmail, '');
    assert.equal(updatedDonation.donorEmail, '');
    assert.equal(updatedDonation.userName, 'Usuario eliminado');
    assert.equal(updatedDonation.donorName, 'Aportante anónimo');
    assert.equal(updatedDonation.legalConsent.ip, '');
    assert.equal(updatedDonation.amount, 15000);
    assert.equal(updatedDonation.currency, 'COP');
  });

  it('purgeExpiredUnverifiedAccounts borra solo no verificadas free >7d sin aportes', async () => {
    const oldDate = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
    const recentDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);

    const expiredFree = await User.create({
      name: 'Abandonada',
      email: 'abandonada@example.com',
      password: 'PasswordSegura123!',
      role: 'free',
      isVerified: false,
      contributions: 0,
    });
    await User.collection.updateOne({ _id: expiredFree._id }, { $set: { createdAt: oldDate } });
    await Notification.create({ userId: expiredFree._id, title: 'Huérfana', body: 'Debe irse' });

    const recentFree = await User.create({
      name: 'Reciente',
      email: 'reciente@example.com',
      password: 'PasswordSegura123!',
      role: 'free',
      isVerified: false,
      contributions: 0,
    });
    await User.collection.updateOne({ _id: recentFree._id }, { $set: { createdAt: recentDate } });

    const verifiedOld = await User.create({
      name: 'Verificada',
      email: 'verificada@example.com',
      password: 'PasswordSegura123!',
      role: 'free',
      isVerified: true,
      contributions: 0,
    });
    await User.collection.updateOne({ _id: verifiedOld._id }, { $set: { createdAt: oldDate } });

    const contributorOld = await User.create({
      name: 'Con Aportes',
      email: 'aportes@example.com',
      password: 'PasswordSegura123!',
      role: 'free',
      isVerified: false,
      contributions: 2,
    });
    await User.collection.updateOne({ _id: contributorOld._id }, { $set: { createdAt: oldDate } });

    const adminOld = await User.create({
      name: 'Admin Viejo',
      email: 'adminviejo@example.com',
      password: 'PasswordSegura123!',
      role: 'admin',
      isVerified: false,
      contributions: 0,
    });
    await User.collection.updateOne({ _id: adminOld._id }, { $set: { createdAt: oldDate } });

    const result = await purgeExpiredUnverifiedAccounts({ maxAgeDays: 7 });
    assert.equal(result.purged, 1);

    assert.equal(await User.findById(expiredFree._id), null);
    assert.equal(await Notification.countDocuments({ userId: expiredFree._id }), 0);
    assert.ok(await User.findById(recentFree._id));
    assert.ok(await User.findById(verifiedOld._id));
    assert.ok(await User.findById(contributorOld._id));
    assert.ok(await User.findById(adminOld._id));

    const log = await AdminLog.findOne({ action: 'AUTO_RETENTION_PURGE' }).lean();
    assert.ok(log);
    assert.equal(log.category, 'system');
  });
});
