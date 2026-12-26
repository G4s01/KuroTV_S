import React, { useEffect, useMemo, useState } from 'react';
import {
  QUICK_SWATCH_COLORS,
  THEME_TOKEN_GROUPS,
  THEME_TOKEN_META,
  colorToOpaqueHex,
  deriveAccentTokens,
  formatRgba,
  getContrastBadge,
  getContrastRatio,
  getContrastTextColor,
  isValidColorInput,
  normalizeColorInput,
  parseColorToRgba,
  type AppThemeMode,
  type ThemeColors,
  type ThemeTokenGroupId,
  type ThemeTokenKey,
} from '@kurotv/common/themes';
import { FONT_MONO, commonStyles, oledTheme } from '../../../../theme';
import { Card } from '../../../../components/Card';
import { Button } from '../../../../components/Button';
import { ConfirmModal } from '../../../../components/ConfirmModal';
import {
  CodeIcon,
  CopyIcon,
  MoonIcon,
  RefreshIcon,
  SparklesIcon,
  SunIcon,
  TrashIcon,
} from '../../../../components/Icons';
import { ThemeJsonModal } from './ThemeJsonModal';

type FilterGroup = 'all' | ThemeTokenGroupId;

export interface CustomThemeStudioProps {
  studioMode: AppThemeMode;
  onChangeStudioMode: (nextMode: AppThemeMode) => void;
  resolvedColors: ThemeColors;
  customPalettes: {
    dark: Partial<ThemeColors>;
    light: Partial<ThemeColors>;
  };
  /** Optional metadata when editing a named user-created custom theme entry */
  editingCustomTheme?: {
    id: string;
    name: string;
    mode: AppThemeMode;
  } | null;
  onRenameCustomTheme?: (nextName: string) => void;
  onRequestDeleteCustomTheme?: () => void;
  onCloseStudio?: () => void;
  onSetToken: (key: ThemeTokenKey, value: string, targetMode: AppThemeMode) => void;
  onSetPalette: (colors: Partial<ThemeColors>, targetMode: AppThemeMode) => void;
  onImportDual: (palettes: {
    dark: Partial<ThemeColors>;
    light: Partial<ThemeColors>;
  }) => void;
  onResetToken: (key: ThemeTokenKey, targetMode: AppThemeMode) => void;
  onResetPalette: (targetMode: AppThemeMode) => void;
}

