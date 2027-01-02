/**
 * ============================================
 * RutaQuilla - Suite Local de Auditoría de Seguridad / Pentest
 * ============================================
 *
 * 100% LOCAL:
 * - Usa node:test + node:assert/strict
 * - Servidores Express efímeros vinculados a 127.0.0.1:0
 * - MongoDB efímero en memoria (mongodb-memory-server)
 * - NUNCA contacta URLs de producción (rutaquilla.me, onrender.com, etc.)
 *
 * Ejecución (Windows PowerShell 5.1):
 *   $env:NODE_PATH="C:\ruta\a\server\node_modules"; node --test server/tests/securityAudit.test.js
 */

const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const crypto = require('node:crypto');
const express = require('express');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const mongoSanitize = require('express-mongo-sanitize');
const { MongoMemoryServer } = require('mongodb-memory-server');

// Forzar secretos efímeros solo para pruebas locales (nunca leer .env real)
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
process.env.MONITOR_SECRET = crypto.randomBytes(24).toString('hex');
process.env.KOFI_VERIFICATION_TOKEN = crypto.randomBytes(24).toString('hex');
delete process.env.TELEGRAM_BOT_TOKEN;
delete process.env.TELEGRAM_CHAT_ID;
delete process.env.MONGO_URI;

const security = require('../middleware/security');
const {
  apiRobotsHeader,
  antiScrapingGuard,
  routeHarvestingGuard,
  resetHarvestTrackerForTests,
} = require('../middleware/antiScraping');
const {
  recordSecurityEvent,
  getSecurityMetricsSnapshot,
  _resetStateForTests,
} = require('../services/telegramAlertService');
const { verifyToken, requireAdmin } = require('../middleware/authMiddleware');
const { JWT_SECRET } = require('../config/jwt');
const User = require('../models/UserModel');
const { AdminLog } = require('../models/AdminLogModel');
const { SystemConfig, invalidateSystemConfigCache } = require('../models/SystemConfigModel');
const userRoutes = require('../routes/userRoutes');
const donationRoutes = require('../routes/donationRoutes');
const marketingRoutes = require('../routes/marketingRoutes');

function sha256(val) {
  return crypto.createHash('sha256').update(String(val)).digest('hex');
}

function makeBase64Url(obj) {
  return Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
}

function makeUnsignedNoneJwt(payload) {
  return `${makeBase64Url({ alg: 'none', typ: 'JWT' })}.${makeBase64Url(payload)}.`;
}

function startEphemeralServer(app) {
  return new Promise((resolve, reject) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port, baseUrl: `http://127.0.0.1:${addr.port}` });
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

/**
 * Cliente HTTP crudo (127.0.0.1) que preserva cabeceras exactas
 * (User-Agent, Origin, Referer, X-Forwarded-For, X-RutaQuilla-Client).
 */
function rawRequest({ port, method = 'GET', path = '/', headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const payload =
      body === null || body === undefined
        ? null
        : typeof body === 'string'
          ? body
          : JSON.stringify(body);

    const reqHeaders = { ...headers };
    if (payload !== null && reqHeaders['Content-Type'] === undefined) {
      reqHeaders['Content-Type'] = 'application/json';
    }
    if (payload !== null) {
      reqHeaders['Content-Length'] = Buffer.byteLength(payload);
    }

    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        method,
        path,
        headers: reqHeaders,
      },
      (res) => {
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
      }
    );

    req.on('error', reject);
    if (payload !== null) req.write(payload);
    req.end();
  });
}

async function waitForDbWrite(ms = 80) {
  await new Promise((r) => setTimeout(r, ms));
}

