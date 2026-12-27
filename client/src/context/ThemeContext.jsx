/**
 * ============================================
 * RutaQuilla - Contexto de Tema (Claro/Oscuro)
 * ============================================
 *
 * React Context que gestiona el modo claro/oscuro:
 * - Persistencia de preferencia en localStorage
 * - Respeta prefers-color-scheme del sistema como default
 * - Aplica data-theme en <html> para activar las CSS variables
 * - Expone `theme` y `toggleTheme` a toda la app
 */

import { createContext, useContext, useState, useEffect, useCallback } from 'react';

const ThemeContext = createContext(null);

const THEME_KEY = 'rutaquilla_theme';
const ACCENT_KEY = 'rutaquilla_accent';
const MAP_MARKER_KEY = 'rutaquilla_map_marker';
const REDUCE_MOTION_KEY = 'rutaquilla_reduce_motion';

const VALID_ACCENTS = new Set(['gold', 'caribe', 'mangle', 'carnaval']);
const VALID_MARKERS = new Set(['classic', 'compass', 'bus']);

/**
 * Determine initial theme:
 * 1. Check localStorage for saved preference
 * 2. Fall back to system prefers-color-scheme
 * 3. Default to 'dark'
 */
function getInitialTheme() {
  const stored = localStorage.getItem(THEME_KEY);
  if (stored === 'light' || stored === 'dark') return stored;

  if (window.matchMedia?.('(prefers-color-scheme: light)').matches) {
    return 'light';
  }
  return 'dark';
}

function getInitialAccent() {
  const stored = localStorage.getItem(ACCENT_KEY);
  return VALID_ACCENTS.has(stored) ? stored : 'gold';
}

function getInitialMapMarker() {
  const stored = localStorage.getItem(MAP_MARKER_KEY);
  return VALID_MARKERS.has(stored) ? stored : 'classic';
}

function getInitialReduceMotion() {
  return localStorage.getItem(REDUCE_MOTION_KEY) === 'true';
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(getInitialTheme);
  const [appAccent, setAppAccentState] = useState(getInitialAccent);
  const [mapMarkerStyle, setMapMarkerStyleState] = useState(getInitialMapMarker);
  const [reduceMotion, setReduceMotionState] = useState(getInitialReduceMotion);

  // Apply the theme to <html> whenever it changes and sync theme-color meta
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);

    const targetColor = theme === 'light' ? '#FBF9F4' : '#0D1014';
    let meta = document.getElementById('rq-theme-color') || document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.id = 'rq-theme-color';
      meta.name = 'theme-color';
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', targetColor);
  }, [theme]);

  useEffect(() => {
    if (appAccent === 'gold') {
      document.documentElement.removeAttribute('data-accent');
    } else {
      document.documentElement.setAttribute('data-accent', appAccent);
    }
    localStorage.setItem(ACCENT_KEY, appAccent);
  }, [appAccent]);

  useEffect(() => {
    localStorage.setItem(MAP_MARKER_KEY, mapMarkerStyle);
  }, [mapMarkerStyle]);

  useEffect(() => {
    if (reduceMotion) {
      document.documentElement.setAttribute('data-reduce-motion', 'true');
    } else {
      document.documentElement.removeAttribute('data-reduce-motion');
    }
    localStorage.setItem(REDUCE_MOTION_KEY, reduceMotion ? 'true' : 'false');
  }, [reduceMotion]);

  const toggleTheme = useCallback(() => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  }, []);

  const setAppAccent = useCallback((next) => {
    if (VALID_ACCENTS.has(next)) setAppAccentState(next);
  }, []);

  const setMapMarkerStyle = useCallback((next) => {
    if (VALID_MARKERS.has(next)) setMapMarkerStyleState(next);
  }, []);

  const setReduceMotion = useCallback((next) => {
    setReduceMotionState(Boolean(next));
  }, []);

  const isDark = theme === 'dark';

  return (
    <ThemeContext.Provider
      value={{
        theme,
        toggleTheme,
        isDark,
        appAccent,
        setAppAccent,
        mapMarkerStyle,
        setMapMarkerStyle,
        reduceMotion,
        setReduceMotion,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

/**
 * Hook para acceder al contexto de tema.
 */
export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme debe usarse dentro de un ThemeProvider');
  }
  return context;
}

export default ThemeContext;
