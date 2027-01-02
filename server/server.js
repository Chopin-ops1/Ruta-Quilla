/**
 * ============================================
 * RutaQuilla - Servidor Express Principal
 * ============================================
 * 
 * Configuración principal del servidor Express con:
 * - MongoDB en memoria (mongodb-memory-server)
 * - CORS para desarrollo local
 * - Compresión gzip para redes 3G/4G lentas
 * - Rate limiting para protección básica
 * - Auto-seed de datos en el primer inicio
 * - Servir archivos estáticos del frontend en producción
 * 
 * Optimizado para baja latencia en conexiones inestables:
 * - Compresión de respuestas HTTP
 * - Payloads JSON mínimos
 * - Pool de conexiones MongoDB configurado
 */

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const express = require('express');
const cors = require('cors');
const compression = require('compression');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const mongoSanitize = require('express-mongo-sanitize');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const mongoose = require('mongoose');

const { connectDatabase, disconnectDatabase } = require('./config/database');

// Importar rutas
const routeRoutes = require('./routes/routeRoutes');
const userRoutes = require('./routes/userRoutes');
const mapRoutes = require('./routes/mapRoutes');
const adminRoutes = require('./routes/adminRoutes');
const communityRoutes = require('./routes/communityRoutes');
const reportRoutes = require('./routes/reportRoutes');
const marketingRoutes = require('./routes/marketingRoutes');
const donationRoutes = require('./routes/donationRoutes');
const routeCommentRoutes = require('./routes/routeCommentRoutes');

// Traffic tracker middleware
const { trafficTracker, flushTelemetry, getLiveSnapshot, getTelemetryRange } = require('./middleware/trafficTracker');
const { startSocialScheduler } = require('./services/socialScheduler');
const { startDataRetentionScheduler, stopDataRetentionScheduler } = require('./services/dataRetentionService');
const {
  recordSecurityEvent,
  sendTelegramAlert,
  startResourceMonitor,
  stopResourceMonitor,
  getSystemMetricsSnapshot,
  getSecurityMetricsSnapshot,
} = require('./services/telegramAlertService');
const {
  TRUSTED_PROXIES,
  stripDangerousKeys,
  preventParamPollution,
  noStoreHeaders,
  extractClientIp,
} = require('./middleware/security');
const { apiRobotsHeader, antiScrapingGuard } = require('./middleware/antiScraping');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', TRUSTED_PROXIES);
const PORT = process.env.PORT || 5000;

// Monitor de respuestas 429 (rate limit) y 5xx para alertas en Telegram
app.use((req, res, next) => {
  res.on('finish', () => {
    const urlPath = (req.originalUrl || req.path || '').split('?')[0];
    if (res.statusCode === 429) {
      const isAuth = urlPath.startsWith('/api/users/');
      recordSecurityEvent(isAuth ? 'auth_rate_limit' : 'rate_limit', {
        ip: extractClientIp(req),
        path: urlPath,
      });
    } else if (res.statusCode >= 500) {
      recordSecurityEvent('server_error_5xx', {
        ip: extractClientIp(req),
        path: urlPath,
        status: res.statusCode,
      });
    }
  });
  next();
});

// ============================================
// Middlewares Globales
// ============================================

/**
 * Helmet: Configura headers HTTP de seguridad.
 * Deshabilitamos contentSecurityPolicy en desarrollo
 * para permitir carga de tiles del mapa desde CDNs.
 */
