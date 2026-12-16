export const FORUM_CATEGORIES = [
  { id: 'all', label: 'Todos', color: 'var(--brand)' },
  { id: 'desvio', label: 'Desvíos', color: '#E5484D' },
  { id: 'pregunta', label: '¿Qué bus tomo?', color: '#3B8BF0' },
  { id: 'servicio', label: 'Servicio', color: '#FFC21A' },
  { id: 'sugerencia', label: 'Sugerencias', color: '#1F9D6B' },
  { id: 'general', label: 'General', color: '#9CA3AF' },
];

export const CATEGORY_MAP = Object.fromEntries(FORUM_CATEGORIES.map((c) => [c.id, c]));

export function formatRelativeTime(dateInput) {
  if (!dateInput) return '';
  const mins = Math.max(0, Math.round((Date.now() - new Date(dateInput).getTime()) / 60000));
  if (mins < 1) return 'ahora';
  if (mins < 60) return `hace ${mins} min`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `hace ${hrs}h`;
  const days = Math.round(hrs / 24);
  if (days < 30) return `hace ${days}d`;
  return new Date(dateInput).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
}

export function getCategoryMeta(catId) {
  return CATEGORY_MAP[catId] || CATEGORY_MAP.general;
}
