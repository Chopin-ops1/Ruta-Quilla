/**
 * ============================================
 * RutaQuilla - Frecuencia Referencial de Rutas
 * ============================================
 *
 * Calcula un intervalo estimado de paso a partir del campo `horarios`
 * recopilado en la base de datos (sin GPS en tiempo real), usando la
 * fecha y hora oficial de Colombia (UTC-5) y detección de domingos/festivos.
 */

import { getTodayBarranquillaFare } from './colombiaFare.js';

export const FREQUENCY_DISCLAIMER =
  'Frecuencia referencial basada en horarios recopilados; no es GPS en tiempo real y puede variar según tráfico o despacho.';

function getColombiaTimeParts(date = new Date()) {
  const ts = date instanceof Date ? date.getTime() : Date.now();
  const col = new Date(ts - 5 * 60 * 60 * 1000);
  return {
    dow: col.getUTCDay(), // 0=Dom, 6=Sáb
    hour: col.getUTCHours(),
    minute: col.getUTCMinutes(),
  };
}

function parseClockMinutes(str) {
  if (typeof str !== 'string') return null;
  const m = str.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (!Number.isInteger(hh) || !Number.isInteger(mm)) return null;
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return hh * 60 + mm;
}

/**
 * Retorna la frecuencia referencial del día actual o `null` si no hay datos válidos.
 */
export function getEstimatedRouteFrequency(horarios, date = new Date()) {
  if (!horarios || typeof horarios !== 'object') return null;

  const today = getTodayBarranquillaFare(date);
  const { dow, hour, minute } = getColombiaTimeParts(date);

  let dayBucket = 'lunes_a_viernes';
  if (today.isSundayOrHoliday) {
    dayBucket = 'domingo_y_festivos';
  } else if (dow === 6) {
    dayBucket = 'sabado';
  }

  let block = horarios[dayBucket];
  let isFallbackWeekday = false;
  if (!block && dayBucket !== 'lunes_a_viernes' && horarios.lunes_a_viernes) {
    block = horarios.lunes_a_viernes;
    isFallbackWeekday = true;
  }

  if (!block || typeof block !== 'object') return null;

  if (block.opera === false) {
    return {
      notOperatingToday: true,
      shortLabel: 'Sin servicio habitual hoy',
      compactLabel: 'Sin servicio hoy',
      rangeText: null,
      lowMinutes: null,
      highMinutes: null,
      dayBucket,
      isFallbackWeekday,
      isLowFrequency: false,
      outOfServiceWarning: 'Sin servicio habitual hoy',
      compactWarning: 'Sin servicio hoy',
      disclaimer: FREQUENCY_DISCLAIMER,
    };
  }

  const freq = block.frecuencia_minutos;
  const candidates = [freq?.pico, freq?.valle]
    .map((v) => Number(v))
    .filter((v) => Number.isFinite(v) && v > 0 && v <= 180);

  if (candidates.length === 0) return null;

  const lowMinutes = Math.round(Math.min(...candidates));
  const highMinutes = Math.round(Math.max(...candidates));
  const rangeText =
    lowMinutes === highMinutes
      ? `${lowMinutes} min`
      : `${lowMinutes}–${highMinutes} min`;

  const shortLabel = `Cada ~${rangeText} · ref.`;
  const compactLabel = `~${rangeText} ref.`;
  const isLowFrequency = highMinutes >= 15;

  let outOfServiceWarning = null;
  let compactWarning = null;
  if (!isFallbackWeekday) {
    const firstMin = parseClockMinutes(block.primera_salida);
    const lastMin = parseClockMinutes(block.ultima_salida);
    if (
      firstMin !== null &&
      lastMin !== null &&
      firstMin < lastMin &&
      lastMin >= 12 * 60
    ) {
      const nowMin = hour * 60 + minute;
      if (nowMin < firstMin || nowMin > lastMin) {
        outOfServiceWarning = `Fuera de horario habitual (${block.primera_salida}–${block.ultima_salida})`;
        compactWarning = 'Fuera de horario';
      }
    }
  }

  return {
    shortLabel,
    compactLabel,
    rangeText,
    lowMinutes,
    highMinutes,
    dayBucket,
    isFallbackWeekday,
    isLowFrequency,
    notOperatingToday: false,
    outOfServiceWarning,
    compactWarning,
    disclaimer: FREQUENCY_DISCLAIMER,
  };
}