const isProduction = process.env.NODE_ENV === 'production';
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: isProduction
        ? ["'self'", 'https://challenges.cloudflare.com', 'https://accounts.google.com']
        : ["'self'", "'unsafe-inline'", "'unsafe-eval'", 'https://challenges.cloudflare.com', 'https://accounts.google.com'],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com', 'https://accounts.google.com'],
      imgSrc: [
        "'self'", 'data:', 'blob:',
        '*.openstreetmap.org',
        '*.tile.openstreetmap.org',
        'tiles.stadiamaps.com',
        'https://tiles.openfreemap.org',
        '*.cartocdn.com',
        '*.googleapis.com',
        '*.gstatic.com',
        '*.google.com',
        'https://*.googleusercontent.com',
        'https://*.onrender.com',
        'https://media.rutaquilla.me',
        'https://*.r2.dev',
      ],
      mediaSrc: ["'self'", 'blob:', 'data:', 'https://*.onrender.com', 'https://media.rutaquilla.me', 'https://*.r2.dev'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'https://tiles.openfreemap.org'],
      workerSrc: ["'self'", 'blob:'],
      childSrc: ["'self'", 'blob:'],
      connectSrc: [
        "'self'",
        'blob:',
        'data:',
        'https://challenges.cloudflare.com',
        'https://accounts.google.com',
        'https://tiles.openfreemap.org',
        'https://photon.komoot.io',
        'https://nominatim.openstreetmap.org',
        'https://geocode.arcgis.com',
        'https://router.project-osrm.org',
        'https://routing.openstreetmap.de',
        'https://valhalla1.openstreetmap.de',
        'https://overpass-api.de',
        'https://basemaps.cartocdn.com',
        'https://maps.googleapis.com',
        'https://roads.googleapis.com',
        'https://places.googleapis.com',
        'https://*.onrender.com',
        'https://rutaquilla.me',
        'https://app.rutaquilla.me',
        'https://us.i.posthog.com',
        'https://eu.i.posthog.com',
        'https://media.rutaquilla.me',
        'https://*.r2.dev',
      ],
      frameSrc: ['https://challenges.cloudflare.com', 'https://accounts.google.com'],
      frameAncestors: ["'none'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
    },
  },
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  hsts: isProduction ? { maxAge: 31536000, includeSubDomains: true, preload: true } : false,
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
}));

app.use((req, res, next) => {
  res.setHeader(
    'Permissions-Policy',
    'camera=(), microphone=(), payment=(), usb=(), geolocation=(self)'
  );
  next();
});

/**
 * Compresión gzip: Reduce el tamaño de las respuestas HTTP.
 * Crítico para usuarios con conexiones 3G/4G en Barranquilla.
 * Un payload de 50KB se puede reducir a ~10KB con gzip.
 */
app.use(compression({
  level: 6, // Balance entre velocidad de compresión y ratio
  threshold: 1024, // Solo comprimir respuestas > 1KB
  filter: (req, res) => {
    // Comprimir JSON y texto, no imágenes/binarios
    if (req.headers['x-no-compression']) return false;
    return compression.filter(req, res);
  },
}));

/**
 * CORS: Permitir requests del frontend de desarrollo.
 * En producción, restringir a dominios específicos.
 */
app.use(cors({
  origin: process.env.NODE_ENV === 'production'
    ? [
        'https://rutaquilla.me',
        'https://www.rutaquilla.me',
        'https://app.rutaquilla.me',
        'https://localhost',
        'capacitor://localhost',
        'http://localhost',
        // Render.com static site (actualizar con la URL real después del deploy)
        process.env.CLIENT_URL,
      ].filter(Boolean)
    : ['http://localhost:5173', 'http://localhost:3000', 'http://127.0.0.1:5173'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-RutaQuilla-Client', 'X-RutaQuilla-Session'],
}));

/**
 * Rate Limiting: Protección contra abuso de la API.
 * Limita a 100 requests por IP cada 15 minutos.
 */
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 240 : 400,
  message: {
    success: false,
    message: 'Demasiadas solicitudes. Intenta de nuevo en 15 minutos.',
    code: 'RATE_LIMIT',
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => {
    const urlPath = (req.originalUrl || req.path || '').split('?')[0];
    return (
      urlPath === '/api/health' ||
      urlPath === '/api/health/monitor-summary' ||
      urlPath === '/api/ping' ||
      urlPath === '/api/donations/kofi-webhook' ||
      urlPath === '/api/maps/public-config' ||
      urlPath === '/api/maps/heartbeat' ||
      urlPath === '/api/users/form-token' ||
      urlPath === '/api/maps/geocode' ||
      urlPath === '/api/maps/reverse' ||
      urlPath === '/api/maps/pois' ||
      urlPath === '/api/maps/transmetro-stops' ||
      urlPath === '/api/maps/road-safety' ||
      urlPath === '/api/routes/navigate'
    );
  },
});

