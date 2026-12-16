import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

/**
 * KuroSync Dual-Theme Design System (Dark & High-Contrast Light) with customizable accents.
 * Backed by CSS custom properties (`--ks-*`) declared in `index.html`.
 */

export type ThemeMode = 'dark' | 'light';

export type AccentId =
  | 'crimson'
  | 'blue'
  | 'emerald'
  | 'purple'
  | 'amber'
  | 'pink'
  | 'cyan';

export interface AccentPreset {
  id: AccentId;
  label: string;
  darkHex: string;
  lightHex: string;
  darkInk: '#FFFFFF' | '#09090B';
  lightInk: '#FFFFFF' | '#09090B';
}

export const THEME_STORAGE_KEY = 'kurosync-theme';
export const ACCENT_STORAGE_KEY = 'kurosync-accent';
export const DEFAULT_ACCENT: AccentId = 'crimson';

export const ACCENT_PRESETS: ReadonlyArray<AccentPreset> = [
  {
    id: 'crimson',
    label: 'ROSSO',
    darkHex: '#E50914',
    lightHex: '#C80711',
    darkInk: '#FFFFFF',
    lightInk: '#FFFFFF',
  },
  {
    id: 'blue',
    label: 'BLU',
    darkHex: '#3B82F6',
    lightHex: '#1D4ED8',
    darkInk: '#09090B',
    lightInk: '#FFFFFF',
  },
  {
    id: 'emerald',
    label: 'SMERALDO',
    darkHex: '#10B981',
    lightHex: '#047857',
    darkInk: '#09090B',
    lightInk: '#FFFFFF',
  },
  {
    id: 'purple',
    label: 'VIOLA',
    darkHex: '#A855F7',
    lightHex: '#7E22CE',
    darkInk: '#09090B',
    lightInk: '#FFFFFF',
  },
  {
    id: 'amber',
    label: 'AMBRA',
    darkHex: '#F59E0B',
    lightHex: '#B45309',
    darkInk: '#09090B',
    lightInk: '#FFFFFF',
  },
  {
    id: 'pink',
    label: 'ROSA',
    darkHex: '#EC4899',
    lightHex: '#BE185D',
    darkInk: '#09090B',
    lightInk: '#FFFFFF',
  },
  {
    id: 'cyan',
    label: 'CIANO',
    darkHex: '#06B6D4',
    lightHex: '#0E7490',
    darkInk: '#09090B',
    lightInk: '#FFFFFF',
  },
];

export function isValidAccentId(value: unknown): value is AccentId {
  return (
    typeof value === 'string' &&
    ACCENT_PRESETS.some((preset) => preset.id === value)
  );
}

export function getAccentPreset(id: AccentId): AccentPreset {
  return ACCENT_PRESETS.find((preset) => preset.id === id) || ACCENT_PRESETS[0];
}

export const FONT_MONO =
  'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';

export const themeVars = {
  colors: {
    background: 'var(--ks-bg)',
    card: 'var(--ks-card)',
    modalBg: 'var(--ks-modal-bg)',
    inputBg: 'var(--ks-input-bg)',
    surface: 'var(--ks-surface)',
    surfaceSubtle: 'var(--ks-surface-subtle)',
    surfaceElevated: 'var(--ks-surface-elevated)',
    surfaceHover: 'var(--ks-surface-hover)',
    surfaceActive: 'var(--ks-surface-active)',
    border: 'var(--ks-border)',
    borderLight: 'var(--ks-border-strong)',
    borderStrong: 'var(--ks-border-strong)',
    borderActive: 'var(--ks-border-active)',
    text: 'var(--ks-text)',
    textSecondary: 'var(--ks-text-secondary)',
    textMuted: 'var(--ks-text-muted)',
    primary: 'var(--ks-primary)',
    primaryHover: 'var(--ks-primary-hover)',
    primaryActive: 'var(--ks-primary-active)',
    primarySoft: 'var(--ks-primary-soft)',
    primaryInk: 'var(--ks-primary-ink)',
    accent: 'var(--ks-primary)',
    success: 'var(--ks-success)',
    successSoft: 'var(--ks-success-soft)',
    successInk: 'var(--ks-success-ink)',
    warning: 'var(--ks-warning)',
    warningSoft: 'var(--ks-warning-soft)',
    error: 'var(--ks-error)',
    errorSoft: 'var(--ks-error-soft)',
    dangerHover: 'var(--ks-danger-hover)',
    dangerActive: 'var(--ks-danger-active)',
    info: 'var(--ks-info)',
    infoSoft: 'var(--ks-info-soft)',
    pink: 'var(--ks-pink)',
    pinkSoft: 'var(--ks-pink-soft)',
    mal: 'var(--ks-mal)',
    malText: 'var(--ks-mal-text)',
    badgeNeutralBg: 'var(--ks-badge-neutral-bg)',
    ghostHover: 'var(--ks-ghost-hover)',
    overlay: 'var(--ks-overlay)',
    modalShadow: 'var(--ks-modal-shadow)',
  },
  spacing: {
    xs: '4px',
    sm: '8px',
    md: '16px',
    lg: '20px',
    xl: '24px',
    xxl: '32px',
  },
  radius: {
    xs: '4px',
    sm: '6px',
    md: '8px',
    lg: '12px',
    full: '9999px',
  },
  typography: {
    fontFamily: FONT_MONO,
  },
} as const;

