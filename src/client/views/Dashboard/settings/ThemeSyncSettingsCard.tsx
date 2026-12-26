import React, { useEffect, useMemo, useState } from 'react';
import {
  getContrastTextColor,
  normalizeThemeSettings,
  resolveThemeColors,
  type AppThemeFamily,
  type AppThemeMode,
  type CustomThemePreset,
  type ThemeColors,
  type ThemeSettings,
  type ThemeTokenKey,
} from '@kurosync/sync-client';
import { FONT_MONO, oledTheme, useTheme } from '../../../theme';
import { Card } from '../../../components/Card';
import { Button } from '../../../components/Button';
import { Badge } from '../../../components/Badge';
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CopyIcon,
  MoonIcon,
  PaletteIcon,
  SunIcon,
} from '../../../components/Icons';
import type { ProfileSyncSettings } from './settingsTypes';
import { ThemeLivePreview } from './themeStudio/ThemeLivePreview';
import { CustomThemeStudio } from './themeStudio/CustomThemeStudio';
import {
  areThemeSettingsEqual,
  buildUnifiedThemeGallery,
  formatThemeSettingsSummary,
  getActivePresetMeta,
  isSingleModePreset,
  type UnifiedGalleryItem,
} from './themeStudio/themeStudioHelpers';

interface ThemeSyncSettingsCardProps {
  settings: ProfileSyncSettings;
  saving: boolean;
  onSave: (patch: Partial<ProfileSyncSettings>) => Promise<void>;
}

const CORE_SWATCH_DOTS: Record<Exclude<AppThemeFamily, 'custom'>, string> = {
  oled: '#E50914',
  pikachu: '#FAD61D',
  orchid: '#E941FB',
  rainbow: '#73FEC8',
};