// Rate limit dedicado para escrituras administrativas (POST/PUT/PATCH/DELETE)
const adminWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 80,
  skip: (req) => req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS',
  message: { success: false, message: 'Límite de cambios administrativos alcanzado. Espera unos minutos.', code: 'ADMIN_RATE_LIMIT' },
  standardHeaders: true, legacyHeaders: false,
});

// Rate limit dedicado para geocoding/autocompletado en vivo
const geocodeLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  message: { success: false, message: 'Demasiadas búsquedas en poco tiempo. Espera un momento.', code: 'GEOCODE_RATE_LIMIT' },
  standardHeaders: true, legacyHeaders: false,
});

// Stricter limit for auth endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { success: false, message: 'Demasiados intentos. Espera 15 minutos.', code: 'AUTH_RATE_LIMIT' },
  standardHeaders: true, legacyHeaders: false,
});

// Stricter limit for verification code resends
const resendLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { success: false, message: 'Demasiados reenvíos de código. Espera 15 minutos.', code: 'RESEND_RATE_LIMIT' },
  standardHeaders: true, legacyHeaders: false,
});

// Rate limit for GPS capture (prevent flooding)
const captureLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10, // Max 10 captures per hour per IP
  message: { success: false, message: 'Límite de capturas alcanzado. Intenta en 1 hora.', code: 'CAPTURE_RATE_LIMIT' },
  standardHeaders: true, legacyHeaders: false,
});

// Rate limit dedicado para reportes de aportes/donaciones
const donationClaimLimiter = rateLimit({
  windowMs: 30 * 60 * 1000,
  max: 6,
  message: { success: false, message: 'Demasiados avisos enviados. Espera unos minutos antes de reintentar.', code: 'DONATION_RATE_LIMIT' },
  standardHeaders: true, legacyHeaders: false,
});

// Rate limit para catálogos públicos y datos de mapa anti-scraping
const catalogDataLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 35 : 300,
  message: { success: false, message: 'Demasiadas consultas al catálogo. Intenta más tarde.', code: 'CATALOG_RATE_LIMIT' },
  standardHeaders: true, legacyHeaders: false,
});

app.use('/api/', apiRobotsHeader);
app.use('/api/', antiScrapingGuard);

app.use('/api/users/login', authLimiter);
app.use('/api/users/google', authLimiter);
app.use('/api/users/register', authLimiter);
app.use('/api/users/verify', authLimiter);
app.use('/api/users/verify-2fa', authLimiter);
app.use('/api/users/reset-password', authLimiter);
app.use('/api/users/resend-code', resendLimiter);
app.use('/api/users/forgot-password', resendLimiter);
app.use('/api/donations/claim', donationClaimLimiter);
app.use('/api/users/me', authLimiter);
app.use('/api/users/form-token', geocodeLimiter);
app.use('/api/routes/capture', captureLimiter);
app.use('/api/maps/public-config', geocodeLimiter);
app.use('/api/maps/geocode', geocodeLimiter);
app.use('/api/maps/reverse', geocodeLimiter);
app.use('/api/maps/pois', geocodeLimiter);
app.use('/api/maps/transmetro-stops', catalogDataLimiter);
app.use('/api/maps/road-safety', catalogDataLimiter);
app.get('/api/maps/risk-zones', catalogDataLimiter);
app.use('/api/community/leaderboard', catalogDataLimiter);
app.use('/api/community/feed', catalogDataLimiter);
app.use('/api/admin', adminWriteLimiter);
app.use('/api/', limiter);

// Parsear JSON con límite de tamaño
app.use(express.json({ limit: '200kb' }));
app.use(express.urlencoded({ extended: true, limit: '200kb' }));

// Sanitize MongoDB query operators from user input (prevent NoSQL injection)
app.use(mongoSanitize({ replaceWith: '_' }));
app.use(stripDangerousKeys);
app.use(preventParamPollution);
app.use('/api/admin', noStoreHeaders);
app.use('/api/users', noStoreHeaders);

// Logging de requests en desarrollo
if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}

// ============================================
// Rutas de la API
// ============================================

// Traffic tracker (count requests per hour for admin dashboard)
app.use(trafficTracker);

