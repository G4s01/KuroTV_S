import { formatIntervalShort, type NotificationSettings } from '@kurotv/common/sync';
import {
  CUSTOM_THEME_PRESETS,
  THEME_PALETTES,
  getCustomThemePresetById,
  getUserCustomThemeById,
  type AppThemeFamily,
  type AppThemeMode,
  type CustomThemeEntry,
  type CustomThemePreset,
  type ThemeSettings,
} from '@kurotv/common/themes';

export interface UnifiedGalleryItem {
  id: string;
  kind: 'core' | 'preset-dual' | 'preset-single';
  family?: Exclude<AppThemeFamily, 'custom'>;
  presetDark?: CustomThemePreset;
  presetLight?: CustomThemePreset;
  singlePreset?: CustomThemePreset;
  label: string;
}

const CORE_LABELS: Record<Exclude<AppThemeFamily, 'custom'>, string> = {
  oled: 'OLED',
  pikachu: 'PIKACHU',
  orchid: 'ORCHIDEA',
  rainbow: 'RAINBOW',
};

/**
 * Exactly 14 always-visible gallery cards:
 * 4 core dual-mode + 2 dual-mode preset pairs + 6 dark-only presets + 2 light-only presets.
 */
export function buildUnifiedThemeGallery(): UnifiedGalleryItem[] {
  const coreItems: UnifiedGalleryItem[] = THEME_PALETTES.filter(
    (p): p is typeof p & { id: Exclude<AppThemeFamily, 'custom'> } => p.id !== 'custom'
  ).map((p) => ({
    id: `core:${p.id}`,
    kind: 'core',
    family: p.id,
    label: CORE_LABELS[p.id],
  }));

  const nordDark = getCustomThemePresetById('nord-dark')!;
  const nordLight = getCustomThemePresetById('nord-light')!;
  const emeraldDark = getCustomThemePresetById('emerald')!;
  const mintLight = getCustomThemePresetById('mint-daylight')!;

  const dualItems: UnifiedGalleryItem[] = [
    {
      id: 'dual:nord',
      kind: 'preset-dual',
      presetDark: nordDark,
      presetLight: nordLight,
      label: 'NORD',
    },
    {
      id: 'dual:emerald',
      kind: 'preset-dual',
      presetDark: emeraldDark,
      presetLight: mintLight,
      label: 'SMERALDO',
    },
  ];

  const pairedIds = new Set(['nord-dark', 'nord-light', 'emerald', 'mint-daylight']);
  const darkSingleItems: UnifiedGalleryItem[] = CUSTOM_THEME_PRESETS.filter(
    (p) => p.mode === 'dark' && !pairedIds.has(p.id)
  ).map((p) => ({
    id: `preset:${p.id}`,
    kind: 'preset-single',
    singlePreset: p,
    label: p.name,
  }));

  const lightSingleItems: UnifiedGalleryItem[] = CUSTOM_THEME_PRESETS.filter(
    (p) => p.mode === 'light' && !pairedIds.has(p.id)
  ).map((p) => ({
    id: `preset:${p.id}`,
    kind: 'preset-single',
    singlePreset: p,
    label: p.name,
  }));

  return [...coreItems, ...dualItems, ...darkSingleItems, ...lightSingleItems];
}

export function isSingleModePreset(
  presetId: string | null | undefined,
  customThemes?: readonly CustomThemeEntry[]
): boolean {
  const curated = getCustomThemePresetById(presetId);
  if (curated) return !curated.pairedPresetId;
  return Boolean(getUserCustomThemeById(customThemes, presetId));
}

export function getActivePresetMeta(settings: ThemeSettings): CustomThemePreset | undefined {
  if (settings.family === 'custom') return undefined;
  return getCustomThemePresetById(settings.presetId);
}

export function getActiveUserCustomTheme(settings: ThemeSettings): CustomThemeEntry | undefined {
  if (settings.family === 'custom') return undefined;
  if (getCustomThemePresetById(settings.presetId)) return undefined;
  return getUserCustomThemeById(settings.customThemes, settings.presetId);
}

export function formatThemeSettingsSummary(settings: ThemeSettings): string {
  const modeLabel: AppThemeMode = settings.mode;
  const preset = getActivePresetMeta(settings);
  if (preset) {
    return `${preset.name} · ${preset.mode.toUpperCase()}`;
  }
  const userTheme = getActiveUserCustomTheme(settings);
  if (userTheme) {
    return `${userTheme.name} · ${userTheme.mode.toUpperCase()}`;
  }
  if (settings.family === 'custom') {
    return `CUSTOM · ${modeLabel.toUpperCase()}`;
  }
  return `${CORE_LABELS[settings.family]} · ${modeLabel.toUpperCase()}`;
}

export function formatNotificationSettingsSummary(settings: NotificationSettings): string {
  if (!settings.enabled) return 'OFF';
  const parts: string[] = ['ON'];
  if (settings.episodesEnabled) {
    parts.push(`EP ${formatIntervalShort(settings.episodeCheckIntervalMinutes)}`);
  } else {
    parts.push('EP OFF');
  }
  if (settings.updatesEnabled) {
    parts.push(`APP ${formatIntervalShort(settings.updateCheckIntervalMinutes)}`);
  } else {
    parts.push('APP OFF');
  }
  return parts.join(' · ');
}

function canonicalizePaletteMap(map: Partial<Record<string, string>>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of Object.keys(map).sort()) {
    const val = map[key];
    if (val !== undefined) out[key] = val;
  }
  return out;
}

export function areThemeSettingsEqual(a: ThemeSettings, b: ThemeSettings): boolean {
  return (
    a.family === b.family &&
    a.mode === b.mode &&
    a.presetId === b.presetId &&
    JSON.stringify(a.modes) === JSON.stringify(b.modes) &&
    JSON.stringify(canonicalizePaletteMap(a.customPalettes.dark)) ===
      JSON.stringify(canonicalizePaletteMap(b.customPalettes.dark)) &&
    JSON.stringify(canonicalizePaletteMap(a.customPalettes.light)) ===
      JSON.stringify(canonicalizePaletteMap(b.customPalettes.light)) &&
    JSON.stringify(
      (a.customThemes || []).map((t) => ({
        id: t.id,
        name: t.name,
        mode: t.mode,
        colors: canonicalizePaletteMap(t.colors as unknown as Record<string, string>),
      }))
    ) ===
      JSON.stringify(
        (b.customThemes || []).map((t) => ({
          id: t.id,
          name: t.name,
          mode: t.mode,
          colors: canonicalizePaletteMap(t.colors as unknown as Record<string, string>),
        }))
      )
  );
}
