/**
 * ============================================
 * RutaQuilla - MapComponent v4 (MapLibre GL JS + OpenFreeMap)
 * ============================================
 *
 * Motor de mapa vectorial WebGL 60fps:
 * - Tiles vectoriales OpenFreeMap (100% gratis, sin API key)
 * - Modo oscuro (fiord) y claro (liberty) nativos
 * - Edificios 3D / inclinación interactiva
 * - Capas WebGL para rutas con flechas direccionales SDF
 * - POIs y nombres de calles nativos en WebGL (sin Overpass spam)
 * - Marcadores DOM seguros (escapados contra XSS)
 */

import { useEffect, useRef, useState, useCallback, memo } from 'react';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import OperatorBadge from './OperatorBadge';
import { getOperatorAccentBar } from '../utils/operatorBrand';
import {
  LocateFixed,
  Navigation,
  MapPin,
  Plus,
  Minus,
  Compass,
  Layers,
  BusFront,
  Utensils,
  ShoppingBag,
  HeartPulse,
  GraduationCap,
  Trees,
  Landmark,
  Banknote,
  BedDouble,
  X,
  Loader2,
  PanelLeftOpen,
  ChevronDown,
  Check,
  AlertTriangle,
  PlusCircle,
  Maximize2,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { CURATED_MAP_POIS } from '../data/barranquillaPlaces';
import {
  POI_CATEGORIES,
  POI_CHIP_ORDER,
  POI_LAYER_IDS,
  NATIVE_STYLE_POI_LAYERS,
  buildPoiLayers,
  buildCuratedPoisGeoJSON,
  createPoiIconImages,
  getPoiCategory,
  getCategoryMeta,
} from '../map/poiLayers';
import { getWalkingRoute, getMultiStopRoute } from '../services/routingService';
import {
  subscribeCompass,
  requestCompassPermission,
  computeBearingDeg,
  shortestAngleDelta,
  getLatestCompassHeading,
} from '../services/compassService';
import { escapeHtml, safeColor } from '../utils/sanitize';
import { getEffectiveRouteFare, getTodayBarranquillaFare } from '../utils/colombiaFare';

maplibregl.setWorkerUrl(maplibreWorkerUrl);

const BARRANQUILLA_CENTER = [-74.7813, 10.9685]; // [lng, lat]
const DEFAULT_ZOOM = 12.8;

const ICON_COMPONENTS = {
  BusFront,
  Utensils,
  ShoppingBag,
  HeartPulse,
  GraduationCap,
  Trees,
  Landmark,
  Banknote,
  BedDouble,
  MapPin,
  Layers,
};

const POI_ICON_SVGS = {
  transit: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-bus-front" aria-hidden="true"><path d="M4 6 2 7"></path><path d="M10 6h4"></path><path d="m22 7-2-1"></path><rect width="16" height="16" x="4" y="3" rx="2"></rect><path d="M4 11h16"></path><path d="M8 15h.01"></path><path d="M16 15h.01"></path><path d="M6 19v2"></path><path d="M18 21v-2"></path></svg>',
  food: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-utensils" aria-hidden="true"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"></path><path d="M7 2v20"></path><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"></path></svg>',
  shopping: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-shopping-bag" aria-hidden="true"><path d="M16 10a4 4 0 0 1-8 0"></path><path d="M3.103 6.034h17.794"></path><path d="M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z"></path></svg>',
  health: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-heart-pulse" aria-hidden="true"><path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"></path><path d="M3.22 13H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27"></path></svg>',
  education: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-graduation-cap" aria-hidden="true"><path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"></path><path d="M22 10v6"></path><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"></path></svg>',
  park: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-trees" aria-hidden="true"><path d="M10 10v.2A3 3 0 0 1 8.9 16H5a3 3 0 0 1-1-5.8V10a3 3 0 0 1 6 0Z"></path><path d="M7 16v6"></path><path d="M13 19v3"></path><path d="M12 19h8.3a1 1 0 0 0 .7-1.7L18 14h.3a1 1 0 0 0 .7-1.7L16 9h.2a1 1 0 0 0 .8-1.7L13 3l-1.4 1.5"></path></svg>',
  culture: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-landmark" aria-hidden="true"><path d="M10 18v-7"></path><path d="M11.12 2.198a2 2 0 0 1 1.76.006l7.866 3.847c.476.233.31.949-.22.949H3.474c-.53 0-.695-.716-.22-.949z"></path><path d="M14 18v-7"></path><path d="M18 18v-7"></path><path d="M3 22h18"></path><path d="M6 18v-7"></path></svg>',
  money: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-banknote" aria-hidden="true"><rect width="20" height="12" x="2" y="6" rx="2"></rect><circle cx="12" cy="12" r="2"></circle><path d="M6 12h.01M18 12h.01"></path></svg>',
  lodging: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-bed-double" aria-hidden="true"><path d="M2 20v-8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8"></path><path d="M4 10V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4"></path><path d="M12 4v6"></path><path d="M2 18h20"></path></svg>',
  other: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-map-pin" aria-hidden="true"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"></path><circle cx="12" cy="10" r="3"></circle></svg>',
};

const CURATED_POIS_GEOJSON = buildCuratedPoisGeoJSON(CURATED_MAP_POIS);

const STYLE_DARK = 'https://tiles.openfreemap.org/styles/fiord';
const STYLE_LIGHT = 'https://tiles.openfreemap.org/styles/liberty';

function emptyFC() {
  return { type: 'FeatureCollection', features: [] };
}

function lineFC(coordsList, props = {}) {
  const valid = (coordsList || []).filter((c) => Array.isArray(c) && c.length >= 2);
  if (valid.length === 0) return emptyFC();
  return {
    type: 'FeatureCollection',
    features: valid.map((coords) => ({
      type: 'Feature',
      properties: props,
      geometry: { type: 'LineString', coordinates: coords },
    })),
  };
}

/**
 * Generates a 48-point geodesic circle GeoJSON polygon for GPS accuracy display.
 */
function createCircleGeoJSON(lng, lat, radiusMeters = 30, steps = 48) {
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return emptyFC();
  const safeRadius = Math.max(5, Math.min(Number(radiusMeters) || 30, 2000));
  const coords = [];
  const earthRadius = 6371000;
  const latRad = (lat * Math.PI) / 180;
  const lngRad = (lng * Math.PI) / 180;
  const d = safeRadius / earthRadius;

  for (let i = 0; i <= steps; i++) {
    const brng = (2 * Math.PI * i) / steps;
    const pLat = Math.asin(
      Math.sin(latRad) * Math.cos(d) + Math.cos(latRad) * Math.sin(d) * Math.cos(brng)
    );
    const pLng =
      lngRad +
      Math.atan2(
        Math.sin(brng) * Math.sin(d) * Math.cos(latRad),
        Math.cos(d) - Math.sin(latRad) * Math.sin(pLat)
      );
    coords.push([(pLng * 180) / Math.PI, (pLat * 180) / Math.PI]);
  }

  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: { type: 'Polygon', coordinates: [coords] },
      },
    ],
  };
}

/**
 * Generates a crisp white SDF chevron arrow pointing right (+X) for line directionality.
 */
function createArrowImageData() {
  const size = 24;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(8, 5);
  ctx.lineTo(17, 12);
  ctx.lineTo(8, 19);
  ctx.stroke();
  return ctx.getImageData(0, 0, size, size);
}

// ---- Safe DOM Marker Factories ----

function createOriginElement(showLabel = true) {
  const el = document.createElement('div');
  const pill = showLabel
    ? `<div class="rq-map-pill" style="position:absolute;bottom:calc(100% + 5px);left:50%;transform:translateX(-50%);color:#1F9D6B;">Origen</div>`
    : '';
  el.innerHTML = `<div style="position:relative;animation:marker-drop 0.25s cubic-bezier(0.2,0,0,1) forwards;">
    <div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:22px;height:22px;border:1.5px solid rgba(31,157,107,0.42);border-radius:50%;animation:origin-pulse-1 2.2s ease-out infinite;"></div>
    <div style="width:13px;height:13px;background:#1F9D6B;border:2.5px solid #FFFFFF;border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,0.34);"></div>
    ${pill}
  </div>`;
  return el;
}

function createDestinationElement(showLabel = true, activeTarget = false) {
  const el = document.createElement('div');
  const pill = showLabel
    ? `<div class="rq-map-pill" style="position:absolute;bottom:calc(100% + 6px);left:50%;transform:translateX(-50%);color:#E5484D;">Destino</div>`
    : '';
  const beaconClass = activeTarget ? ' rq-target-beacon' : '';
  el.innerHTML = `<div class="${beaconClass.trim()}" style="position:relative;--beacon-color:#E5484D;animation:marker-drop 0.25s cubic-bezier(0.2,0,0,1) forwards;">
    <div style="width:14px;height:14px;background:#E5484D;border:2.5px solid #FFFFFF;border-radius:4px;box-shadow:0 2px 6px rgba(0,0,0,0.34);display:flex;align-items:center;justify-content:center;transform:rotate(45deg);">
      <div style="width:4px;height:4px;background:#FFFFFF;border-radius:50%;transform:rotate(-45deg);"></div>
    </div>
    ${pill}
  </div>`;
  return el;
}

function createBoardAlightElement(color, label, { position = 'top', compact = false, hideLabel = false, activeTarget = false } = {}) {
  const safeBg = safeColor(color, '#FFC21A');
  const safeLabel = escapeHtml(label);
  const size = compact ? 10 : activeTarget ? 14 : 12;
  const posCss = position === 'bottom' ? 'top:calc(100% + 5px);' : 'bottom:calc(100% + 5px);';
  const pill = hideLabel
    ? ''
    : `<div class="rq-map-pill" style="position:absolute;${posCss}left:50%;transform:translateX(-50%);display:inline-flex;align-items:center;gap:4px;"><span style="width:6px;height:6px;border-radius:50%;background:${safeBg};flex-shrink:0;"></span><span>${safeLabel}</span></div>`;
  const beaconClass = activeTarget ? ' rq-target-beacon' : '';
  const el = document.createElement('div');
  el.innerHTML = `<div class="${beaconClass.trim()}" style="position:relative;--beacon-color:${safeBg};display:flex;align-items:center;justify-content:center;cursor:pointer;">
    <div style="width:${size}px;height:${size}px;border-radius:50%;background:${safeBg};border:2.5px solid #FFFFFF;box-shadow:0 0 0 2px rgba(20,23,28,0.16),0 2px 6px rgba(0,0,0,0.32);"></div>
    ${pill}
  </div>`;
  return el;
}

function createWalkCalloutElement(walkMeters, walkMinutes) {
  const el = document.createElement('div');
  el.style.pointerEvents = 'none';
  const m = escapeHtml(Math.round(walkMeters));
  const min = escapeHtml(Math.max(1, Math.round(walkMinutes || Math.ceil(walkMeters / 80))));
  el.innerHTML = `<div class="rq-walk-badge"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0Z"/><path d="M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0Z"/><path d="M16 17h4"/><path d="M4 13h4"/></svg><span>Camina ${m} m · ${min} min</span></div>`;
  return el;
}

function getPolylineMidpoint(coordsLatLng) {
  if (!Array.isArray(coordsLatLng) || coordsLatLng.length < 2) return null;
  if (coordsLatLng.length === 2) {
    return [
      (coordsLatLng[0][1] + coordsLatLng[1][1]) / 2,
      (coordsLatLng[0][0] + coordsLatLng[1][0]) / 2,
    ];
  }
  const midIdx = Math.floor(coordsLatLng.length / 2);
  return [coordsLatLng[midIdx][1], coordsLatLng[midIdx][0]];
}

function approxMeters(lat1, lng1, lat2, lng2) {
  const dLat = (Number(lat2) - Number(lat1)) * 111320;
  const dLng =
    (Number(lng2) - Number(lng1)) *
    111320 *
    Math.cos(((Number(lat1) || 10.97) * Math.PI) / 180);
  return Math.hypot(dLat, dLng);
}

function isWalkingOrWaitingPhase(phaseName) {
  return (
    !phaseName ||
    phaseName === 'WALKING_TO_BOARD' ||
    phaseName === 'WAITING_FOR_BUS' ||
    phaseName === 'WALKING_TO_DEST'
  );
}

function findClosestPointOnLatLng(lat, lng, coordsLatLng) {
  if (!Array.isArray(coordsLatLng) || coordsLatLng.length === 0) return null;
  if (coordsLatLng.length === 1) {
    return { lat: coordsLatLng[0][0], lng: coordsLatLng[0][1] };
  }
  const cosLat = Math.cos((lat * Math.PI) / 180) || 1;
  let bestDistSq = Infinity;
  let bestPt = { lat: coordsLatLng[0][0], lng: coordsLatLng[0][1] };
  for (let i = 0; i < coordsLatLng.length - 1; i++) {
    const a = coordsLatLng[i];
    const b = coordsLatLng[i + 1];
    const ax = (a[1] - lng) * cosLat;
    const ay = a[0] - lat;
    const bx = (b[1] - lng) * cosLat;
    const by = b[0] - lat;
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    const t = lenSq > 0 ? Math.max(0, Math.min(1, (-ax * dx - ay * dy) / lenSq)) : 0;
    const px = ax + t * dx;
    const py = ay + t * dy;
    const dSq = px * px + py * py;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestPt = {
        lat: a[0] + t * (b[0] - a[0]),
        lng: a[1] + t * (b[1] - a[1]),
      };
    }
  }
  return bestPt;
}

function createUserElement(navMode = false, markerStyle = 'classic') {
  const el = document.createElement('div');
  if (navMode) {
    const puckBorder = markerStyle === 'bus' ? '#FFC21A' : '#FFFFFF';
    el.innerHTML = `<div class="rq-nav-chevron-puck">
      <div class="rq-nav-chevron-halo"></div>
      <div data-nav-heading-arrow="true" style="position:relative;width:44px;height:44px;display:flex;align-items:center;justify-content:center;transition:transform 0.06s linear;will-change:transform;">
        <div class="rq-nav-chevron-cone"></div>
        <div style="width:28px;height:28px;border-radius:50%;background:#2471D6;border:2.5px solid ${puckBorder};box-shadow:0 3px 12px rgba(0,0,0,0.46);display:flex;align-items:center;justify-content:center;position:relative;z-index:2;">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true">
            <polygon points="12 3 20 20 12 16 4 20 12 3" />
          </svg>
        </div>
      </div>
    </div>`;
    return el;
  }

  if (markerStyle === 'bus') {
    el.innerHTML = `<div style="position:relative;">
      <div style="position:absolute;top:-5px;left:-5px;width:36px;height:36px;border:1.5px solid rgba(255,194,26,0.48);border-radius:12px;animation:origin-pulse-1 2.4s ease-out infinite;"></div>
      <div style="width:26px;height:26px;background:#FFC21A;border:2.2px solid #14171C;border-radius:8px;box-shadow:0 3px 10px rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#14171C" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M8 6v6"/><path d="M15 6v6"/><path d="M2 12h19.6"/><path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/>
        </svg>
      </div>
      <div style="position:absolute;top:29px;left:50%;transform:translateX(-50%);white-space:nowrap;font-family:var(--font-mono);font-size:9px;font-weight:700;background:#14171C;color:#FFC21A;padding:1px 5px;border-radius:4px;border:1px solid rgba(255,194,26,0.45);">TÚ</div>
    </div>`;
    return el;
  }

  if (markerStyle === 'compass') {
    el.innerHTML = `<div style="position:relative;">
      <div style="position:absolute;top:-6px;left:-6px;width:36px;height:36px;border:1.5px solid rgba(255,194,26,0.45);border-radius:50%;animation:origin-pulse-1 2.4s ease-out infinite;"></div>
      <div style="width:24px;height:24px;background:#14171C;border:2.2px solid #FFC21A;border-radius:50%;box-shadow:0 3px 10px rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="#FFC21A" stroke="#FFC21A" stroke-width="1.4" stroke-linejoin="round" aria-hidden="true">
          <polygon points="12 3 19 20 12 16 5 20 12 3" />
        </svg>
      </div>
      <div style="position:absolute;top:27px;left:50%;transform:translateX(-50%);white-space:nowrap;font-family:var(--font-mono);font-size:9px;font-weight:700;background:#14171C;color:#FFC21A;padding:1px 5px;border-radius:4px;border:1px solid rgba(255,194,26,0.45);">TÚ</div>
    </div>`;
    return el;
  }

  el.innerHTML = `<div style="position:relative;">
    <div style="position:absolute;top:-6px;left:-6px;width:28px;height:28px;border:1.5px solid rgba(59,139,240,0.35);border-radius:50%;animation:origin-pulse-1 2.4s ease-out infinite;"></div>
    <div style="width:16px;height:16px;background:#3B8BF0;border:2.5px solid #FFFFFF;border-radius:50%;box-shadow:0 2px 8px rgba(0,0,0,0.4);"></div>
    <div style="position:absolute;top:20px;left:50%;transform:translateX(-50%);white-space:nowrap;font-family:var(--font-mono);font-size:9px;font-weight:700;background:#14171C;color:#F2EFE8;padding:1px 5px;border-radius:4px;border:1px solid rgba(59,139,240,0.45);">TÚ</div>
  </div>`;
  return el;
}

function createReportElement(report) {
  const badgeColor = safeColor(report?.color, '#FFC21A');
  const badgeEmoji = escapeHtml(report?.emoji || '!');
  const el = document.createElement('div');
  el.innerHTML = `<div style="width:30px;height:30px;border-radius:8px;background:#14171C;border:2px solid ${badgeColor};color:#F2EFE8;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:700;box-shadow:0 2px 8px rgba(0,0,0,0.45);cursor:pointer;">${badgeEmoji}</div>`;
  return el;
}

