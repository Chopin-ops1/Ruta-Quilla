/**
 * Helpers puros compartidos entre RouteResultBar y RouteNavigator
 * para mostrar resúmenes claros y filtros consistentes en Web móvil,
 * Android y Web PC.
 */

export function getRouteCategory(opt) {
  if (opt?.route?.sistema === 'masivo') return 'masivo';
  if (opt?.route?.esIntermunicipal) return 'intermunicipal';
  return 'urbano';
}

export function describeBoardWalk(walkDistance, walkMinutes) {
  const dist = Math.max(0, Math.round(walkDistance ?? 0));
  const min = Math.max(1, walkMinutes ?? Math.ceil(dist / 80));

  if (dist < 50) {
    return {
      short: 'Pasa frente a ti',
      detail: 'Aborda prácticamente frente a tu origen',
      tone: 'var(--mangle)',
      near: true,
    };
  }
  if (dist < 180) {
    return {
      short: `Sube a ${dist} m`,
      detail: `Camina ${dist} m (~${min} min) para abordar`,
      tone: 'var(--caribe)',
      near: false,
    };
  }
  return {
    short: `Camina ${dist} m p/subir`,
    detail: `Camina ${dist} m (~${min} min) hasta el punto de abordaje`,
    tone: 'var(--caribe)',
    near: false,
  };
}

export function describeAlightWalk(walkDistance, walkMinutes) {
  const dist = Math.max(0, Math.round(walkDistance ?? 0));
  const min = Math.max(1, walkMinutes ?? Math.ceil(dist / 80));

  if (dist < 50) {
    return {
      short: 'Te deja ahí',
      detail: 'El bus te deja frente a tu destino',
      tone: 'var(--mangle)',
      near: true,
    };
  }
  if (dist < 180) {
    return {
      short: `Baja a ${dist} m`,
      detail: `Al bajar camina ${dist} m (~${min} min) hasta tu destino`,
      tone: 'var(--carnaval)',
      near: false,
    };
  }
  return {
    short: `Camina ${dist} m al bajar`,
    detail: `Al bajar camina ${dist} m (~${min} min) hasta tu destino`,
    tone: 'var(--carnaval)',
    near: false,
  };
}

export function getAvailableFilters(options = []) {
  const counts = {
    all: options.length,
    urbano: 0,
    masivo: 0,
    intermunicipal: 0,
  };

  for (const opt of options) {
    const cat = getRouteCategory(opt);
    counts[cat] += 1;
  }

  const activeCategories = ['urbano', 'masivo', 'intermunicipal'].filter(
    (key) => counts[key] > 0
  );

  // Solo mostrar barra de filtros cuando hay más de una categoría presente
  if (activeCategories.length <= 1) return [];

  const filters = [{ id: 'all', label: 'Todas', count: counts.all }];
  if (counts.urbano > 0) {
    filters.push({ id: 'urbano', label: 'Urbanos', count: counts.urbano });
  }
  if (counts.masivo > 0) {
    filters.push({ id: 'masivo', label: 'Transmetro', count: counts.masivo });
  }
  if (counts.intermunicipal > 0) {
    filters.push({ id: 'intermunicipal', label: 'Intermunicipal', count: counts.intermunicipal });
  }
  return filters;
}

export function filterOptionsByCategory(options = [], category = 'all') {
  return options
    .map((opt, originalIdx) => ({ opt, originalIdx }))
    .filter(({ opt }) => category === 'all' || getRouteCategory(opt) === category);
}
