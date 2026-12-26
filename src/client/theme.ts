import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  formatRgba,
  mixRgb,
  parseColorToRgba,
  rgbToHex,
  type ThemeColors,
} from '@kurosync/sync-client';

/**
 * KuroSync Dual-Theme Design System (Dark & High-Contrast Light) with customizable accents
 * and optional profile-synced custom palette overrides.
 * Backed by CSS custom properties (`--ks-*`) declared in `index.html`.
 */

export type ThemeMode = 'dark' | 'light';

export const PROFILE_THEME_SYNC_KEY = 'kurosync-profile-theme-sync';
export const PROFILE_THEME_OVERRIDE_KEY = 'kurosync-profile-theme-override';

const PROFILE_OVERRIDE_CSS_KEYS = [
  '--ks-bg',
  '--ks-card',
  '--ks-modal-bg',
  '--ks-input-bg',
  '--ks-surface',
  '--ks-surface-subtle',
  '--ks-surface-elevated',
  '--ks-surface-hover',
  '--ks-surface-active',
  '--ks-border',
  '--ks-border-strong',
  '--ks-border-active',
  '--ks-text',
  '--ks-text-secondary',
  '--ks-text-muted',
  '--ks-primary',
  '--ks-primary-hover',
  '--ks-primary-active',
  '--ks-primary-soft',
  '--ks-primary-glow',
  '--ks-primary-ink',
  '--ks-success',
  '--ks-success-soft',
  '--ks-success-ink',
  '--ks-warning',
  '--ks-warning-soft',
  '--ks-error',
  '--ks-error-soft',
  '--ks-danger-hover',
  '--ks-danger-active',
  '--ks-overlay',
  '--ks-focus-ring',
  '--ks-scrollbar-thumb',
  '--ks-scrollbar-track',
  '--ks-ghost-hover',
  '--ks-badge-neutral-bg',
] as const;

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

export function buildCssVarsFromThemeColors(
  colors: ThemeColors,
  mode: ThemeMode
): Record<string, string> {
  const isLight = mode === 'light';
  const primaryRgb = parseColorToRgba(colors.primary) ?? { r: 229, g: 9, b: 20, a: 1 };
  const successRgb = parseColorToRgba(colors.success) ?? { r: 16, g: 185, b: 129, a: 1 };
  const warningRgb = parseColorToRgba(colors.warning) ?? { r: 245, g: 158, b: 11, a: 1 };
  const errorRgb = parseColorToRgba(colors.error) ?? { r: 239, g: 68, b: 68, a: 1 };
  const surfaceRgb = parseColorToRgba(colors.surface) ?? (isLight ? { r: 228, g: 228, b: 231, a: 1 } : { r: 18, g: 18, b: 18, a: 1 });
  const bgRgb = parseColorToRgba(colors.background) ?? (isLight ? { r: 244, g: 244, b: 245, a: 1 } : { r: 0, g: 0, b: 0, a: 1 });
  const textRgb = parseColorToRgba(colors.text) ?? (isLight ? { r: 9, g: 9, b: 11, a: 1 } : { r: 255, g: 255, b: 255, a: 1 });

  const primaryActive = rgbToHex(
    mixRgb(primaryRgb, { r: 0, g: 0, b: 0 }, isLight ? 0.22 : 0.18)
  );
  const dangerHover = rgbToHex(mixRgb(errorRgb, { r: 0, g: 0, b: 0 }, 0.15));
  const dangerActive = rgbToHex(mixRgb(errorRgb, { r: 0, g: 0, b: 0 }, 0.32));
  const surfaceHover = rgbToHex(mixRgb(surfaceRgb, textRgb, isLight ? 0.08 : 0.1));
  const surfaceActive = rgbToHex(mixRgb(surfaceRgb, textRgb, isLight ? 0.14 : 0.16));
  const borderStrong = colors.borderActive && colors.border ? rgbToHex(mixRgb(parseColorToRgba(colors.border) ?? surfaceRgb, textRgb, 0.25)) : colors.border;

  return {
    '--ks-bg': colors.background,
    '--ks-card': colors.card,
    '--ks-modal-bg': colors.card,
    '--ks-input-bg': isLight ? colors.card : rgbToHex(mixRgb(bgRgb, { r: 0, g: 0, b: 0 }, 0.25)),
    '--ks-surface': colors.surface,
    '--ks-surface-subtle': colors.surfaceSubtle,
    '--ks-surface-elevated': colors.surface,
    '--ks-surface-hover': surfaceHover,
    '--ks-surface-active': surfaceActive,
    '--ks-border': colors.border,
    '--ks-border-strong': borderStrong,
    '--ks-border-active': colors.borderActive,
    '--ks-text': colors.text,
    '--ks-text-secondary': colors.textSecondary,
    '--ks-text-muted': colors.textMuted,
    '--ks-primary': colors.primary,
    '--ks-primary-hover': colors.primaryHover,
    '--ks-primary-active': primaryActive,
    '--ks-primary-soft': formatRgba({ r: primaryRgb.r, g: primaryRgb.g, b: primaryRgb.b, a: isLight ? 0.14 : 0.18 }),
    '--ks-primary-glow':
      colors.focusGlow && colors.focusGlow !== 'transparent'
        ? colors.focusGlow
        : formatRgba({ r: primaryRgb.r, g: primaryRgb.g, b: primaryRgb.b, a: 0.12 }),
    '--ks-primary-ink': getContrastTextColor(colors.primary),
    '--ks-success': colors.success,
    '--ks-success-soft': formatRgba({ r: successRgb.r, g: successRgb.g, b: successRgb.b, a: isLight ? 0.12 : 0.15 }),
    '--ks-success-ink': getContrastTextColor(colors.success),
    '--ks-warning': colors.warning,
    '--ks-warning-soft': formatRgba({ r: warningRgb.r, g: warningRgb.g, b: warningRgb.b, a: isLight ? 0.12 : 0.15 }),
    '--ks-error': colors.error,
    '--ks-error-soft': formatRgba({ r: errorRgb.r, g: errorRgb.g, b: errorRgb.b, a: isLight ? 0.12 : 0.15 }),
    '--ks-danger-hover': dangerHover,
    '--ks-danger-active': dangerActive,
    '--ks-overlay': colors.overlay,
    '--ks-focus-ring': colors.focusRing || colors.text,
    '--ks-scrollbar-thumb': borderStrong,
    '--ks-scrollbar-track': colors.background,
    '--ks-ghost-hover': formatRgba({ r: textRgb.r, g: textRgb.g, b: textRgb.b, a: 0.08 }),
    '--ks-badge-neutral-bg': formatRgba({ r: textRgb.r, g: textRgb.g, b: textRgb.b, a: isLight ? 0.06 : 0.08 }),
  };
}

