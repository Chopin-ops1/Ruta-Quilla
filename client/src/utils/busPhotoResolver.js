/**
 * ============================================
 * RutaQuilla - Bus Photo Resolver
 * ============================================
 *
 * Resuelve la foto de un bus con regla estricta 1:1 por ruta:
 * 1. `route.busPhotoUrl` (o `route.imagenBus`) solo si `busPhotoScope === 'route'` o es Transmetro
 * 2. `ROUTE_PHOTO_CATALOG` solo para match exacto 1:1 de ruta (nunca fallback compartido TPC)
 * 3. `TRANSMETRO_COMMONS_META` / `OPERATOR_PHOTO_CATALOG.transmetro` (única excepción de flota)
 * 4. Fallback inmediato a librea cromática oficial (sin reutilizar fotos con otra tablilla)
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

  const opKey =
    route?.sistema === 'masivo'
      ? 'transmetro'
      : normalizeOperatorKey(operatorName);
  const isTransmetro = opKey === 'transmetro';

  // 1. URL directa desde el backend (RouteModel.busPhotoUrl)
  // Regla estricta 1:1: solo se muestra si `busPhotoScope === 'route'` o es Transmetro.
  const directUrl = route?.busPhotoUrl || route?.imagenBus || null;
  if (directUrl && !hasBusPhotoFailed(directUrl)) {
    const isExactRoute = route?.busPhotoScope === 'route';
    if (isExactRoute || isTransmetro) {
      const isOpScope = !isExactRoute;
      return {
        ...baseInfo,
        url: directUrl,
        source: isOpScope ? 'operator' : 'route',
        label: isOpScope
          ? 'Flota Transmetro · Verifica el tablero LED'
          : 'Foto de esta ruta',
        credit: route?.busPhotoCredit || null,
        creditUrl: null,
        isReferenceOnly: isOpScope,
      };
    }
  }

  // 2. Catálogo por externalId / código normalizado (solo match exacto 1:1 para TPC/intermunicipal)
  if (!isTransmetro) {
    const candidateKeys = [
      normalizeRouteCodeKey(route?.externalId),
      normalizeRouteCodeKey(routeCode),
      extractAmbBaseCode(routeCode),
    ].filter(Boolean);

    for (const key of candidateKeys) {
      const entry = ROUTE_PHOTO_CATALOG[key];
      if (entry?.url && !hasBusPhotoFailed(entry.url)) {
        if (entry.scope === 'operator') continue;
        return {
          ...baseInfo,
          url: entry.url,
          source: 'route',
          label: 'Foto de esta ruta',
          credit: entry.credit || null,
          creditUrl: entry.creditUrl || null,
          isReferenceOnly: false,
        };
      }
    }
  }

  // 3. Única excepción de flota permitida: Transmetro (tablero LED dinámico, sin tablilla fija)
  if (isTransmetro) {
    const tmMeta = isTransmetroFeeder(route)
      ? TRANSMETRO_COMMONS_META.buseton
      : TRANSMETRO_COMMONS_META.articulado;
    if (tmMeta?.url && !hasBusPhotoFailed(tmMeta.url)) {
      return {
        ...baseInfo,
        url: tmMeta.url,
        source: 'operator',
        label: 'Flota Transmetro · Verifica el tablero LED',
        credit: tmMeta.credit || null,
        creditUrl: tmMeta.creditUrl || null,
        isReferenceOnly: true,
      };
    }

    const opEntry = OPERATOR_PHOTO_CATALOG.transmetro;
    if (opEntry?.url && !hasBusPhotoFailed(opEntry.url)) {
      return {
        ...baseInfo,
        url: opEntry.url,
        source: 'operator',
        label: 'Flota Transmetro · Verifica el tablero LED',
        credit: opEntry.credit || null,
        creditUrl: opEntry.creditUrl || null,
        isReferenceOnly: true,
      };
    }
  }

  // 4. Fallback elegante a librea cromática oficial (sin reutilizar fotos con otra tablilla)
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