describe('RutaQuilla Security Audit (100% Local)', () => {
  let mongod;

  before(async () => {
    mongod = await MongoMemoryServer.create();
    const uri = mongod.getUri();
    await mongoose.connect(uri);
  });

  after(async () => {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  beforeEach(async () => {
    resetHarvestTrackerForTests();
    _resetStateForTests();
    await User.deleteMany({});
    await AdminLog.deleteMany({});
    await SystemConfig.deleteMany({});
    invalidateSystemConfigCache();
  });

  // =========================================================================
  // A) IP Spoofing (X-Forwarded-For) y TRUSTED_PROXIES
  // =========================================================================
  describe('A) Spoofing de IP (X-Forwarded-For) y TRUSTED_PROXIES', () => {
    it('TRUSTED_PROXIES incluye loopback/linklocal/uniquelocal y rangos CIDR de Cloudflare', () => {
      assert.ok(Array.isArray(security.TRUSTED_PROXIES), 'security.TRUSTED_PROXIES debe ser un array exportado');
      assert.ok(security.TRUSTED_PROXIES.includes('loopback'));
      assert.ok(security.TRUSTED_PROXIES.includes('linklocal'));
      assert.ok(security.TRUSTED_PROXIES.includes('uniquelocal'));
      assert.ok(security.TRUSTED_PROXIES.includes('173.245.48.0/20'));
      assert.ok(security.TRUSTED_PROXIES.includes('104.16.0.0/13'));
      assert.ok(security.TRUSTED_PROXIES.includes('2400:cb00::/32'));
    });

    it('extractClientIp prioriza req.ip normalizado (limpiando ::ffff:) sobre X-Forwarded-For falsificado', () => {
      const fakeReq = {
        ip: '::ffff:198.51.100.42',
        headers: { 'x-forwarded-for': '1.1.1.1, 2.2.2.2' },
      };
      assert.equal(security.extractClientIp(fakeReq), '198.51.100.42');
    });

    it('resuelve IP real detrás de Cloudflare -> Render (10.193.83.133) e impide spoofing XFF', async () => {
      const app = express();
      assert.ok(security.TRUSTED_PROXIES, 'Falta TRUSTED_PROXIES en middleware/security.js');
      app.set('trust proxy', security.TRUSTED_PROXIES);
      app.get('/whoami', (req, res) => {
        res.json({
          reqIp: req.ip,
          extracted: security.extractClientIp(req),
        });
      });

      const { server, port } = await startEphemeralServer(app);
      try {
        // Cadena real: Cliente -> Cloudflare IP -> Render internal LB (10.193.83.133)
        const legit = await rawRequest({
          port,
          path: '/whoami',
          headers: {
            'X-Forwarded-For': '198.51.100.77, 104.16.1.2, 10.193.83.133',
          },
        });
        assert.equal(legit.status, 200);
        assert.equal(legit.json.extracted, '198.51.100.77');

        // Atacante inyecta X-Forwarded-For: 1.1.1.1, 2.2.2.2 delante de su IP real (198.51.100.88)
        const spoofed = await rawRequest({
          port,
          path: '/whoami',
          headers: {
            'X-Forwarded-For': '1.1.1.1, 2.2.2.2, 198.51.100.88, 104.16.1.2, 10.193.83.133',
          },
        });
        assert.equal(spoofed.status, 200);
        assert.equal(spoofed.json.extracted, '198.51.100.88');
        assert.notEqual(spoofed.json.extracted, '1.1.1.1');
        assert.notEqual(spoofed.json.extracted, '2.2.2.2');
      } finally {
        await closeServer(server);
      }
    });

    it('dos clientes distintos detrás de 10.193.83.133 NO comparten bucket de harvesting', async () => {
      const app = express();
      assert.ok(security.TRUSTED_PROXIES, 'Falta TRUSTED_PROXIES en middleware/security.js');
      app.set('trust proxy', security.TRUSTED_PROXIES);
      app.get('/api/routes/:id', routeHarvestingGuard, (req, res) => {
        res.json({ ok: true, id: req.params.id, ip: security.extractClientIp(req) });
      });

      const { server, port } = await startEphemeralServer(app);
      try {
        // Cliente A agota límite de >10 rutas en 60s
        let lastStatusA = 0;
        for (let i = 1; i <= 11; i += 1) {
          const r = await rawRequest({
            port,
            path: `/api/routes/route-${i}`,
            headers: {
              'X-Forwarded-For': '198.51.100.10, 104.16.5.5, 10.193.83.133',
            },
          });
          lastStatusA = r.status;
        }
        assert.equal(lastStatusA, 429);

        // Cliente B detrás del mismo Render LB 10.193.83.133 sigue pasando con 200
        const resB = await rawRequest({
          port,
          path: '/api/routes/route-1',
          headers: {
            'X-Forwarded-For': '198.51.100.20, 104.16.5.5, 10.193.83.133',
          },
        });
        assert.equal(resB.status, 200);
        assert.equal(resB.json.ip, '198.51.100.20');
      } finally {
        await closeServer(server);
      }
    });
  });

  // =========================================================================
  // B) Anti-Scraping y Harvesting
  // =========================================================================
  describe('B) Anti-Scraping y Harvesting', () => {
    it('bloquea UAs automatizados, UA corto/vacío, falta de X-RutaQuilla-Client y Origin malicioso en producción', async () => {
      const prevEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';

      const app = express();
      if (security.TRUSTED_PROXIES) {
        app.set('trust proxy', security.TRUSTED_PROXIES);
      }
      app.use('/api/', apiRobotsHeader);
      app.use('/api/', antiScrapingGuard);
      app.get('/api/routes', (req, res) => res.json({ ok: true }));
      app.post('/api/routes/navigate', (req, res) => res.json({ ok: true }));
      app.get('/api/reports/active', (req, res) => res.json({ ok: true }));
      app.get('/api/route-comments', (req, res) => res.json({ ok: true }));

      const { server, port } = await startEphemeralServer(app);
      try {
        const browserUA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36';
        const badUAs = [
          'curl/8.4.0',
          'python-requests/2.31.0',
          'Playwright/1.48',
          'Mozilla/5.0 HeadlessChrome/120.0.0.0',
          'GPTBot/1.0',
          'abc',
          '',
        ];

        for (const ua of badUAs) {
          const r = await rawRequest({
            port,
            path: '/api/routes',
            headers: {
              'User-Agent': ua,
              Origin: 'https://rutaquilla.me',
              'X-RutaQuilla-Client': 'web_desktop',
              'X-Forwarded-For': '203.0.113.5, 104.16.1.2, 10.193.83.133',
            },
          });
          assert.equal(r.status, 403, `Debió bloquear UA: "${ua}"`);
          assert.equal(r.headers['x-robots-tag'], 'noindex, nofollow, noarchive');
        }

        // Rutas protegidas sin X-RutaQuilla-Client o con Origin malicioso
        const protectedChecks = [
          { method: 'GET', path: '/api/routes' },
          { method: 'POST', path: '/api/routes/navigate' },
          { method: 'GET', path: '/api/reports/active' },
          { method: 'GET', path: '/api/route-comments' },
        ];

        for (const check of protectedChecks) {
          const noClient = await rawRequest({
            port,
            method: check.method,
            path: check.path,
            headers: {
              'User-Agent': browserUA,
              Origin: 'https://rutaquilla.me',
            },
          });
          assert.equal(noClient.status, 403, `Debió bloquear sin X-RutaQuilla-Client en ${check.path}`);

          const evilOrigin = await rawRequest({
            port,
            method: check.method,
            path: check.path,
            headers: {
              'User-Agent': browserUA,
              Origin: 'https://evil.com',
              'X-RutaQuilla-Client': 'web_desktop',
            },
          });
          assert.equal(evilOrigin.status, 403, `Debió bloquear Origin evil.com en ${check.path}`);
        }

        // Clientes legítimos deben seguir funcionando (Web escritorio, Web móvil / iOS PWA, Android Capacitor)
        const legitClients = [
          { origin: 'https://rutaquilla.me', platform: 'web_desktop' },
          { origin: 'https://www.rutaquilla.me', platform: 'web_mobile' },
          { origin: 'https://localhost', platform: 'android' },
          { origin: 'capacitor://localhost', platform: 'android' },
          { origin: 'http://localhost', platform: 'android' },
        ];

        for (const c of legitClients) {
          const okRes = await rawRequest({
            port,
            path: '/api/routes',
            headers: {
              'User-Agent': browserUA,
              Origin: c.origin,
              'X-RutaQuilla-Client': c.platform,
            },
          });
          assert.equal(okRes.status, 200, `Cliente legítimo rechazado: ${c.origin} / ${c.platform}`);
        }

        // Verificar que telegramAlertService guarda reason y ua en getSecurityMetricsSnapshot()
        const snap = getSecurityMetricsSnapshot();
        assert.ok(snap.last5m.scraper_block >= 1, 'Debe haber scraper_block registrado');
        assert.ok(Array.isArray(snap.recentAnomalies) && snap.recentAnomalies.length > 0);
        const anomaly = snap.recentAnomalies.find((a) => a.type === 'scraper_block');
        assert.ok(anomaly, 'Debe existir anomalía scraper_block');
        assert.ok(anomaly.reason, 'La anomalía debe incluir reason');
        assert.ok(typeof anomaly.ua === 'string', 'La anomalía debe incluir ua');
      } finally {
        process.env.NODE_ENV = prevEnv;
        await closeServer(server);
      }
    });

    it('detecta harvesting (>10 rutas/60s y >22 rutas/10m), responde 429 y registra SCRAPER_BLOCKED en AdminLog', async () => {
      const app = express();
      if (security.TRUSTED_PROXIES) {
        app.set('trust proxy', security.TRUSTED_PROXIES);
      }
      app.get('/api/routes/:id', routeHarvestingGuard, (req, res) => {
        res.json({ ok: true, id: req.params.id });
      });

      const { server, port } = await startEphemeralServer(app);
      try {
        // Caso 1: >10 rutas en 60s
        for (let i = 1; i <= 10; i += 1) {
          const r = await rawRequest({
            port,
            path: `/api/routes/r60-${i}`,
            headers: { 'X-Forwarded-For': '203.0.113.101, 104.16.1.2, 10.193.83.133' },
          });
          assert.equal(r.status, 200);
        }
        const blocked60 = await rawRequest({
          port,
          path: '/api/routes/r60-11',
          headers: { 'X-Forwarded-For': '203.0.113.101, 104.16.1.2, 10.193.83.133' },
        });
        assert.equal(blocked60.status, 429);
        assert.equal(blocked60.json.code, 'ROUTE_HARVEST_LIMIT');

        await waitForDbWrite(120);
        const harvestLog = await AdminLog.findOne({ action: 'SCRAPER_BLOCKED', category: 'security' });
        assert.ok(harvestLog, 'Debe registrarse SCRAPER_BLOCKED en AdminLog');

        // Caso 2: >22 rutas en 10m (espaciadas para no disparar la ventana de 60s)
        const realNow = Date.now;
        let fakeNow = realNow();
        Date.now = () => fakeNow;
        try {
          for (let i = 1; i <= 22; i += 1) {
            fakeNow += 20_000; // 20s entre cada petición -> máx 3 por minuto
            const r = await rawRequest({
              port,
              path: `/api/routes/r10m-${i}`,
              headers: { 'X-Forwarded-For': '203.0.113.102, 104.16.1.2, 10.193.83.133' },
            });
            assert.equal(r.status, 200, `Ruta ${i}/22 en 10m no debió bloquearse`);
          }
          fakeNow += 20_000;
          const blocked10m = await rawRequest({
            port,
            path: '/api/routes/r10m-23',
            headers: { 'X-Forwarded-For': '203.0.113.102, 104.16.1.2, 10.193.83.133' },
          });
          assert.equal(blocked10m.status, 429);
          assert.equal(blocked10m.json.code, 'ROUTE_HARVEST_LIMIT');
        } finally {
          Date.now = realNow;
        }
      } finally {
        await closeServer(server);
      }
    });
  });

  // =========================================================================
  // C) Fuerza bruta en Auth y OTPs de 6 dígitos
  // =========================================================================
  describe('C) Fuerza bruta en Auth y OTPs de 6 dígitos', () => {
    function buildAuthApp() {
      const app = express();
      if (security.TRUSTED_PROXIES) {
        app.set('trust proxy', security.TRUSTED_PROXIES);
      }
      app.use(express.json({ limit: '200kb' }));
      app.use(mongoSanitize({ replaceWith: '_' }));
      app.use(security.stripDangerousKeys);
      app.use('/api/users', userRoutes);
      return app;
    }

    it('ráfaga en /api/users/login bloquea cuenta (lockUntil), responde 429 y registra AUTH_LOCKOUT en AdminLog', async () => {
      await User.create({
        name: 'Usuario Prueba',
        email: 'victima@example.com',
        password: 'PasswordSegura123!',
        isVerified: true,
        role: 'free',
      });

      const app = buildAuthApp();
      const { server, port } = await startEphemeralServer(app);
      try {
        let got429 = false;
        for (let i = 0; i < 8; i += 1) {
          const r = await rawRequest({
            port,
            method: 'POST',
            path: '/api/users/login',
            headers: {
              'X-Forwarded-For': `198.51.100.${10 + i}, 104.16.1.2, 10.193.83.133`,
            },
            body: {
              email: 'victima@example.com',
              password: `WrongPassword${i}!`,
            },
          });
          if (r.status === 429) {
            got429 = true;
            break;
          }
        }
        assert.ok(got429, 'Debió devolver 429 tras múltiples intentos fallidos de login');

        const updated = await User.findOne({ email: 'victima@example.com' }).select('+lockUntil +failedLoginAttempts');
        assert.ok(updated.lockUntil && updated.lockUntil.getTime() > Date.now(), 'lockUntil debe estar establecido en el futuro');

        await waitForDbWrite(120);
        const lockoutLog = await AdminLog.findOne({ action: 'AUTH_LOCKOUT', category: 'security' });
        assert.ok(lockoutLog, 'Debe registrarse AUTH_LOCKOUT en AdminLog');
      } finally {
        await closeServer(server);
      }
    });

    it('fuerza bruta rotando IPs en /api/users/verify invalida el código tras 5 fallos', async () => {
      const realCode = '654321';
      await User.create({
        name: 'Verify Test',
        email: 'verify@example.com',
        password: 'PasswordSegura123!',
        isVerified: false,
        verificationCode: sha256(realCode),
        verificationCodeExpiry: new Date(Date.now() + 15 * 60 * 1000),
        verificationAttempts: 0,
      });

      const app = buildAuthApp();
      const { server, port } = await startEphemeralServer(app);
      try {
        for (let i = 1; i <= 5; i += 1) {
          const r = await rawRequest({
            port,
            method: 'POST',
            path: '/api/users/verify',
            headers: {
              'X-Forwarded-For': `198.51.100.${50 + i}, 104.16.1.2, 10.193.83.133`,
            },
            body: { email: 'verify@example.com', code: '000000' },
          });
          assert.ok(r.status === 400 || r.status === 429, `Intento ${i} debió fallar (status=${r.status})`);
        }

        // El 6to intento CON EL CÓDIGO CORRECTO debe fallar porque fue invalidado
        const sixth = await rawRequest({
          port,
          method: 'POST',
          path: '/api/users/verify',
          headers: {
            'X-Forwarded-For': '198.51.100.99, 104.16.1.2, 10.193.83.133',
          },
          body: { email: 'verify@example.com', code: realCode },
        });
        assert.ok(sixth.status >= 400, 'El código correcto debió quedar invalidado tras 5 fallos');

        const userAfter = await User.findOne({ email: 'verify@example.com' }).select('+verificationCode');
        assert.equal(userAfter.isVerified, false);
        assert.ok(!userAfter.verificationCode, 'verificationCode debe haberse eliminado de BD');
      } finally {
        await closeServer(server);
      }
    });

    it('fuerza bruta rotando IPs en /api/users/verify-2fa invalida OTP y registra ADMIN_2FA_FAILED', async () => {
      const realOtp = '918273';
      await User.create({
        name: 'Admin 2FA Test',
        email: 'admin2fa@example.com',
        password: 'PasswordSegura123!',
        role: 'admin',
        isVerified: true,
        loginOtpCode: sha256(realOtp),
        loginOtpExpiry: new Date(Date.now() + 10 * 60 * 1000),
        loginOtpAttempts: 0,
      });

      const app = buildAuthApp();
      const { server, port } = await startEphemeralServer(app);
      try {
        for (let i = 1; i <= 5; i += 1) {
          const r = await rawRequest({
            port,
            method: 'POST',
            path: '/api/users/verify-2fa',
            headers: {
              'X-Forwarded-For': `203.0.113.${10 + i}, 104.16.1.2, 10.193.83.133`,
            },
            body: { email: 'admin2fa@example.com', code: '111111' },
          });
          assert.ok(r.status === 400 || r.status === 401 || r.status === 429, `Intento 2FA ${i} debió fallar`);
        }

        const sixth = await rawRequest({
          port,
          method: 'POST',
          path: '/api/users/verify-2fa',
          headers: {
            'X-Forwarded-For': '203.0.113.99, 104.16.1.2, 10.193.83.133',
          },
          body: { email: 'admin2fa@example.com', code: realOtp },
        });
        assert.ok(sixth.status >= 400, 'OTP 2FA correcto debió quedar invalidado tras 5 fallos');

        const adminAfter = await User.findOne({ email: 'admin2fa@example.com' }).select('+loginOtpCode');
        assert.ok(!adminAfter.loginOtpCode, 'loginOtpCode debe haberse eliminado de BD');

        await waitForDbWrite(120);
        const failLog = await AdminLog.findOne({ action: 'ADMIN_2FA_FAILED', category: 'security' });
        assert.ok(failLog, 'Debe registrarse ADMIN_2FA_FAILED en AdminLog');
      } finally {
        await closeServer(server);
      }
    });

    it('fuerza bruta rotando IPs en /api/users/reset-password invalida código y reset válido incrementa tokenVersion', async () => {
      const realReset = '456789';
      await User.create({
        name: 'Reset Test',
        email: 'reset@example.com',
        password: 'PasswordSegura123!',
        isVerified: true,
        resetCode: sha256(realReset),
        resetCodeExpiry: new Date(Date.now() + 15 * 60 * 1000),
        resetAttempts: 0,
      });

      const app = buildAuthApp();
      const { server, port } = await startEphemeralServer(app);
      try {
        for (let i = 1; i <= 5; i += 1) {
          const r = await rawRequest({
            port,
            method: 'POST',
            path: '/api/users/reset-password',
            headers: {
              'X-Forwarded-For': `198.51.100.${120 + i}, 104.16.1.2, 10.193.83.133`,
            },
            body: {
              email: 'reset@example.com',
              code: '222222',
              newPassword: 'NewPassword999!',
            },
          });
          assert.ok(r.status === 400 || r.status === 429);
        }

        const sixth = await rawRequest({
          port,
          method: 'POST',
          path: '/api/users/reset-password',
          headers: {
            'X-Forwarded-For': '198.51.100.199, 104.16.1.2, 10.193.83.133',
          },
          body: {
            email: 'reset@example.com',
            code: realReset,
            newPassword: 'NewPassword999!',
          },
        });
        assert.ok(sixth.status >= 400, 'Código de reset correcto debió quedar invalidado tras 5 fallos');

        const userAfter = await User.findOne({ email: 'reset@example.com' }).select('+resetCode');
        assert.ok(!userAfter.resetCode, 'resetCode debe haberse eliminado de BD');

        // Ahora probar reset legítimo: debe incrementar tokenVersion
        const validReset = '777888';
        userAfter.resetCode = sha256(validReset);
        userAfter.resetCodeExpiry = new Date(Date.now() + 15 * 60 * 1000);
        userAfter.resetAttempts = 0;
        await userAfter.save();

        const okReset = await rawRequest({
          port,
          method: 'POST',
          path: '/api/users/reset-password',
          body: {
            email: 'reset@example.com',
            code: validReset,
            newPassword: 'NewPasswordOk123!',
          },
        });
        assert.equal(okReset.status, 200);
        const finalUser = await User.findOne({ email: 'reset@example.com' });
        assert.equal(finalUser.tokenVersion, 1, 'tokenVersion debe incrementarse tras resetPassword');
      } finally {
        await closeServer(server);
      }
    });
  });

  // =========================================================================
  // D) Inyección NoSQL, Prototype Pollution, JWT/Admin Bypass y Webhooks
  // =========================================================================
  describe('D) Inyección NoSQL, Prototype Pollution, JWT/Admin Bypass y Webhooks', () => {
    it('neutraliza inyección NoSQL en login y prototype pollution en body', async () => {
      await User.create({
        name: 'Target',
        email: 'target@example.com',
        password: 'RealPassword123!',
        isVerified: true,
      });

      const app = express();
      app.use(express.json());
      app.use(mongoSanitize({ replaceWith: '_' }));
      app.use(security.stripDangerousKeys);
      app.use('/api/users', userRoutes);
      app.post('/echo', (req, res) => {
        res.json({
          hasOwnProto: Object.prototype.hasOwnProperty.call(req.body, '__proto__'),
          keys: Object.keys(req.body),
        });
      });

      const { server, port } = await startEphemeralServer(app);
      try {
        const nosql = await rawRequest({
          port,
          method: 'POST',
          path: '/api/users/login',
          body: { email: { $gt: '' }, password: { $ne: '' } },
        });
        assert.ok(nosql.status === 400 || nosql.status === 401, `NoSQL injection no debe autenticar (status=${nosql.status})`);
        assert.equal(nosql.json?.token, undefined);

        const protoRes = await rawRequest({
          port,
          method: 'POST',
          path: '/echo',
          body: '{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted2":true}},"ok":1}',
        });
        assert.equal(protoRes.status, 200);
        assert.equal(({}).polluted, undefined);
        assert.equal(({}).polluted2, undefined);
        assert.deepEqual(protoRes.json.keys, ['ok']);
      } finally {
        await closeServer(server);
      }
    });

    it('rechaza JWT alg:none, secreto incorrecto, tokenVersion revocado y acceso admin por free/premium', async () => {
      const freeUser = await User.create({
        name: 'Free User',
        email: 'free@example.com',
        password: 'Password123!',
        role: 'free',
        isPremium: false,
        isVerified: true,
        tokenVersion: 2,
      });
      const premiumUser = await User.create({
        name: 'Premium User',
        email: 'premium@example.com',
        password: 'Password123!',
        role: 'premium',
        isPremium: true,
        isVerified: true,
        tokenVersion: 0,
      });

      const app = express();
      app.use(express.json());
      app.get('/api/admin/secret', verifyToken, requireAdmin, (req, res) => {
        res.json({ ok: true });
      });

      const { server, port } = await startEphemeralServer(app);
      try {
        // 1. JWT alg: "none"
        const noneToken = makeUnsignedNoneJwt({ id: String(freeUser._id), role: 'admin', tv: 2 });
        const rNone = await rawRequest({
          port,
          path: '/api/admin/secret',
          headers: { Authorization: `Bearer ${noneToken}` },
        });
        assert.equal(rNone.status, 401);

        // 2. JWT firmado con otro secreto
        const wrongSecretToken = jwt.sign(
          { id: String(freeUser._id), role: 'admin', tv: 2 },
          'otro-secreto-invalido-123456',
          { algorithm: 'HS256' }
        );
        const rWrong = await rawRequest({
          port,
          path: '/api/admin/secret',
          headers: { Authorization: `Bearer ${wrongSecretToken}` },
        });
        assert.equal(rWrong.status, 401);

        // 3. JWT con tokenVersion revocado
        const revokedToken = jwt.sign(
          { id: String(freeUser._id), tv: 1 },
          JWT_SECRET,
          { algorithm: 'HS256' }
        );
        const rRevoked = await rawRequest({
          port,
          path: '/api/admin/secret',
          headers: { Authorization: `Bearer ${revokedToken}` },
        });
        assert.equal(rRevoked.status, 401);
        assert.equal(rRevoked.json.code, 'TOKEN_REVOKED');

        // 4. Usuario free intentando /api/admin/*
        const freeToken = jwt.sign({ id: String(freeUser._id), tv: 2 }, JWT_SECRET, { algorithm: 'HS256' });
        const rFree = await rawRequest({
          port,
          path: '/api/admin/secret',
          headers: { Authorization: `Bearer ${freeToken}` },
        });
        assert.equal(rFree.status, 403);
        assert.equal(rFree.json.code, 'ADMIN_REQUIRED');

        // 5. Usuario premium intentando /api/admin/*
        const premToken = jwt.sign({ id: String(premiumUser._id), tv: 0 }, JWT_SECRET, { algorithm: 'HS256' });
        const rPrem = await rawRequest({
          port,
          path: '/api/admin/secret',
          headers: { Authorization: `Bearer ${premToken}` },
        });
        assert.equal(rPrem.status, 403);
        assert.equal(rPrem.json.code, 'ADMIN_REQUIRED');

        await waitForDbWrite(120);
        const deniedLogs = await AdminLog.find({ action: 'ADMIN_ACCESS_DENIED', category: 'security' });
        assert.ok(deniedLogs.length >= 2, 'Debe registrar ADMIN_ACCESS_DENIED para free y premium');
      } finally {
        await closeServer(server);
      }
    });

    it('webhooks y endpoints internos fallan cerrado sin secreto o con secreto inválido', async () => {
      await SystemConfig.create({
        key: 'global',
        marketing: { zapierFeedSecret: 'super-secret-zapier-test-token' },
      });

      const app = express();
      app.use(express.json());
      app.use(express.urlencoded({ extended: true }));
      app.use('/api/donations', donationRoutes);
      app.use('/api/marketing', marketingRoutes);

      // Replicar handler de monitor-summary o importar app si server.js lo exporta sin arrancar
      const serverModule = require('../server');
      const mainApp = serverModule.app || serverModule;

      const { server: apiServer, port: apiPort } = await startEphemeralServer(app);
      const { server: mainServer, port: mainPort } = await startEphemeralServer(mainApp);
      try {
        // Ko-fi webhook sin token e inválido
        const kofiMissing = await rawRequest({
          port: apiPort,
          method: 'POST',
          path: '/api/donations/kofi-webhook',
          body: { data: JSON.stringify({ message_id: 'm1' }) },
        });
        assert.ok(kofiMissing.status === 401 || kofiMissing.status === 403 || kofiMissing.status === 503);

        const kofiWrong = await rawRequest({
          port: apiPort,
          method: 'POST',
          path: '/api/donations/kofi-webhook',
          body: { data: JSON.stringify({ verification_token: 'invalid-token', message_id: 'm2' }) },
        });
        assert.ok(kofiWrong.status === 401 || kofiWrong.status === 403);

        // Zapier next-due sin secreto e inválido
        const zapierMissing = await rawRequest({
          port: apiPort,
          path: '/api/marketing/zapier/next-due',
        });
        assert.ok(zapierMissing.status === 401 || zapierMissing.status === 403 || zapierMissing.status === 503);

        const zapierWrong = await rawRequest({
          port: apiPort,
          path: '/api/marketing/zapier/next-due',
          headers: { 'x-zapier-secret': 'wrong-secret' },
        });
        assert.ok(zapierWrong.status === 401 || zapierWrong.status === 403);

        // /api/health/monitor-summary sin secreto e inválido
        const monMissing = await rawRequest({
          port: mainPort,
          path: '/api/health/monitor-summary',
        });
        assert.equal(monMissing.status, 401);

        const monWrong = await rawRequest({
          port: mainPort,
          path: '/api/health/monitor-summary',
          headers: { 'x-monitor-secret': 'wrong-monitor-secret' },
        });
        assert.equal(monWrong.status, 401);

        // Con secreto correcto debe responder 200
        const monOk = await rawRequest({
          port: mainPort,
          path: '/api/health/monitor-summary',
          headers: { 'x-monitor-secret': process.env.MONITOR_SECRET },
        });
        assert.equal(monOk.status, 200);
        assert.equal(monOk.json.success, true);

        // Verificar que no filtra stack traces en errores 400/500 fuera de development
        const malformed = await rawRequest({
          port: mainPort,
          method: 'POST',
          path: '/api/users/login',
          headers: { 'Content-Type': 'application/json' },
          body: '{malformed-json',
        });
        assert.equal(malformed.status, 400);
        assert.equal(malformed.json.stack, undefined);
      } finally {
        await closeServer(apiServer);
        await closeServer(mainServer);
      }
    });
  });

  // =========================================================================
  // E) Alertas de seguridad en AdminLog (telegramAlertService)
  // =========================================================================
  describe('E) Persistencia de alertas de seguridad en AdminLog', () => {
    it('registra SECURITY_ALERT en AdminLog cuando scraper_block alcanza el umbral', async () => {
      const prevThreshold = process.env.MONITOR_SCRAPER_THRESHOLD;
      process.env.MONITOR_SCRAPER_THRESHOLD = '2';
      try {
        recordSecurityEvent('scraper_block', {
          ip: '203.0.113.55',
          path: '/api/routes',
          reason: 'ua_scraper',
          ua: 'curl/8.4.0',
          origin: 'https://evil.com',
        });
        recordSecurityEvent('scraper_block', {
          ip: '203.0.113.55',
          path: '/api/routes',
          reason: 'ua_scraper',
          ua: 'curl/8.4.0',
          origin: 'https://evil.com',
        });

        await waitForDbWrite(150);
        const snap = getSecurityMetricsSnapshot();
        assert.equal(snap.last5m.scraper_block, 2);
        assert.equal(snap.recentAnomalies[0].reason, 'ua_scraper');
        assert.equal(snap.recentAnomalies[0].ua, 'curl/8.4.0');

        const alertLog = await AdminLog.findOne({
          action: { $in: ['SCRAPER_BLOCKED', 'SECURITY_ALERT'] },
          category: 'security',
        });
        assert.ok(alertLog, 'Debe registrarse SCRAPER_BLOCKED / SECURITY_ALERT en AdminLog al alcanzar umbral');
      } finally {
        if (prevThreshold === undefined) delete process.env.MONITOR_SCRAPER_THRESHOLD;
        else process.env.MONITOR_SCRAPER_THRESHOLD = prevThreshold;
      }
    });
  });
});
