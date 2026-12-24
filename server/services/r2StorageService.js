/**
 * ============================================
 * RutaQuilla - Servicio de Almacenamiento Cloudflare R2
 * ============================================
 *
 * Cliente S3-compatible para Cloudflare R2 con inicialización perezosa (lazy-init)
 * y feature-flag automático: si faltan variables de entorno, el servidor arranca
 * con normalidad y los callers hacen fallback silencioso.
 */

const {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  DeleteObjectCommand,
} = require('@aws-sdk/client-s3');

let cachedClient = null;
let cachedConfigKey = '';

function normalizePublicUrl(raw) {
  return String(raw || '').trim().replace(/\/+$/, '');
}

function getR2Config() {
  const accountId = String(process.env.R2_ACCOUNT_ID || '').trim();
  const accessKeyId = String(process.env.R2_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = String(process.env.R2_SECRET_ACCESS_KEY || '').trim();
  const bucketName = String(process.env.R2_BUCKET_NAME || '').trim();
  const publicUrl = normalizePublicUrl(process.env.R2_PUBLIC_URL);

  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    bucketName,
    publicUrl,
  };
}

function isR2Configured() {
  const cfg = getR2Config();
  return Boolean(
    cfg.accountId &&
    cfg.accessKeyId &&
    cfg.secretAccessKey &&
    cfg.bucketName &&
    cfg.publicUrl
  );
}

function getR2PublicOrigin() {
  const { publicUrl } = getR2Config();
  if (!publicUrl) return '';
  try {
    return new URL(publicUrl).origin;
  } catch {
    return '';
  }
}

function getR2Status() {
  const { bucketName } = getR2Config();
  return {
    configured: isR2Configured(),
    bucket: bucketName || null,
    publicOrigin: getR2PublicOrigin() || null,
  };
}

function getS3Client() {
  const cfg = getR2Config();
  if (!cfg.accountId || !cfg.accessKeyId || !cfg.secretAccessKey) {
    throw new Error('Cloudflare R2 no está configurado');
  }

  const configKey = `${cfg.accountId}:${cfg.accessKeyId}:${cfg.secretAccessKey}`;
  if (!cachedClient || cachedConfigKey !== configKey) {
    cachedClient = new S3Client({
      region: 'auto',
      endpoint: `https://${cfg.accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: cfg.accessKeyId,
        secretAccessKey: cfg.secretAccessKey,
      },
    });
    cachedConfigKey = configKey;
  }

  return cachedClient;
}

function normalizeObjectKey(key) {
  return String(key || '').trim().replace(/^\/+/, '');
}

function isNotFoundError(err) {
  const status = err?.$metadata?.httpStatusCode;
  const code = err?.name || err?.Code || err?.code;
  return status === 404 || code === 'NoSuchKey' || code === 'NotFound';
}

async function uploadObject({ key, body, contentType, cacheControl }) {
  if (!isR2Configured()) {
    throw new Error('Cloudflare R2 no está configurado');
  }

  const cfg = getR2Config();
  const normalizedKey = normalizeObjectKey(key);
  if (!normalizedKey) {
    throw new Error('La clave del objeto R2 es requerida');
  }

  const params = {
    Bucket: cfg.bucketName,
    Key: normalizedKey,
    Body: body,
  };
  if (contentType) params.ContentType = contentType;
  if (cacheControl) params.CacheControl = cacheControl;

  await getS3Client().send(new PutObjectCommand(params));

  return {
    key: normalizedKey,
    url: `${cfg.publicUrl}/${normalizedKey}`,
  };
}

async function getObjectBuffer(key) {
  if (!isR2Configured()) return null;

  const cfg = getR2Config();
  const normalizedKey = normalizeObjectKey(key);
  if (!normalizedKey) return null;

  try {
    const response = await getS3Client().send(
      new GetObjectCommand({
        Bucket: cfg.bucketName,
        Key: normalizedKey,
      })
    );

    if (!response?.Body) return null;

    if (typeof response.Body.transformToByteArray === 'function') {
      const bytes = await response.Body.transformToByteArray();
      return Buffer.from(bytes);
    }

    const chunks = [];
    for await (const chunk of response.Body) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  } catch (err) {
    if (isNotFoundError(err)) return null;
    throw err;
  }
}

async function objectExists(key) {
  if (!isR2Configured()) return false;

  const cfg = getR2Config();
  const normalizedKey = normalizeObjectKey(key);
  if (!normalizedKey) return false;

  try {
    await getS3Client().send(
      new HeadObjectCommand({
        Bucket: cfg.bucketName,
        Key: normalizedKey,
      })
    );
    return true;
  } catch (err) {
    if (isNotFoundError(err)) return false;
    throw err;
  }
}

async function deleteObject(key) {
  if (!isR2Configured()) return false;

  const cfg = getR2Config();
  const normalizedKey = normalizeObjectKey(key);
  if (!normalizedKey) return false;

  await getS3Client().send(
    new DeleteObjectCommand({
      Bucket: cfg.bucketName,
      Key: normalizedKey,
    })
  );
  return true;
}

module.exports = {
  isR2Configured,
  getR2PublicOrigin,
  getR2Status,
  uploadObject,
  getObjectBuffer,
  objectExists,
  deleteObject,
};
