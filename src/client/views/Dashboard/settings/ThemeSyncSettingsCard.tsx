import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_LIGHT_COLORS,
  DEFAULT_OLED_COLORS,
  MAX_CUSTOM_THEMES,
  createCustomThemeEntry,
  getContrastTextColor,
  getUserCustomThemeById,
  normalizeThemeSettings,
  resolveThemeColors,
  sanitizeCustomThemeName,
  type AppThemeFamily,
  type AppThemeMode,
  type CustomThemeEntry,
  type CustomThemePreset,
  type ThemeColors,
  type ThemeSettings,
  type ThemeTokenKey,
} from '@kurotv/common/themes';
import { FONT_MONO, commonStyles, oledTheme, useTheme } from '../../../theme';
import { Card } from '../../../components/Card';
import { Button } from '../../../components/Button';
import { Badge } from '../../../components/Badge';
import { Modal } from '../../../components/Modal';
import { ConfirmModal } from '../../../components/ConfirmModal';
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CopyIcon,
  EditIcon,
  MoonIcon,
  PaletteIcon,
  PlusIcon,
  SunIcon,
  TrashIcon,
} from '../../../components/Icons';
import type { ProfileSyncSettings } from './settingsTypes';
import { ThemeLivePreview } from './themeStudio/ThemeLivePreview';
import { CustomThemeStudio } from './themeStudio/CustomThemeStudio';
import {
  areThemeSettingsEqual,
  buildUnifiedThemeGallery,
  formatThemeSettingsSummary,
  getActivePresetMeta,
  getActiveUserCustomTheme,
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
  const { applyProfileThemeOverride } = useTheme();

  const [draft, setDraft] = useState<ThemeSettings>(() =>
    normalizeThemeSettings(settings.themeSettings)
  );
  // Studio appears ONLY while explicitly customizing (`family === 'custom'` or editing a custom theme)
  const [studioOpen, setStudioOpen] = useState<boolean>(
    () => settings.themeSettings.family === 'custom'
  );
  const [editingCustomThemeId, setEditingCustomThemeId] = useState<string | null>(null);
  const [studioMode, setStudioMode] = useState<AppThemeMode>(
    () => settings.themeSettings.mode
  );
  const [savedNotice, setSavedNotice] = useState(false);

  // Create new custom theme modal state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newThemeName, setNewThemeName] = useState('');
  const [newThemeMode, setNewThemeMode] = useState<AppThemeMode>('dark');
  const [newThemeBase, setNewThemeBase] = useState<'active' | 'blank'>('active');
  const [createError, setCreateError] = useState<string | null>(null);

  // Delete custom theme ConfirmModal state
  const [themePendingDelete, setThemePendingDelete] = useState<CustomThemeEntry | null>(null);

  const savedThemeRef = useRef<ThemeSettings>(normalizeThemeSettings(settings.themeSettings));
  savedThemeRef.current = normalizeThemeSettings(settings.themeSettings);

  useEffect(() => {
    const normalized = normalizeThemeSettings(settings.themeSettings);
    setDraft(normalized);
    setStudioMode(normalized.mode);
    if (normalized.family !== 'custom' && !getUserCustomThemeById(normalized.customThemes, editingCustomThemeId)) {
      setEditingCustomThemeId(null);
      setStudioOpen(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.themeSettings]);

  const gallery = useMemo(() => buildUnifiedThemeGallery(), []);
  const activePreset = getActivePresetMeta(draft);
  const activeUserTheme = getActiveUserCustomTheme(draft);
  const isSingleModeLocked = isSingleModePreset(draft.presetId, draft.customThemes);
  const isCustomActive = draft.family === 'custom';
  const activeColors = useMemo(() => resolveThemeColors(draft), [draft]);

  const editingCustomTheme = useMemo(
    () =>
      editingCustomThemeId
        ? getUserCustomThemeById(draft.customThemes, editingCustomThemeId) ?? null
        : null,
    [draft.customThemes, editingCustomThemeId]
  );

  const studioColors = useMemo(() => {
    if (editingCustomTheme) {
      return editingCustomTheme.colors;
    }
    return resolveThemeColors(
      { ...draft, family: 'custom', presetId: null, mode: studioMode },
      studioMode
    );
  }, [editingCustomTheme, draft, studioMode]);

  const activeSummaryLabel = formatThemeSettingsSummary(draft);
  const isDirty = !areThemeSettingsEqual(draft, normalizeThemeSettings(settings.themeSettings));

  const isStudioVisible = studioOpen && (isCustomActive || Boolean(editingCustomTheme));
  const previewColors = isStudioVisible ? studioColors : activeColors;
  const previewMode: AppThemeMode = isStudioVisible
    ? editingCustomTheme
      ? editingCustomTheme.mode
      : studioMode
    : draft.mode;

  // Live preview directly onto the entire KuroSync Web Console (persisted only on SALVA TEMA)
  useEffect(() => {
    applyProfileThemeOverride(previewColors, previewMode, false);
  }, [previewColors, previewMode, applyProfileThemeOverride]);

  // Revert unsaved live preview back to saved profile theme if user leaves the view
  useEffect(() => {
    return () => {
      const saved = savedThemeRef.current;
      applyProfileThemeOverride(resolveThemeColors(saved), saved.mode, true);
    };
  }, [applyProfileThemeOverride]);

  const customOverrideCount = Object.keys(draft.customPalettes[draft.mode]).length;
  const customPreviewColors = useMemo(
    () =>
      resolveThemeColors(
        { ...draft, family: 'custom', presetId: null, mode: draft.mode },
        draft.mode
      ),
    [draft]
  );

  const closeStudio = () => {
    setStudioOpen(false);
    setEditingCustomThemeId(null);
  };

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
    closeStudio();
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
    closeStudio();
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
    closeStudio();
    setDraft((prev) =>
      normalizeThemeSettings({
        ...prev,
        family: 'oled',
        mode: preset.mode,
        presetId: preset.id,
      })
    );
  };

  const handleSelectUserCustomTheme = (entry: CustomThemeEntry) => {
    setEditingCustomThemeId(null);
    setStudioOpen(false);
    setDraft((prev) =>
      normalizeThemeSettings({
        ...prev,
        family: 'oled',
        mode: entry.mode,
        presetId: entry.id,
      })
    );
  };

  const handleEditUserCustomTheme = (entry: CustomThemeEntry) => {
    setEditingCustomThemeId(entry.id);
    setStudioMode(entry.mode);
    setStudioOpen(true);
    setDraft((prev) =>
      normalizeThemeSettings({
        ...prev,
        family: 'oled',
        mode: entry.mode,
        presetId: entry.id,
      })
    );
  };

  const handleSelectCustomScratchpad = () => {
    setEditingCustomThemeId(null);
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
    setEditingCustomThemeId(null);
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

  const handleOpenCreateModal = () => {
    setNewThemeName('');
    setNewThemeMode(draft.mode);
    setNewThemeBase('active');
    setCreateError(null);
    setIsCreateModalOpen(true);
  };

  const handleCreateCustomThemeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    if (draft.customThemes.length >= MAX_CUSTOM_THEMES) {
      setCreateError(`LIMITE MASSIMO RAGGIUNTO (${MAX_CUSTOM_THEMES} TEMI).`);
      return;
    }
    const cleanName = sanitizeCustomThemeName(newThemeName);
    if (!cleanName) {
      setCreateError('INSERISCI UN NOME VALIDO PER IL TEMA.');
      return;
    }

    const baseColors: ThemeColors =
      newThemeBase === 'active'
        ? resolveThemeColors(draft)
        : newThemeMode === 'light'
        ? { ...DEFAULT_LIGHT_COLORS }
        : { ...DEFAULT_OLED_COLORS };

    const entry = createCustomThemeEntry({
      name: cleanName,
      mode: newThemeMode,
      colors: baseColors,
    });

    setDraft((prev) =>
      normalizeThemeSettings({
        ...prev,
        family: 'oled',
        mode: entry.mode,
        presetId: entry.id,
        customThemes: [...prev.customThemes, entry],
      })
    );
    setEditingCustomThemeId(entry.id);
    setStudioMode(entry.mode);
    setStudioOpen(true);
    setIsCreateModalOpen(false);
  };

  const handleConfirmDeleteCustomTheme = () => {
    if (!themePendingDelete) return;
    const targetId = themePendingDelete.id;
    const fallbackMode = themePendingDelete.mode;
    setThemePendingDelete(null);

    if (editingCustomThemeId === targetId) {
      closeStudio();
    }

    setDraft((prev) => {
      const nextThemes = prev.customThemes.filter((t) => t.id !== targetId);
      const wasActive = prev.family !== 'custom' && prev.presetId === targetId;
      return normalizeThemeSettings({
        ...prev,
        family: wasActive ? 'oled' : prev.family,
        mode: wasActive ? fallbackMode : prev.mode,
        presetId: wasActive ? null : prev.presetId,
        customThemes: nextThemes,
      });
    });
  };

  const handleRenameEditingTheme = (rawName: string) => {
    if (!editingCustomThemeId) return;
    const upper = rawName.toUpperCase().slice(0, 32);
    const now = Date.now();
    setDraft((prev) => ({
      ...prev,
      customThemes: prev.customThemes.map((entry) =>
        entry.id === editingCustomThemeId
          ? { ...entry, name: upper, updatedAt: now }
          : entry
      ),
    }));
  };

  const handleSetToken = (key: ThemeTokenKey, value: string, targetMode: AppThemeMode) => {
    if (editingCustomThemeId) {
      const now = Date.now();
      setDraft((prev) => ({
        ...prev,
        customThemes: prev.customThemes.map((entry) =>
          entry.id === editingCustomThemeId
            ? {
                ...entry,
                colors: { ...entry.colors, [key]: value },
                updatedAt: now,
              }
            : entry
        ),
      }));
      return;
    }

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
    if (editingCustomThemeId) {
      const now = Date.now();
      setDraft((prev) => {
        const current = getUserCustomThemeById(prev.customThemes, editingCustomThemeId);
        if (!current) return prev;
        const base = current.mode === 'light' ? DEFAULT_LIGHT_COLORS : DEFAULT_OLED_COLORS;
        return normalizeThemeSettings({
          ...prev,
          customThemes: prev.customThemes.map((entry) =>
            entry.id === editingCustomThemeId
              ? {
                  ...entry,
                  colors: { ...base, ...entry.colors, ...colors },
                  updatedAt: now,
                }
              : entry
          ),
        });
      });
      return;
    }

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
    setEditingCustomThemeId(null);
    setStudioOpen(true);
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
    if (editingCustomThemeId) {
      const now = Date.now();
      setDraft((prev) => {
        const current = getUserCustomThemeById(prev.customThemes, editingCustomThemeId);
        if (!current) return prev;
        const base = current.mode === 'light' ? DEFAULT_LIGHT_COLORS : DEFAULT_OLED_COLORS;
        return {
          ...prev,
          customThemes: prev.customThemes.map((entry) =>
            entry.id === editingCustomThemeId
              ? {
                  ...entry,
                  colors: { ...entry.colors, [key]: base[key] },
                  updatedAt: now,
                }
              : entry
          ),
        };
      });
      return;
    }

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
    if (editingCustomThemeId) {
      const now = Date.now();
      setDraft((prev) => {
        const current = getUserCustomThemeById(prev.customThemes, editingCustomThemeId);
        if (!current) return prev;
        const base = current.mode === 'light' ? DEFAULT_LIGHT_COLORS : DEFAULT_OLED_COLORS;
        return {
          ...prev,
          customThemes: prev.customThemes.map((entry) =>
            entry.id === editingCustomThemeId
              ? { ...entry, colors: { ...base }, updatedAt: now }
              : entry
          ),
        };
      });
      return;
    }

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

  const handleSave = async () => {
    setSavedNotice(false);
    const clean = normalizeThemeSettings(draft);
    await onSave({ themeSettings: clean });
    savedThemeRef.current = clean;
    applyProfileThemeOverride(resolveThemeColors(clean), clean.mode, true);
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
        <div
          style={{
            position: 'relative',
            padding: '10px',
            backgroundColor: previewColors.background,
            borderBottom: `1px solid ${previewColors.border}`,
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            minHeight: '64px',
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
                style={{ display: 'inline-flex', alignItems: 'center' }}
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
    <div className="ks-theme-workspace">
      {/* Main Column: Gallery, Custom Themes, Conditional Studio */}
      <div className="ks-theme-main-pane">
        <Card style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '10px',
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
                  TEMI, PRESET &amp; PALETTE (CONSOLE + DISPOSITIVI)
                </h3>
                <p
                  style={{
                    margin: '2px 0 0 0',
                    fontFamily: FONT_MONO,
                    fontSize: '10px',
                    color: oledTheme.colors.textMuted,
                  }}
                >
                  OGNI MODIFICA AGGIORNA IN TEMPO REALE LA CONSOLE WEB. PREMI SALVA TEMA PER SINCRONIZZARE SU TUTTI I DISPOSITIVI.
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
              <Badge variant="accent">{activeSummaryLabel}</Badge>
              {isDirty && <Badge variant="warning">MODIFICATO</Badge>}
              {savedNotice && <Badge variant="success">SALVATO</Badge>}
              <Button
                type="button"
                variant="primary"
                size="sm"
                loading={saving}
                onClick={handleSave}
                icon={<CheckIcon size={13} aria-hidden="true" />}
              >
                SALVA TEMA
              </Button>
            </div>
          </div>

          {/* Mode Toggle & Action Bar */}
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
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

            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={draft.customThemes.length >= MAX_CUSTOM_THEMES}
              onClick={handleOpenCreateModal}
              icon={<PlusIcon size={13} color={oledTheme.colors.success} aria-hidden="true" />}
            >
              NUOVO TEMA
            </Button>

            {activeUserTheme && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => handleEditUserCustomTheme(activeUserTheme)}
                icon={<EditIcon size={13} color={oledTheme.colors.info} aria-hidden="true" />}
              >
                MODIFICA TEMA
              </Button>
            )}

            {!isCustomActive && !activeUserTheme && (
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
          </div>

          {/* Unified 14-card Curated Gallery */}
          <div
            role="group"
            aria-label="GALLERIA TEMI E PRESET"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(136px, 1fr))',
              gap: '10px',
            }}
          >
            {gallery.map(renderGalleryCard)}
          </div>

          {/* User-Created Custom Themes (Synced to Mobile/Desktop/TV) */}
          <div
            style={{
              borderTop: `1px solid ${oledTheme.colors.border}`,
              paddingTop: '14px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '8px',
              }}
            >
              <span
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: '11px',
                  fontWeight: 800,
                  color: oledTheme.colors.textMuted,
                }}
              >
                TEMI AGGIUNTIVI CREATI ({draft.customThemes.length} / {MAX_CUSTOM_THEMES})
              </span>
              <span
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: '10px',
                  color: oledTheme.colors.textMuted,
                }}
              >
                SINCRONIZZATI AUTOMATICAMENTE SU MOBILE, DESKTOP E TV
              </span>
            </div>

            {draft.customThemes.length === 0 ? (
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: oledTheme.radius.sm,
                  border: `1px dashed ${oledTheme.colors.borderStrong}`,
                  backgroundColor: oledTheme.colors.surfaceSubtle,
                  fontFamily: FONT_MONO,
                  fontSize: '11px',
                  color: oledTheme.colors.textMuted,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '10px',
                }}
              >
                <span>NESSUN TEMA AGGIUNTIVO CREATO. AGGIUNGI IL TUO PRIMO TEMA PERSONALIZZATO.</span>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleOpenCreateModal}
                  icon={<PlusIcon size={12} color={oledTheme.colors.success} aria-hidden="true" />}
                >
                  CREA TEMA
                </Button>
              </div>
            ) : (
              <div
                role="group"
                aria-label="TEMI AGGIUNTIVI CREATI"
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
                  gap: '10px',
                }}
              >
                {draft.customThemes.map((entry) => {
                  const isActive = draft.family !== 'custom' && draft.presetId === entry.id;
                  const badgeInk = getContrastTextColor(entry.colors.primary);
                  return (
                    <div
                      key={entry.id}
                      data-testid={`user-theme-card-${entry.id}`}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        borderRadius: oledTheme.radius.sm,
                        border: `1px solid ${
                          isActive ? oledTheme.colors.primary : oledTheme.colors.border
                        }`,
                        backgroundColor: oledTheme.colors.surfaceSubtle,
                        overflow: 'hidden',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectUserCustomTheme(entry)}
                        aria-pressed={isActive}
                        aria-label={`TEMA AGGIUNTIVO ${entry.name} (${entry.mode.toUpperCase()})`}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          background: 'transparent',
                          border: 'none',
                          padding: 0,
                          cursor: 'pointer',
                          textAlign: 'left',
                          width: '100%',
                        }}
                      >
                        <div
                          style={{
                            padding: '9px',
                            backgroundColor: entry.colors.background,
                            borderBottom: `1px solid ${entry.colors.border}`,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '7px',
                            width: '100%',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <span aria-hidden="true" style={{ display: 'inline-flex', alignItems: 'center' }}>
                              <span
                                style={{
                                  width: '9px',
                                  height: '9px',
                                  borderRadius: '50%',
                                  backgroundColor: entry.colors.surface,
                                  border: `1px solid ${entry.colors.border}`,
                                }}
                              />
                              <span
                                style={{
                                  width: '9px',
                                  height: '9px',
                                  borderRadius: '50%',
                                  backgroundColor: entry.colors.accent,
                                  marginLeft: '-3px',
                                }}
                              />
                              <span
                                style={{
                                  width: '9px',
                                  height: '9px',
                                  borderRadius: '50%',
                                  backgroundColor: entry.colors.primary,
                                  marginLeft: '-3px',
                                }}
                              />
                            </span>
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '3px',
                                padding: '2px 5px',
                                borderRadius: '4px',
                                backgroundColor: isActive ? entry.colors.primary : entry.colors.surface,
                                color: isActive ? badgeInk : entry.colors.textSecondary,
                                fontFamily: FONT_MONO,
                                fontSize: '8px',
                                fontWeight: 800,
                              }}
                            >
                              {entry.mode === 'dark' ? (
                                <MoonIcon size={8} color="currentColor" aria-hidden="true" />
                              ) : (
                                <SunIcon size={8} color="currentColor" aria-hidden="true" />
                              )}
                              {entry.mode.toUpperCase()}
                            </span>
                          </div>
                          <div
                            aria-hidden="true"
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px',
                              padding: '4px 6px',
                              borderRadius: '4px',
                              backgroundColor: entry.colors.card,
                              border: `1px solid ${entry.colors.borderActive}`,
                            }}
                          >
                            <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: entry.colors.primary }} />
                            <span style={{ flex: 1, height: '4px', borderRadius: '999px', backgroundColor: entry.colors.textSecondary }} />
                          </div>
                        </div>

                        <div style={{ padding: '7px 9px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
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
                            {entry.name}
                          </span>
                          <code
                            className="raw-token"
                            style={{
                              fontFamily: FONT_MONO,
                              fontSize: '10px',
                              color: oledTheme.colors.textMuted,
                            }}
                          >
                            {entry.colors.primary}
                          </code>
                        </div>
                      </button>

                      <div
                        style={{
                          display: 'flex',
                          borderTop: `1px solid ${oledTheme.colors.border}`,
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => handleEditUserCustomTheme(entry)}
                          aria-label={`MODIFICA TEMA ${entry.name}`}
                          style={{
                            flex: 1,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '4px',
                            padding: '5px 6px',
                            backgroundColor: 'transparent',
                            border: 'none',
                            borderRight: `1px solid ${oledTheme.colors.border}`,
                            color: oledTheme.colors.info,
                            fontFamily: FONT_MONO,
                            fontSize: '10px',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          <EditIcon size={11} aria-hidden="true" />
                          MODIFICA
                        </button>
                        <button
                          type="button"
                          onClick={() => setThemePendingDelete(entry)}
                          aria-label={`ELIMINA TEMA ${entry.name}`}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: '5px 9px',
                            backgroundColor: 'transparent',
                            border: 'none',
                            color: oledTheme.colors.error,
                            cursor: 'pointer',
                          }}
                        >
                          <TrashIcon size={12} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Full-width Custom Theme Scratchpad Card */}
          <button
            type="button"
            onClick={handleSelectCustomScratchpad}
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
                  <span style={{ fontFamily: FONT_MONO, fontSize: '13px', fontWeight: 800 }}>
                    PERSONALIZZATO
                  </span>
                  {isCustomActive && <Badge variant="accent">{draft.mode.toUpperCase()}</Badge>}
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
              {isStudioVisible && isCustomActive ? (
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
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '10px',
              borderTop: `1px solid ${oledTheme.colors.border}`,
              paddingTop: '14px',
            }}
          >
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: '10px',
                color: isDirty ? oledTheme.colors.warning : oledTheme.colors.textMuted,
              }}
            >
              {isDirty
                ? 'MODIFICHE NON SALVATE — PREMI SALVA TEMA PER SINCRONIZZARE.'
                : 'CONSOLE WEB E DISPOSITIVI SONO ALLINEATI AL TEMA SALVATO.'}
            </span>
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

        {/* Conditional Custom Theme Studio (19 tokens) — shown ONLY while customizing */}
        {isStudioVisible && (
          <CustomThemeStudio
            studioMode={editingCustomTheme ? editingCustomTheme.mode : studioMode}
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
            editingCustomTheme={
              editingCustomTheme
                ? {
                    id: editingCustomTheme.id,
                    name: editingCustomTheme.name,
                    mode: editingCustomTheme.mode,
                  }
                : null
            }
            onRenameCustomTheme={handleRenameEditingTheme}
            onRequestDeleteCustomTheme={() => {
              if (editingCustomTheme) {
                setThemePendingDelete(editingCustomTheme);
              }
            }}
            onCloseStudio={closeStudio}
            onSetToken={handleSetToken}
            onSetPalette={handleSetPalette}
            onImportDual={handleImportDual}
            onResetToken={handleResetToken}
            onResetPalette={handleResetPalette}
          />
        )}
      </div>

      {/* Always-visible Sticky Live Preview & WCAG Contrast Sidebar */}
      <aside className="ks-theme-preview-pane" aria-label="ANTEPRIMA TEMA FISSA">
        <ThemeLivePreview
          colors={previewColors}
          activeLabel={
            editingCustomTheme
              ? `${editingCustomTheme.name} · ${editingCustomTheme.mode.toUpperCase()}`
              : activeSummaryLabel
          }
        />
      </aside>

      {/* Create New Custom Theme Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="CREA NUOVO TEMA"
        maxWidth="440px"
      >
        <form
          onSubmit={handleCreateCustomThemeSubmit}
          style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}
        >
          {createError && (
            <div
              role="alert"
              style={{
                padding: '10px 12px',
                backgroundColor: oledTheme.colors.errorSoft,
                border: `1px solid ${oledTheme.colors.error}`,
                borderRadius: oledTheme.radius.sm,
                color: oledTheme.colors.error,
                fontFamily: FONT_MONO,
                fontSize: '11px',
              }}
            >
              {createError}
            </div>
          )}

          <div>
            <label htmlFor="new-custom-theme-name" style={commonStyles.label}>
              NOME TEMA
            </label>
            <input
              id="new-custom-theme-name"
              type="text"
              value={newThemeName}
              onChange={(e) => setNewThemeName(e.target.value)}
              placeholder="ES. MIDNIGHT GOLD, ARDESIA..."
              required
              autoFocus
              maxLength={32}
              style={{ ...commonStyles.input, fontSize: '13px' }}
            />
          </div>

          <div>
            <span style={commonStyles.label}>MODALITÀ TEMA</span>
            <div role="group" aria-label="MODALITÀ NUOVO TEMA" style={{ display: 'flex', gap: '8px' }}>
              {(['dark', 'light'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={newThemeMode === m}
                  onClick={() => setNewThemeMode(m)}
                  style={{
                    flex: 1,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    padding: '8px 12px',
                    borderRadius: oledTheme.radius.sm,
                    border: `1px solid ${
                      newThemeMode === m ? oledTheme.colors.primary : oledTheme.colors.borderStrong
                    }`,
                    backgroundColor:
                      newThemeMode === m ? oledTheme.colors.primarySoft : oledTheme.colors.surface,
                    color: newThemeMode === m ? oledTheme.colors.text : oledTheme.colors.textSecondary,
                    fontFamily: FONT_MONO,
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {m === 'dark' ? (
                    <MoonIcon size={13} aria-hidden="true" />
                  ) : (
                    <SunIcon size={13} aria-hidden="true" />
                  )}
                  {m.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span style={commonStyles.label}>COLORI INIZIALI</span>
            <div role="group" aria-label="COLORI INIZIALI NUOVO TEMA" style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                aria-pressed={newThemeBase === 'active'}
                onClick={() => setNewThemeBase('active')}
                style={{
                  flex: 1,
                  padding: '8px 10px',
                  borderRadius: oledTheme.radius.sm,
                  border: `1px solid ${
                    newThemeBase === 'active'
                      ? oledTheme.colors.primary
                      : oledTheme.colors.borderStrong
                  }`,
                  backgroundColor:
                    newThemeBase === 'active'
                      ? oledTheme.colors.primarySoft
                      : oledTheme.colors.surface,
                  color:
                    newThemeBase === 'active'
                      ? oledTheme.colors.text
                      : oledTheme.colors.textSecondary,
                  fontFamily: FONT_MONO,
                  fontSize: '11px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                COPIA TEMA ATTIVO
              </button>
              <button
                type="button"
                aria-pressed={newThemeBase === 'blank'}
                onClick={() => setNewThemeBase('blank')}
                style={{
                  flex: 1,
                  padding: '8px 10px',
                  borderRadius: oledTheme.radius.sm,
                  border: `1px solid ${
                    newThemeBase === 'blank'
                      ? oledTheme.colors.primary
                      : oledTheme.colors.borderStrong
                  }`,
                  backgroundColor:
                    newThemeBase === 'blank'
                      ? oledTheme.colors.primarySoft
                      : oledTheme.colors.surface,
                  color:
                    newThemeBase === 'blank'
                      ? oledTheme.colors.text
                      : oledTheme.colors.textSecondary,
                  fontFamily: FONT_MONO,
                  fontSize: '11px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                BASE {newThemeMode.toUpperCase()}
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setIsCreateModalOpen(false)}
            >
              ANNULLA
            </Button>
            <Button type="submit" variant="primary" size="sm">
              CREA E APRI STUDIO
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Custom Theme ConfirmModal */}
      <ConfirmModal
        isOpen={Boolean(themePendingDelete)}
        onClose={() => setThemePendingDelete(null)}
        onConfirm={handleConfirmDeleteCustomTheme}
        title="ELIMINA TEMA AGGIUNTIVO"
        message={
          themePendingDelete
            ? `VUOI ELIMINARE IL TEMA "${themePendingDelete.name}"?`
            : ''
        }
        submessage="PREMI POI SALVA TEMA PER PROPAGARE LA RIMOZIONE A MOBILE, DESKTOP E TV."
        confirmLabel="ELIMINA"
        cancelLabel="ANNULLA"
        variant="danger"
      />
    </div>
  );
};