app.use('/api/routes', routeRoutes);
app.use('/api/users', userRoutes);
app.use('/api/maps', mapRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/community', communityRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/marketing', marketingRoutes);
app.use('/api/donations', donationRoutes);
app.use('/api/route-comments', routeCommentRoutes);

// Endpoint de ping ultraligero para health checks de Render
// y para cron jobs de keep-alive (respuesta mínima, sin consulta a DB)
//
// KEEP-ALIVE SETUP (evitar que Render duerma el server):
// 1. Ir a https://cron-job.org (gratis, sin tarjeta)
// 2. Crear cuenta → "Create Cron Job"
// 3. URL: https://rutaquilla-api.onrender.com/api/ping
// 4. Schedule: Every 14 minutes (*/14 * * * *)
// 5. Activar → listo, el server nunca se duerme
app.get('/api/ping', (req, res) => {
  // Log discreto para verificar que el keep-alive funciona
  if (process.env.NODE_ENV === 'production') {
    console.log(`🏓 ping @ ${new Date().toLocaleTimeString('es-CO', { timeZone: 'America/Bogota' })}`);
  }
  res.status(200).send('pong');
});

// Endpoint de salud del servidor (sin exponer detalles internos)
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'RutaQuilla API funcionando correctamente 🚌',
    timestamp: new Date().toISOString(),
  });
});

// Resumen interno protegido para monitoreo externo (Cloudflare Worker / cron)
app.get('/api/health/monitor-summary', async (req, res) => {
  const configuredSecret = String(process.env.MONITOR_SECRET || '').trim();
  if (!configuredSecret) {
    return res.status(503).json({
      success: false,
      message: 'Monitor no configurado',
    });
  }

  const providedSecret = String(req.headers['x-monitor-secret'] || '');
  const expectedBuf = Buffer.from(configuredSecret, 'utf8');
  const providedBuf = Buffer.from(providedSecret, 'utf8');
  if (
    expectedBuf.length !== providedBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, providedBuf)
  ) {
    return res.status(401).json({
      success: false,
      message: 'No autorizado',
    });
  }

  res.setHeader('Cache-Control', 'no-store');

  let traffic24h = { totalRequests: null, totalErrors: null, avgLatencyMs: null };
  try {
    const telemetry = await getTelemetryRange('24h');
    traffic24h = {
      totalRequests: telemetry?.totals?.requests ?? telemetry?.summary?.totalRequests ?? null,
      totalErrors: telemetry?.totals?.errors ?? telemetry?.summary?.totalErrors ?? null,
      avgLatencyMs: telemetry?.totals?.avgLatencyMs ?? telemetry?.summary?.avgLatencyMs ?? null,
    };
  } catch {
    // Si MongoDB está lento, devolvemos métricas en memoria sin fallar
  }

  return res.json({
    success: true,
    timestamp: new Date().toISOString(),
    system: getSystemMetricsSnapshot(),
    security: getSecurityMetricsSnapshot(),
    live: getLiveSnapshot(),
    traffic24h,
  });
});

// ============================================
// Descarga oficial del APK fuera de Render
// ============================================
// El APK se aloja en GitHub Releases para no consumir el ancho de banda
// de Render. Se mantiene esta ruta por compatibilidad con enlaces antiguos.
app.get('/downloads/RutaQuilla.apk', (req, res) => {
  res.redirect(
    302,
    'https://app.rutaquilla.me/downloads/RutaQuilla.apk'
  );
});

// ============================================
// Servir Frontend en Producción (si existe client/dist)
// ============================================
const clientDistIndex = path.join(__dirname, '..', 'client', 'dist', 'index.html');
function isBlockedStaticPath(rawPath) {
  let decoded = String(rawPath || '');
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    return true;
  }
  const normalized = decoded.replace(/\\/g, '/').split('?')[0];
  return normalized.split('/').some((seg) => {
    if (!seg) return false;
    const lower = seg.toLowerCase();
    return (
      lower.startsWith('.') ||
      lower.endsWith('.map') ||
      lower.startsWith('.env') ||
      lower.startsWith('.git')
    );
  });
}

