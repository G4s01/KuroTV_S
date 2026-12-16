import React from 'react';
import {
  ACCENT_PRESETS,
  DEFAULT_ACCENT,
  FONT_MONO,
  getAccentPreset,
  oledTheme,
  useTheme,
} from '../../../theme';
import { Card } from '../../../components/Card';
import { Badge } from '../../../components/Badge';
import { Button } from '../../../components/Button';
import { ThemeToggle } from '../../../components/ThemeToggle';
import { CheckIcon, PaletteIcon, RefreshIcon } from '../../../components/Icons';

export const AppearanceSettingsCard: React.FC = () => {
  const { theme, isDark, setTheme, accent, setAccent } = useTheme();
  const activePreset = getAccentPreset(accent);
  const isDefault = theme === 'dark' && accent === DEFAULT_ACCENT;

  return (
    <Card style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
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
          <h3
            style={{
              margin: 0,
              fontFamily: FONT_MONO,
              fontSize: '14px',
              fontWeight: 800,
              color: oledTheme.colors.text,
            }}
          >
            ASPETTO &amp; ACCENTI TEMA
          </h3>
        </div>
        <Badge variant="default">SOLO QUESTO BROWSER</Badge>
      </div>

      {/* Theme Mode Section */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '14px',
          padding: '14px',
          backgroundColor: oledTheme.colors.surfaceSubtle,
          border: `1px solid ${oledTheme.colors.border}`,
          borderRadius: oledTheme.radius.sm,
        }}
      >
        <div>
          <div
            style={{
              fontFamily: FONT_MONO,
              fontSize: '12px',
              fontWeight: 700,
              color: oledTheme.colors.text,
            }}
          >
            TEMA CONSOLE
          </div>
          <p
            style={{
              margin: '4px 0 0 0',
              fontFamily: FONT_MONO,
              fontSize: '11px',
              color: oledTheme.colors.textMuted,
            }}
          >
            SCEGLI TRA TEMA SCURO (PREDEFINITO) E TEMA CHIARO.
          </p>
        </div>

        <ThemeToggle variant="segmented" />
      </div>

      {/* Accent Color Picker */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div>
          <div
            style={{
              fontFamily: FONT_MONO,
              fontSize: '12px',
              fontWeight: 700,
              color: oledTheme.colors.text,
            }}
          >
            COLORE ACCENTO
          </div>
          <p
            style={{
              margin: '4px 0 0 0',
              fontFamily: FONT_MONO,
              fontSize: '11px',
              color: oledTheme.colors.textMuted,
            }}
          >
            PERSONALIZZA IL COLORE DI PULSANTI, TAB ATTIVI, BORDI E INDICATORI.
          </p>
        </div>

        <div
          role="group"
          aria-label="COLORE ACCENTO INTERFACCIA"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
            gap: '10px',
          }}
        >
          {ACCENT_PRESETS.map((preset) => {
            const isSelected = accent === preset.id;
            const swatchHex = isDark ? preset.darkHex : preset.lightHex;
            const swatchInk = isDark ? preset.darkInk : preset.lightInk;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={isSelected}
                aria-label={`SELEZIONA ACCENTO ${preset.label}`}
                onClick={() => setAccent(preset.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '10px 12px',
                  borderRadius: oledTheme.radius.sm,
                  border: `1px solid ${
                    isSelected ? oledTheme.colors.primary : oledTheme.colors.borderStrong
                  }`,
                  backgroundColor: isSelected
                    ? oledTheme.colors.primarySoft
                    : oledTheme.colors.surface,
                  color: oledTheme.colors.text,
                  fontFamily: FONT_MONO,
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'border-color 0.15s ease, background-color 0.15s ease',
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: '22px',
                    height: '22px',
                    borderRadius: '50%',
                    backgroundColor: swatchHex,
                    border: `1px solid ${oledTheme.colors.borderStrong}`,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {isSelected && <CheckIcon size={13} color={swatchInk} aria-hidden="true" />}
                </span>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {preset.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Preview */}
      <div
        style={{
          padding: '14px',
          backgroundColor: oledTheme.colors.surfaceSubtle,
          border: `1px solid ${oledTheme.colors.border}`,
          borderRadius: oledTheme.radius.sm,
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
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
              fontWeight: 700,
              color: oledTheme.colors.textMuted,
            }}
          >
            ANTEPRIMA TEMA ATTIVO
          </span>
          <Badge variant="accent">
            {theme === 'dark' ? 'SCURO' : 'CHIARO'} · {activePreset.label}
          </Badge>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '10px',
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              padding: '6px 12px',
              borderRadius: oledTheme.radius.sm,
              backgroundColor: oledTheme.colors.primary,
              color: oledTheme.colors.primaryInk,
              fontFamily: FONT_MONO,
              fontSize: '11px',
              fontWeight: 700,
            }}
          >
            PULSANTE PRIMARIO
          </span>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              padding: '6px 12px',
              borderRadius: oledTheme.radius.sm,
              border: `1px solid ${oledTheme.colors.primary}`,
              backgroundColor: oledTheme.colors.primarySoft,
              color: oledTheme.colors.text,
              fontFamily: FONT_MONO,
              fontSize: '11px',
              fontWeight: 700,
            }}
          >
            TAB SELEZIONATO
          </span>
          <div
            aria-hidden="true"
            style={{
              flex: '1 1 140px',
              minWidth: '120px',
              height: '8px',
              borderRadius: oledTheme.radius.full,
              backgroundColor: oledTheme.colors.surface,
              border: `1px solid ${oledTheme.colors.border}`,
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: '68%',
                height: '100%',
                backgroundColor: oledTheme.colors.primary,
              }}
            />
          </div>
        </div>
      </div>

      {/* Reset Action */}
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
          variant="secondary"
          size="sm"
          disabled={isDefault}
          onClick={() => {
            setTheme('dark');
            setAccent(DEFAULT_ACCENT);
          }}
          icon={<RefreshIcon size={13} color={oledTheme.colors.warning} aria-hidden="true" />}
        >
          RIPRISTINA PREDEFINITI
        </Button>
      </div>
    </Card>
  );
};