export function clearProfileThemeOverrideFromDocument(): void {
  if (typeof document === 'undefined') return;
  delete document.documentElement.dataset.profileTheme;
  for (const key of PROFILE_OVERRIDE_CSS_KEYS) {
    document.documentElement.style.removeProperty(key);
  }
}

export function applyProfileThemeVarsToDocument(
  mode: ThemeMode,
  vars: Record<string, string>
): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = mode;
  document.documentElement.dataset.profileTheme = 'custom';
  for (const key of PROFILE_OVERRIDE_CSS_KEYS) {
    const val = vars[key];
    if (typeof val === 'string' && !/[;{}]/.test(val)) {
      document.documentElement.style.setProperty(key, val);
    }
  }
  const csMeta = document.querySelector('meta[name="color-scheme"]');
  if (csMeta) csMeta.setAttribute('content', mode);
  const tcMeta = document.querySelector('meta[name="theme-color"]');
  if (tcMeta) tcMeta.setAttribute('content', vars['--ks-bg'] || (mode === 'light' ? '#F4F4F5' : '#000000'));
}

export function readStoredProfileThemeSync(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(PROFILE_THEME_SYNC_KEY) === 'true';
  } catch {
    return false;
  }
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
  profileThemeSync: boolean;
  setProfileThemeSync: (enabled: boolean) => void;
  applyProfileThemeOverride: (colors: ThemeColors, mode: ThemeMode, persistSync?: boolean) => void;
  clearProfileThemeOverride: (disableSync?: boolean) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'dark',
  isDark: true,
  setTheme: () => {},
  toggleTheme: () => {},
  accent: DEFAULT_ACCENT,
  setAccent: () => {},
  profileThemeSync: false,
  setProfileThemeSync: () => {},
  applyProfileThemeOverride: () => {},
  clearProfileThemeOverride: () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemeMode>(() => readStoredTheme());
  const [accent, setAccentState] = useState<AccentId>(() => readStoredAccent());
  const [profileThemeSync, setProfileThemeSyncState] = useState<boolean>(() =>
    readStoredProfileThemeSync()
  );
  const manualOverrideActiveRef = React.useRef(false);

  useEffect(() => {
    if (profileThemeSync) {
      try {
        const raw = window.localStorage.getItem(PROFILE_THEME_OVERRIDE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (
            parsed &&
            (parsed.mode === 'dark' || parsed.mode === 'light') &&
            parsed.vars &&
            typeof parsed.vars === 'object'
          ) {
            applyProfileThemeVarsToDocument(parsed.mode, parsed.vars);
            return;
          }
        }
      } catch {
        // Fallback to local theme tokens
      }
    }
    if (manualOverrideActiveRef.current) {
      return;
    }
    clearProfileThemeOverrideFromDocument();
    applyThemeToDocument(theme, accent);
  }, [theme, accent, profileThemeSync]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY && (e.newValue === 'light' || e.newValue === 'dark')) {
        setThemeState(e.newValue);
      }
      if (e.key === ACCENT_STORAGE_KEY && isValidAccentId(e.newValue)) {
        setAccentState(e.newValue);
      }
      if (e.key === PROFILE_THEME_SYNC_KEY) {
        setProfileThemeSyncState(e.newValue === 'true');
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const clearProfileThemeOverride = useCallback((disableSync = true) => {
    manualOverrideActiveRef.current = false;
    clearProfileThemeOverrideFromDocument();
    try {
      window.localStorage.removeItem(PROFILE_THEME_OVERRIDE_KEY);
      if (disableSync) {
        window.localStorage.setItem(PROFILE_THEME_SYNC_KEY, 'false');
      }
    } catch {
      // Ignore storage errors
    }
    if (disableSync) {
      setProfileThemeSyncState(false);
    }
  }, []);

  const applyProfileThemeOverride = useCallback(
    (colors: ThemeColors, mode: ThemeMode, persistSync = true) => {
      const vars = buildCssVarsFromThemeColors(colors, mode);
      manualOverrideActiveRef.current = !persistSync;
      applyProfileThemeVarsToDocument(mode, vars);
      setThemeState(mode);
      if (persistSync) {
        setProfileThemeSyncState(true);
      }
      try {
        window.localStorage.setItem(
          PROFILE_THEME_OVERRIDE_KEY,
          JSON.stringify({ mode, vars })
        );
        if (persistSync) {
          window.localStorage.setItem(PROFILE_THEME_SYNC_KEY, 'true');
        }
      } catch {
        // Still applied in-memory if storage fails
      }
    },
    []
  );

  const setProfileThemeSync = useCallback((enabled: boolean) => {
    manualOverrideActiveRef.current = false;
    setProfileThemeSyncState(enabled);
    try {
      window.localStorage.setItem(PROFILE_THEME_SYNC_KEY, enabled ? 'true' : 'false');
    } catch {
      // Ignore persistence errors
    }
    if (!enabled) {
      clearProfileThemeOverrideFromDocument();
      applyThemeToDocument(readStoredTheme(), readStoredAccent());
    }
  }, []);

  const setTheme = useCallback((next: ThemeMode) => {
    manualOverrideActiveRef.current = false;
    clearProfileThemeOverrideFromDocument();
    setProfileThemeSyncState(false);
    setThemeState(next);
    applyThemeToDocument(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
      window.localStorage.setItem(PROFILE_THEME_SYNC_KEY, 'false');
      window.localStorage.removeItem(PROFILE_THEME_OVERRIDE_KEY);
    } catch {
      // Theme still applies in-memory if persistence is blocked
    }
  }, []);

  const toggleTheme = useCallback(() => {
    manualOverrideActiveRef.current = false;
    clearProfileThemeOverrideFromDocument();
    setProfileThemeSyncState(false);
    setThemeState((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      applyThemeToDocument(next);
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
        window.localStorage.setItem(PROFILE_THEME_SYNC_KEY, 'false');
        window.localStorage.removeItem(PROFILE_THEME_OVERRIDE_KEY);
      } catch {
        // Ignore persistence errors
      }
      return next;
    });
  }, []);

  const setAccent = useCallback((next: AccentId) => {
    const normalized = isValidAccentId(next) ? next : DEFAULT_ACCENT;
    manualOverrideActiveRef.current = false;
    clearProfileThemeOverrideFromDocument();
    setProfileThemeSyncState(false);
    setAccentState(normalized);
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.accent = normalized;
    }
    try {
      window.localStorage.setItem(ACCENT_STORAGE_KEY, normalized);
      window.localStorage.setItem(PROFILE_THEME_SYNC_KEY, 'false');
      window.localStorage.removeItem(PROFILE_THEME_OVERRIDE_KEY);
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
      profileThemeSync,
      setProfileThemeSync,
      applyProfileThemeOverride,
      clearProfileThemeOverride,
    }),
    [
      theme,
      setTheme,
      toggleTheme,
      accent,
      setAccent,
      profileThemeSync,
      setProfileThemeSync,
      applyProfileThemeOverride,
      clearProfileThemeOverride,
    ]
  );

  return React.createElement(ThemeContext.Provider, { value }, children);
};

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