if (process.env.NODE_ENV === 'production' && fs.existsSync(clientDistIndex)) {
  app.use((req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    if (isBlockedStaticPath(req.path)) {
      return res.status(404).json({
        success: false,
        message: 'Endpoint no encontrado',
      });
    }
    return next();
  });
  app.use(express.static(path.join(__dirname, '..', 'client', 'dist'), {
    dotfiles: 'deny',
    setHeaders: (res, filePath) => {
      if (/[\\/](assets)[\\/]/i.test(filePath)) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      } else if (/[\\/](media|audio)[\\/]/i.test(filePath)) {
        res.setHeader('Cache-Control', 'public, max-age=604800');
      } else if (filePath.endsWith('.html')) {
        res.setHeader('Cache-Control', 'no-cache');
      }
    },
  }));
  app.get('*', (req, res) => {
    if (isBlockedStaticPath(req.path)) {
      return res.status(404).json({
        success: false,
        message: 'Endpoint no encontrado',
      });
    }
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(clientDistIndex);
  });
} else {
  // Cuando el backend corre como API independiente (ej. en Render)
  app.get('/', (req, res) => {
    res.json({
      success: true,
      service: 'RutaQuilla API Server',
      status: 'active',
      endpoints: {
        ping: '/api/ping',
        health: '/api/health',
        routes: '/api/routes',
      },
    });
  });
}

// ============================================
// Manejo de Errores Global
// ============================================

// Ruta no encontrada
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Endpoint no encontrado',
  });
});

// Error handler global
app.use((err, req, res, next) => {
  if (err instanceof URIError || (err instanceof SyntaxError && err.status === 400 && 'body' in err)) {
    return res.status(400).json({
      success: false,
      message: 'Solicitud malformada',
    });
  }
  if (err?.type === 'entity.too.large' || err?.status === 413) {
    return res.status(413).json({
      success: false,
      message: 'El contenido enviado excede el tamaño permitido',
    });
  }
  console.error('Error no manejado:', err);
  const isDev = process.env.NODE_ENV === 'development';
  res.status(500).json({
    success: false,
    message: 'Error interno del servidor',
    ...(isDev ? { error: err.message } : {}),
  });
});

// ============================================
// Inicialización del Servidor
// ============================================

/**
 * Función de seed automático: Poblado de datos de demostración
 * 
 * SEGURIDAD: Este seed es idempotente — no borra ni re-crea datos existentes.
 * - Si ya hay rutas en la DB → se salta (no sobreescribe datos de Atlas)
 * - Si la DB está vacía (memory server o Atlas fresco) → inserta datos seed
 * - Usuarios demo: solo se crean si NO existen ya (por email)
 *   Esto evita que los _id cambien y se invaliden los tokens JWT activos.
 */
async function seedDatabase() {
  const Route = require('./models/RouteModel');
  const User = require('./models/UserModel');

  const routeCount = await Route.countDocuments();
  
  if (routeCount > 0) {
    console.log(`📊 Base de datos ya tiene ${routeCount} rutas — seed omitido`);
    return;
  }

  console.log('📦 Base de datos vacía. Ejecutando seed automático...');
  
  try {
    // Cargar rutas
    const fs = require('fs');
    const path = require('path');
    const seedData = require('./data/seed.json');
    let routesList = [];
    try {
      const v5Path = path.join(__dirname, 'data', 'routes_v5.json');
      const newRoutesPath = path.join(__dirname, 'data', 'routes_new.json');
      if (fs.existsSync(v5Path)) {
        routesList = JSON.parse(fs.readFileSync(v5Path, 'utf8'));
        console.log(`  📂 Cargadas ${routesList.length} rutas desde routes_v5.json (v5 geocodificadas)`);
      } else if (fs.existsSync(newRoutesPath)) {
        routesList = JSON.parse(fs.readFileSync(newRoutesPath, 'utf8'));
        console.log(`  📂 Cargadas ${routesList.length} rutas desde routes_new.json`);
      } else {
        routesList = seedData.routes || [];
        console.log(`  📂 Cargadas ${routesList.length} rutas desde seed.json`);
      }
    } catch (e) {
      console.log('⚠️ Error al cargar rutas:', e.message);
      routesList = seedData.routes || [];
    }
    
    // Insertar rutas
    if (routesList.length > 0) {
      await Route.insertMany(routesList);
      console.log(`  ✅ ${routesList.length} rutas insertadas en DB`);
    }

    // Crear usuarios de demo solo fuera de producción
    if (!isProduction && seedData.users && seedData.users.length > 0) {
      let created = 0;
      for (const userData of seedData.users) {
        const exists = await User.findOne({ email: userData.email.toLowerCase() });
        if (!exists) {
          const user = new User(userData);
          await user.save(); // Usa el pre-save hook para hashear passwords
          created++;
        }
      }
      console.log(`  ✅ ${created}/${seedData.users.length} usuarios de demo creados (${seedData.users.length - created} ya existían)`);
    }

    console.log('🌱 Seed completado exitosamente');
  } catch (error) {
    console.error('❌ Error en seed:', error.message);
  }
}