export const CustomThemeStudio: React.FC<CustomThemeStudioProps> = ({
  studioMode,
  onChangeStudioMode,
  resolvedColors,
  customPalettes,
  editingCustomTheme = null,
  onRenameCustomTheme,
  onRequestDeleteCustomTheme,
  onCloseStudio,
  onSetToken,
  onSetPalette,
  onImportDual,
  onResetToken,
  onResetPalette,
}) => {
  const [selectedTokenKey, setSelectedTokenKey] = useState<ThemeTokenKey>('primary');
  const [activeGroup, setActiveGroup] = useState<FilterGroup>('all');
  const [isJsonModalOpen, setIsJsonModalOpen] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [hexDraft, setHexDraft] = useState('');
  const [hexError, setHexError] = useState<string | null>(null);
  const [editorNotice, setEditorNotice] = useState<string | null>(null);

  const isNamedTheme = Boolean(editingCustomTheme);
  const effectiveMode: AppThemeMode = editingCustomTheme ? editingCustomTheme.mode : studioMode;
  const activeOverrides = isNamedTheme
    ? (resolvedColors as Partial<ThemeColors>)
    : customPalettes[effectiveMode];
  const overriddenKeys = useMemo(
    () => new Set(Object.keys(activeOverrides) as ThemeTokenKey[]),
    [activeOverrides]
  );

  const filteredTokens = useMemo(() => {
    if (activeGroup === 'all') return THEME_TOKEN_META;
    return THEME_TOKEN_META.filter((token) => token.group === activeGroup);
  }, [activeGroup]);

  const selectedMeta = useMemo(
    () => THEME_TOKEN_META.find((t) => t.key === selectedTokenKey) ?? THEME_TOKEN_META[0],
    [selectedTokenKey]
  );

  const selectedValue = resolvedColors[selectedMeta.key];
  const selectedParsed = parseColorToRgba(selectedValue) ?? { r: 0, g: 0, b: 0, a: 1 };
  const selectedOpaqueHex = colorToOpaqueHex(selectedValue, '#000000');
  const selectedAlphaPercent = Math.round(selectedParsed.a * 100);

  useEffect(() => {
    setHexDraft(selectedValue);
    setHexError(null);
    setEditorNotice(null);
  }, [selectedValue, selectedMeta.key, effectiveMode]);

  const paletteSwatches = useMemo(
    () => [
      resolvedColors.primary,
      resolvedColors.accent,
      resolvedColors.background,
      resolvedColors.card,
      resolvedColors.surface,
      resolvedColors.border,
      resolvedColors.text,
      resolvedColors.success,
    ],
    [resolvedColors]
  );

  const getTokenContrastBadge = (tokenKey: ThemeTokenKey) => {
    const meta = THEME_TOKEN_META.find((t) => t.key === tokenKey);
    if (!meta?.contrastAgainst) return null;
    if (meta.contrastAgainst === 'primaryContrast') {
      const ratio = getContrastRatio(
        getContrastTextColor(resolvedColors.primary),
        resolvedColors.primary
      );
      return getContrastBadge(ratio);
    }
    return getContrastBadge(
      getContrastRatio(resolvedColors[tokenKey], resolvedColors[meta.contrastAgainst])
    );
  };

  const handleAutoDerive = () => {
    const derived = deriveAccentTokens(resolvedColors.primary, effectiveMode);
    onSetPalette(
      {
        ...activeOverrides,
        ...derived,
      },
      effectiveMode
    );
  };

  const handleHexInputChange = (raw: string) => {
    setHexDraft(raw);
    setEditorNotice(null);
    if (!raw.trim()) {
      setHexError('INSERISCI UN VALORE COLORE VALIDO.');
      return;
    }
    if (!isValidColorInput(raw, selectedMeta.allowAlpha)) {
      setHexError(
        selectedMeta.allowAlpha
          ? 'FORMATO NON VALIDO (USA #HEX, RGB, RGBA O TRANSPARENT).'
          : 'FORMATO NON VALIDO O TRASPARENZA NON AMMESSA SU QUESTO TOKEN.'
      );
      return;
    }
    setHexError(null);
    const normalized = normalizeColorInput(raw, {
      allowAlpha: selectedMeta.allowAlpha,
      fallback: selectedValue,
    });
    onSetToken(selectedMeta.key, normalized, effectiveMode);
  };

  const handleColorPickerChange = (opaqueHex: string) => {
    setHexError(null);
    setEditorNotice(null);
    if (selectedMeta.allowAlpha && selectedParsed.a < 1) {
      const rgb = parseColorToRgba(opaqueHex) ?? { r: 0, g: 0, b: 0, a: 1 };
      onSetToken(
        selectedMeta.key,
        formatRgba({ r: rgb.r, g: rgb.g, b: rgb.b, a: selectedParsed.a }),
        effectiveMode
      );
    } else {
      onSetToken(selectedMeta.key, opaqueHex.toUpperCase(), effectiveMode);
    }
  };

  const handleAlphaChange = (percent: number) => {
    setHexError(null);
    setEditorNotice(null);
    const alpha = Math.max(0, Math.min(100, percent)) / 100;
    const rgb = parseColorToRgba(selectedOpaqueHex) ?? { r: 0, g: 0, b: 0, a: 1 };
    const nextValue =
      alpha === 1 ? selectedOpaqueHex : formatRgba({ r: rgb.r, g: rgb.g, b: rgb.b, a: alpha });
    onSetToken(selectedMeta.key, nextValue, effectiveMode);
  };

  const handleCopyColor = async () => {
    try {
      await navigator.clipboard.writeText(selectedValue);
      setEditorNotice('COLORE COPIATO.');
    } catch {
      setEditorNotice('COPIA NON DISPONIBILE.');
    }
  };

  const handlePasteColor = async () => {
    setHexError(null);
    try {
      const clip = (await navigator.clipboard.readText()).trim();
      handleHexInputChange(clip);
    } catch {
      setHexError('IMPOSSIBILE LEGGERE GLI APPUNTI.');
    }
  };

  const isResetDisabled = overriddenKeys.size === 0;

  return (
    <Card
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        border: `1px solid ${oledTheme.colors.primary}`,
      }}
    >
      {/* Studio Header & Independent Mode Switch */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: '1 1 280px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <h4
              style={{
                margin: 0,
                fontFamily: FONT_MONO,
                fontSize: '14px',
                fontWeight: 800,
                color: oledTheme.colors.text,
              }}
            >
              {editingCustomTheme ? `MODIFICA: ${editingCustomTheme.name}` : 'STUDIO PERSONALIZZATO'}
            </h4>
            {editingCustomTheme ? (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '4px 10px',
                  borderRadius: oledTheme.radius.sm,
                  border: `1px solid ${oledTheme.colors.primary}`,
                  backgroundColor: oledTheme.colors.primarySoft,
                  color: oledTheme.colors.text,
                  fontFamily: FONT_MONO,
                  fontSize: '10px',
                  fontWeight: 800,
                }}
              >
                {editingCustomTheme.mode === 'dark' ? (
                  <MoonIcon size={11} aria-hidden="true" />
                ) : (
                  <SunIcon size={11} aria-hidden="true" />
                )}
                {editingCustomTheme.mode.toUpperCase()}
              </span>
            ) : (
              <div
                role="group"
                aria-label="MODALITÀ STUDIO PERSONALIZZATO"
                style={{ display: 'inline-flex', gap: '6px' }}
              >
                <button
                  type="button"
                  aria-pressed={studioMode === 'dark'}
                  onClick={() => onChangeStudioMode('dark')}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '4px 10px',
                    borderRadius: oledTheme.radius.sm,
                    border: `1px solid ${
                      studioMode === 'dark'
                        ? oledTheme.colors.primary
                        : oledTheme.colors.borderStrong
                    }`,
                    backgroundColor:
                      studioMode === 'dark'
                        ? oledTheme.colors.primarySoft
                        : oledTheme.colors.surface,
                    color:
                      studioMode === 'dark'
                        ? oledTheme.colors.text
                        : oledTheme.colors.textSecondary,
                    fontFamily: FONT_MONO,
                    fontSize: '10px',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  <MoonIcon size={11} aria-hidden="true" />
                  MODIFICA DARK
                </button>
                <button
                  type="button"
                  aria-pressed={studioMode === 'light'}
                  onClick={() => onChangeStudioMode('light')}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '4px 10px',
                    borderRadius: oledTheme.radius.sm,
                    border: `1px solid ${
                      studioMode === 'light'
                        ? oledTheme.colors.primary
                        : oledTheme.colors.borderStrong
                    }`,
                    backgroundColor:
                      studioMode === 'light'
                        ? oledTheme.colors.primarySoft
                        : oledTheme.colors.surface,
                    color:
                      studioMode === 'light'
                        ? oledTheme.colors.text
                        : oledTheme.colors.textSecondary,
                    fontFamily: FONT_MONO,
                    fontSize: '10px',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  <SunIcon size={11} aria-hidden="true" />
                  MODIFICA LIGHT
                </button>
              </div>
            )}
          </div>

          {editingCustomTheme && onRenameCustomTheme && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <label
                htmlFor="studio-custom-theme-name"
                style={{ ...commonStyles.label, marginBottom: 0, fontSize: '10px' }}
              >
                NOME TEMA:
              </label>
              <input
                id="studio-custom-theme-name"
                type="text"
                value={editingCustomTheme.name}
                onChange={(e) => onRenameCustomTheme(e.target.value)}
                maxLength={32}
                placeholder="ES. MIDNIGHT GOLD"
                style={{
                  ...commonStyles.input,
                  width: '220px',
                  padding: '5px 9px',
                  fontSize: '12px',
                  fontWeight: 700,
                }}
              />
            </div>
          )}

          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: '11px',
              color: oledTheme.colors.textMuted,
            }}
          >
            {overriddenKeys.size} / {THEME_TOKEN_META.length} TOKEN PERSONALIZZATI · MODALITÀ{' '}
            {effectiveMode.toUpperCase()}
          </span>
        </div>

        {/* Studio Quick Actions */}
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleAutoDerive}
            icon={<SparklesIcon size={13} color={oledTheme.colors.primary} aria-hidden="true" />}
          >
            AUTO-DERIVA
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setIsJsonModalOpen(true)}
            icon={<CodeIcon size={13} color={oledTheme.colors.info} aria-hidden="true" />}
          >
            IMPORTA / ESPORTA JSON
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={isResetDisabled}
            onClick={() => setShowResetConfirm(true)}
            icon={<RefreshIcon size={13} color={oledTheme.colors.error} aria-hidden="true" />}
          >
            RESET MODALITÀ
          </Button>
          {editingCustomTheme && onRequestDeleteCustomTheme && (
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={onRequestDeleteCustomTheme}
              icon={<TrashIcon size={13} color="currentColor" aria-hidden="true" />}
            >
              ELIMINA TEMA
            </Button>
          )}
          {onCloseStudio && (
            <Button type="button" variant="ghost" size="sm" onClick={onCloseStudio}>
              CHIUDI STUDIO
            </Button>
          )}
        </div>
      </div>

      {/* Group Filter Tabs */}
      <div
        role="tablist"
        aria-label="FILTRA GRUPPI TOKEN TEMA"
        style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeGroup === 'all'}
          onClick={() => setActiveGroup('all')}
          style={{
            padding: '6px 12px',
            borderRadius: oledTheme.radius.sm,
            border: `1px solid ${
              activeGroup === 'all' ? oledTheme.colors.primary : oledTheme.colors.borderStrong
            }`,
            backgroundColor:
              activeGroup === 'all' ? oledTheme.colors.primarySoft : oledTheme.colors.surface,
            color:
              activeGroup === 'all' ? oledTheme.colors.text : oledTheme.colors.textSecondary,
            fontFamily: FONT_MONO,
            fontSize: '11px',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          TUTTI ({THEME_TOKEN_META.length})
        </button>
        {THEME_TOKEN_GROUPS.map((group) => {
          const count = THEME_TOKEN_META.filter((t) => t.group === group.id).length;
          const isSelected = activeGroup === group.id;
          return (
            <button
              key={group.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveGroup(group.id)}
              style={{
                padding: '6px 12px',
                borderRadius: oledTheme.radius.sm,
                border: `1px solid ${
                  isSelected ? oledTheme.colors.primary : oledTheme.colors.borderStrong
                }`,
                backgroundColor: isSelected
                  ? oledTheme.colors.primarySoft
                  : oledTheme.colors.surface,
                color: isSelected ? oledTheme.colors.text : oledTheme.colors.textSecondary,
                fontFamily: FONT_MONO,
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {group.shortLabel} ({count})
            </button>
          );
        })}
      </div>

      {/* Master-Detail Body: Responsive List + Color Editor Panel */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
          gap: '16px',
          alignItems: 'start',
        }}
      >
        {/* Token Rows */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            maxHeight: '520px',
            overflowY: 'auto',
            paddingRight: '4px',
          }}
        >
          {filteredTokens.map((token) => {
            const tokenVal = resolvedColors[token.key];
            const isSelected = selectedMeta.key === token.key;
            const isOverridden = overriddenKeys.has(token.key);
            const contrastBadge = getTokenContrastBadge(token.key);
            const badgeColor =
              contrastBadge?.level === 'AAA' || contrastBadge?.level === 'AA'
                ? oledTheme.colors.success
                : contrastBadge?.level === 'AA*'
                ? oledTheme.colors.warning
                : oledTheme.colors.error;

            return (
              <div
                key={token.key}
                style={{ display: 'flex', alignItems: 'stretch', gap: '6px' }}
              >
                <button
                  type="button"
                  onClick={() => setSelectedTokenKey(token.key)}
                  aria-pressed={isSelected}
                  aria-label={`${token.label}: ${tokenVal}${
                    isOverridden ? ' (PERSONALIZZATO)' : ''
                  }`}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    padding: '9px 11px',
                    borderRadius: oledTheme.radius.sm,
                    border: `1px solid ${
                      isSelected ? oledTheme.colors.primary : oledTheme.colors.border
                    }`,
                    backgroundColor: isSelected
                      ? oledTheme.colors.primarySoft
                      : oledTheme.colors.surfaceSubtle,
                    color: oledTheme.colors.text,
                    textAlign: 'left',
                    cursor: 'pointer',
                  }}
                >
                  <div
                    style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}
                  >
                    <span
                      className="ks-checkerboard"
                      aria-hidden="true"
                      style={{
                        position: 'relative',
                        width: '28px',
                        height: '28px',
                        borderRadius: '6px',
                        border: `1px solid ${oledTheme.colors.borderStrong}`,
                        overflow: 'hidden',
                        flexShrink: 0,
                        display: 'inline-block',
                      }}
                    >
                      <span
                        style={{
                          position: 'absolute',
                          inset: 0,
                          backgroundColor: tokenVal,
                        }}
                      />
                    </span>

                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          fontFamily: FONT_MONO,
                          fontSize: '12px',
                          fontWeight: 700,
                        }}
                      >
                        <span
                          style={{
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {token.label}
                        </span>
                        {isOverridden && (
                          <span
                            title="MODIFICATO"
                            aria-hidden="true"
                            style={{
                              width: '7px',
                              height: '7px',
                              borderRadius: '50%',
                              backgroundColor: oledTheme.colors.primary,
                              flexShrink: 0,
                            }}
                          />
                        )}
                      </div>
                      <div
                        className="raw-token"
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: '10px',
                          color: oledTheme.colors.textMuted,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {token.tokenPath}
                      </div>
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      flexShrink: 0,
                    }}
                  >
                    {contrastBadge && (
                      <span
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: '9px',
                          fontWeight: 800,
                          padding: '2px 5px',
                          borderRadius: '4px',
                          border: `1px solid ${badgeColor}`,
                          color: badgeColor,
                        }}
                      >
                        {contrastBadge.level}
                      </span>
                    )}
                    <code
                      className="raw-token"
                      style={{
                        fontFamily: FONT_MONO,
                        fontSize: '10px',
                        color: oledTheme.colors.textSecondary,
                      }}
                    >
                      {tokenVal}
                    </code>
                  </div>
                </button>

                {isOverridden && (
                  <button
                    type="button"
                    aria-label={`RIPRISTINA ${token.label}`}
                    title={`RIPRISTINA ${token.label}`}
                    onClick={() => onResetToken(token.key, effectiveMode)}
                    style={{
                      padding: '0 10px',
                      borderRadius: oledTheme.radius.sm,
                      border: `1px solid ${oledTheme.colors.borderStrong}`,
                      backgroundColor: oledTheme.colors.surface,
                      color: oledTheme.colors.textSecondary,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <RefreshIcon size={13} aria-hidden="true" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Inline Color Editor Panel */}
        <div
          style={{
            padding: '16px',
            borderRadius: oledTheme.radius.md,
            border: `1px solid ${oledTheme.colors.border}`,
            backgroundColor: oledTheme.colors.surfaceSubtle,
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
            <div>
              <div
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: '13px',
                  fontWeight: 800,
                  color: oledTheme.colors.text,
                }}
              >
                {selectedMeta.label}
              </div>
              <code
                className="raw-token"
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: '11px',
                  color: oledTheme.colors.info,
                }}
              >
                {selectedMeta.tokenPath}
              </code>
            </div>

            {overriddenKeys.has(selectedMeta.key) && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onResetToken(selectedMeta.key, effectiveMode)}
                icon={<RefreshIcon size={12} aria-hidden="true" />}
              >
                RESET
              </Button>
            )}
          </div>

          <p
            style={{
              margin: 0,
              fontFamily: FONT_MONO,
              fontSize: '11px',
              color: oledTheme.colors.textMuted,
              lineHeight: 1.4,
            }}
          >
            {selectedMeta.description}
          </p>

          {/* Swatch + Native Color Input + Text Input */}
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
            <label
              htmlFor="studio-color-native-input"
              aria-label={`SELETTORE COLORE PER ${selectedMeta.label}`}
              className="ks-checkerboard"
              style={{
                position: 'relative',
                width: '48px',
                height: '42px',
                borderRadius: oledTheme.radius.sm,
                border: `1px solid ${oledTheme.colors.borderStrong}`,
                overflow: 'hidden',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: 0,
                  backgroundColor: selectedValue,
                }}
              />
              <input
                id="studio-color-native-input"
                type="color"
                value={selectedOpaqueHex}
                onChange={(e) => handleColorPickerChange(e.target.value)}
                style={{
                  position: 'absolute',
                  inset: 0,
                  opacity: 0,
                  width: '100%',
                  height: '100%',
                  cursor: 'pointer',
                }}
              />
            </label>

            <div style={{ flex: 1, minWidth: '160px' }}>
              <label htmlFor="studio-color-text-input" style={{ ...commonStyles.label, marginBottom: '4px' }}>
                {selectedMeta.allowAlpha ? 'VALORE HEX / RGBA / TRANSPARENT' : 'VALORE HEX / RGB'}
              </label>
              <input
                id="studio-color-text-input"
                type="text"
                className="raw-token"
                value={hexDraft}
                onChange={(e) => handleHexInputChange(e.target.value)}
                placeholder={selectedMeta.allowAlpha ? 'rgba(0, 0, 0, 0.85)' : '#E50914'}
                spellCheck={false}
                style={{
                  ...commonStyles.input,
                  borderColor: hexError ? oledTheme.colors.error : oledTheme.colors.borderStrong,
                  padding: '8px 10px',
                  fontSize: '13px',
                }}
              />
            </div>
          </div>

          {hexError && (
            <div
              role="alert"
              style={{
                fontFamily: FONT_MONO,
                fontSize: '11px',
                color: oledTheme.colors.error,
              }}
            >
              {hexError}
            </div>
          )}

          {editorNotice && (
            <div
              role="status"
              style={{
                fontFamily: FONT_MONO,
                fontSize: '11px',
                color: oledTheme.colors.success,
              }}
            >
              {editorNotice}
            </div>
          )}

          {/* Alpha Slider (ONLY for focusGlow and overlay) */}
          {selectedMeta.allowAlpha && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                }}
              >
                <label
                  htmlFor="studio-alpha-slider"
                  style={{ ...commonStyles.label, marginBottom: 0 }}
                >
                  OPACITÀ (ALPHA): {selectedAlphaPercent}%
                </label>
                <button
                  type="button"
                  onClick={() => onSetToken(selectedMeta.key, 'transparent', effectiveMode)}
                  style={{
                    padding: '2px 8px',
                    borderRadius: oledTheme.radius.xs,
                    border: `1px solid ${
                      selectedValue === 'transparent'
                        ? oledTheme.colors.primary
                        : oledTheme.colors.borderStrong
                    }`,
                    backgroundColor:
                      selectedValue === 'transparent'
                        ? oledTheme.colors.primarySoft
                        : oledTheme.colors.surface,
                    color: oledTheme.colors.textSecondary,
                    fontFamily: FONT_MONO,
                    fontSize: '10px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  TRANSPARENT
                </button>
              </div>
              <input
                id="studio-alpha-slider"
                type="range"
                className="ks-alpha-slider"
                min={0}
                max={100}
                step={1}
                value={selectedAlphaPercent}
                aria-valuetext={`${selectedAlphaPercent}%`}
                onChange={(e) => handleAlphaChange(Number(e.target.value))}
                style={
                  {
                    '--control-value': selectedAlphaPercent,
                  } as React.CSSProperties
                }
              />
            </div>
          )}

          {/* Copy / Paste */}
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleCopyColor}
              icon={<CopyIcon size={12} color={oledTheme.colors.info} aria-hidden="true" />}
            >
              COPIA
            </Button>
            <Button type="button" variant="secondary" size="sm" onClick={handlePasteColor}>
              INCOLLA
            </Button>
          </div>

          {/* Active Palette Swatches */}
          <div>
            <span style={{ ...commonStyles.label, marginBottom: '6px' }}>PALETTE ATTIVA</span>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {paletteSwatches.map((color, i) => (
                <button
                  key={`${color}-${i}`}
                  type="button"
                  aria-label={`APPLICA COLORE PALETTE ${color}`}
                  title={color}
                  onClick={() => handleColorPickerChange(colorToOpaqueHex(color))}
                  style={{
                    width: '26px',
                    height: '26px',
                    borderRadius: '6px',
                    backgroundColor: color,
                    border: `1px solid ${oledTheme.colors.borderStrong}`,
                    cursor: 'pointer',
                  }}
                />
              ))}
            </div>
          </div>

          {/* 16 Quick Swatches */}
          <div>
            <span style={{ ...commonStyles.label, marginBottom: '6px' }}>COLORI RAPIDI (16)</span>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(8, minmax(0, 1fr))',
                gap: '6px',
              }}
            >
              {QUICK_SWATCH_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`APPLICA COLORE RAPIDO ${hex}`}
                  title={hex}
                  onClick={() => handleColorPickerChange(hex)}
                  style={{
                    width: '100%',
                    aspectRatio: '1 / 1',
                    borderRadius: '6px',
                    backgroundColor: hex,
                    border: `1px solid ${
                      selectedOpaqueHex === hex
                        ? oledTheme.colors.primary
                        : oledTheme.colors.borderStrong
                    }`,
                    cursor: 'pointer',
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* JSON Import/Export Modal */}
      <ThemeJsonModal
        isOpen={isJsonModalOpen}
        onClose={() => setIsJsonModalOpen(false)}
        studioMode={effectiveMode}
        activeColors={resolvedColors}
        customPalettes={customPalettes}
        onImportSingle={(sanitized, targetMode) => {
          onSetPalette(sanitized, targetMode);
          if (!isNamedTheme) {
            onChangeStudioMode(targetMode);
          }
        }}
        onImportDual={(palettes) => {
          onImportDual(palettes);
        }}
      />

      {/* Reset Mode Confirmation Modal */}
      <ConfirmModal
        isOpen={showResetConfirm}
        onClose={() => setShowResetConfirm(false)}
        onConfirm={() => {
          onResetPalette(effectiveMode);
          setShowResetConfirm(false);
        }}
        title="RIPRISTINA TEMA PERSONALIZZATO"
        message={
          editingCustomTheme
            ? `VUOI RIPRISTINARE TUTTI I 19 COLORI DI "${editingCustomTheme.name}" AI VALORI BASE ${effectiveMode.toUpperCase()}?`
            : `VUOI AZZERARE TUTTI I COLORI PERSONALIZZATI DELLA MODALITÀ ${effectiveMode.toUpperCase()} E TORNARE AI VALORI PREDEFINITI?`
        }
        confirmLabel="RIPRISTINA"
        cancelLabel="ANNULLA"
        variant="danger"
      />
    </Card>
  );
};