function MapComponent({
  navigationResult,
  selectedRoute,
  loadingRouteId = null,
  focusedStop = null,
  activeOfficialVariant = null,
  onClearSelectedRoute,
  onOpenSidebarRoutes,
  selectedOptionIdx = 0,
  gpsTrack = [],
  userPosition,
  isCapturing,
  pinMode,
  onCancelPinMode,
  previewOrigin,
  previewDestination,
  onMapClick,
  onSetOrigin,
  onSetDestination,
  activeReports = [],
  onReportClick,
  isLiveNav = false,
  liveNavPhase = null,
  liveNavState = null,
  navFocusPoint = null,
  showTransmetroStops = false,
  onToggleTransmetroStops,
  transmetroStops = [],
  loadingTransmetroStops = false,
  focusedTransmetroStop = null,
  onSelectRouteByCode,
  showRoadSafety = false,
  onToggleRoadSafety,
  roadSafetyPoints = [],
  loadingRoadSafety = false,
  showRiskZones = false,
  onToggleRiskZones,
  riskZones = [],
  loadingRiskZones = false,
  onStartAddRiskZone,
  locateBottomOffset = 44,
  compactLocateFab = false,
  hideLocateFab = false,
  onRequestGPS,
  onUseLocationAsOrigin,
}) {
  const { isDark, mapMarkerStyle } = useTheme();

  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layersPopoverRef = useRef(null);
  const poiMenuRef = useRef(null);
  const currentStyleRef = useRef(isDark ? STYLE_DARK : STYLE_LIGHT);
  const styleLoadedRef = useRef(false);

  const [is3D, setIs3D] = useState(false);
  const [showPOIs, setShowPOIs] = useState(true);
  const [layersOpen, setLayersOpen] = useState(false);
  const [poiMenuOpen, setPoiMenuOpen] = useState(false);
  const [poiCategory, setPoiCategory] = useState('all');
  const [mapZoom, setMapZoom] = useState(DEFAULT_ZOOM);
  const dockCompassIconRef = useRef(null);
  const navCompassIconRef = useRef(null);
  const is3DRef = useRef(is3D);
  is3DRef.current = is3D;
  const syncCompassUi = useCallback((bearingOverride) => {
    const brg = Number.isFinite(bearingOverride)
      ? bearingOverride
      : (mapRef.current?.getBearing?.() ?? 0);
    const rot = `rotate(${-Math.round(brg)}deg)`;
    if (dockCompassIconRef.current) {
      dockCompassIconRef.current.style.transform = rot;
      dockCompassIconRef.current.style.color = Math.abs(brg) > 2 || is3DRef.current ? 'var(--brand)' : '';
    }
    if (navCompassIconRef.current) {
      navCompassIconRef.current.style.transform = rot;
    }
  }, []);
  useEffect(() => {
    syncCompassUi();
  }, [is3D, isLiveNav, syncCompassUi]);
  const [routeDirectionFilter, setRouteDirectionFilter] = useState('all');
  const [locatingGPS, setLocatingGPS] = useState(false);
  const [followUser, setFollowUser] = useState(false);
  const [navCameraMode, setNavCameraMode] = useState('compass3d');
  const [showOriginPrompt, setShowOriginPrompt] = useState(false);
  const [originSetting, setOriginSetting] = useState(false);
  const originPromptTimerRef = useRef(null);
  const locateLongPressTimerRef = useRef(null);
  const locateLongPressTriggeredRef = useRef(false);
  const followUserRef = useRef(false);
  const navCameraModeRef = useRef('compass3d');
  const userDraggingRef = useRef(false);
  const isProgrammaticMoveRef = useRef(false);
  const cameraBusyUntilRef = useRef(0);
  const lastCompassCamAtRef = useRef(0);
  const deviceHeadingRef = useRef(null);
  const isLiveNavRef = useRef(isLiveNav);
  const liveNavPhaseRef = useRef(liveNavPhase);
  const liveNavStateRef = useRef(liveNavState);
  const prevUserPosRef = useRef(null);
  const prevNavPhaseRef = useRef(liveNavPhase);
  const navHeadingRef = useRef(0);
  const wasLiveNavRef = useRef(false);
  const navMarkerModeRef = useRef(false);
  followUserRef.current = followUser;
  navCameraModeRef.current = navCameraMode;
  isLiveNavRef.current = isLiveNav;
  liveNavPhaseRef.current = liveNavPhase;
  liveNavStateRef.current = liveNavState;

  // Refs for fresh closures inside event handlers
  const poiIconsRef = useRef({});
  const poiIconsThemeRef = useRef(null);
  const pinModeRef = useRef(pinMode);
  const onMapClickRef = useRef(onMapClick);
  const onSetOriginRef = useRef(onSetOrigin);
  const onSetDestinationRef = useRef(onSetDestination);
  const onReportClickRef = useRef(onReportClick);
  const onSelectRouteByCodeRef = useRef(onSelectRouteByCode);
  const selectedRouteRef = useRef(selectedRoute);
  const currentOptionRef = useRef(null);
  const openPointCardPopupRef = useRef(null);
  const openTransmetroStopPopupRef = useRef(null);

  pinModeRef.current = pinMode;
  onMapClickRef.current = onMapClick;
  onSetOriginRef.current = onSetOrigin;
  onSetDestinationRef.current = onSetDestination;
  onReportClickRef.current = onReportClick;
  onSelectRouteByCodeRef.current = onSelectRouteByCode;
  selectedRouteRef.current = selectedRoute;

  // Marker refs for cleanup
  const navMarkersRef = useRef([]);
  const reportMarkersRef = useRef([]);
  const userMarkerRef = useRef(null);
  const contextPopupRef = useRef(null);
  const infoPopupRef = useRef(null);
  const navStepPopupRef = useRef(null);
  const walkToBoardRef = useRef([]);
  const walkFromAlightRef = useRef([]);
  const activeDisplayBusLatLngRef = useRef([]);
  const userPositionRef = useRef(userPosition);
  userPositionRef.current = userPosition;

  // One-time camera guards
  const hasFlewToUserRef = useRef(false);
  const lastPreviewOriginRef = useRef(null);
  const lastPreviewDestRef = useRef(null);
  const lastFittedRouteIdRef = useRef(null);

  // Walking & bus segment states (stored as [lat, lng] from routingService, converted to [lng, lat] for GeoJSON)
  const [walkToBoard, setWalkToBoard] = useState([]);
  const [walkFromAlight, setWalkFromAlight] = useState([]);
  const [walkFromAlightMeta, setWalkFromAlightMeta] = useState(null);
  const [smoothedBusSegment, setSmoothedBusSegment] = useState([]);

  const currentOption = navigationResult?.options?.[selectedOptionIdx];
  currentOptionRef.current = currentOption;

  const navKey = currentOption
    ? `${navigationResult.origin.lat},${navigationResult.origin.lng}-${navigationResult.destination.lat},${navigationResult.destination.lng}-${selectedOptionIdx}`
    : null;

  // ---- Fetch OSRM/Valhalla walking paths for current navigation ----
  useEffect(() => {
    if (!navKey || !currentOption || !navigationResult) {
      setWalkToBoard([]);
      setWalkFromAlight([]);
      setWalkFromAlightMeta(null);
      return;
    }

    let cancelled = false;
    async function fetchRoutes() {
      try {
        const opt = currentOption;
        const orig = navigationResult.origin;
        const dest = navigationResult.destination;

        const [walkIn, walkOut] = await Promise.all([
          getWalkingRoute(orig.lat, orig.lng, opt.boardPoint.coordinates[1], opt.boardPoint.coordinates[0]),
          getWalkingRoute(opt.alightPoint.coordinates[1], opt.alightPoint.coordinates[0], dest.lat, dest.lng),
        ]);

        if (!cancelled) {
          setWalkToBoard(walkIn.coordinates || []);
          setWalkFromAlight(walkOut.coordinates || []);
          setWalkFromAlightMeta(
            walkOut && Number.isFinite(walkOut.distance)
              ? { distance: walkOut.distance, duration: walkOut.duration, source: walkOut.source }
              : null
          );
        }
      } catch (err) {
        console.error('❌ Walk route fetch error:', err);
      }
    }

    fetchRoutes();
    return () => { cancelled = true; };
  }, [navKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- Preservar trazado oficial sin re-ruteo OSRM en avenidas ----
  useEffect(() => {
    if (!currentOption?.busSegment || currentOption.busSegment.length < 2) {
      setSmoothedBusSegment([]);
      return;
    }

    let cancelled = false;
    async function matchBusRoute() {
      const rawLatLng = currentOption.busSegment.map((c) => [c[1], c[0]]);
      const isCommunitySparse = currentOption?.route?.type === 'community' && rawLatLng.length < 6;
      if (isCommunitySparse) {
        try {
          const matched = await getMultiStopRoute(rawLatLng);
          if (!cancelled && matched.coordinates?.length) {
            setSmoothedBusSegment(matched.coordinates);
            return;
          }
        } catch {
          // fallback to raw
        }
      }
      if (!cancelled) setSmoothedBusSegment(rawLatLng);
    }
    matchBusRoute();
    return () => { cancelled = true; };
  }, [currentOption?.busSegment, currentOption?.route?.type]);

  // ---- Reset direction filter & fit guard when selected route changes ----
  useEffect(() => {
    setRouteDirectionFilter('all');
    if (!selectedRoute?._id) {
      lastFittedRouteIdRef.current = null;
    }
  }, [selectedRoute?._id]);

  // ---- Compute latest GeoJSON data for WebGL layers ----
  const layerDataRef = useRef({
    accuracy: emptyFC(),
    selectedVuelta: emptyFC(),
    selectedIda: emptyFC(),
    selectedStops: emptyFC(),
    transmetroStops: emptyFC(),
    roadSafety: emptyFC(),
    riskZonesPolygons: emptyFC(),
    riskZonesCenters: emptyFC(),
    navWalkBoard: emptyFC(),
    navWalkAlight: emptyFC(),
    navUserConnector: emptyFC(),
    navUserConnectorColor: '#3B8BF0',
    navBus: emptyFC(),
    navBus2: emptyFC(),
    busColor: '#06B6D4',
    bus2Color: '#8B5CF6',
    gpsTrack: emptyFC(),
    isCapturing: false,
  });

  const busSegmentLatLng = currentOption?.busSegment?.map((c) => [c[1], c[0]]) || [];
  const activeDisplayBusLatLng = smoothedBusSegment.length > 1 ? smoothedBusSegment : busSegmentLatLng;
  walkToBoardRef.current = walkToBoard;
  walkFromAlightRef.current = walkFromAlight;
  activeDisplayBusLatLngRef.current = activeDisplayBusLatLng;

  const accuracyGeoJSON = userPosition
    ? createCircleGeoJSON(userPosition.lng, userPosition.lat, userPosition.accuracy || 30)
    : emptyFC();

  const rawSelectedIdaCoords =
    !navigationResult && selectedRoute?.ida?.trazado?.coordinates?.length > 1
      ? selectedRoute.ida.trazado.coordinates
      : null;

  const rawSelectedVueltaCoords =
    !navigationResult && selectedRoute?.regreso?.trazado?.coordinates?.length > 1
      ? selectedRoute.regreso.trazado.coordinates
      : null;

  const selectedVueltaGeoJSON =
    rawSelectedVueltaCoords && routeDirectionFilter !== 'ida'
      ? lineFC([rawSelectedVueltaCoords])
      : emptyFC();

  const selectedIdaGeoJSON =
    rawSelectedIdaCoords && routeDirectionFilter !== 'regreso'
      ? lineFC([rawSelectedIdaCoords])
      : emptyFC();

  const walkBoardLines = [];
  const walkAlightLines = [];
  const liveWalkReady =
    Boolean(isLiveNav) &&
    Array.isArray(liveNavState?.walkCoords) &&
    liveNavState.walkCoords.length >= 2;
  const activeWalkToBoard =
    liveWalkReady && liveNavPhase === 'WALKING_TO_BOARD'
      ? liveNavState.walkCoords
      : walkToBoard;
  const activeWalkFromAlight =
    liveWalkReady && liveNavPhase === 'WALKING_TO_DEST'
      ? liveNavState.walkCoords
      : walkFromAlight;

  if (navigationResult && currentOption) {
    if (activeWalkToBoard.length > 1) walkBoardLines.push(activeWalkToBoard.map((c) => [c[1], c[0]]));
    if (
      currentOption.isTransfer &&
      currentOption.transfer?.transferPoint?.length >= 2 &&
      currentOption.transfer?.secondBoardPoint?.length >= 2
    ) {
      const p1 = currentOption.transfer.transferPoint;
      const p2 = currentOption.transfer.secondBoardPoint;
      if (p1[0] !== p2[0] || p1[1] !== p2[1]) {
        walkBoardLines.push([p1, p2]);
      }
    }
    if (activeWalkFromAlight.length > 1) walkAlightLines.push(activeWalkFromAlight.map((c) => [c[1], c[0]]));
  }
  const navWalkBoardGeoJSON = lineFC(walkBoardLines);
  const navWalkAlightGeoJSON = lineFC(walkAlightLines);

  const navUserConnectorColor = liveNavPhase === 'WALKING_TO_DEST' ? '#E5484D' : '#3B8BF0';
  let navUserConnectorGeoJSON = emptyFC();
  if (isLiveNav && userPosition && isWalkingOrWaitingPhase(liveNavPhase) && currentOption) {
    const isDestPhase = liveNavPhase === 'WALKING_TO_DEST';
    const refPoly = isDestPhase
      ? (liveNavState?.walkCoords?.length >= 2 ? liveNavState.walkCoords : walkFromAlight)
      : (liveNavState?.walkCoords?.length >= 2 ? liveNavState.walkCoords : walkToBoard);
    let anchorPt = findClosestPointOnLatLng(userPosition.lat, userPosition.lng, refPoly);
    if (!anchorPt) {
      const tp = liveNavState?.targetPoint;
      if (tp && Number.isFinite(tp.lat) && Number.isFinite(tp.lng)) {
        anchorPt = tp;
      }
    }
    if (anchorPt && Number.isFinite(anchorPt.lat) && Number.isFinite(anchorPt.lng)) {
      const gapMeters = approxMeters(userPosition.lat, userPosition.lng, anchorPt.lat, anchorPt.lng);
      if (gapMeters >= 6 && gapMeters <= 260) {
        navUserConnectorGeoJSON = lineFC([
          [
            [userPosition.lng, userPosition.lat],
            [anchorPt.lng, anchorPt.lat],
          ],
        ]);
      }
    }
  }

  const navBusGeoJSON =
    navigationResult && currentOption && activeDisplayBusLatLng.length > 1
      ? lineFC([activeDisplayBusLatLng.map((c) => [c[1], c[0]])])
      : emptyFC();

  const navBus2GeoJSON =
    navigationResult &&
    currentOption?.isTransfer &&
    currentOption?.transfer?.secondBusSegment?.length > 1
      ? lineFC([currentOption.transfer.secondBusSegment])
      : emptyFC();

  const busColor = safeColor(currentOption?.route?.color, '#06B6D4');
  const bus2Color = safeColor(currentOption?.transfer?.secondRoute?.color, '#8B5CF6');

  const gpsTrackGeoJSON =
    gpsTrack.length > 1 ? lineFC([gpsTrack.map((p) => [p.lng, p.lat])]) : emptyFC();

  const effectiveSelectedStopsInfo = (() => {
    if (!selectedRoute) return { isOfficialStops: false, stops: [] };
    const variants = Array.isArray(selectedRoute.variantesOficiales)
      ? selectedRoute.variantesOficiales
      : [];
    if (variants.length > 1) {
      const found = variants.find((v) => v.nombre === activeOfficialVariant) || variants[0];
      return { isOfficialStops: true, stops: found?.paradas || [] };
    }
    if (Array.isArray(selectedRoute.paradasOficiales) && selectedRoute.paradasOficiales.length > 0) {
      return { isOfficialStops: true, stops: selectedRoute.paradasOficiales };
    }
    return {
      isOfficialStops: false,
      stops: Array.isArray(selectedRoute.paradas) ? selectedRoute.paradas : [],
    };
  })();

  const selectedRouteStopsGeoJSON =
    !navigationResult && effectiveSelectedStopsInfo.stops.length > 0
      ? {
          type: 'FeatureCollection',
          features: effectiveSelectedStopsInfo.stops
            .filter((p) => {
              if (!Number.isFinite(p.lat) || !Number.isFinite(p.lng)) return false;
              if (effectiveSelectedStopsInfo.isOfficialStops || routeDirectionFilter === 'all') return true;
              const dir = p.sentido === 'regreso' ? 'regreso' : 'ida';
              return dir === routeDirectionFilter;
            })
            .map((p, idx) => ({
              type: 'Feature',
              properties: {
                orden: p.orden || idx + 1,
                sentido: effectiveSelectedStopsInfo.isOfficialStops
                  ? 'oficial'
                  : p.sentido === 'regreso'
                  ? 'regreso'
                  : 'ida',
                isOfficial: effectiveSelectedStopsInfo.isOfficialStops,
                rutaOficial: p.rutaOficial || '',
                nombre: p.nombre || `Parada ${p.orden || idx + 1}`,
                lat: p.lat,
                lng: p.lng,
              },
              geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
            })),
        }
      : emptyFC();

  const transmetroStopsGeoJSON =
    showTransmetroStops && Array.isArray(transmetroStops) && transmetroStops.length > 0
      ? {
          type: 'FeatureCollection',
          features: transmetroStops
            .filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng))
            .map((s) => ({
              type: 'Feature',
              properties: {
                id: s.id,
                nombre: s.nombre || 'Paradero Transmetro',
                rutasJson: JSON.stringify(s.rutas || []),
                lat: s.lat,
                lng: s.lng,
              },
              geometry: { type: 'Point', coordinates: [s.lng, s.lat] },
            })),
        }
      : emptyFC();

  const roadSafetyGeoJSON =
    showRoadSafety && Array.isArray(roadSafetyPoints) && roadSafetyPoints.length > 0
      ? {
          type: 'FeatureCollection',
          features: roadSafetyPoints
            .filter((pt) => Number.isFinite(pt.lat) && Number.isFinite(pt.lng))
            .map((pt) => ({
              type: 'Feature',
              properties: {
                id: pt.id,
                kind: pt.kind,
                name: pt.name || 'Punto vial',
                subtitle: pt.subtitle || '',
                status: pt.status || '',
                lat: pt.lat,
                lng: pt.lng,
              },
              geometry: { type: 'Point', coordinates: [pt.lng, pt.lat] },
            })),
        }
      : emptyFC();

  const riskZoneCategoryLabels = {
    inundacion: 'Arroyo / Inundación',
    inseguridad: 'Inseguridad',
    vial: 'Riesgo vial',
    obra: 'Obra / Cierre',
    otro: 'Precaución',
  };

  const validRiskZones =
    showRiskZones && Array.isArray(riskZones)
      ? riskZones.filter(
          (z) =>
            z?.active !== false &&
            Array.isArray(z?.location?.coordinates) &&
            z.location.coordinates.length >= 2 &&
            Number.isFinite(Number(z.location.coordinates[0])) &&
            Number.isFinite(Number(z.location.coordinates[1]))
        )
      : [];

  const riskZonesPolygonsGeoJSON =
    validRiskZones.length > 0
      ? {
          type: 'FeatureCollection',
          features: validRiskZones.map((z) => {
            const lng = Number(z.location.coordinates[0]);
            const lat = Number(z.location.coordinates[1]);
            const circle = createCircleGeoJSON(lng, lat, Number(z.radiusMeters) || 180, 32);
            return {
              type: 'Feature',
              properties: {
                id: z._id,
                name: z.name || 'Zona de riesgo',
                category: z.category || 'otro',
                categoryLabel: riskZoneCategoryLabels[z.category] || 'Precaución',
                severity: z.severity || 'medio',
                description: z.description || '',
                scheduleNote: z.scheduleNote || '',
                radiusMeters: Number(z.radiusMeters) || 180,
                verified: Boolean(z.verified),
                lat,
                lng,
              },
              geometry: circle.features[0].geometry,
            };
          }),
        }
      : emptyFC();

  const riskZonesCentersGeoJSON =
    validRiskZones.length > 0
      ? {
          type: 'FeatureCollection',
          features: validRiskZones.map((z) => {
            const lng = Number(z.location.coordinates[0]);
            const lat = Number(z.location.coordinates[1]);
            return {
              type: 'Feature',
              properties: {
                id: z._id,
                name: z.name || 'Zona de riesgo',
                category: z.category || 'otro',
                categoryLabel: riskZoneCategoryLabels[z.category] || 'Precaución',
                severity: z.severity || 'medio',
                description: z.description || '',
                scheduleNote: z.scheduleNote || '',
                radiusMeters: Number(z.radiusMeters) || 180,
                verified: Boolean(z.verified),
                lat,
                lng,
              },
              geometry: { type: 'Point', coordinates: [lng, lat] },
            };
          }),
        }
      : emptyFC();

  layerDataRef.current = {
    accuracy: accuracyGeoJSON,
    selectedVuelta: selectedVueltaGeoJSON,
    selectedIda: selectedIdaGeoJSON,
    selectedStops: selectedRouteStopsGeoJSON,
    transmetroStops: transmetroStopsGeoJSON,
    roadSafety: roadSafetyGeoJSON,
    riskZonesPolygons: riskZonesPolygonsGeoJSON,
    riskZonesCenters: riskZonesCentersGeoJSON,
    navWalkBoard: navWalkBoardGeoJSON,
    navWalkAlight: navWalkAlightGeoJSON,
    navUserConnector: navUserConnectorGeoJSON,
    navUserConnectorColor,
    navBus: navBusGeoJSON,
    navBus2: navBus2GeoJSON,
    busColor,
    bus2Color,
    gpsTrack: gpsTrackGeoJSON,
    pois: CURATED_POIS_GEOJSON,
    showPOIs,
    poiCategory,
    isDark,
    isLiveNav: Boolean(isLiveNav),
    liveNavPhase,
    isCapturing: Boolean(isCapturing),
  };

  const navZoomForPhase = (phaseName) => {
    if (phaseName === 'RIDING_BUS' || phaseName === 'ALERT_ALIGHT') return 16.6;
    if (phaseName === 'WAITING_FOR_BUS') return 17.8;
    return 18.1;
  };

  const syncUserPuckArrowRotation = useCallback((bearingDeg = null) => {
    const el = userMarkerRef.current?.getElement?.();
    if (!el) return;
    const arrow = el.querySelector('[data-nav-heading-arrow="true"]');
    if (!arrow) return;
    const mapBearingNow =
      typeof bearingDeg === 'number' ? bearingDeg : (mapRef.current?.getBearing?.() ?? 0);
    const relDeg = (((navHeadingRef.current - mapBearingNow) % 360) + 360) % 360;
    const prevRot = Number(arrow.dataset.rotDeg);
    const baseRot = Number.isFinite(prevRot) ? prevRot : relDeg;
    const nextRot = baseRot + shortestAngleDelta(baseRot, relDeg);
    arrow.dataset.rotDeg = String(nextRot);
    arrow.style.transform = `rotate(${nextRot}deg)`;
  }, []);

  const resolveNavBearing = useCallback((baseLat, baseLng, overrideHeading = null) => {
    if (
      typeof overrideHeading === 'number' &&
      Number.isFinite(overrideHeading) &&
      overrideHeading >= 0
    ) {
      navHeadingRef.current = overrideHeading;
      return overrideHeading;
    }

    const phaseNow = liveNavPhaseRef.current;
    const walkingOrWaiting = isWalkingOrWaitingPhase(phaseNow);
    const liveCompass =
      deviceHeadingRef.current ?? getLatestCompassHeading();
    if (walkingOrWaiting && typeof liveCompass === 'number' && Number.isFinite(liveCompass)) {
      navHeadingRef.current = liveCompass;
      return liveCompass;
    }

    const pos = userPositionRef.current;
    if (
      pos &&
      typeof pos.heading === 'number' &&
      Number.isFinite(pos.heading) &&
      (pos.speed ?? 0) >= (walkingOrWaiting ? 0.6 : 1.2)
    ) {
      navHeadingRef.current = pos.heading;
      return pos.heading;
    }

    const lat = Number.isFinite(baseLat) ? baseLat : pos?.lat;
    const lng = Number.isFinite(baseLng) ? baseLng : pos?.lng;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return navHeadingRef.current || 0;
    }

    if (prevUserPosRef.current) {
      const moved = approxMeters(prevUserPosRef.current.lat, prevUserPosRef.current.lng, lat, lng);
      if (moved >= 4 && moved < 250) {
        const moveBrg = computeBearingDeg(prevUserPosRef.current.lat, prevUserPosRef.current.lng, lat, lng);
        navHeadingRef.current = moveBrg;
        return moveBrg;
      }
    }

    const stateNow = liveNavStateRef.current;
    const poly =
      phaseNow === 'WALKING_TO_BOARD'
        ? (stateNow?.walkCoords?.length >= 2 ? stateNow.walkCoords : walkToBoardRef.current)
        : phaseNow === 'WALKING_TO_DEST'
        ? (stateNow?.walkCoords?.length >= 2 ? stateNow.walkCoords : walkFromAlightRef.current)
        : phaseNow === 'RIDING_BUS' || phaseNow === 'ALERT_ALIGHT'
        ? activeDisplayBusLatLngRef.current
        : [];

    if (Array.isArray(poly) && poly.length >= 2) {
      let closestIdx = 0;
      let closestDist = Infinity;
      for (let i = 0; i < poly.length; i++) {
        const d = approxMeters(lat, lng, poly[i][0], poly[i][1]);
        if (d < closestDist) {
          closestDist = d;
          closestIdx = i;
        }
      }
      let targetIdx = Math.min(closestIdx + 1, poly.length - 1);
      for (let j = closestIdx + 1; j < poly.length; j++) {
        targetIdx = j;
        if (approxMeters(lat, lng, poly[j][0], poly[j][1]) >= 12) break;
      }
      const nextPt = poly[targetIdx];
      if (nextPt && approxMeters(lat, lng, nextPt[0], nextPt[1]) >= 2) {
        const segBrg = computeBearingDeg(lat, lng, nextPt[0], nextPt[1]);
        navHeadingRef.current = segBrg;
        return segBrg;
      }
    }

    const tp = stateNow?.targetPoint;
    if (tp && Number.isFinite(tp.lat) && Number.isFinite(tp.lng)) {
      if (approxMeters(lat, lng, tp.lat, tp.lng) >= 2) {
        const tpBrg = computeBearingDeg(lat, lng, tp.lat, tp.lng);
        navHeadingRef.current = tpBrg;
        return tpBrg;
      }
    }

    return navHeadingRef.current || 0;
  }, []);

  /**
   * Ensures all vector sources & layers exist on the active style and syncs their data.
   * Uses styleLoadedRef instead of map.isStyleLoaded() so GeoJSON source updates
   * never silently drop while vector tiles are streaming during fitBounds/pan.
   */
  const syncVectorLayers = useCallback((map) => {
    if (!map || !styleLoadedRef.current || !map.getStyle()) return;
    const d = layerDataRef.current;

    if (!map.hasImage('route-arrow')) {
      try {
        map.addImage('route-arrow', createArrowImageData(), { sdf: true });
      } catch { /* ignore */ }
    }

    // Register POI icon sprites for the current style when loaded
    const loadedIcons = poiIconsRef.current || {};
    for (const [id, imgData] of Object.entries(loadedIcons)) {
      if (!map.hasImage(id)) {
        try {
          map.addImage(id, imgData, { pixelRatio: 2 });
        } catch { /* ignore */ }
      }
    }

    // Hide OpenFreeMap liberty's default POI layers so RutaQuilla owns POI density & theme parity
    for (const nativeId of NATIVE_STYLE_POI_LAYERS) {
      if (map.getLayer(nativeId)) {
        map.setLayoutProperty(nativeId, 'visibility', 'none');
      }
    }

    const upsertSource = (id, data) => {
      const existing = map.getSource(id);
      if (existing) {
        existing.setData(data);
      } else {
        map.addSource(id, { type: 'geojson', data });
      }
    };

    upsertSource('user-accuracy', d.accuracy);
    upsertSource('pois', d.pois || emptyFC());
    upsertSource('road-safety', d.roadSafety || emptyFC());
    upsertSource('risk-zones-polygons', d.riskZonesPolygons || emptyFC());
    upsertSource('risk-zones-centers', d.riskZonesCenters || emptyFC());
    upsertSource('transmetro-stops', d.transmetroStops || emptyFC());
    upsertSource('selected-route-vuelta', d.selectedVuelta);
    upsertSource('selected-route-ida', d.selectedIda);
    upsertSource('selected-route-stops', d.selectedStops || emptyFC());
    upsertSource('nav-walk-board', d.navWalkBoard);
    upsertSource('nav-walk-alight', d.navWalkAlight);
    upsertSource('nav-user-connector', d.navUserConnector);
    upsertSource('nav-bus', d.navBus);
    upsertSource('nav-bus-2', d.navBus2);
    upsertSource('gps-track', d.gpsTrack);

    // Accuracy circle
    if (!map.getLayer('user-accuracy-fill')) {
      map.addLayer({
        id: 'user-accuracy-fill',
        type: 'fill',
        source: 'user-accuracy',
        paint: { 'fill-color': '#3B82F6', 'fill-opacity': 0.1 },
      });
    }
    if (!map.getLayer('user-accuracy-outline')) {
      map.addLayer({
        id: 'user-accuracy-outline',
        type: 'line',
        source: 'user-accuracy',
        paint: { 'line-color': '#3B82F6', 'line-width': 1.2, 'line-opacity': 0.35 },
      });
    }

    // Google Maps-style progressive POIs (OpenMapTiles vector bands + curated Barranquilla catalog)
    if (Object.keys(loadedIcons).length > 0) {
      const poiSpecs = buildPoiLayers({ isDark: d.isDark, activeCategory: d.poiCategory });
      const beforeRouteLayer = map.getLayer('selected-route-vuelta-casing')
        ? 'selected-route-vuelta-casing'
        : undefined;

      for (const spec of poiSpecs) {
        if (!map.getSource(spec.source)) continue;
        if (!map.getLayer(spec.id)) {
          map.addLayer(spec, beforeRouteLayer);
        } else {
          map.setFilter(spec.id, spec.filter);
          map.setPaintProperty(spec.id, 'text-color', spec.paint['text-color']);
          map.setPaintProperty(spec.id, 'text-halo-color', spec.paint['text-halo-color']);
        }
        map.setLayoutProperty(spec.id, 'visibility', d.showPOIs ? 'visible' : 'none');
      }
    }

    const layerStrokeColor = d.isDark ? '#0D1014' : '#FFFFFF';
    const layerTextColor = d.isDark ? '#E8EDF5' : '#14171C';
    const layerHaloColor = d.isDark ? 'rgba(13, 16, 20, 0.92)' : 'rgba(255, 255, 255, 0.94)';
    const beforeRouteOverlay = map.getLayer('selected-route-vuelta-casing')
      ? 'selected-route-vuelta-casing'
      : undefined;

    // Capa opcional: Zonas de riesgo en Barranquilla
    if (!map.getLayer('risk-zones-fill')) {
      map.addLayer(
        {
          id: 'risk-zones-fill',
          type: 'fill',
          source: 'risk-zones-polygons',
          paint: {
            'fill-color': [
              'match',
              ['get', 'severity'],
              'alto',
              '#E5484D',
              'medio',
              '#FFC21A',
              '#3B8BF0',
            ],
            'fill-opacity': 0.16,
          },
        },
        beforeRouteOverlay
      );
    }

    if (!map.getLayer('risk-zones-outline')) {
      map.addLayer(
        {
          id: 'risk-zones-outline',
          type: 'line',
          source: 'risk-zones-polygons',
          paint: {
            'line-color': [
              'match',
              ['get', 'severity'],
              'alto',
              '#E5484D',
              'medio',
              '#FFC21A',
              '#3B8BF0',
            ],
            'line-width': 1.8,
            'line-dasharray': [3, 2],
            'line-opacity': 0.85,
          },
        },
        beforeRouteOverlay
      );
    }

    if (!map.getLayer('risk-zones-center')) {
      map.addLayer(
        {
          id: 'risk-zones-center',
          type: 'circle',
          source: 'risk-zones-centers',
          paint: {
            'circle-color': [
              'match',
              ['get', 'severity'],
              'alto',
              '#E5484D',
              'medio',
              '#FFC21A',
              '#3B8BF0',
            ],
            'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 5, 14, 7, 16, 8.5],
            'circle-stroke-width': 2,
            'circle-stroke-color': layerStrokeColor,
          },
        },
        beforeRouteOverlay
      );
    } else {
      map.setPaintProperty('risk-zones-center', 'circle-stroke-color', layerStrokeColor);
    }

    // Capa opcional: Seguridad Vial (semáforos + fotodetección)
    if (!map.getLayer('road-safety-circle')) {
      map.addLayer(
        {
          id: 'road-safety-circle',
          type: 'circle',
          source: 'road-safety',
          paint: {
            'circle-color': ['match', ['get', 'kind'], 'fotodeteccion', '#E5484D', '#FFC21A'],
            'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 3.2, 14, 5, 16, 6.5],
            'circle-stroke-width': 1.5,
            'circle-stroke-color': layerStrokeColor,
            'circle-opacity': 0.9,
          },
        },
        beforeRouteOverlay
      );
    } else {
      map.setPaintProperty('road-safety-circle', 'circle-stroke-color', layerStrokeColor);
    }

    // Capa opcional: Paraderos oficiales Transmetro
    if (!map.getLayer('transmetro-stops-circle')) {
      map.addLayer(
        {
          id: 'transmetro-stops-circle',
          type: 'circle',
          source: 'transmetro-stops',
          paint: {
            'circle-color': '#0EA5E9',
            'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 3.4, 14, 5.2, 16, 7],
            'circle-stroke-width': 1.6,
            'circle-stroke-color': layerStrokeColor,
            'circle-opacity': 0.92,
          },
        },
        beforeRouteOverlay
      );
    } else {
      map.setPaintProperty('transmetro-stops-circle', 'circle-stroke-color', layerStrokeColor);
    }

    if (!map.getLayer('transmetro-stops-label')) {
      map.addLayer(
        {
          id: 'transmetro-stops-label',
          type: 'symbol',
          source: 'transmetro-stops',
          minzoom: 15.2,
          layout: {
            'text-field': ['get', 'nombre'],
            'text-font': ['Noto Sans Regular'],
            'text-size': 10.5,
            'text-offset': [0, 1.15],
            'text-anchor': 'top',
            'text-max-width': 10,
            'text-optional': true,
          },
          paint: {
            'text-color': layerTextColor,
            'text-halo-color': layerHaloColor,
            'text-halo-width': 1.3,
          },
        },
        beforeRouteOverlay
      );
    } else {
      map.setPaintProperty('transmetro-stops-label', 'text-color', layerTextColor);
      map.setPaintProperty('transmetro-stops-label', 'text-halo-color', layerHaloColor);
    }

    // Selected route: VUELTA (#E5484D)
    if (!map.getLayer('selected-route-vuelta-casing')) {
      map.addLayer({
        id: 'selected-route-vuelta-casing',
        type: 'line',
        source: 'selected-route-vuelta',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': 'rgba(20,23,28,0.55)', 'line-width': 7.5 },
      });
    }
    if (!map.getLayer('selected-route-vuelta-line')) {
      map.addLayer({
        id: 'selected-route-vuelta-line',
        type: 'line',
        source: 'selected-route-vuelta',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#E5484D', 'line-width': 4.5, 'line-opacity': 0.9 },
      });
    }
    if (!map.getLayer('selected-route-vuelta-arrows')) {
      map.addLayer({
        id: 'selected-route-vuelta-arrows',
        type: 'symbol',
        source: 'selected-route-vuelta',
        layout: {
          'symbol-placement': 'line',
          'symbol-spacing': 95,
          'icon-image': 'route-arrow',
          'icon-size': 0.72,
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
        paint: { 'icon-color': '#FFFFFF', 'icon-opacity': 0.9 },
      });
    }

    // Selected route: IDA (#1F9D6B)
    if (!map.getLayer('selected-route-ida-casing')) {
      map.addLayer({
        id: 'selected-route-ida-casing',
        type: 'line',
        source: 'selected-route-ida',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': 'rgba(20,23,28,0.55)', 'line-width': 8 },
      });
    }
    if (!map.getLayer('selected-route-ida-line')) {
      map.addLayer({
        id: 'selected-route-ida-line',
        type: 'line',
        source: 'selected-route-ida',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#1F9D6B', 'line-width': 5, 'line-opacity': 0.94 },
      });
    }
    if (!map.getLayer('selected-route-ida-arrows')) {
      map.addLayer({
        id: 'selected-route-ida-arrows',
        type: 'symbol',
        source: 'selected-route-ida',
        layout: {
          'symbol-placement': 'line',
          'symbol-spacing': 95,
          'icon-image': 'route-arrow',
          'icon-size': 0.72,
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
        paint: { 'icon-color': '#FFFFFF', 'icon-opacity': 0.92 },
      });
    }

    // Selected route named stops (Transmetro / SIBUS transfer stops)
    const stopStrokeColor = d.isDark ? '#0D1014' : '#FFFFFF';
    if (!map.getLayer('selected-route-stops-layer')) {
      map.addLayer({
        id: 'selected-route-stops-layer',
        type: 'circle',
        source: 'selected-route-stops',
        paint: {
          'circle-color': ['match', ['get', 'sentido'], 'oficial', '#0EA5E9', 'regreso', '#E5484D', '#1F9D6B'],
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 4.5, 15, 7],
          'circle-stroke-width': 2,
          'circle-stroke-color': stopStrokeColor,
          'circle-opacity': 0.95,
        },
      });
    } else {
      map.setPaintProperty('selected-route-stops-layer', 'circle-stroke-color', stopStrokeColor);
    }

    // Senderos peatonales modernos (perlas redondeadas con halo sutil + énfasis por fase)
    const walkBoardActive = !d.isLiveNav || d.liveNavPhase === 'WALKING_TO_BOARD' || d.liveNavPhase === 'WAITING_FOR_BUS';
    const busPrimary = !d.isLiveNav || d.liveNavPhase === 'WAITING_FOR_BUS' || d.liveNavPhase === 'RIDING_BUS' || d.liveNavPhase === 'ALERT_ALIGHT';
    const busDone = d.isLiveNav && (d.liveNavPhase === 'WALKING_TO_DEST' || d.liveNavPhase === 'ARRIVED');
    const walkAlightActive = !d.isLiveNav || d.liveNavPhase === 'WALKING_TO_DEST' || d.liveNavPhase === 'ALERT_ALIGHT';

    const walkBoardOp = d.isLiveNav ? (walkBoardActive ? 0.98 : 0.4) : 0.95;
    const walkBoardWidth = d.isLiveNav && walkBoardActive ? 4.4 : 3.6;
    const walkAlightOp = d.isLiveNav ? (walkAlightActive ? 0.98 : 0.56) : 0.96;
    const walkAlightWidth = d.isLiveNav && walkAlightActive ? 4.4 : 3.6;
    const busLineOp = d.isLiveNav ? (busDone ? 0.42 : busPrimary ? 0.98 : 0.72) : 0.95;
    const busLineWidth = d.isLiveNav && busPrimary ? 6.5 : 5.5;

    if (!map.getLayer('nav-walk-board-halo')) {
      map.addLayer({
        id: 'nav-walk-board-halo',
        type: 'line',
        source: 'nav-walk-board',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#3B8BF0', 'line-width': 6.5, 'line-opacity': walkBoardActive ? 0.2 : 0.08 },
      });
    } else {
      map.setPaintProperty('nav-walk-board-halo', 'line-opacity', walkBoardActive ? 0.2 : 0.08);
    }
    if (!map.getLayer('nav-walk-board-dots')) {
      map.addLayer({
        id: 'nav-walk-board-dots',
        type: 'line',
        source: 'nav-walk-board',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#3B8BF0',
          'line-width': walkBoardWidth,
          'line-opacity': walkBoardOp,
          'line-dasharray': [0.14, 1.75],
        },
      });
    } else {
      map.setPaintProperty('nav-walk-board-dots', 'line-opacity', walkBoardOp);
      map.setPaintProperty('nav-walk-board-dots', 'line-width', walkBoardWidth);
    }
    if (!map.getLayer('nav-walk-alight-halo')) {
      map.addLayer({
        id: 'nav-walk-alight-halo',
        type: 'line',
        source: 'nav-walk-alight',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#E5484D', 'line-width': 6.5, 'line-opacity': walkAlightActive ? 0.22 : 0.1 },
      });
    } else {
      map.setPaintProperty('nav-walk-alight-halo', 'line-opacity', walkAlightActive ? 0.22 : 0.1);
    }
    if (!map.getLayer('nav-walk-alight-dots')) {
      map.addLayer({
        id: 'nav-walk-alight-dots',
        type: 'line',
        source: 'nav-walk-alight',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#E5484D',
          'line-width': walkAlightWidth,
          'line-opacity': walkAlightOp,
          'line-dasharray': [0.14, 1.75],
        },
      });
    } else {
      map.setPaintProperty('nav-walk-alight-dots', 'line-opacity', walkAlightOp);
      map.setPaintProperty('nav-walk-alight-dots', 'line-width', walkAlightWidth);
    }

    // Conector en vivo desde la posición real del usuario hasta la ruta peatonal / parada
    if (!map.getLayer('nav-user-connector-halo')) {
      map.addLayer({
        id: 'nav-user-connector-halo',
        type: 'line',
        source: 'nav-user-connector',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': d.navUserConnectorColor || '#3B8BF0',
          'line-width': 7.5,
          'line-opacity': 0.24,
        },
      });
    } else {
      map.setPaintProperty('nav-user-connector-halo', 'line-color', d.navUserConnectorColor || '#3B8BF0');
    }

    if (!map.getLayer('nav-user-connector-dots')) {
      map.addLayer({
        id: 'nav-user-connector-dots',
        type: 'line',
        source: 'nav-user-connector',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': d.navUserConnectorColor || '#3B8BF0',
          'line-width': 4,
          'line-opacity': 0.96,
          'line-dasharray': [0.2, 1.45],
        },
      });
    } else {
      map.setPaintProperty('nav-user-connector-dots', 'line-color', d.navUserConnectorColor || '#3B8BF0');
    }

    // Suavizar edificios 3D en Modo GO caminando para no tapar el camino ni la flecha del usuario
    const styleLayers = map.getStyle()?.layers || [];
    const extrusionOpacity = d.isLiveNav
      ? (isWalkingOrWaitingPhase(d.liveNavPhase) ? 0.42 : 0.56)
      : 0.78;
    for (const styleLayer of styleLayers) {
      if (styleLayer.type === 'fill-extrusion') {
        try {
          map.setPaintProperty(styleLayer.id, 'fill-extrusion-opacity', extrusionOpacity);
        } catch { /* ignore */ }
      }
    }

    // Navigation bus path (glow + core + directional arrows)
    if (!map.getLayer('nav-bus-glow')) {
      map.addLayer({
        id: 'nav-bus-glow',
        type: 'line',
        source: 'nav-bus',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': d.busColor, 'line-width': 11, 'line-opacity': busDone ? 0.1 : 0.25 },
      });
    } else {
      map.setPaintProperty('nav-bus-glow', 'line-color', d.busColor);
      map.setPaintProperty('nav-bus-glow', 'line-opacity', busDone ? 0.1 : 0.25);
    }

    if (!map.getLayer('nav-bus-line')) {
      map.addLayer({
        id: 'nav-bus-line',
        type: 'line',
        source: 'nav-bus',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': d.busColor, 'line-width': busLineWidth, 'line-opacity': busLineOp },
      });
    } else {
      map.setPaintProperty('nav-bus-line', 'line-color', d.busColor);
      map.setPaintProperty('nav-bus-line', 'line-width', busLineWidth);
      map.setPaintProperty('nav-bus-line', 'line-opacity', busLineOp);
    }

    if (!map.getLayer('nav-bus-arrows')) {
      map.addLayer({
        id: 'nav-bus-arrows',
        type: 'symbol',
        source: 'nav-bus',
        layout: {
          'symbol-placement': 'line',
          'symbol-spacing': 90,
          'icon-image': 'route-arrow',
          'icon-size': 0.72,
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
        paint: { 'icon-color': '#FFFFFF', 'icon-opacity': 0.92 },
      });
    }

    // Navigation second bus path (1-transfer leg 2)
    if (!map.getLayer('nav-bus-2-glow')) {
      map.addLayer({
        id: 'nav-bus-2-glow',
        type: 'line',
        source: 'nav-bus-2',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': d.bus2Color, 'line-width': 11, 'line-opacity': 0.25 },
      });
    } else {
      map.setPaintProperty('nav-bus-2-glow', 'line-color', d.bus2Color);
    }

    if (!map.getLayer('nav-bus-2-line')) {
      map.addLayer({
        id: 'nav-bus-2-line',
        type: 'line',
        source: 'nav-bus-2',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': d.bus2Color, 'line-width': 5.5, 'line-opacity': 0.95 },
      });
    } else {
      map.setPaintProperty('nav-bus-2-line', 'line-color', d.bus2Color);
    }

    if (!map.getLayer('nav-bus-2-arrows')) {
      map.addLayer({
        id: 'nav-bus-2-arrows',
        type: 'symbol',
        source: 'nav-bus-2',
        layout: {
          'symbol-placement': 'line',
          'symbol-spacing': 90,
          'icon-image': 'route-arrow',
          'icon-size': 0.72,
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
        paint: { 'icon-color': '#FFFFFF', 'icon-opacity': 0.92 },
      });
    }

    // GPS tracking path
    if (!map.getLayer('gps-track-line')) {
      map.addLayer({
        id: 'gps-track-line',
        type: 'line',
        source: 'gps-track',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#EF4444',
          'line-width': 4,
          'line-opacity': 0.9,
          ...(d.isCapturing ? { 'line-dasharray': [1.2, 1.8] } : {}),
        },
      });
    } else {
      map.setPaintProperty('gps-track-line', 'line-dasharray', d.isCapturing ? [1.2, 1.8] : undefined);
    }
  }, []);

  // ---- Helper: context menu popup (right-click & mobile long-press) ----
  const showContextPopup = useCallback((map, lngLat) => {
    if (contextPopupRef.current) {
      contextPopupRef.current.remove();
      contextPopupRef.current = null;
    }

    const wrapper = document.createElement('div');
    const originBtn = document.createElement('button');
    originBtn.className = 'ctx-btn';
    originBtn.type = 'button';
    originBtn.innerHTML =
      '<span class="ctx-btn-icon"><span style="width:9px;height:9px;border-radius:50%;background:#1F9D6B;display:inline-block"></span></span><span>Origen desde aquí</span>';

    const destBtn = document.createElement('button');
    destBtn.className = 'ctx-btn';
    destBtn.type = 'button';
    destBtn.innerHTML =
      '<span class="ctx-btn-icon"><span style="width:9px;height:9px;border-radius:2px;background:#E5484D;display:inline-block"></span></span><span>Destino aquí</span>';

    wrapper.appendChild(originBtn);
    wrapper.appendChild(destBtn);

    const popup = new maplibregl.Popup({
      className: 'context-popup',
      closeButton: false,
      offset: 8,
      maxWidth: '220px',
    })
      .setLngLat(lngLat)
      .setDOMContent(wrapper)
      .addTo(map);

    originBtn.addEventListener('click', () => {
      onSetOriginRef.current?.({ lat: lngLat.lat, lng: lngLat.lng });
      popup.remove();
    });
    destBtn.addEventListener('click', () => {
      onSetDestinationRef.current?.({ lat: lngLat.lat, lng: lngLat.lng });
      popup.remove();
    });

    contextPopupRef.current = popup;
  }, []);

  // ---- Initialize MapLibre GL map once ----
  useEffect(() => {
    if (!containerRef.current) return;

    const initialStyle = isDark ? STYLE_DARK : STYLE_LIGHT;
    currentStyleRef.current = initialStyle;
    styleLoadedRef.current = false;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: initialStyle,
      center: BARRANQUILLA_CENTER,
      zoom: DEFAULT_ZOOM,
      pitch: 0,
      maxPitch: 60,
      attributionControl: true,
    });

    map.on('style.load', () => {
      styleLoadedRef.current = true;
      syncVectorLayers(map);
    });

    map.on('zoomend', () => setMapZoom(map.getZoom()));
    map.on('rotate', () => {
      const brg = map.getBearing();
      syncCompassUi(brg);
      syncUserPuckArrowRotation(brg);
    });
    map.on('moveend', () => {
      isProgrammaticMoveRef.current = false;
      syncUserPuckArrowRotation();
    });
    map.on('dragstart', (e) => {
      if (e?.originalEvent) {
        isProgrammaticMoveRef.current = false;
        userDraggingRef.current = true;
        setFollowUser(false);
      }
    });
    map.on('rotatestart', (e) => {
      if (e?.originalEvent && !isProgrammaticMoveRef.current) {
        setFollowUser(false);
      }
    });
    map.on('pitchstart', (e) => {
      if (e?.originalEvent && !isProgrammaticMoveRef.current) {
        setFollowUser(false);
      }
    });
    map.on('dragend', () => {
      userDraggingRef.current = false;
    });

    // Left click for pinMode
    map.on('click', (e) => {
      if (pinModeRef.current) {
        onMapClickRef.current?.({ lat: e.lngLat.lat, lng: e.lngLat.lng });
      }
    });

    // Desktop right-click context popup
    map.on('contextmenu', (e) => {
      if (pinModeRef.current) return;
      e.preventDefault();
      showContextPopup(map, e.lngLat);
    });

    // Click popups on route polylines
    const showLinePopup = (lngLat, html) => {
      if (infoPopupRef.current) infoPopupRef.current.remove();
      infoPopupRef.current = new maplibregl.Popup({ maxWidth: '260px' })
        .setLngLat(lngLat)
        .setHTML(html)
        .addTo(map);
    };

    map.on('click', 'nav-bus-line', (e) => {
      const opt = currentOptionRef.current;
      if (!opt || pinModeRef.current) return;
      const color = safeColor(opt.route?.color, '#FFC21A');
      const name = escapeHtml(opt.route?.name || opt.route?.nombre || 'Ruta');
      const company = escapeHtml(opt.route?.company || opt.route?.operador || '');
      const dir = opt.direction === 'ida' ? 'Ida' : 'Vuelta';
      const todayFare = getTodayBarranquillaFare();
      const fareNum = opt.isTransfer ? (opt.route?.fare || getEffectiveRouteFare(opt.route)) : getEffectiveRouteFare(opt.route);
      const fare = escapeHtml(fareNum.toLocaleString('es-CO'));
      showLinePopup(
        e.lngLat,
        `<div style="min-width:190px">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
            <div style="width:10px;height:10px;border-radius:3px;background:${color};flex-shrink:0"></div>
            <strong style="font-family:var(--font-display);font-size:14px">${name}</strong>
          </div>
          <div style="font-size:12px;color:var(--text-secondary);line-height:1.55">
            <div>${company} · <strong>${dir}</strong></div>
            <div style="font-family:var(--font-mono);color:var(--fare-fg);font-weight:700;margin-top:2px">$${fare} COP · ${escapeHtml(todayFare.shortLabel)}</div>
          </div>
        </div>`
      );
    });

    const handleSelectedLineClick = (dirLabel, badgeColor) => (e) => {
      const r = selectedRouteRef.current;
      if (!r || pinModeRef.current) return;
      const name = escapeHtml(r.nombre || 'Ruta');
      const op = escapeHtml(r.operador || '');
      const code = r.codigo
        ? `<span style="background:#14171C;color:#FFC21A;padding:1px 6px;border-radius:4px;font-family:var(--font-mono);font-size:10px;font-weight:700">${escapeHtml(r.codigo)}</span>`
        : '';
      const locLine = dirLabel === 'IDA'
        ? (r.origen ? `<div>Origen: ${escapeHtml(r.origen)}</div>` : '')
        : (r.destino ? `<div>Destino: ${escapeHtml(r.destino)}</div>` : '');
      const todayFare = getTodayBarranquillaFare();
      const fare = escapeHtml(getEffectiveRouteFare(r).toLocaleString('es-CO'));
      showLinePopup(
        e.lngLat,
        `<div style="min-width:200px">
          <div style="display:flex;align-items:center;gap:7px;margin-bottom:6px">
            ${code}
            <strong style="font-family:var(--font-display);font-size:14px">${name}</strong>
          </div>
          <div style="font-size:12px;color:var(--text-secondary);line-height:1.55">
            <div>${op} — <span style="color:${badgeColor};font-weight:700">${dirLabel}</span></div>
            ${locLine}
            <div style="font-family:var(--font-mono);color:var(--fare-fg);font-weight:700;margin-top:2px">$${fare} COP · ${escapeHtml(todayFare.shortLabel)}</div>
          </div>
        </div>`
      );
    };

    map.on('click', 'nav-bus-2-line', (e) => {
      const opt = currentOptionRef.current;
      const sr = opt?.transfer?.secondRoute;
      if (!sr || pinModeRef.current) return;
      const color = safeColor(sr.color, '#3B8BF0');
      const name = escapeHtml(sr.name || 'Ruta 2');
      const company = escapeHtml(sr.company || '');
      const dir = opt.transfer.secondDirection === 'ida' ? 'Ida' : 'Vuelta';
      const todayFare = getTodayBarranquillaFare();
      const fare = escapeHtml(getEffectiveRouteFare(sr).toLocaleString('es-CO'));
      showLinePopup(
        e.lngLat,
        `<div style="min-width:190px">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
            <div style="width:10px;height:10px;border-radius:3px;background:${color};flex-shrink:0"></div>
            <strong style="font-family:var(--font-display);font-size:14px">${name}</strong>
          </div>
          <div style="font-size:12px;color:var(--text-secondary);line-height:1.55">
            <div>${company} (Transbordo) · <strong>${dir}</strong></div>
            <div style="font-family:var(--font-mono);color:var(--fare-fg);font-weight:700;margin-top:2px">$${fare} COP · ${escapeHtml(todayFare.shortLabel)}</div>
          </div>
        </div>`
      );
    });

    map.on('click', 'selected-route-ida-line', handleSelectedLineClick('IDA', '#1F9D6B'));
    map.on('click', 'selected-route-vuelta-line', handleSelectedLineClick('VUELTA', '#E5484D'));

    const openPointCardPopup = ({ lng, lat, badgeText, badgeColor, titleText, subtitleText, metaText }) => {
      const root = document.createElement('div');
      root.className = 'poi-card';

      const badge = document.createElement('div');
      badge.className = 'poi-card-badge';
      badge.style.setProperty('--poi-color', badgeColor);
      const dot = document.createElement('span');
      dot.className = 'poi-card-dot';
      dot.style.background = badgeColor;
      badge.appendChild(dot);
      badge.appendChild(document.createTextNode(badgeText));
      root.appendChild(badge);

      const title = document.createElement('div');
      title.className = 'poi-card-title';
      title.textContent = titleText;
      root.appendChild(title);

      if (subtitleText) {
        const sub = document.createElement('div');
        sub.className = 'poi-card-sub';
        sub.textContent = subtitleText;
        root.appendChild(sub);
      }

      if (metaText) {
        const metaLine = document.createElement('div');
        metaLine.className = 'poi-card-meta';
        metaLine.textContent = metaText;
        root.appendChild(metaLine);
      }

      const actions = document.createElement('div');
      actions.className = 'poi-card-actions';

      const originBtn = document.createElement('button');
      originBtn.type = 'button';
      originBtn.className = 'poi-btn-origin';
      originBtn.textContent = 'Salir desde aquí';

      const destBtn = document.createElement('button');
      destBtn.type = 'button';
      destBtn.className = 'poi-btn-dest';
      destBtn.textContent = 'Ir aquí';

      actions.appendChild(originBtn);
      actions.appendChild(destBtn);
      root.appendChild(actions);

      if (infoPopupRef.current) infoPopupRef.current.remove();
      const popup = new maplibregl.Popup({ maxWidth: '270px', offset: 12 })
        .setLngLat([lng, lat])
        .setDOMContent(root)
        .addTo(map);
      infoPopupRef.current = popup;

      originBtn.addEventListener('click', () => {
        onSetOriginRef.current?.({ lat, lng, name: titleText });
        popup.remove();
      });
      destBtn.addEventListener('click', () => {
        onSetDestinationRef.current?.({ lat, lng, name: titleText });
        popup.remove();
      });
    };

    openPointCardPopupRef.current = openPointCardPopup;

    const openTransmetroStopPopup = ({ lng, lat, nombre, rutas = [] }) => {
      const root = document.createElement('div');
      root.className = 'poi-card';

      const badge = document.createElement('div');
      badge.className = 'poi-card-badge';
      badge.style.setProperty('--poi-color', '#0EA5E9');
      const dot = document.createElement('span');
      dot.className = 'poi-card-dot';
      dot.style.background = '#0EA5E9';
      badge.appendChild(dot);
      badge.appendChild(document.createTextNode('Paradero Transmetro'));
      root.appendChild(badge);

      const title = document.createElement('div');
      title.className = 'poi-card-title';
      title.textContent = nombre || 'Paradero Transmetro';
      root.appendChild(title);

      if (Array.isArray(rutas) && rutas.length > 0) {
        const sub = document.createElement('div');
        sub.className = 'poi-card-sub';
        sub.style.textTransform = 'none';
        sub.textContent =
          rutas.length === 1 ? '1 ruta pasa por este paradero:' : `${rutas.length} rutas pasan por este paradero:`;
        root.appendChild(sub);

        const chipsWrap = document.createElement('div');
        chipsWrap.className = 'stop-route-chips';

        if (infoPopupRef.current) infoPopupRef.current.remove();
        const popup = new maplibregl.Popup({ maxWidth: '280px', offset: 12 })
          .setLngLat([lng, lat])
          .setDOMContent(root)
          .addTo(map);
        infoPopupRef.current = popup;

        rutas.forEach((r) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'stop-route-chip';
          btn.textContent = r.codigo || r.rutaOficial || 'Ruta';
          btn.title = r.rutaOficial ? `Ver ${r.rutaOficial}` : `Ver ${r.codigo}`;
          btn.addEventListener('click', () => {
            onSelectRouteByCodeRef.current?.(r.codigo);
            popup.remove();
          });
          chipsWrap.appendChild(btn);
        });
        root.appendChild(chipsWrap);

        const metaLine = document.createElement('div');
        metaLine.className = 'poi-card-meta';
        metaLine.textContent = 'Datos Abiertos · datos.gov.co (ref. 2020)';
        root.appendChild(metaLine);

        const actions = document.createElement('div');
        actions.className = 'poi-card-actions';

        const originBtn = document.createElement('button');
        originBtn.type = 'button';
        originBtn.className = 'poi-btn-origin';
        originBtn.textContent = 'Salir desde aquí';

        const destBtn = document.createElement('button');
        destBtn.type = 'button';
        destBtn.className = 'poi-btn-dest';
        destBtn.textContent = 'Ir aquí';

        actions.appendChild(originBtn);
        actions.appendChild(destBtn);
        root.appendChild(actions);

        originBtn.addEventListener('click', () => {
          onSetOriginRef.current?.({ lat, lng, name: nombre });
          popup.remove();
        });
        destBtn.addEventListener('click', () => {
          onSetDestinationRef.current?.({ lat, lng, name: nombre });
          popup.remove();
        });
        return;
      }

      openPointCardPopup({
        lng,
        lat,
        badgeText: 'Paradero Transmetro',
        badgeColor: '#0EA5E9',
        titleText: nombre || 'Paradero Transmetro',
        subtitleText: 'Transmetro Barranquilla',
        metaText: 'Datos Abiertos · datos.gov.co (ref. 2020)',
      });
    };

    openTransmetroStopPopupRef.current = openTransmetroStopPopup;

    map.on('click', 'selected-route-stops-layer', (e) => {
      if (pinModeRef.current || e.originalEvent?._poiHandled) return;
      const feat = e.features?.[0];
      if (!feat) return;
      if (e.originalEvent) e.originalEvent._poiHandled = true;
      const props = feat.properties || {};
      const coords = feat.geometry?.coordinates || [e.lngLat.lng, e.lngLat.lat];
      const lng = Number(props.lng ?? coords[0]);
      const lat = Number(props.lat ?? coords[1]);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      const isOfficial = props.isOfficial === true || props.isOfficial === 'true';
      const isRegreso = props.sentido === 'regreso';
      const routeName = selectedRouteRef.current?.nombre || 'Ruta';
      openPointCardPopup({
        lng,
        lat,
        badgeText: isOfficial
          ? `Paradero oficial #${props.orden || '?'}`
          : `Parada #${props.orden || '?'} · ${isRegreso ? 'Regreso' : 'Ida'}`,
        badgeColor: isOfficial ? '#0EA5E9' : isRegreso ? '#EF4444' : '#10B981',
        titleText: props.nombre || 'Paradero',
        subtitleText: props.rutaOficial || routeName,
        metaText: isOfficial
          ? 'Transmetro · datos.gov.co (2020)'
          : selectedRouteRef.current?.operador || 'RutaQuilla',
      });
    });

    map.on('click', 'transmetro-stops-circle', (e) => {
      if (pinModeRef.current || e.originalEvent?._poiHandled) return;
      const feat = e.features?.[0];
      if (!feat) return;
      if (e.originalEvent) e.originalEvent._poiHandled = true;
      const props = feat.properties || {};
      const coords = feat.geometry?.coordinates || [e.lngLat.lng, e.lngLat.lat];
      const lng = Number(props.lng ?? coords[0]);
      const lat = Number(props.lat ?? coords[1]);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      let rutas = [];
      try {
        rutas = typeof props.rutasJson === 'string' ? JSON.parse(props.rutasJson) : (props.rutasJson || []);
      } catch {
        rutas = [];
      }
      openTransmetroStopPopup({ lng, lat, nombre: props.nombre, rutas });
    });

    map.on('click', 'road-safety-circle', (e) => {
      if (pinModeRef.current || e.originalEvent?._poiHandled) return;
      const feat = e.features?.[0];
      if (!feat) return;
      if (e.originalEvent) e.originalEvent._poiHandled = true;
      const props = feat.properties || {};
      const coords = feat.geometry?.coordinates || [e.lngLat.lng, e.lngLat.lat];
      const lng = Number(props.lng ?? coords[0]);
      const lat = Number(props.lat ?? coords[1]);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      const isFoto = props.kind === 'fotodeteccion';
      openPointCardPopup({
        lng,
        lat,
        badgeText: isFoto ? 'Cámara de fotodetección' : 'Intersección semaforizada',
        badgeColor: isFoto ? '#E5484D' : '#FFC21A',
        titleText: props.name || 'Control vial',
        subtitleText: [props.subtitle, props.status].filter(Boolean).join(' · '),
        metaText: 'Datos Abiertos · datos.gov.co',
      });
    });

    const handleRiskZoneClick = (e) => {
      if (pinModeRef.current || e.originalEvent?._poiHandled) return;
      const feat = e.features?.[0];
      if (!feat) return;
      if (e.originalEvent) e.originalEvent._poiHandled = true;
      const props = feat.properties || {};
      const lng = Number(props.lng ?? e.lngLat.lng);
      const lat = Number(props.lat ?? e.lngLat.lat);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

      const sevColor =
        props.severity === 'alto' ? '#E5484D' : props.severity === 'medio' ? '#FFC21A' : '#3B8BF0';
      const sevLabel =
        props.severity === 'alto' ? 'Riesgo alto' : props.severity === 'medio' ? 'Riesgo medio' : 'Precaución';
      const verifiedTag = props.verified === true || props.verified === 'true' ? ' · Verificada' : '';

      openPointCardPopup({
        lng,
        lat,
        badgeText: `${props.categoryLabel || 'Zona de riesgo'} · ${sevLabel}${verifiedTag}`,
        badgeColor: sevColor,
        titleText: props.name || 'Zona de riesgo',
        subtitleText: [props.scheduleNote, props.description].filter(Boolean).join(' · ') || `Radio aprox. ${props.radiusMeters || 180} m`,
        metaText: 'Información comunitaria referencial',
      });
    };

    map.on('click', 'risk-zones-center', handleRiskZoneClick);
    map.on('click', 'risk-zones-fill', handleRiskZoneClick);

    const handlePoiClick = (e) => {
      if (pinModeRef.current || e.originalEvent?._poiHandled) return;
      const feat = e.features?.[0];
      if (!feat) return;
      if (e.originalEvent) e.originalEvent._poiHandled = true;

      const props = feat.properties || {};
      const coords =
        feat.geometry?.type === 'Point' && Array.isArray(feat.geometry.coordinates)
          ? feat.geometry.coordinates
          : [e.lngLat.lng, e.lngLat.lat];
      const lng = Number(coords[0]);
      const lat = Number(coords[1]);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

      const categoryId = props.category || getPoiCategory(props.class, props.subclass);
      const meta = getCategoryMeta(categoryId);
      const isCurated = props.source === 'RutaQuilla';
      const osmDetail = String(props.subclass || props.class || '')
        .replace(/_/g, ' ')
        .trim();

      openPointCardPopup({
        lng,
        lat,
        badgeText: meta.label,
        badgeColor: meta.color,
        titleText: props.name || 'Punto de interés',
        subtitleText: props.subtitle || osmDetail,
        metaText: isCurated ? 'RutaQuilla · Barranquilla' : 'OpenStreetMap · Actualización semanal',
      });
    };

    POI_LAYER_IDS.forEach((layerId) => {
      map.on('click', layerId, handlePoiClick);
    });

    ['nav-bus-line', 'nav-bus-2-line', 'selected-route-ida-line', 'selected-route-vuelta-line', 'selected-route-stops-layer', 'transmetro-stops-circle', 'road-safety-circle', 'risk-zones-center', ...POI_LAYER_IDS].forEach((layerId) => {
      map.on('mouseenter', layerId, () => {
        if (!pinModeRef.current) map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', layerId, () => {
        map.getCanvas().style.cursor = pinModeRef.current ? 'crosshair' : '';
      });
    });

    // Mobile long-press context menu
    const container = map.getContainer();
    let longPressTimer = null;
    let startTouch = null;
    let rippleEl = null;

    const clearRipple = () => {
      if (rippleEl && rippleEl.parentNode) {
        rippleEl.parentNode.removeChild(rippleEl);
      }
      rippleEl = null;
    };

    const onTouchStart = (e) => {
      if (pinModeRef.current || e.touches.length !== 1) return;
      const touch = e.touches[0];
      const rect = container.getBoundingClientRect();
      const x = touch.clientX - rect.left;
      const y = touch.clientY - rect.top;
      startTouch = { x, y };

      longPressTimer = setTimeout(() => {
        if (navigator.vibrate) navigator.vibrate(30);
        clearRipple();
        rippleEl = document.createElement('div');
        rippleEl.style.cssText = `position:absolute;z-index:9999;width:50px;height:50px;left:${x - 25}px;top:${y - 25}px;border-radius:50%;border:2px solid rgba(245,158,11,0.6);background:rgba(245,158,11,0.1);animation:origin-pulse-1 0.6s ease-out forwards;pointer-events:none;`;
        container.appendChild(rippleEl);

        const lngLat = map.unproject([x, y]);
        showContextPopup(map, lngLat);
        longPressTimer = null;
      }, 500);
    };

    const onTouchMove = (e) => {
      if (!longPressTimer || !startTouch || e.touches.length !== 1) return;
      const touch = e.touches[0];
      const rect = container.getBoundingClientRect();
      const dx = touch.clientX - rect.left - startTouch.x;
      const dy = touch.clientY - rect.top - startTouch.y;
      if (Math.hypot(dx, dy) > 8) {
        clearTimeout(longPressTimer);
        longPressTimer = null;
        clearRipple();
      }
    };

    const onTouchEnd = () => {
      if (longPressTimer) {
        clearTimeout(longPressTimer);
        longPressTimer = null;
      }
      setTimeout(clearRipple, 600);
    };

    container.addEventListener('touchstart', onTouchStart, { passive: true });
    container.addEventListener('touchmove', onTouchMove, { passive: true });
    container.addEventListener('touchend', onTouchEnd);
    container.addEventListener('touchcancel', onTouchEnd);

    // Keep WebGL canvas sized cleanly when sidebar opens/closes
    const resizeObserver = new ResizeObserver(() => {
      map.resize();
    });
    resizeObserver.observe(container);

    mapRef.current = map;

    return () => {
      openPointCardPopupRef.current = null;
      openTransmetroStopPopupRef.current = null;
      resizeObserver.disconnect();
      container.removeEventListener('touchstart', onTouchStart);
      container.removeEventListener('touchmove', onTouchMove);
      container.removeEventListener('touchend', onTouchEnd);
      container.removeEventListener('touchcancel', onTouchEnd);
      if (longPressTimer) clearTimeout(longPressTimer);
      clearRipple();
      navMarkersRef.current.forEach((m) => m.remove());
      reportMarkersRef.current.forEach((m) => m.remove());
      if (userMarkerRef.current) userMarkerRef.current.remove();
      if (contextPopupRef.current) contextPopupRef.current.remove();
      if (infoPopupRef.current) infoPopupRef.current.remove();
      if (navStepPopupRef.current) navStepPopupRef.current.remove();
      map.remove();
      mapRef.current = null;
    };
  }, [syncVectorLayers, showContextPopup]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- Generate category icon sprites whenever theme changes ----
  useEffect(() => {
    let cancelled = false;
    if (poiIconsThemeRef.current === isDark && Object.keys(poiIconsRef.current).length > 0) {
      return;
    }
    createPoiIconImages(POI_ICON_SVGS, isDark).then((images) => {
      if (cancelled || !images) return;
      poiIconsRef.current = images;
      poiIconsThemeRef.current = isDark;
      const map = mapRef.current;
      if (map && styleLoadedRef.current) {
        for (const [id, imgData] of Object.entries(images)) {
          try {
            if (map.hasImage(id)) map.removeImage(id);
            map.addImage(id, imgData, { pixelRatio: 2 });
          } catch { /* ignore */ }
        }
        syncVectorLayers(map);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isDark, syncVectorLayers]);

  // ---- Update cursor when pinMode toggles ----
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.getCanvas().style.cursor = pinMode ? 'crosshair' : '';
  }, [pinMode]);

  // ---- Switch native vector theme instantaneously ----
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const nextStyle = isDark ? STYLE_DARK : STYLE_LIGHT;
    if (currentStyleRef.current !== nextStyle) {
      currentStyleRef.current = nextStyle;
      styleLoadedRef.current = false;
      map.setStyle(nextStyle);
    }
  }, [isDark]);

  // ---- Sync WebGL vector sources & paint whenever route/nav/GPS data changes ----
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleLoadedRef.current) return;
    syncVectorLayers(map);
  }, [
    syncVectorLayers,
    userPosition,
    navigationResult,
    selectedRoute,
    routeDirectionFilter,
    selectedOptionIdx,
    walkToBoard,
    walkFromAlight,
    smoothedBusSegment,
    gpsTrack,
    isCapturing,
    isDark,
    isLiveNav,
    liveNavPhase,
    showPOIs,
    poiCategory,
    activeOfficialVariant,
    showTransmetroStops,
    transmetroStops,
    showRoadSafety,
    roadSafetyPoints,
    showRiskZones,
    riskZones,
  ]);

  // ---- Close stale line/stop popups when switching selected route ----
  useEffect(() => {
    if (infoPopupRef.current) {
      infoPopupRef.current.remove();
      infoPopupRef.current = null;
    }
  }, [selectedRoute?._id]);

  // ---- Sync Navigation, Preview & Selected-Route Markers ----
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    navMarkersRef.current.forEach((m) => m.remove());
    navMarkersRef.current = [];

    const addMarker = (lngLat, el, popupHtml = null) => {
      const marker = new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat(lngLat);
      if (popupHtml) {
        marker.setPopup(new maplibregl.Popup({ offset: 18 }).setHTML(popupHtml));
      }
      marker.addTo(map);
      navMarkersRef.current.push(marker);
    };

    if (!navigationResult) {
      if (previewOrigin) {
        const originLabel = previewOrigin.displayName || previewOrigin.name;
        addMarker(
          [previewOrigin.lng, previewOrigin.lat],
          createOriginElement(),
          originLabel ? `<strong>Origen</strong><div style="font-size:11px;color:var(--text-secondary);margin-top:2px">${escapeHtml(originLabel)}</div>` : '<strong>Origen seleccionado</strong>'
        );
      }
      if (previewDestination) {
        const destLabel = previewDestination.displayName || previewDestination.name;
        addMarker(
          [previewDestination.lng, previewDestination.lat],
          createDestinationElement(),
          destLabel ? `<strong>Destino</strong><div style="font-size:11px;color:var(--text-secondary);margin-top:2px">${escapeHtml(destLabel)}</div>` : '<strong>Destino seleccionado</strong>'
        );
      }
      if (selectedRoute) {
        const idaCoords = selectedRoute.ida?.trazado?.coordinates;
        const regCoords = selectedRoute.regreso?.trazado?.coordinates;
        const hasReg = Array.isArray(regCoords) && regCoords.length > 1;
        const title = escapeHtml(selectedRoute.nombre || selectedRoute.codigo || 'Ruta');

        if (routeDirectionFilter !== 'regreso' && Array.isArray(idaCoords) && idaCoords.length > 1) {
          addMarker(
            idaCoords[0],
            createBoardAlightElement('#1F9D6B', 'Inicio', { position: 'top', compact: true }),
            `<div><strong>${title}</strong><div style="font-size:11px;color:var(--text-secondary);margin-top:3px">Inicio recorrido (Ida)${selectedRoute.origen ? ` · ${escapeHtml(selectedRoute.origen)}` : ''}</div></div>`
          );
          addMarker(
            idaCoords[idaCoords.length - 1],
            createBoardAlightElement(hasReg ? '#FFC21A' : '#E5484D', hasReg ? 'Retorno' : 'Fin', { position: 'bottom', compact: true }),
            `<div><strong>${title}</strong><div style="font-size:11px;color:var(--text-secondary);margin-top:3px">${hasReg ? 'Punto de retorno a regreso' : 'Destino final (recorrido lineal)'}${selectedRoute.destino ? ` · ${escapeHtml(selectedRoute.destino)}` : ''}</div></div>`
          );
        } else if (routeDirectionFilter === 'regreso' && hasReg) {
          addMarker(
            regCoords[0],
            createBoardAlightElement('#E5484D', 'Inicio vuelta', { position: 'top', compact: true }),
            `<div><strong>${title}</strong><div style="font-size:11px;color:var(--text-secondary);margin-top:3px">Inicio sentido regreso</div></div>`
          );
          addMarker(
            regCoords[regCoords.length - 1],
            createBoardAlightElement('#1F9D6B', 'Cierre', { position: 'bottom', compact: true }),
            `<div><strong>${title}</strong><div style="font-size:11px;color:var(--text-secondary);margin-top:3px">Cierre de recorrido</div></div>`
          );
        }
      }
    } else if (currentOption) {
      const rColor = safeColor(currentOption.route?.color, '#FFC21A');
      const rName = escapeHtml(currentOption.route?.name || currentOption.route?.nombre || 'Ruta');
      const dirText = currentOption.direction === 'ida' ? 'Ida' : 'Vuelta';
      const serverWalkDist = currentOption.alightPoint?.walkDistance ?? 0;
      const serverWalkMin = currentOption.alightPoint?.walkMinutes ?? Math.ceil(serverWalkDist / 80);
      const liveDestWalkCoords =
        Boolean(isLiveNav) &&
        liveNavPhase === 'WALKING_TO_DEST' &&
        Array.isArray(liveNavState?.walkCoords) &&
        liveNavState.walkCoords.length >= 2
          ? liveNavState.walkCoords
          : null;
      const liveDestWalkDist =
        Boolean(isLiveNav) &&
        liveNavPhase === 'WALKING_TO_DEST' &&
        Number.isFinite(liveNavState?.walkDistance)
          ? Math.round(liveNavState.walkDistance)
          : null;
      const hasRealWalkMeta = walkFromAlightMeta && Number.isFinite(walkFromAlightMeta.distance);
      const walkAlightDist =
        liveDestWalkDist ?? (hasRealWalkMeta ? Math.round(walkFromAlightMeta.distance) : serverWalkDist);
      const walkAlightMin =
        liveDestWalkDist !== null
          ? Math.max(1, Math.ceil(liveDestWalkDist / 78))
          : hasRealWalkMeta
          ? Math.max(1, Math.round((walkFromAlightMeta.duration || 0) / 60))
          : serverWalkMin;
      const alightText =
        walkAlightDist < 45
          ? 'El bus te deja frente a tu destino'
          : `Camina ${escapeHtml(walkAlightDist)} m (~${escapeHtml(walkAlightMin)} min) hasta tu destino`;
      const closeToBoard = (currentOption.boardPoint?.walkDistance ?? 999) < 35;
      const closeToAlight = walkAlightDist < 35;
      const boardBeacon = Boolean(isLiveNav) && (liveNavPhase === 'WALKING_TO_BOARD' || liveNavPhase === 'WAITING_FOR_BUS');
      const alightBeacon = Boolean(isLiveNav) && (liveNavPhase === 'RIDING_BUS' || liveNavPhase === 'ALERT_ALIGHT');
      const destBeacon = Boolean(isLiveNav) && liveNavPhase === 'WALKING_TO_DEST';

      addMarker(
        [navigationResult.origin.lng, navigationResult.origin.lat],
        createOriginElement(!closeToBoard),
        '<strong>Tu origen</strong>'
      );
      addMarker(
        [navigationResult.destination.lng, navigationResult.destination.lat],
        createDestinationElement(!closeToAlight, destBeacon),
        '<strong>Tu destino</strong>'
      );
      addMarker(
        currentOption.boardPoint.coordinates,
        createBoardAlightElement(rColor, 'Subir', { position: 'top', activeTarget: boardBeacon }),
        `<div><strong>Aborda aquí</strong><div style="font-size:11px;color:var(--text-secondary);margin-top:4px">${rName} (${dirText})</div></div>`
      );
      if (currentOption.isTransfer && currentOption.transfer?.transferPoint?.length >= 2) {
        const srName = escapeHtml(currentOption.transfer.secondRoute?.name || 'Siguiente bus');
        const trStation = currentOption.transfer.stationName ? String(currentOption.transfer.stationName).trim() : '';
        const trPinLabel = trStation || 'Transbordo';
        const trIsIntegrated = Boolean(currentOption.transfer.isIntegrated && trStation);
        const trWalk = escapeHtml(currentOption.transfer.walkDistance ?? 0);
        const trPopupDetail = trIsIntegrated
          ? `Transbordo integrado en ${escapeHtml(trStation)}`
          : `Camina ${trWalk} m al siguiente tramo`;
        addMarker(
          currentOption.transfer.transferPoint,
          createBoardAlightElement('#3B8BF0', trPinLabel, { position: 'top' }),
          `<div><strong>Cambia a ${srName}</strong><div style="font-size:11px;color:var(--text-secondary);margin-top:4px">${trPopupDetail}</div></div>`
        );
      }
      addMarker(
        currentOption.alightPoint.coordinates,
        createBoardAlightElement('#E5484D', closeToAlight ? 'Bajar · Destino' : 'Bajar', { position: 'bottom', activeTarget: alightBeacon }),
        `<div><strong>Baja en este punto</strong><div style="font-size:11px;color:var(--text-secondary);margin-top:4px">${alightText}</div></div>`
      );

      if (walkAlightDist >= 45) {
        const walkPathLatLng = liveDestWalkCoords
          ? liveDestWalkCoords
          : walkFromAlight.length >= 2
          ? walkFromAlight
          : [
              [currentOption.alightPoint.coordinates[1], currentOption.alightPoint.coordinates[0]],
              [navigationResult.destination.lat, navigationResult.destination.lng],
            ];
        const midLngLat = getPolylineMidpoint(walkPathLatLng);
        if (midLngLat) {
          addMarker(midLngLat, createWalkCalloutElement(walkAlightDist, walkAlightMin));
        }
      }
    }
  }, [navigationResult, currentOption, previewOrigin, previewDestination, selectedRoute, routeDirectionFilter, walkFromAlight, walkFromAlightMeta, isLiveNav, liveNavPhase, liveNavState?.walkCoords, liveNavState?.walkDistance]);

  // ---- Sync Incident Report Markers ----
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    reportMarkersRef.current.forEach((m) => m.remove());
    reportMarkersRef.current = [];

    for (const report of activeReports) {
      const coord = report?.location?.coordinates;
      if (!coord || coord.length < 2) continue;
      const el = createReportElement(report);
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        onReportClickRef.current?.(report);
      });
      const marker = new maplibregl.Marker({ element: el, anchor: 'center' })
        .setLngLat([coord[0], coord[1]])
        .addTo(map);
      reportMarkersRef.current.push(marker);
    }
  }, [activeReports]);

  // ---- Suscripción a Brújula en vivo durante Modo GO (orientación 3D y cono de visión) ----
  useEffect(() => {
    if (!isLiveNav) {
      deviceHeadingRef.current = null;
      return undefined;
    }

    const unsubscribe = subscribeCompass((reading) => {
      const heading = Number(reading?.heading);
      if (!Number.isFinite(heading)) return;

      deviceHeadingRef.current = heading;
      const phaseNow = liveNavPhaseRef.current;
      const walkingOrWaiting = isWalkingOrWaitingPhase(phaseNow);
      const speedNow = userPositionRef.current?.speed ?? 0;

      if (walkingOrWaiting || speedNow < 2.2) {
        navHeadingRef.current = heading;
      }
      syncUserPuckArrowRotation();

      const map = mapRef.current;
      const nowMs = Date.now();
      if (
        map &&
        isLiveNavRef.current &&
        followUserRef.current &&
        navCameraModeRef.current === 'compass3d' &&
        !userDraggingRef.current &&
        walkingOrWaiting &&
        nowMs >= cameraBusyUntilRef.current
      ) {
        const curBearing = map.getBearing();
        const delta = Math.abs(shortestAngleDelta(curBearing, heading));
        if (delta >= 2.2 && nowMs - lastCompassCamAtRef.current >= 90) {
          lastCompassCamAtRef.current = nowMs;
          isProgrammaticMoveRef.current = true;
          map.easeTo({
            bearing: heading,
            duration: 140,
            easing: (t) => t,
          });
        }
      }
    });

    return () => {
      unsubscribe();
    };
  }, [isLiveNav, syncUserPuckArrowRotation]);

  // ---- Transición automática a Cámara 3D estilo Waze / Google Maps al entrar/salir de Modo GO ----
  useEffect(() => {
    const map = mapRef.current;
    const entering = Boolean(isLiveNav) && !wasLiveNavRef.current;
    const exiting = !isLiveNav && wasLiveNavRef.current;
    wasLiveNavRef.current = Boolean(isLiveNav);

    if (entering) {
      requestCompassPermission();
      const walkingOrWaiting = isWalkingOrWaitingPhase(liveNavPhase);
      const startMode = walkingOrWaiting ? 'compass3d' : 'follow3d';
      prevNavPhaseRef.current = liveNavPhase;
      followUserRef.current = true;
      navCameraModeRef.current = startMode;
      setFollowUser(true);
      setNavCameraMode(startMode);
      setIs3D(true);
      if (!map) return;

      const anchorLat =
        userPositionRef.current?.lat ??
        navigationResult?.origin?.lat ??
        currentOption?.boardPoint?.coordinates?.[1];
      const anchorLng =
        userPositionRef.current?.lng ??
        navigationResult?.origin?.lng ??
        currentOption?.boardPoint?.coordinates?.[0];

      if (Number.isFinite(anchorLat) && Number.isFinite(anchorLng)) {
        const bearing = resolveNavBearing(anchorLat, anchorLng);
        isProgrammaticMoveRef.current = true;
        cameraBusyUntilRef.current = Date.now() + 920;
        map.flyTo({
          center: [anchorLng, anchorLat],
          zoom: navZoomForPhase(liveNavPhase),
          pitch: walkingOrWaiting ? 56 : 54,
          bearing,
          padding: { top: 155, bottom: 195, left: 20, right: 20 },
          duration: 900,
        });
      }
    } else if (exiting) {
      if (navStepPopupRef.current) {
        navStepPopupRef.current.remove();
        navStepPopupRef.current = null;
      }
      followUserRef.current = false;
      navCameraModeRef.current = 'compass3d';
      prevNavPhaseRef.current = null;
      setFollowUser(false);
      setNavCameraMode('compass3d');
      setIs3D(false);
      if (map && !navigationResult) {
        isProgrammaticMoveRef.current = true;
        map.easeTo({
          pitch: 0,
          bearing: 0,
          padding: { top: 0, bottom: 0, left: 0, right: 0 },
          duration: 550,
        });
      }
    }
  }, [isLiveNav, liveNavPhase, navigationResult, currentOption, resolveNavBearing]);

  // ---- Adaptar cámara 3D automáticamente si cambia de fase durante Modo GO ----
  useEffect(() => {
    const map = mapRef.current;
    const prevPhase = prevNavPhaseRef.current;
    prevNavPhaseRef.current = liveNavPhase;
    if (!map || !isLiveNav) return;

    const wasWalk = isWalkingOrWaitingPhase(prevPhase);
    const isNowWalk = isWalkingOrWaitingPhase(liveNavPhase);
    let effectiveMode = navCameraModeRef.current;
    if (effectiveMode !== 'overview' && wasWalk !== isNowWalk) {
      effectiveMode = isNowWalk ? 'compass3d' : 'follow3d';
      navCameraModeRef.current = effectiveMode;
      setNavCameraMode(effectiveMode);
    }

    if (!followUser || effectiveMode === 'overview' || userDraggingRef.current) {
      return;
    }

    const anchorLat =
      userPositionRef.current?.lat ??
      liveNavState?.targetPoint?.lat ??
      navigationResult?.origin?.lat;
    const anchorLng =
      userPositionRef.current?.lng ??
      liveNavState?.targetPoint?.lng ??
      navigationResult?.origin?.lng;
    if (!Number.isFinite(anchorLat) || !Number.isFinite(anchorLng)) return;

    const bearing = resolveNavBearing(anchorLat, anchorLng);
    isProgrammaticMoveRef.current = true;
    cameraBusyUntilRef.current = Date.now() + 720;
    map.easeTo({
      center: [anchorLng, anchorLat],
      zoom: navZoomForPhase(liveNavPhase),
      pitch: isNowWalk ? 56 : 54,
      bearing,
      padding: { top: 155, bottom: 195, left: 20, right: 20 },
      duration: 700,
    });
    syncUserPuckArrowRotation(bearing);
  }, [isLiveNav, liveNavPhase, liveNavState?.targetPoint, followUser, navCameraMode, navigationResult, resolveNavBearing, syncUserPuckArrowRotation]);

  // ---- Enfoque interactivo cuando el usuario toca un paso del itinerario ----
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLiveNav || !navFocusPoint || !Number.isFinite(navFocusPoint.lat) || !Number.isFinite(navFocusPoint.lng)) {
      return;
    }
    setFollowUser(false);
    isProgrammaticMoveRef.current = true;
    cameraBusyUntilRef.current = Date.now() + 720;
    map.flyTo({
      center: [navFocusPoint.lng, navFocusPoint.lat],
      zoom: 18,
      pitch: 42,
      padding: { top: 150, bottom: 195, left: 20, right: 20 },
      duration: 700,
    });

    if (navStepPopupRef.current) navStepPopupRef.current.remove();
    const labelHtml = escapeHtml(navFocusPoint.label || 'Paso');
    const subHtml = navFocusPoint.subtitle
      ? `<div style="font-size:11px;color:var(--text-secondary);margin-top:3px">${escapeHtml(navFocusPoint.subtitle)}</div>`
      : '';
    navStepPopupRef.current = new maplibregl.Popup({ maxWidth: '240px', offset: 14 })
      .setLngLat([navFocusPoint.lng, navFocusPoint.lat])
      .setHTML(`<div style="font-size:12px"><strong>${labelHtml}</strong>${subHtml}</div>`)
      .addTo(map);
  }, [isLiveNav, navFocusPoint]);

  // ---- Sync User GPS Marker ----
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!userPosition) {
      if (userMarkerRef.current) {
        userMarkerRef.current.remove();
        userMarkerRef.current = null;
      }
      prevUserPosRef.current = null;
      return;
    }

    const desiredNavMarker = Boolean(isLiveNav);
    const desiredMarkerKey = `${desiredNavMarker ? 'nav' : 'idle'}:${mapMarkerStyle || 'classic'}`;
    if (userMarkerRef.current && navMarkerModeRef.current !== desiredMarkerKey) {
      userMarkerRef.current.remove();
      userMarkerRef.current = null;
    }

    const acc = escapeHtml(userPosition.accuracy ? userPosition.accuracy.toFixed(0) : '30');
    const popupHtml = `<div><strong>Tu posición</strong><div style="font-size:11px;color:var(--text-secondary);margin-top:4px">Precisión: ±${acc}m</div></div>`;

    if (!userMarkerRef.current) {
      navMarkerModeRef.current = desiredMarkerKey;
      const marker = new maplibregl.Marker({
        element: createUserElement(desiredNavMarker, mapMarkerStyle),
        anchor: 'center',
      })
        .setLngLat([userPosition.lng, userPosition.lat])
        .setPopup(new maplibregl.Popup({ offset: 14 }).setHTML(popupHtml))
        .addTo(map);
      userMarkerRef.current = marker;
    } else {
      userMarkerRef.current.setLngLat([userPosition.lng, userPosition.lat]);
      const p = userMarkerRef.current.getPopup();
      if (p) p.setHTML(popupHtml);
    }

    const bearing = desiredNavMarker ? resolveNavBearing(userPosition.lat, userPosition.lng) : 0;
    if (desiredNavMarker) {
      syncUserPuckArrowRotation();
    }

    if (!hasFlewToUserRef.current) {
      hasFlewToUserRef.current = true;
      if (isLiveNavRef.current && navCameraModeRef.current !== 'overview') {
        isProgrammaticMoveRef.current = true;
        cameraBusyUntilRef.current = Date.now() + 980;
        map.flyTo({
          center: [userPosition.lng, userPosition.lat],
          zoom: navZoomForPhase(liveNavPhaseRef.current),
          pitch: isWalkingOrWaitingPhase(liveNavPhaseRef.current) ? 56 : 54,
          bearing,
          padding: { top: 155, bottom: 195, left: 20, right: 20 },
          duration: 950,
        });
      } else {
        isProgrammaticMoveRef.current = true;
        map.flyTo({
          center: [userPosition.lng, userPosition.lat],
          zoom: 15,
          duration: 1400,
        });
      }
    } else if (followUserRef.current && !userDraggingRef.current) {
      if (isLiveNavRef.current) {
        if (navCameraModeRef.current !== 'overview') {
          isProgrammaticMoveRef.current = true;
          cameraBusyUntilRef.current = Date.now() + 620;
          map.easeTo({
            center: [userPosition.lng, userPosition.lat],
            zoom: Math.max(map.getZoom(), navZoomForPhase(liveNavPhaseRef.current)),
            pitch: isWalkingOrWaitingPhase(liveNavPhaseRef.current) ? 56 : 54,
            bearing,
            padding: { top: 155, bottom: 195, left: 20, right: 20 },
            duration: 600,
          });
        }
      } else {
        isProgrammaticMoveRef.current = true;
        map.easeTo({
          center: [userPosition.lng, userPosition.lat],
          zoom: Math.max(map.getZoom(), 15),
          duration: 800,
        });
      }
    }

    prevUserPosRef.current = { lat: userPosition.lat, lng: userPosition.lng };
  }, [userPosition, isLiveNav, mapMarkerStyle, resolveNavBearing, syncUserPuckArrowRotation]);

  // ---- Camera Fit: Preview Origin / Destination ----
  useEffect(() => {
    const map = mapRef.current;
    if (!map || navigationResult) return;

    const originChanged =
      previewOrigin &&
      (!lastPreviewOriginRef.current ||
        lastPreviewOriginRef.current.lat !== previewOrigin.lat ||
        lastPreviewOriginRef.current.lng !== previewOrigin.lng);
    const destChanged =
      previewDestination &&
      (!lastPreviewDestRef.current ||
        lastPreviewDestRef.current.lat !== previewDestination.lat ||
        lastPreviewDestRef.current.lng !== previewDestination.lng);

    if (originChanged) lastPreviewOriginRef.current = previewOrigin;
    if (destChanged) lastPreviewDestRef.current = previewDestination;

    if (previewOrigin && previewDestination && (originChanged || destChanged)) {
      const bounds = new maplibregl.LngLatBounds(
        [previewOrigin.lng, previewOrigin.lat],
        [previewOrigin.lng, previewOrigin.lat]
      );
      bounds.extend([previewDestination.lng, previewDestination.lat]);
      map.fitBounds(bounds, {
        padding: { top: 80, bottom: 160, left: 60, right: 60 },
        maxZoom: 15.5,
        duration: 900,
      });
    } else if (originChanged && previewOrigin) {
      map.flyTo({
        center: [previewOrigin.lng, previewOrigin.lat],
        zoom: Math.max(map.getZoom(), 15),
        duration: 900,
      });
    } else if (destChanged && previewDestination) {
      map.flyTo({
        center: [previewDestination.lng, previewDestination.lat],
        zoom: Math.max(map.getZoom(), 15),
        duration: 900,
      });
    }
  }, [previewOrigin, previewDestination, navigationResult]);

  // ---- Camera Fit: Navigation Result ----
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !navigationResult?.origin || !navigationResult?.destination) return;
    if (isLiveNav) return;

    const bounds = new maplibregl.LngLatBounds(
      [navigationResult.origin.lng, navigationResult.origin.lat],
      [navigationResult.origin.lng, navigationResult.origin.lat]
    );
    bounds.extend([navigationResult.destination.lng, navigationResult.destination.lat]);
    walkToBoard.forEach((c) => bounds.extend([c[1], c[0]]));
    walkFromAlight.forEach((c) => bounds.extend([c[1], c[0]]));
    (currentOption?.busSegment || []).forEach((c) => bounds.extend([c[0], c[1]]));
    (currentOption?.transfer?.secondBusSegment || []).forEach((c) => bounds.extend([c[0], c[1]]));

    map.fitBounds(bounds, {
      padding: { top: 80, bottom: 200, left: 60, right: 60 },
      maxZoom: 16,
      pitch: 0,
      bearing: 0,
      duration: 900,
    });
  }, [navigationResult, currentOption, walkToBoard, walkFromAlight, isLiveNav]);

  // ---- Camera Fit: Selected Route (once per route when geometry arrives) ----
  useEffect(() => {
    const map = mapRef.current;
    if (!map || navigationResult || !selectedRoute?._id) return;

    const idaCoords = selectedRoute.ida?.trazado?.coordinates;
    if (!Array.isArray(idaCoords) || idaCoords.length < 2) return;
    if (lastFittedRouteIdRef.current === selectedRoute._id) return;
    lastFittedRouteIdRef.current = selectedRoute._id;

    const bounds = new maplibregl.LngLatBounds(idaCoords[0], idaCoords[0]);
    idaCoords.forEach((c) => bounds.extend(c));
    (selectedRoute.regreso?.trazado?.coordinates || []).forEach((c) => bounds.extend(c));

    map.fitBounds(bounds, {
      padding: { top: 76, bottom: 118, left: 56, right: 68 },
      maxZoom: 15,
      duration: 850,
    });
  }, [navigationResult, selectedRoute]);

  // ---- Focus specific stop clicked from Sidebar ----
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusedStop || !Number.isFinite(focusedStop.lat) || !Number.isFinite(focusedStop.lng)) return;

    map.flyTo({
      center: [focusedStop.lng, focusedStop.lat],
      zoom: Math.max(map.getZoom(), 15.8),
      duration: 750,
    });

    const isOfficial = focusedStop.sentido === 'oficial' || Boolean(focusedStop.rutaOficial);
    const isRegreso = focusedStop.sentido === 'regreso';
    openPointCardPopupRef.current?.({
      lng: focusedStop.lng,
      lat: focusedStop.lat,
      badgeText: isOfficial
        ? `Paradero oficial #${focusedStop.orden || '?'}`
        : `Parada #${focusedStop.orden || '?'} · ${isRegreso ? 'Regreso' : 'Ida'}`,
      badgeColor: isOfficial ? '#0EA5E9' : isRegreso ? '#EF4444' : '#10B981',
      titleText: focusedStop.nombre || 'Paradero',
      subtitleText: focusedStop.rutaOficial || selectedRouteRef.current?.nombre || 'Ruta',
      metaText: isOfficial
        ? 'Transmetro · datos.gov.co (2020)'
        : selectedRouteRef.current?.operador || 'RutaQuilla',
    });
  }, [focusedStop]);

  // ---- Focus physical Transmetro stop clicked from Sidebar Paraderos TM ----
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusedTransmetroStop || !Number.isFinite(focusedTransmetroStop.lat) || !Number.isFinite(focusedTransmetroStop.lng)) {
      return;
    }

    map.flyTo({
      center: [focusedTransmetroStop.lng, focusedTransmetroStop.lat],
      zoom: Math.max(map.getZoom(), 16),
      duration: 750,
    });

    openTransmetroStopPopupRef.current?.({
      lng: focusedTransmetroStop.lng,
      lat: focusedTransmetroStop.lat,
      nombre: focusedTransmetroStop.nombre,
      rutas: focusedTransmetroStop.rutas || [],
    });
  }, [focusedTransmetroStop]);

  // ---- Close layers & POI popovers on outside click or Escape ----
  useEffect(() => {
    if (!layersOpen && !poiMenuOpen) return;
    const handleOutside = (e) => {
      if (layersOpen && layersPopoverRef.current && !layersPopoverRef.current.contains(e.target)) {
        setLayersOpen(false);
      }
      if (poiMenuOpen && poiMenuRef.current && !poiMenuRef.current.contains(e.target)) {
        setPoiMenuOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        setLayersOpen(false);
        setPoiMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [layersOpen, poiMenuOpen]);

  // ---- Floating Map Controls ----
  const handleZoomIn = () => {
    mapRef.current?.zoomIn({ duration: 280 });
  };

  const handleZoomOut = () => {
    mapRef.current?.zoomOut({ duration: 280 });
  };

  const handleResetNorth = () => {
    const map = mapRef.current;
    if (!map) return;
    setIs3D(false);
    map.easeTo({ bearing: 0, pitch: 0, duration: 450 });
  };

  const handleToggle3D = () => {
    const map = mapRef.current;
    if (!map) return;
    const next3D = !is3D;
    setIs3D(next3D);
    map.easeTo({ pitch: next3D ? 48 : 0, duration: 500 });
  };

  useEffect(() => {
    return () => {
      if (originPromptTimerRef.current) clearTimeout(originPromptTimerRef.current);
      if (locateLongPressTimerRef.current) clearTimeout(locateLongPressTimerRef.current);
    };
  }, []);

  const revealOriginPrompt = () => {
    if (!onUseLocationAsOrigin) return;
    setShowOriginPrompt(true);
    if (originPromptTimerRef.current) clearTimeout(originPromptTimerRef.current);
    originPromptTimerRef.current = setTimeout(() => {
      setShowOriginPrompt(false);
    }, 5500);
  };

  const resolveFreshGPS = async () => {
    if (locatingGPS) return userPosition || null;
    setLocatingGPS(true);
    try {
      const requested = onRequestGPS
        ? await onRequestGPS({ notifyIfUnavailable: true })
        : null;
      return requested || userPosition || null;
    } finally {
      setLocatingGPS(false);
    }
  };

  const handleUseOriginFromFab = async (presetPos = null) => {
    if (!onUseLocationAsOrigin || originSetting) return;
    setOriginSetting(true);
    setShowOriginPrompt(false);
    if (originPromptTimerRef.current) clearTimeout(originPromptTimerRef.current);
    try {
      const pos = presetPos || userPosition || (await resolveFreshGPS());
      if (!pos) return;
      const map = mapRef.current;
      if (map) {
        map.flyTo({
          center: [pos.lng, pos.lat],
          zoom: Math.max(map.getZoom(), 16),
          duration: 750,
        });
      }
      await onUseLocationAsOrigin(pos);
    } finally {
      setOriginSetting(false);
    }
  };

  const fitLiveNavOverview = useCallback(() => {
    const map = mapRef.current;
    if (!map || !navigationResult?.origin || !navigationResult?.destination) return;
    const bounds = new maplibregl.LngLatBounds(
      [navigationResult.origin.lng, navigationResult.origin.lat],
      [navigationResult.origin.lng, navigationResult.origin.lat]
    );
    bounds.extend([navigationResult.destination.lng, navigationResult.destination.lat]);
    walkToBoard.forEach((c) => bounds.extend([c[1], c[0]]));
    walkFromAlight.forEach((c) => bounds.extend([c[1], c[0]]));
    (currentOption?.busSegment || []).forEach((c) => bounds.extend([c[0], c[1]]));
    (currentOption?.transfer?.secondBusSegment || []).forEach((c) => bounds.extend([c[0], c[1]]));

    isProgrammaticMoveRef.current = true;
    cameraBusyUntilRef.current = Date.now() + 780;
    map.fitBounds(bounds, {
      padding: { top: 150, bottom: 195, left: 48, right: 48 },
      pitch: 0,
      bearing: 0,
      maxZoom: 16.5,
      duration: 750,
    });
  }, [navigationResult, currentOption, walkToBoard, walkFromAlight]);

  const handleRecenterNavCamera = async (overrideMode = null) => {
    requestCompassPermission();
    if (navStepPopupRef.current) {
      navStepPopupRef.current.remove();
      navStepPopupRef.current = null;
    }
    const targetMode =
      overrideMode || (isWalkingOrWaitingPhase(liveNavPhase) ? 'compass3d' : 'follow3d');
    navCameraModeRef.current = targetMode;
    followUserRef.current = true;
    setNavCameraMode(targetMode);
    setFollowUser(true);
    setIs3D(true);
    const map = mapRef.current;
    const pos = userPosition || (await resolveFreshGPS());
    const lat = pos?.lat ?? liveNavState?.targetPoint?.lat ?? navigationResult?.origin?.lat;
    const lng = pos?.lng ?? liveNavState?.targetPoint?.lng ?? navigationResult?.origin?.lng;
    if (map && Number.isFinite(lat) && Number.isFinite(lng)) {
      const bearing =
        targetMode === 'compass3d'
          ? (deviceHeadingRef.current ?? resolveNavBearing(lat, lng))
          : resolveNavBearing(lat, lng);
      isProgrammaticMoveRef.current = true;
      cameraBusyUntilRef.current = Date.now() + 720;
      map.easeTo({
        center: [lng, lat],
        zoom: navZoomForPhase(liveNavPhase),
        pitch: isWalkingOrWaitingPhase(liveNavPhase) ? 56 : 54,
        bearing,
        padding: { top: 155, bottom: 195, left: 20, right: 20 },
        duration: 680,
      });
      syncUserPuckArrowRotation(bearing);
    }
  };

  const handleToggleCompassMode = () => {
    const nextMode = navCameraMode === 'compass3d' ? 'follow3d' : 'compass3d';
    handleRecenterNavCamera(nextMode);
  };

  const handleToggleNavCameraMode = () => {
    if (navCameraMode !== 'overview') {
      navCameraModeRef.current = 'overview';
      setNavCameraMode('overview');
      setIs3D(false);
      fitLiveNavOverview();
    } else {
      handleRecenterNavCamera();
    }
  };

  const handleRecenterGPS = async () => {
    if (isLiveNavRef.current) {
      await handleRecenterNavCamera();
      return;
    }
    const pos = await resolveFreshGPS();
    if (!pos) return;
    setFollowUser(true);
    const map = mapRef.current;
    if (map) {
      map.flyTo({
        center: [pos.lng, pos.lat],
        zoom: Math.max(map.getZoom(), 16),
        duration: 850,
      });
    }
    revealOriginPrompt();
  };

  const clearLocateLongPress = () => {
    if (locateLongPressTimerRef.current) {
      clearTimeout(locateLongPressTimerRef.current);
      locateLongPressTimerRef.current = null;
    }
  };

  const handleLocatePointerDown = () => {
    clearLocateLongPress();
    locateLongPressTriggeredRef.current = false;
    locateLongPressTimerRef.current = setTimeout(() => {
      locateLongPressTriggeredRef.current = true;
      handleUseOriginFromFab();
    }, 500);
  };

  const handleLocateClick = () => {
    if (locateLongPressTriggeredRef.current) {
      locateLongPressTriggeredRef.current = false;
      return;
    }
    handleRecenterGPS();
  };

  const handleSelectCategory = (catId) => {
    setPoiCategory(catId);
    setPoiMenuOpen(false);
    const map = mapRef.current;
    if (catId !== 'all' && map && map.getZoom() < 14) {
      map.easeTo({ zoom: 14.5, duration: 550 });
    }
  };

  const activePoiMeta = poiCategory !== 'all' ? POI_CATEGORIES[poiCategory] : null;
  const ActivePoiIcon = activePoiMeta ? (ICON_COMPONENTS[activePoiMeta.icon] || MapPin) : Layers;

  return (
    <div className="w-full h-full relative" style={{ cursor: pinMode ? 'crosshair' : undefined }}>
      <div ref={containerRef} className="w-full h-full" />

      {/* Category filter dropdown (minimalista) */}
      {showPOIs && !pinMode && !isLiveNav && (
        <div ref={poiMenuRef} className="poi-dropdown-wrap">
          <div className="poi-trigger-row">
            <button
              type="button"
              id="poi-menu-toggle-btn"
              onClick={() => setPoiMenuOpen((prev) => !prev)}
              className={`poi-trigger-btn${poiCategory !== 'all' ? ' filtered' : ''}`}
              style={{ '--chip-color': activePoiMeta?.color || 'var(--brand)' }}
              aria-expanded={poiMenuOpen}
              aria-haspopup="menu"
            >
              <ActivePoiIcon size={13} color={activePoiMeta?.color || 'var(--brand)'} />
              <span>{activePoiMeta ? activePoiMeta.chip : 'Puntos de interés'}</span>
              <ChevronDown
                size={13}
                style={{
                  transform: poiMenuOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                  transition: 'transform 0.16s ease',
                  opacity: 0.8,
                }}
              />
            </button>

            {poiCategory !== 'all' && (
              <button
                type="button"
                onClick={() => handleSelectCategory('all')}
                className="poi-clear-btn"
                title="Mostrar todas las categorías"
                aria-label="Quitar filtro de lugares"
              >
                <X size={12} />
              </button>
            )}
          </div>

          {poiMenuOpen && (
            <div
              className="poi-dropdown-menu animate-fade-in"
              role="menu"
              aria-label="Filtrar lugares de interés"
            >
              <div className="poi-dropdown-header">
                <span className="rq-section-label">Lugares de interés</span>
              </div>

              <button
                type="button"
                role="menuitemradio"
                aria-checked={poiCategory === 'all'}
                className={`poi-dropdown-item${poiCategory === 'all' ? ' active' : ''}`}
                style={{ '--chip-color': 'var(--brand)' }}
                onClick={() => handleSelectCategory('all')}
              >
                <Layers size={13} color="var(--brand)" />
                <span className="flex-1">Todos los lugares</span>
                {poiCategory === 'all' && <Check size={12} color="var(--brand)" />}
              </button>

              {POI_CHIP_ORDER.map((catId) => {
                const meta = POI_CATEGORIES[catId];
                const IconComp = ICON_COMPONENTS[meta.icon] || MapPin;
                const active = poiCategory === catId;
                return (
                  <button
                    key={catId}
                    type="button"
                    role="menuitemradio"
                    aria-checked={active}
                    className={`poi-dropdown-item${active ? ' active' : ''}`}
                    style={{ '--chip-color': meta.color }}
                    onClick={() => handleSelectCategory(active ? 'all' : catId)}
                  >
                    <IconComp size={13} color={meta.color} />
                    <span className="flex-1">{meta.chip}</span>
                    {active && <Check size={12} color={meta.color} />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Subtle zoom hint when zoomed out */}
      {showPOIs && mapZoom < 13.8 && !pinMode && !isLiveNav && !navigationResult && !selectedRoute && (
        <div className="map-hint-pill animate-fade-in">
          <MapPin size={12} color="var(--brand)" />
          <span>Acércate para ver más lugares en esta zona</span>
        </div>
      )}

      {/* Custom map control dock (top-right — hidden on mobile during Modo GO to avoid banner collision) */}
      {(!isLiveNav || !compactLocateFab) && (
      <div ref={layersPopoverRef}>
        <div className={`map-dock${isLiveNav ? ' live-nav-offset' : ''}`} role="group" aria-label="Controles del mapa">
          <button
            type="button"
            className="map-dock-btn"
            onClick={handleZoomIn}
            title="Acercar"
            aria-label="Acercar mapa"
          >
            <Plus size={16} />
          </button>
          <button
            type="button"
            className="map-dock-btn"
            onClick={handleZoomOut}
            title="Alejar"
            aria-label="Alejar mapa"
          >
            <Minus size={16} />
          </button>
          <button
            type="button"
            className="map-dock-btn"
            onClick={handleResetNorth}
            title="Orientar al norte"
            aria-label="Orientar mapa al norte"
          >
            <Compass
              ref={dockCompassIconRef}
              size={16}
              style={{
                transform: 'rotate(0deg)',
                transition: 'transform 0.15s ease-out',
                color: is3D ? 'var(--brand)' : undefined,
              }}
            />
          </button>

          <div className="map-dock-divider" />

          <button
            type="button"
            className={`map-dock-btn${is3D ? ' active-amber' : ''}`}
            onClick={handleToggle3D}
            title={is3D ? 'Vista 2D' : 'Vista 3D'}
            aria-label={is3D ? 'Cambiar a vista 2D' : 'Cambiar a vista 3D'}
            style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.02em' }}
          >
            {is3D ? '2D' : '3D'}
          </button>
          <button
            type="button"
            id="map-layers-toggle-btn"
            className={`map-dock-btn${layersOpen || showTransmetroStops || showRoadSafety || showRiskZones ? ' active-cyan' : ''}`}
            onClick={() => setLayersOpen((prev) => !prev)}
            title="Capas del mapa"
            aria-label="Configurar capas del mapa"
            style={{ position: 'relative' }}
          >
            <Layers size={16} />
            {(showTransmetroStops || showRoadSafety || showRiskZones) && <span className="map-dock-indicator" />}
          </button>
        </div>

        {layersOpen && (
          <div
            className={`map-layers-popover animate-fade-in${isLiveNav ? ' live-nav-offset' : ''}`}
            role="dialog"
            aria-label="Capas del mapa"
          >
            <div className="map-layers-header">
              <span className="rq-section-label">Capas del mapa</span>
              <button
                type="button"
                onClick={() => setLayersOpen(false)}
                className="rq-icon-btn"
                style={{ width: 22, height: 22 }}
                aria-label="Cerrar menú de capas"
              >
                <X size={12} />
              </button>
            </div>

            <button
              type="button"
              id="layer-toggle-pois"
              onClick={() => setShowPOIs((prev) => !prev)}
              className="map-layer-row"
            >
              <div className="min-w-0 flex-1 text-left">
                <div className="map-layer-title">Puntos de interés</div>
                <div className="map-layer-sub">Lugares clave, comercios y salud</div>
              </div>
              <span className={`map-layer-switch${showPOIs ? ' active' : ''}`} />
            </button>

            <button
              type="button"
              id="layer-toggle-transmetro"
              onClick={() => onToggleTransmetroStops?.()}
              className="map-layer-row"
            >
              <div className="min-w-0 flex-1 text-left">
                <div className="map-layer-title flex items-center gap-1.5">
                  <span>Paraderos Transmetro</span>
                  {loadingTransmetroStops && <Loader2 size={11} className="animate-spin" color="var(--caribe)" />}
                </div>
                <div className="map-layer-sub">
                  {transmetroStops.length > 0
                    ? `${transmetroStops.length} paraderos · datos.gov.co (2020)`
                    : 'Catálogo oficial · datos.gov.co (2020)'}
                </div>
              </div>
              <span className={`map-layer-switch caribe${showTransmetroStops ? ' active' : ''}`} />
            </button>

            <button
              type="button"
              id="layer-toggle-safety"
              onClick={() => onToggleRoadSafety?.()}
              className="map-layer-row"
            >
              <div className="min-w-0 flex-1 text-left">
                <div className="map-layer-title flex items-center gap-1.5">
                  <span>Seguridad vial</span>
                  {loadingRoadSafety && <Loader2 size={11} className="animate-spin" color="var(--brand)" />}
                </div>
                <div className="map-layer-sub">
                  {roadSafetyPoints.length > 0
                    ? `${roadSafetyPoints.length} semáforos y cámaras · datos.gov.co`
                    : 'Semáforos y fotodetección · datos.gov.co'}
                </div>
              </div>
              <span className={`map-layer-switch brand${showRoadSafety ? ' active' : ''}`} />
            </button>

            <button
              type="button"
              id="layer-toggle-risk-zones"
              onClick={() => onToggleRiskZones?.()}
              className="map-layer-row"
            >
              <div className="min-w-0 flex-1 text-left">
                <div className="map-layer-title flex items-center gap-1.5">
                  <AlertTriangle size={12} color="var(--carnaval)" />
                  <span>Zonas de riesgo</span>
                  {loadingRiskZones && <Loader2 size={11} className="animate-spin" color="var(--carnaval)" />}
                </div>
                <div className="map-layer-sub">
                  {riskZones.length > 0
                    ? `${riskZones.length} zonas reportadas en Barranquilla`
                    : 'Arroyos, obras o sectores de precaución'}
                </div>
              </div>
              <span className={`map-layer-switch${showRiskZones ? ' active' : ''}`} style={showRiskZones ? { background: 'var(--carnaval)' } : undefined} />
            </button>

            {onStartAddRiskZone && (
              <div className="px-2.5 pt-1.5 pb-2" style={{ borderTop: '1px solid var(--border-color)' }}>
                <button
                  type="button"
                  id="add-risk-zone-btn"
                  onClick={() => {
                    setLayersOpen(false);
                    onStartAddRiskZone();
                  }}
                  className="w-full py-1.5 px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{
                    background: 'var(--carnaval-soft)',
                    color: 'var(--carnaval)',
                    border: '1px solid color-mix(in srgb, var(--carnaval) 35%, transparent)',
                  }}
                >
                  <PlusCircle size={12} />
                  Agregar zona de riesgo
                </button>
              </div>
            )}
          </div>
        )}
      </div>
      )}

      {/* Floating selected-route legend & quick control bar */}
      {selectedRoute && !navigationResult && !pinMode && (
        <div
          className="selected-route-pill animate-slide-up"
          role="region"
          aria-label="Ruta seleccionada"
          style={{ '--route-color': safeColor(selectedRoute.color, '#FFC21A') }}
        >
          <div
            className="selected-route-pill-accent"
            style={{ background: getOperatorAccentBar(selectedRoute.operador, safeColor(selectedRoute.color, '#FFC21A')) }}
          />
          <div className="selected-route-pill-body">
            <div className="selected-route-pill-top">
              <div className="selected-route-pill-title-group">
                {selectedRoute.codigo && (
                  <span className="transit-code flex-shrink-0">{selectedRoute.codigo}</span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="selected-route-pill-name">
                    {selectedRoute.nombre && selectedRoute.nombre !== selectedRoute.codigo
                      ? selectedRoute.nombre
                      : selectedRoute.operador}
                  </div>
                  <div className="selected-route-pill-sub" style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap', marginTop: 2 }}>
                    <OperatorBadge
                      company={selectedRoute.operador}
                      fallbackColor={safeColor(selectedRoute.color, '#FFC21A')}
                      size="xs"
                      maxWidth={155}
                    />
                    {selectedRoute.descripcion &&
                    selectedRoute.descripcion !== selectedRoute.nombre
                      ? <span>{selectedRoute.descripcion}</span>
                      : null}
                    {Number(selectedRoute.distanciaKm) > 0 && <span>· {Number(selectedRoute.distanciaKm).toFixed(1)} km</span>}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-shrink-0">
                {onOpenSidebarRoutes && (
                  <button
                    type="button"
                    onClick={onOpenSidebarRoutes}
                    className="selected-route-action md:hidden"
                    title="Ver horarios y detalles"
                  >
                    <PanelLeftOpen size={13} />
                    <span>Ficha</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onClearSelectedRoute?.()}
                  className="selected-route-close"
                  title="Cerrar ruta"
                  aria-label="Cerrar ruta seleccionada"
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            <div className="selected-route-pill-footer">
              {loadingRouteId === selectedRoute._id ? (
                <span className="selected-route-loading">
                  <Loader2 size={12} className="animate-spin" />
                  Cargando trazado exacto...
                </span>
              ) : rawSelectedVueltaCoords ? (
                <div className="selected-route-dir-group" role="group" aria-label="Filtrar sentido de ruta">
                  <button
                    type="button"
                    className={`dir-chip${routeDirectionFilter === 'all' ? ' active' : ''}`}
                    onClick={() => setRouteDirectionFilter('all')}
                  >
                    Ida + Regreso
                  </button>
                  <button
                    type="button"
                    className={`dir-chip${routeDirectionFilter === 'ida' ? ' active-ida' : ''}`}
                    onClick={() => setRouteDirectionFilter('ida')}
                  >
                    <span className="dir-dot" style={{ background: 'var(--mangle)' }} />
                    Ida
                  </button>
                  <button
                    type="button"
                    className={`dir-chip${routeDirectionFilter === 'regreso' ? ' active-regreso' : ''}`}
                    onClick={() => setRouteDirectionFilter('regreso')}
                  >
                    <span className="dir-dot" style={{ background: 'var(--carnaval)' }} />
                    Regreso
                  </button>
                </div>
              ) : (
                <span className="selected-route-linear-badge">
                  <span className="dir-dot" style={{ background: 'var(--mangle)' }} />
                  Recorrido lineal único
                </span>
              )}

              {effectiveSelectedStopsInfo.stops.length > 0 && loadingRouteId !== selectedRoute._id && (
                <span className="selected-route-stops-badge tabular-nums">
                  <MapPin size={11} />
                  {effectiveSelectedStopsInfo.stops.length}{' '}
                  {effectiveSelectedStopsInfo.isOfficialStops ? 'paraderos' : 'paradas'}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Píldora flotante "Recentrar" en Modo GO cuando el usuario explora el mapa o usa Vista general */}
      {isLiveNav && (!followUser || navCameraMode === 'overview') && !hideLocateFab && !pinMode && (
        <div
          style={{
            position: 'absolute',
            bottom: `calc(${locateBottomOffset}px + var(--safe-bottom))`,
            left: compactLocateFab ? 10 : 16,
            zIndex: 1100,
            pointerEvents: 'auto',
            transition: 'bottom 0.25s ease',
          }}
        >
          <button
            type="button"
            onClick={handleRecenterNavCamera}
            className="rq-nav-pill-btn active animate-fade-in"
            aria-label="Recentrar cámara de navegación 3D"
          >
            <Navigation size={13} />
            <span>Recentrar</span>
          </button>
        </div>
      )}

      {/* Botón flotante Mi Ubicación estilo Google Maps + Vista general / 3D + píldora "Usar como origen" */}
      {!hideLocateFab && !pinMode && (
        <div
          style={{
            position: 'absolute',
            bottom: `calc(${locateBottomOffset}px + var(--safe-bottom))`,
            right: compactLocateFab ? 10 : 16,
            zIndex: 1100,
            display: 'flex',
            flexDirection: isLiveNav ? 'column' : 'row-reverse',
            alignItems: isLiveNav ? 'flex-end' : 'center',
            gap: 8,
            pointerEvents: 'none',
            transition: 'bottom 0.25s ease',
          }}
        >
          {isLiveNav && (
            <>
              <button
                type="button"
                onClick={handleToggleCompassMode}
                className={`rq-nav-compass-badge${
                  navCameraMode === 'compass3d' && followUser
                    ? ' locked'
                    : navCameraMode === 'follow3d' && followUser
                    ? ' route-lock'
                    : ''
                }`}
                style={{ pointerEvents: 'auto' }}
                title="Alternar orientación por brújula o sentido de ruta"
                aria-label="Cambiar modo de orientación de brújula"
              >
                <Compass
                  ref={navCompassIconRef}
                  size={14}
                  style={{
                    transform: 'rotate(0deg)',
                    transition: 'transform 0.08s linear',
                  }}
                />
                <span>{navCameraMode === 'follow3d' ? 'En ruta' : 'Brújula'}</span>
              </button>
              <button
                type="button"
                onClick={handleToggleNavCameraMode}
                className="rq-nav-pill-btn"
                style={{ pointerEvents: 'auto', height: 34, padding: '0 11px', fontSize: 11.5 }}
                aria-label={navCameraMode === 'overview' ? 'Volver a vista 3D' : 'Ver ruta completa'}
              >
                <Maximize2 size={12} color="var(--brand)" />
                <span>{navCameraMode === 'overview' ? 'Vista 3D' : 'Vista general'}</span>
              </button>
            </>
          )}
          <button
            type="button"
            id="locate-me-fab-btn"
            data-tour="map-gps-btn"
            onClick={handleLocateClick}
            onPointerDown={handleLocatePointerDown}
            onPointerUp={clearLocateLongPress}
            onPointerLeave={clearLocateLongPress}
            onPointerCancel={clearLocateLongPress}
            disabled={locatingGPS || originSetting}
            title="Centrar en mi ubicación (mantén presionado para usar como origen)"
            aria-label="Centrar en mi ubicación"
            style={{
              pointerEvents: 'auto',
              width: compactLocateFab ? 40 : 44,
              height: compactLocateFab ? 40 : 44,
              borderRadius: '50%',
              border: followUser
                ? '1.5px solid var(--brand)'
                : `1px solid ${
                    userPosition
                      ? 'rgba(59, 139, 240, 0.45)'
                      : 'var(--border-color)'
                  }`,
              background: 'var(--bg-card)',
              color: followUser
                ? 'var(--brand)'
                : userPosition
                ? '#3B8BF0'
                : 'var(--text-primary)',
              boxShadow: 'var(--shadow-md)',
              cursor: locatingGPS || originSetting ? 'wait' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'transform 0.15s ease, border-color 0.15s ease, color 0.15s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-1px)';
              e.currentTarget.style.borderColor = followUser ? 'var(--brand)' : '#3B8BF0';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.borderColor = followUser
                ? 'var(--brand)'
                : userPosition
                ? 'rgba(59, 139, 240, 0.45)'
                : 'var(--border-color)';
            }}
          >
            {locatingGPS || originSetting ? (
              <Loader2 size={compactLocateFab ? 17 : 19} className="animate-spin" />
            ) : (
              <LocateFixed size={compactLocateFab ? 18 : 20} />
            )}
          </button>

          {showOriginPrompt && onUseLocationAsOrigin && !isLiveNav && (
            <button
              type="button"
              id="use-gps-origin-pill"
              onClick={() => handleUseOriginFromFab()}
              className="animate-fade-in"
              style={{
                pointerEvents: 'auto',
                height: compactLocateFab ? 34 : 36,
                padding: compactLocateFab ? '0 11px' : '0 13px',
                borderRadius: 999,
                border: '1px solid rgba(59, 139, 240, 0.4)',
                background: 'var(--bg-card)',
                color: 'var(--text-primary)',
                fontSize: compactLocateFab ? 11.5 : 12,
                fontWeight: 600,
                boxShadow: 'var(--shadow-md)',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                whiteSpace: 'nowrap',
              }}
            >
              <Navigation size={13} color="#3B8BF0" />
              <span>Usar como origen</span>
            </button>
          )}
        </div>
      )}

      {/* Pin mode overlay label */}
      {pinMode && (
        <div
          className="absolute top-4 left-1/2 -translate-x-1/2 z-[1100] animate-slide-up"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            maxWidth: 'calc(100% - 24px)',
            background: 'var(--plate-bg)',
            color: '#F2EFE8',
            padding: '8px 10px 8px 14px',
            borderRadius: 8,
            border: '1px solid rgba(242,239,232,0.18)',
            borderLeft: `4px solid ${pinMode === 'origin' ? '#1F9D6B' : '#E5484D'}`,
            fontSize: 12.5,
            fontWeight: 600,
            boxShadow: 'var(--shadow-lg)',
          }}
        >
          <MapPin size={14} color={pinMode === 'origin' ? '#1F9D6B' : '#E5484D'} style={{ flexShrink: 0 }} />
          <span style={{ lineHeight: 1.3 }}>
            {pinMode === 'riskZone'
              ? 'Toca el punto exacto en el mapa para la zona de riesgo'
              : `Toca el mapa para marcar ${pinMode === 'origin' ? 'el origen' : 'el destino'}`}
          </span>
          {onCancelPinMode && (
            <button
              type="button"
              onClick={() => onCancelPinMode()}
              aria-label="Cancelar selección en el mapa"
              title="Cancelar"
              style={{
                width: 26,
                height: 26,
                borderRadius: 6,
                border: '1px solid rgba(242,239,232,0.2)',
                background: 'rgba(255,255,255,0.08)',
                color: '#F2EFE8',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              <X size={13} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default memo(MapComponent);