export const ThemeSyncSettingsCard: React.FC<ThemeSyncSettingsCardProps> = ({
  settings,
  saving,
  onSave,
}) => {
  const {
    profileThemeSync,
    setProfileThemeSync,
    applyProfileThemeOverride,
  } = useTheme();

  const [draft, setDraft] = useState<ThemeSettings>(() =>
    normalizeThemeSettings(settings.themeSettings)
  );
  const [studioOpen, setStudioOpen] = useState<boolean>(
    () => settings.themeSettings.family === 'custom'
  );
  const [studioMode, setStudioMode] = useState<AppThemeMode>(
    () => settings.themeSettings.mode
  );
  const [savedNotice, setSavedNotice] = useState(false);
  const [browserNotice, setBrowserNotice] = useState<string | null>(null);

  useEffect(() => {
    const normalized = normalizeThemeSettings(settings.themeSettings);
    setDraft(normalized);
    setStudioMode(normalized.mode);
    if (normalized.family === 'custom') {
      setStudioOpen(true);
    }
  }, [settings.themeSettings]);

  const gallery = useMemo(() => buildUnifiedThemeGallery(), []);
  const activePreset = getActivePresetMeta(draft);
  const isSingleModeLocked = isSingleModePreset(draft.presetId);
  const isCustomActive = draft.family === 'custom';
  const activeColors = useMemo(() => resolveThemeColors(draft), [draft]);
  const studioColors = useMemo(
    () =>
      resolveThemeColors(
        { ...draft, family: 'custom', presetId: null, mode: studioMode },
        studioMode
      ),
    [draft, studioMode]
  );
  const activeSummaryLabel = formatThemeSettingsSummary(draft);
  const isDirty = !areThemeSettingsEqual(draft, normalizeThemeSettings(settings.themeSettings));

  const customOverrideCount = Object.keys(draft.customPalettes[draft.mode]).length;
  const customPreviewColors = useMemo(
    () =>
      resolveThemeColors(
        { ...draft, family: 'custom', presetId: null, mode: draft.mode },
        draft.mode
      ),
    [draft]
  );

  const handleToggleTopMode = () => {
    if (isSingleModeLocked) return;

    if (activePreset && activePreset.pairedPresetId) {
      const nextMode: AppThemeMode = draft.mode === 'dark' ? 'light' : 'dark';
      setDraft((prev) =>
        normalizeThemeSettings({
          ...prev,
          family: 'oled',
          mode: nextMode,
          presetId: activePreset.pairedPresetId!,
        })
      );
      return;
    }

    const nextMode: AppThemeMode = draft.mode === 'dark' ? 'light' : 'dark';
    setStudioMode(nextMode);
    setDraft((prev) =>
      normalizeThemeSettings({
        ...prev,
        mode: nextMode,
        presetId: null,
        modes: {
          ...prev.modes,
          [prev.family]: nextMode,
        },
      })
    );
  };

  const handleSelectCore = (family: Exclude<AppThemeFamily, 'custom'>) => {
    setDraft((prev) => {
      if (prev.family === family && !prev.presetId) {
        const toggled: AppThemeMode = prev.mode === 'dark' ? 'light' : 'dark';
        return normalizeThemeSettings({
          ...prev,
          family,
          mode: toggled,
          presetId: null,
          modes: { ...prev.modes, [family]: toggled },
        });
      }
      const nextMode = prev.modes[family] || 'dark';
      return normalizeThemeSettings({
        ...prev,
        family,
        mode: nextMode,
        presetId: null,
      });
    });
  };

  const handleSelectDualPreset = (
    presetDark: CustomThemePreset,
    presetLight: CustomThemePreset
  ) => {
    setDraft((prev) => {
      if (prev.family !== 'custom' && prev.presetId === presetDark.id) {
        return normalizeThemeSettings({
          ...prev,
          family: 'oled',
          mode: 'light',
          presetId: presetLight.id,
        });
      }
      if (prev.family !== 'custom' && prev.presetId === presetLight.id) {
        return normalizeThemeSettings({
          ...prev,
          family: 'oled',
          mode: 'dark',
          presetId: presetDark.id,
        });
      }
      const target = prev.mode === 'light' ? presetLight : presetDark;
      return normalizeThemeSettings({
        ...prev,
        family: 'oled',
        mode: target.mode,
        presetId: target.id,
      });
    });
  };

  const handleSelectSinglePreset = (preset: CustomThemePreset) => {
    setDraft((prev) =>
      normalizeThemeSettings({
        ...prev,
        family: 'oled',
        mode: preset.mode,
        presetId: preset.id,
      })
    );
  };

  const handleSelectCustom = () => {
    setStudioOpen(true);
    setStudioMode(draft.mode);
    setDraft((prev) =>
      normalizeThemeSettings({
        ...prev,
        family: 'custom',
        presetId: null,
        modes: { ...prev.modes, custom: prev.mode },
      })
    );
  };

  const handleCloneCurrentToCustom = () => {
    const cloned = resolveThemeColors(draft);
    const targetMode = draft.mode;
    setStudioOpen(true);
    setStudioMode(targetMode);
    setDraft((prev) =>
      normalizeThemeSettings({
        ...prev,
        family: 'custom',
        mode: targetMode,
        presetId: null,
        modes: { ...prev.modes, custom: targetMode },
        customPalettes: {
          ...prev.customPalettes,
          [targetMode]: { ...cloned },
        },
      })
    );
  };

  const handleSetToken = (key: ThemeTokenKey, value: string, targetMode: AppThemeMode) => {
    setStudioMode(targetMode);
    setDraft((prev) =>
      normalizeThemeSettings({
        ...prev,
        family: 'custom',
        mode: targetMode,
        presetId: null,
        modes: { ...prev.modes, custom: targetMode },
        customPalettes: {
          ...prev.customPalettes,
          [targetMode]: {
            ...prev.customPalettes[targetMode],
            [key]: value,
          },
        },
      })
    );
  };

  const handleSetPalette = (colors: Partial<ThemeColors>, targetMode: AppThemeMode) => {
    setStudioMode(targetMode);
    setDraft((prev) =>
      normalizeThemeSettings({
        ...prev,
        family: 'custom',
        mode: targetMode,
        presetId: null,
        modes: { ...prev.modes, custom: targetMode },
        customPalettes: {
          ...prev.customPalettes,
          [targetMode]: colors,
        },
      })
    );
  };

  const handleImportDual = (palettes: {
    dark: Partial<ThemeColors>;
    light: Partial<ThemeColors>;
  }) => {
    setDraft((prev) =>
      normalizeThemeSettings({
        ...prev,
        family: 'custom',
        presetId: null,
        customPalettes: {
          dark: palettes.dark,
          light: palettes.light,
        },
      })
    );
  };

  const handleResetToken = (key: ThemeTokenKey, targetMode: AppThemeMode) => {
    setDraft((prev) => {
      const nextPalette = { ...prev.customPalettes[targetMode] };
      delete nextPalette[key];
      return normalizeThemeSettings({
        ...prev,
        customPalettes: {
          ...prev.customPalettes,
          [targetMode]: nextPalette,
        },
      });
    });
  };

  const handleResetPalette = (targetMode: AppThemeMode) => {
    setDraft((prev) =>
      normalizeThemeSettings({
        ...prev,
        customPalettes: {
          ...prev.customPalettes,
          [targetMode]: {},
        },
      })
    );
  };

  const handleApplyToBrowser = () => {
    applyProfileThemeOverride(activeColors, draft.mode, false);
    setBrowserNotice(`TEMA ${activeSummaryLabel} APPLICATO A QUESTO BROWSER.`);
    setTimeout(() => setBrowserNotice(null), 2600);
  };

  const handleToggleBrowserSync = () => {
    const next = !profileThemeSync;
    if (next) {
      applyProfileThemeOverride(activeColors, draft.mode, true);
      setBrowserNotice('SINCRONIZZAZIONE VISIVA CONSOLE CON IL PROFILO ATTIVA.');
    } else {
      setProfileThemeSync(false);
      setBrowserNotice('SINCRONIZZAZIONE VISIVA CONSOLE DISATTIVATA.');
    }
    setTimeout(() => setBrowserNotice(null), 2600);
  };

  const handleSave = async () => {
    setSavedNotice(false);
    const clean = normalizeThemeSettings(draft);
    await onSave({ themeSettings: clean });
    if (profileThemeSync) {
      applyProfileThemeOverride(resolveThemeColors(clean), clean.mode, true);
    }
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const renderGalleryCard = (item: UnifiedGalleryItem) => {
    let previewColors: ThemeColors;
    let isActive = false;
    let modeTag: 'dark' | 'light' = draft.mode;
    let showSingleLockIcon: 'dark' | 'light' | null = null;
    let onClick: () => void;

    if (item.kind === 'core' && item.family) {
      previewColors = resolveThemeColors(
        { ...draft, family: item.family, presetId: null, mode: draft.mode },
        draft.mode
      );
      isActive = draft.family === item.family && !draft.presetId;
      modeTag = draft.mode;
      onClick = () => handleSelectCore(item.family!);
    } else if (item.kind === 'preset-dual' && item.presetDark && item.presetLight) {
      const darkActive = draft.family !== 'custom' && draft.presetId === item.presetDark.id;
      const lightActive = draft.family !== 'custom' && draft.presetId === item.presetLight.id;
      isActive = darkActive || lightActive;
      const shownPreset = lightActive
        ? item.presetLight
        : darkActive
        ? item.presetDark
        : draft.mode === 'light'
        ? item.presetLight
        : item.presetDark;
      previewColors = shownPreset.colors;
      modeTag = shownPreset.mode;
      onClick = () => handleSelectDualPreset(item.presetDark!, item.presetLight!);
    } else {
      const preset = item.singlePreset!;
      previewColors = preset.colors;
      isActive = draft.family !== 'custom' && draft.presetId === preset.id;
      modeTag = preset.mode;
      showSingleLockIcon = preset.mode;
      onClick = () => handleSelectSinglePreset(preset);
    }

    const badgeInk = getContrastTextColor(previewColors.primary);
    const displayLabel =
      item.kind === 'preset-dual' && modeTag === 'light'
        ? item.presetLight!.name
        : item.label;

    return (
      <button
        key={item.id}
        type="button"
        onClick={onClick}
        aria-pressed={isActive}
        aria-label={`TEMA ${displayLabel}${
          isActive
            ? ` (ATTIVO ${modeTag.toUpperCase()})`
            : showSingleLockIcon
            ? ` (SOLO ${showSingleLockIcon.toUpperCase()})`
            : ''
        }`}
        data-testid={`theme-card-${item.id}`}
        style={{
          display: 'flex',
          flexDirection: 'column',
          borderRadius: oledTheme.radius.sm,
          border: `1px solid ${
            isActive ? oledTheme.colors.primary : oledTheme.colors.border
          }`,
          backgroundColor: oledTheme.colors.surfaceSubtle,
          overflow: 'hidden',
          padding: 0,
          cursor: 'pointer',
          textAlign: 'left',
          transition: 'border-color 0.15s ease',
        }}
      >
        {/* Mini wireframe stage */}
        <div
          style={{
            position: 'relative',
            padding: '10px',
            backgroundColor: previewColors.background,
            borderBottom: `1px solid ${previewColors.border}`,
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            minHeight: '68px',
            width: '100%',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px' }}>
            {item.kind === 'core' && item.family ? (
              <span
                aria-hidden="true"
                style={{
                  width: '12px',
                  height: '12px',
                  borderRadius: '50%',
                  backgroundColor: CORE_SWATCH_DOTS[item.family],
                  border: `1px solid ${previewColors.borderActive}`,
                }}
              />
            ) : (
              <span aria-hidden="true" style={{ display: 'inline-flex', alignItems: 'center' }}>
                <span
                  style={{
                    width: '10px',
                    height: '10px',
                    borderRadius: '50%',
                    backgroundColor: previewColors.surface,
                    border: `1px solid ${previewColors.border}`,
                  }}
                />
                <span
                  style={{
                    width: '10px',
                    height: '10px',
                    borderRadius: '50%',
                    backgroundColor: previewColors.accent,
                    marginLeft: '-4px',
                  }}
                />
                <span
                  style={{
                    width: '10px',
                    height: '10px',
                    borderRadius: '50%',
                    backgroundColor: previewColors.primary,
                    marginLeft: '-4px',
                  }}
                />
              </span>
            )}

            {isActive ? (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '3px',
                  padding: '2px 5px',
                  borderRadius: '4px',
                  backgroundColor: previewColors.primary,
                  color: badgeInk,
                  fontFamily: FONT_MONO,
                  fontSize: '8px',
                  fontWeight: 800,
                }}
              >
                {modeTag === 'dark' ? (
                  <MoonIcon size={8} color={badgeInk} aria-hidden="true" />
                ) : (
                  <SunIcon size={8} color={badgeInk} aria-hidden="true" />
                )}
                {modeTag.toUpperCase()}
              </span>
            ) : showSingleLockIcon ? (
              <span
                title={`SOLO ${showSingleLockIcon.toUpperCase()}`}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  color: previewColors.textMuted,
                }}
              >
                {showSingleLockIcon === 'dark' ? (
                  <MoonIcon size={10} color={previewColors.textMuted} aria-hidden="true" />
                ) : (
                  <SunIcon size={10} color={previewColors.textMuted} aria-hidden="true" />
                )}
              </span>
            ) : (
              <span
                aria-hidden="true"
                style={{
                  width: '18px',
                  height: '5px',
                  borderRadius: '999px',
                  backgroundColor: previewColors.primary,
                }}
              />
            )}
          </div>

          <div
            aria-hidden="true"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              padding: '5px 6px',
              borderRadius: '4px',
              backgroundColor: previewColors.card,
              border: `1px solid ${previewColors.borderActive}`,
            }}
          >
            <span
              style={{
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                backgroundColor: previewColors.primary,
              }}
            />
            <span
              style={{
                flex: 1,
                height: '4px',
                borderRadius: '999px',
                backgroundColor: previewColors.textSecondary,
              }}
            />
          </div>
        </div>

        {/* Label & Primary HEX */}
        <div
          style={{
            padding: '7px 9px',
            display: 'flex',
            flexDirection: 'column',
            gap: '2px',
            width: '100%',
          }}
        >
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: '11px',
              fontWeight: 800,
              color: oledTheme.colors.text,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {displayLabel}
          </span>
          <code
            className="raw-token"
            style={{
              fontFamily: FONT_MONO,
              fontSize: '10px',
              color: oledTheme.colors.textMuted,
            }}
          >
            {previewColors.primary}
          </code>
        </div>
      </button>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <Card style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <PaletteIcon size={16} color={oledTheme.colors.primary} aria-hidden="true" />
            <div>
              <h3
                style={{
                  margin: 0,
                  fontFamily: FONT_MONO,
                  fontSize: '14px',
                  fontWeight: 800,
                  color: oledTheme.colors.text,
                }}
              >
                TEMI, PRESET &amp; PALETTE CUSTOM (SYNC)
              </h3>
              <p
                style={{
                  margin: '2px 0 0 0',
                  fontFamily: FONT_MONO,
                  fontSize: '10px',
                  color: oledTheme.colors.textMuted,
                }}
              >
                SELEZIONA UN TEMA O CLONA UNA COPIA IN PERSONALIZZATO. CLICCA DI NUOVO QUELLO ATTIVO PER INVERTIRE DARK / LIGHT.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            <Badge variant="accent">{activeSummaryLabel}</Badge>
            {isDirty && <Badge variant="warning">MODIFICATO</Badge>}
            {savedNotice && <Badge variant="success">SALVATO</Badge>}
          </div>
        </div>

        {/* Mode Toggle & Action Bar */}
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            disabled={isSingleModeLocked}
            onClick={handleToggleTopMode}
            aria-label={
              isSingleModeLocked
                ? `PRESET SOLO ${draft.mode.toUpperCase()}`
                : `MODALITÀ ${draft.mode.toUpperCase()}. CLICCA PER CAMBIARE.`
            }
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '7px 14px',
              borderRadius: oledTheme.radius.sm,
              border: `1px solid ${oledTheme.colors.borderStrong}`,
              backgroundColor: oledTheme.colors.surface,
              color: oledTheme.colors.text,
              fontFamily: FONT_MONO,
              fontSize: '11px',
              fontWeight: 800,
              cursor: isSingleModeLocked ? 'not-allowed' : 'pointer',
              opacity: isSingleModeLocked ? 0.65 : 1,
            }}
          >
            {draft.mode === 'dark' ? (
              <MoonIcon size={13} aria-hidden="true" />
            ) : (
              <SunIcon size={13} aria-hidden="true" />
            )}
            <span>
              {isSingleModeLocked
                ? `SOLO ${draft.mode.toUpperCase()}`
                : `MODALITÀ: ${draft.mode.toUpperCase()}`}
            </span>
          </button>

          {!isCustomActive && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleCloneCurrentToCustom}
              icon={<CopyIcon size={13} color={oledTheme.colors.info} aria-hidden="true" />}
            >
              PERSONALIZZA COPIA
            </Button>
          )}

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleApplyToBrowser}
            icon={<PaletteIcon size={13} color={oledTheme.colors.success} aria-hidden="true" />}
          >
            APPLICA ANCHE A QUESTO BROWSER
          </Button>
        </div>

        {/* Optional Local Browser Visual Sync Toggle */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
            padding: '10px 14px',
            backgroundColor: oledTheme.colors.surfaceSubtle,
            border: `1px solid ${oledTheme.colors.border}`,
            borderRadius: oledTheme.radius.sm,
          }}
        >
          <div>
            <div
              style={{
                fontFamily: FONT_MONO,
                fontSize: '11px',
                fontWeight: 700,
                color: oledTheme.colors.text,
              }}
            >
              SINCRONIZZA TEMA CONSOLE CON IL PROFILO
            </div>
            <div
              style={{
                fontFamily: FONT_MONO,
                fontSize: '10px',
                color: oledTheme.colors.textMuted,
              }}
            >
              PREFERENZA LOCALE DI QUESTO BROWSER. NON ALTERA LE ALTRE IMPOSTAZIONI LOCALI.
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={profileThemeSync}
            aria-label="SINCRONIZZA TEMA CONSOLE CON IL PROFILO"
            onClick={handleToggleBrowserSync}
            style={{
              padding: '5px 12px',
              borderRadius: oledTheme.radius.sm,
              border: `1px solid ${
                profileThemeSync ? oledTheme.colors.success : oledTheme.colors.borderStrong
              }`,
              backgroundColor: profileThemeSync
                ? oledTheme.colors.successSoft
                : oledTheme.colors.surface,
              color: profileThemeSync
                ? oledTheme.colors.success
                : oledTheme.colors.textSecondary,
              fontFamily: FONT_MONO,
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {profileThemeSync ? 'ON' : 'OFF'}
          </button>
        </div>

        {browserNotice && (
          <div
            role="status"
            style={{
              padding: '8px 12px',
              backgroundColor: oledTheme.colors.successSoft,
              border: `1px solid ${oledTheme.colors.success}`,
              borderRadius: oledTheme.radius.sm,
              color: oledTheme.colors.success,
              fontFamily: FONT_MONO,
              fontSize: '11px',
            }}
          >
            {browserNotice}
          </div>
        )}

        {/* Unified 14-card Gallery */}
        <div
          role="group"
          aria-label="GALLERIA TEMI E PRESET"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(145px, 1fr))',
            gap: '10px',
          }}
        >
          {gallery.map(renderGalleryCard)}
        </div>

        {/* Full-width Custom Theme Card */}
        <button
          type="button"
          onClick={handleSelectCustom}
          aria-pressed={isCustomActive}
          aria-label={`TEMA PERSONALIZZATO (${
            isCustomActive ? `ATTIVO ${draft.mode.toUpperCase()}` : 'APRI STUDIO'
          })`}
          data-testid="theme-card-custom"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
            padding: '12px 14px',
            borderRadius: oledTheme.radius.sm,
            border: `1px ${isCustomActive ? 'solid' : 'dashed'} ${
              isCustomActive ? oledTheme.colors.primary : oledTheme.colors.borderStrong
            }`,
            backgroundColor: isCustomActive
              ? oledTheme.colors.primarySoft
              : oledTheme.colors.surfaceSubtle,
            color: oledTheme.colors.text,
            cursor: 'pointer',
            textAlign: 'left',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
            <span
              aria-hidden="true"
              style={{
                width: '36px',
                height: '36px',
                borderRadius: oledTheme.radius.sm,
                backgroundColor: customPreviewColors.background,
                border: `1px solid ${customPreviewColors.borderActive}`,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <PaletteIcon size={18} color={customPreviewColors.primary} aria-hidden="true" />
            </span>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: '13px',
                    fontWeight: 800,
                  }}
                >
                  PERSONALIZZATO
                </span>
                {isCustomActive && (
                  <Badge variant="accent">{draft.mode.toUpperCase()}</Badge>
                )}
              </div>
              <div
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: '10px',
                  color: oledTheme.colors.textMuted,
                  marginTop: '2px',
                }}
              >
                {customOverrideCount > 0
                  ? `${customOverrideCount} TOKEN PERSONALIZZATI · `
                  : 'STUDIO 19 COLORI · '}
                <code className="raw-token">{customPreviewColors.primary}</code>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div aria-hidden="true" style={{ display: 'flex', gap: '3px' }}>
              {[
                customPreviewColors.background,
                customPreviewColors.surface,
                customPreviewColors.accent,
                customPreviewColors.primary,
              ].map((hex, idx) => (
                <span
                  key={idx}
                  style={{
                    width: '14px',
                    height: '14px',
                    borderRadius: '4px',
                    backgroundColor: hex,
                    border: `1px solid ${oledTheme.colors.borderStrong}`,
                  }}
                />
              ))}
            </div>
            {studioOpen ? (
              <ChevronDownIcon size={16} color={oledTheme.colors.primary} aria-hidden="true" />
            ) : (
              <ChevronRightIcon size={16} color={oledTheme.colors.textMuted} aria-hidden="true" />
            )}
          </div>
        </button>

        {/* Save Action Bar */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            borderTop: `1px solid ${oledTheme.colors.border}`,
            paddingTop: '14px',
          }}
        >
          <Button
            type="button"
            variant="primary"
            size="sm"
            loading={saving}
            onClick={handleSave}
            icon={<CheckIcon size={14} aria-hidden="true" />}
          >
            SALVA TEMA
          </Button>
        </div>
      </Card>

      {/* Live Preview + WCAG Contrast */}
      <ThemeLivePreview
        colors={studioOpen && isCustomActive ? studioColors : activeColors}
        activeLabel={activeSummaryLabel}
      />

      {/* Custom Theme Studio (19 tokens) */}
      {studioOpen && (
        <CustomThemeStudio
          studioMode={studioMode}
          onChangeStudioMode={(nextMode) => {
            setStudioMode(nextMode);
            if (isCustomActive) {
              setDraft((prev) =>
                normalizeThemeSettings({
                  ...prev,
                  mode: nextMode,
                  modes: { ...prev.modes, custom: nextMode },
                })
              );
            }
          }}
          resolvedColors={studioColors}
          customPalettes={draft.customPalettes}
          onSetToken={handleSetToken}
          onSetPalette={handleSetPalette}
          onImportDual={handleImportDual}
          onResetToken={handleResetToken}
          onResetPalette={handleResetPalette}
        />
      )}
    </div>
  );
};