/** Retro-compatible alias mapped directly onto theme-aware CSS variables. */
export const oledTheme = themeVars;

export type OLEDTheme = typeof themeVars;

export const commonStyles = {
  container: {
    maxWidth: '1200px',
    margin: '0 auto',
    padding: '0 20px',
    width: '100%',
  },
  card: {
    backgroundColor: themeVars.colors.card,
    border: `1px solid ${themeVars.colors.border}`,
    borderRadius: themeVars.radius.md,
    padding: '20px',
  },
  input: {
    width: '100%',
    backgroundColor: themeVars.colors.inputBg,
    color: themeVars.colors.text,
    border: `1px solid ${themeVars.colors.borderStrong}`,
    borderRadius: themeVars.radius.sm,
    padding: '10px 14px',
    fontSize: '14px',
    fontFamily: FONT_MONO,
    transition: 'border-color 0.15s ease, background-color 0.15s ease',
    boxSizing: 'border-box' as const,
  },
  label: {
    display: 'block',
    fontFamily: FONT_MONO,
    fontSize: '11px',
    fontWeight: 700,
    textTransform: 'uppercase' as const,
    letterSpacing: '0.05em',
    color: themeVars.colors.textSecondary,
    marginBottom: '6px',
  },
  monoHeading: {
    fontFamily: FONT_MONO,
    textTransform: 'uppercase' as const,
    letterSpacing: '0.05em',
    fontWeight: 700,
  },
};

/**
 * Computes an accessible foreground ink (`#FFFFFF` or `#09090B`) for arbitrary badge hex colors
 * across both Dark OLED and Light High-Contrast modes.
 */
export function getContrastTextColor(hexColor: string): '#FFFFFF' | '#09090B' {
  const cleaned = (hexColor || '').trim().replace(/^#/, '');
  const expanded =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned;
  if (!/^[0-9a-fA-F]{6}$/.test(expanded)) {
    return '#FFFFFF';
  }
  const r = parseInt(expanded.slice(0, 2), 16) / 255;
  const g = parseInt(expanded.slice(2, 4), 16) / 255;
  const b = parseInt(expanded.slice(4, 6), 16) / 255;
  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const lum = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return lum > 0.34 ? '#09090B' : '#FFFFFF';
}

export function readStoredTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'dark';
  try {
    const val = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (val === 'light' || val === 'dark') {
      return val;
    }
  } catch {
    // Ignore storage access errors
  }
  if (typeof document !== 'undefined') {
    const attr = document.documentElement.dataset.theme;
    if (attr === 'light' || attr === 'dark') return attr;
  }
  return 'dark';
}

export function readStoredAccent(): AccentId {
  if (typeof window === 'undefined') return DEFAULT_ACCENT;
  try {
    const val = window.localStorage.getItem(ACCENT_STORAGE_KEY);
    if (isValidAccentId(val)) {
      return val;
    }
  } catch {
    // Ignore storage access errors
  }
  if (typeof document !== 'undefined') {
    const attr = document.documentElement.dataset.accent;
    if (isValidAccentId(attr)) return attr;
  }
  return DEFAULT_ACCENT;
}

export function applyThemeToDocument(theme: ThemeMode, accent?: AccentId): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = theme;
  if (accent && isValidAccentId(accent)) {
    document.documentElement.dataset.accent = accent;
  } else if (!isValidAccentId(document.documentElement.dataset.accent)) {
    document.documentElement.dataset.accent = DEFAULT_ACCENT;
  }
  const csMeta = document.querySelector('meta[name="color-scheme"]');
  if (csMeta) csMeta.setAttribute('content', theme);
  const tcMeta = document.querySelector('meta[name="theme-color"]');
  if (tcMeta) tcMeta.setAttribute('content', theme === 'light' ? '#F4F4F5' : '#000000');
}

interface ThemeContextValue {
  theme: ThemeMode;
  isDark: boolean;
  setTheme: (next: ThemeMode) => void;
  toggleTheme: () => void;
  accent: AccentId;
  setAccent: (next: AccentId) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'dark',
  isDark: true,
  setTheme: () => {},
  toggleTheme: () => {},
  accent: DEFAULT_ACCENT,
  setAccent: () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemeMode>(() => readStoredTheme());
  const [accent, setAccentState] = useState<AccentId>(() => readStoredAccent());

  useEffect(() => {
    applyThemeToDocument(theme, accent);
  }, [theme, accent]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY && (e.newValue === 'light' || e.newValue === 'dark')) {
        setThemeState(e.newValue);
      }
      if (e.key === ACCENT_STORAGE_KEY && isValidAccentId(e.newValue)) {
        setAccentState(e.newValue);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
    applyThemeToDocument(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Theme still applies in-memory if persistence is blocked
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      applyThemeToDocument(next);
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore persistence errors
      }
      return next;
    });
  }, []);

  const setAccent = useCallback((next: AccentId) => {
    const normalized = isValidAccentId(next) ? next : DEFAULT_ACCENT;
    setAccentState(normalized);
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.accent = normalized;
    }
    try {
      window.localStorage.setItem(ACCENT_STORAGE_KEY, normalized);
    } catch {
      // Accent still applies in-memory if persistence is blocked
    }
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      isDark: theme === 'dark',
      setTheme,
      toggleTheme,
      accent,
      setAccent,
    }),
    [theme, setTheme, toggleTheme, accent, setAccent]
  );

  return React.createElement(ThemeContext.Provider, { value }, children);
};

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
