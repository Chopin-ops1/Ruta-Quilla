/**
 * ============================================
 * RutaQuilla - Tarifa Vigente y Festivos de Colombia
 * ============================================
 *
 * Calcula el día actual en hora oficial de Colombia (UTC-5),
 * determina si corresponde a domingo o festivo oficial (Ley 51 de 1983 / Emiliani)
 * y retorna la tarifa vigente del bus en Barranquilla:
 * - Lunes a sábado (días hábiles): $3.700 COP
 * - Domingos y festivos: $3.800 COP
 */

const STANDARD_WEEKDAY_FARE = 3700;
const STANDARD_HOLIDAY_FARE = 3800;

function pad2(n) {
  return String(n).padStart(2, '0');
}

function toKey(year, month, day) {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function addDaysUTC(year, month, day, delta) {
  const d = new Date(Date.UTC(year, month - 1, day + delta));
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    dow: d.getUTCDay(),
  };
}

function moveToNextMonday(year, month, day) {
  const d = new Date(Date.UTC(year, month - 1, day));
  const dow = d.getUTCDay(); // 0=Dom, 1=Lun, ...
  if (dow === 1) return { year, month, day };
  const delta = dow === 0 ? 1 : 8 - dow;
  return addDaysUTC(year, month, day, delta);
}

/**
 * Algoritmo gregoriano anónimo para calcular el Domingo de Pascua.
 */
function getEasterSunday(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return { year, month, day };
}

const holidaysCache = new Map();

function getColombiaHolidaysForYear(year) {
  if (holidaysCache.has(year)) return holidaysCache.get(year);

  const map = new Map();
  const addFixed = (m, d, name) => map.set(toKey(year, m, d), name);
  const addEmiliani = (m, d, name) => {
    const moved = moveToNextMonday(year, m, d);
    map.set(toKey(moved.year, moved.month, moved.day), name);
  };

  // Fijos inamovibles
  addFixed(1, 1, 'Año Nuevo');
  addFixed(5, 1, 'Día del Trabajo');
  addFixed(7, 20, 'Día de la Independencia');
  addFixed(8, 7, 'Batalla de Boyacá');
  addFixed(12, 8, 'Inmaculada Concepción');
  addFixed(12, 25, 'Navidad');

  // Ley Emiliani (se trasladan al lunes siguiente)
  addEmiliani(1, 6, 'Día de los Reyes Magos');
  addEmiliani(3, 19, 'Día de San José');
  addEmiliani(6, 29, 'San Pedro y San Pablo');
  addEmiliani(8, 15, 'Asunción de la Virgen');
  addEmiliani(10, 12, 'Día de la Raza');
  addEmiliani(11, 1, 'Todos los Santos');
  addEmiliani(11, 11, 'Independencia de Cartagena');

  // Móviles respecto a Pascua
  const easter = getEasterSunday(year);
  const juevesSanto = addDaysUTC(easter.year, easter.month, easter.day, -3);
  const viernesSanto = addDaysUTC(easter.year, easter.month, easter.day, -2);
  const ascension = addDaysUTC(easter.year, easter.month, easter.day, 43);
  const corpus = addDaysUTC(easter.year, easter.month, easter.day, 64);
  const sagradoCorazon = addDaysUTC(easter.year, easter.month, easter.day, 71);

  map.set(toKey(juevesSanto.year, juevesSanto.month, juevesSanto.day), 'Jueves Santo');
  map.set(toKey(viernesSanto.year, viernesSanto.month, viernesSanto.day), 'Viernes Santo');
  map.set(toKey(ascension.year, ascension.month, ascension.day), 'Ascensión del Señor');
  map.set(toKey(corpus.year, corpus.month, corpus.day), 'Corpus Christi');
  map.set(toKey(sagradoCorazon.year, sagradoCorazon.month, sagradoCorazon.day), 'Sagrado Corazón de Jesús');

  holidaysCache.set(year, map);
  return map;
}

function getColombiaDateParts(date = new Date()) {
  const ts = date instanceof Date ? date.getTime() : Date.now();
  const col = new Date(ts - 5 * 60 * 60 * 1000);
  return {
    year: col.getUTCFullYear(),
    month: col.getUTCMonth() + 1,
    day: col.getUTCDate(),
    dow: col.getUTCDay(), // 0 = Domingo
  };
}

function formatCop(amount) {
  const num = Number(amount);
  const safe = Number.isFinite(num) ? Math.round(num) : STANDARD_WEEKDAY_FARE;
  return `$${safe.toLocaleString('es-CO')}`;
}

function getTodayBarranquillaFare(date = new Date()) {
  const { year, month, day, dow } = getColombiaDateParts(date);
  const holidays = getColombiaHolidaysForYear(year);
  const holidayName = holidays.get(toKey(year, month, day)) || null;
  const isSunday = dow === 0;
  const isHoliday = Boolean(holidayName);
  const isSundayOrHoliday = isSunday || isHoliday;
  const fare = isSundayOrHoliday ? STANDARD_HOLIDAY_FARE : STANDARD_WEEKDAY_FARE;

  let shortLabel = 'Lun–Sáb';
  let label = 'Tarifa ordinaria (Lun–Sáb)';
  if (isHoliday && isSunday) {
    shortLabel = 'Dom/Festivo';
    label = `Domingo festivo (${holidayName})`;
  } else if (isHoliday) {
    shortLabel = 'Festivo';
    label = `Festivo (${holidayName})`;
  } else if (isSunday) {
    shortLabel = 'Domingo';
    label = 'Tarifa dominical';
  }

  return {
    fare,
    formatted: formatCop(fare),
    isSundayOrHoliday,
    isSunday,
    isHoliday,
    holidayName,
    shortLabel,
    label,
  };
}

/**
 * Retorna la tarifa efectiva para una ruta en la fecha dada.
 * Si la ruta usa la tarifa estándar urbana ($3.700 / $3.800), aplica automáticamente
 * la tarifa vigente del día (Lun–Sáb vs Domingo/Festivo).
 * Si la ruta tiene una tarifa especial diferente (ej. intermunicipal), respeta route.fare.
 */
function getEffectiveRouteFare(route, date = new Date()) {
  const today = getTodayBarranquillaFare(date);
  const rawFare = Number(route?.fare);
  if (
    !Number.isFinite(rawFare) ||
    rawFare <= 0 ||
    rawFare === STANDARD_WEEKDAY_FARE ||
    rawFare === STANDARD_HOLIDAY_FARE
  ) {
    return today.fare;
  }
  return Math.round(rawFare);
}

module.exports = {
  STANDARD_WEEKDAY_FARE,
  STANDARD_HOLIDAY_FARE,
  formatCop,
  getColombiaHolidaysForYear,
  getTodayBarranquillaFare,
  getEffectiveRouteFare,
};
