/**
 * ============================================
 * RutaQuilla - Bus Photo Resolver
 * ============================================
 *
 * Resuelve la foto de un bus con cascada limpia:
 * 1. `route.busPhotoUrl` (o `route.imagenBus`) proveniente del backend
 * 2. `busPhotoCatalog` por `externalId` / `codigo` normalizado
 * 3. `busPhotoCatalog` por operador normalizado (con alias de `operatorBrand.js`)
 * 4. Fallback inmediato a librea cromática oficial (sin imagen rota)
 */

import { getOperatorBrand } from './operatorBrand';
import {
  ROUTE_PHOTO_CATALOG,
  OPERATOR_PHOTO_CATALOG,
  OPERATOR_PHOTO_ALIASES,
  TRANSMETRO_COMMONS_META,
} from '../data/busPhotoCatalog';

// Caché en memoria de URLs que fallaron en esta sesión (evita reintentos 404 / parpadeos)
const FAILED_PHOTO_URLS = new Set();

export function hasBusPhotoFailed(url) {
  return Boolean(url) && FAILED_PHOTO_URLS.has(url);
}

export function markBusPhotoFailed(url) {
  if (url) FAILED_PHOTO_URLS.add(url);
}

export function normalizeOperatorKey(str) {
  const base = String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  if (!base) return '';
  return OPERATOR_PHOTO_ALIASES[base] || base;
}

export function normalizeRouteCodeKey(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

function extractAmbBaseCode(str) {
  const raw = String(str || '').trim().toUpperCase();
  if (!raw) return '';
  // Ej: "A10-4114 A" -> "A10", "C-14" -> "C14", "A8-1" -> "A81"
  const head = raw.split(/\s+/)[0] || '';
  const withoutAmbSuffix = head.replace(/-\d{3,4}$/, '');
  return normalizeRouteCodeKey(withoutAmbSuffix);
}

function isTransmetroFeeder(route) {
  const code = String(route?.codigo || '').trim().toUpperCase();
  return /^(A\d|U\d)/.test(code);
}

export function resolveBusPhoto(route) {
  const operatorName = route?.operador || route?.company || '';
  const routeCode = route?.codigo || '';
  const routeName = route?.nombre || route?.name || routeCode || 'Ruta';
  const brand = getOperatorBrand(operatorName, route?.color || '#FFC21A');

  const baseInfo = {
    operatorName,
    routeCode,
    routeName,
    brand,
  };

  // 1. URL directa desde el backend (RouteModel.busPhotoUrl)
  const directUrl = route?.busPhotoUrl || route?.imagenBus || null;
  if (directUrl && !hasBusPhotoFailed(directUrl)) {
    const isOpScope = route?.busPhotoScope === 'operator';
    return {
      ...baseInfo,
      url: directUrl,
      source: isOpScope ? 'operator' : 'route',
      label: isOpScope
        ? 'Referencia de empresa · Verifica la tablilla frontal'
        : 'Foto de esta ruta',
      credit: route?.busPhotoCredit || null,
      creditUrl: null,
      isReferenceOnly: isOpScope,
    };
  }

  // 2. Catálogo por externalId / código normalizado
  const candidateKeys = [
    normalizeRouteCodeKey(route?.externalId),
    normalizeRouteCodeKey(routeCode),
    extractAmbBaseCode(routeCode),
  ].filter(Boolean);

  for (const key of candidateKeys) {
    const entry = ROUTE_PHOTO_CATALOG[key];
    if (entry?.url && !hasBusPhotoFailed(entry.url)) {
      const isOpScope = entry.scope === 'operator';
      return {
        ...baseInfo,
        url: entry.url,
        source: isOpScope ? 'operator' : 'route',
        label: isOpScope
          ? 'Referencia de empresa · Verifica la tablilla frontal'
          : 'Foto de esta ruta',
        credit: entry.credit || null,
        creditUrl: entry.creditUrl || null,
        isReferenceOnly: isOpScope,
      };
    }
  }

  // 3. Catálogo por operador normalizado
  const opKey =
    route?.sistema === 'masivo'
      ? 'transmetro'
      : normalizeOperatorKey(operatorName);

  if (opKey === 'transmetro') {
    const tmMeta = isTransmetroFeeder(route)
      ? TRANSMETRO_COMMONS_META.buseton
      : TRANSMETRO_COMMONS_META.articulado;
    if (tmMeta?.url && !hasBusPhotoFailed(tmMeta.url)) {
      return {
        ...baseInfo,
        url: tmMeta.url,
        source: 'operator',
        label: 'Referencia de empresa · Verifica la tablilla frontal',
        credit: tmMeta.credit || null,
        creditUrl: tmMeta.creditUrl || null,
        isReferenceOnly: true,
      };
    }
  }

  const opEntry = opKey ? OPERATOR_PHOTO_CATALOG[opKey] : null;
  if (opEntry?.url && !hasBusPhotoFailed(opEntry.url)) {
    return {
      ...baseInfo,
      url: opEntry.url,
      source: 'operator',
      label: 'Referencia de empresa · Verifica la tablilla frontal',
      credit: opEntry.credit || null,
      creditUrl: opEntry.creditUrl || null,
      isReferenceOnly: true,
    };
  }

  // 4. Fallback elegante a librea cromática oficial
  return {
    ...baseInfo,
    url: null,
    source: 'fallback',
    label: 'Librea de referencia · Verifica la tablilla frontal',
    credit: null,
    creditUrl: null,
    isReferenceOnly: true,
  };
}