/**
 * Arrancar servidor:
 * 1. Conectar MongoDB en memoria
 * 2. Poblar datos de demo
 * 3. Iniciar Express en el puerto configurado
 */
async function startServer() {
  try {
    // Paso 1: Conectar base de datos
    await connectDatabase();

    // Paso 2: Poblar datos de demostración
    await seedDatabase();
    startSocialScheduler();
    startDataRetentionScheduler();
    startResourceMonitor();

    if (isProduction) {
      mongoose.connection.on('disconnected', () => {
        void sendTelegramAlert('mongo_disconnected', '🗄️ MongoDB desconectado', [
          'El backend en Render perdió la conexión con MongoDB.',
          'Verifica Atlas y los logs del servicio rutaquilla-api.',
        ]).catch(() => {});
      });
    }

    // Paso 3: Iniciar servidor HTTP vinculando explícitamente a 0.0.0.0 para plataformas Cloud
    const server = app.listen(PORT, '0.0.0.0', () => {
      console.log('');
      console.log('============================================');
      console.log('  🚌 RutaQuilla API Server');
      console.log('============================================');
      console.log(`  📡 Puerto:     ${PORT}`);
      console.log(`  🌍 Entorno:    ${process.env.NODE_ENV || 'development'}`);
      console.log(`  📚 API Base:   http://localhost:${PORT}/api`);
      console.log(`  💊 Health:     http://localhost:${PORT}/api/health`);
      console.log('============================================');
      console.log('');

      if (isProduction && process.env.TELEGRAM_NOTIFY_BOOT !== 'false') {
        void sendTelegramAlert(
          'server_boot',
          '🟢 RutaQuilla API iniciado / reiniciado',
          [
            `Entorno: ${process.env.NODE_ENV || 'production'}`,
            `Puerto: ${PORT}`,
          ],
          { bypassCooldown: true }
        ).catch(() => {});
      }
    });

    // Manejo de señales de cierre graceful
    const gracefulShutdown = async (signal) => {
      console.log(`\n${signal} recibido. Cerrando servidor...`);
      stopResourceMonitor();
      stopDataRetentionScheduler();
      server.close(async () => {
        await flushTelemetry();
        await disconnectDatabase();
        console.log('👋 Servidor cerrado correctamente');
        process.exit(0);
      });
    };

    process.on('SIGINT', () => gracefulShutdown('SIGINT'));
    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

    // Prevent server crashes from killing the process
    // An uncaught exception in a route handler would normally crash Node.js,
    // causing a full restart → memory DB wipe → all sessions invalidated.
    process.on('uncaughtException', async (err) => {
      console.error('🔴 Uncaught Exception:', err.message);
      console.error(err.stack);
      if (isProduction) {
        await Promise.race([
          sendTelegramAlert(
            'uncaught_exception',
            '💥 Uncaught Exception en RutaQuilla API',
            [err?.message || 'Error desconocido'],
            { bypassCooldown: true }
          ).catch(() => {}),
          new Promise((resolve) => setTimeout(resolve, 2000)),
        ]);
        process.exit(1);
      }
    });

    process.on('unhandledRejection', (reason, promise) => {
      console.error('🔴 Unhandled Promise Rejection (servidor NO reiniciado):', reason);
    });

  } catch (error) {
    console.error('❌ Error al iniciar el servidor:', error);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = app;
module.exports.app = app;
module.exports.startServer = startServer;
