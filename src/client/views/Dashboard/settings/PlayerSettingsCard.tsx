import React, { useState, useEffect } from 'react';
import { oledTheme, FONT_MONO, commonStyles } from '../../../theme';
import { Card } from '../../../components/Card';
import { Button } from '../../../components/Button';
import { Badge } from '../../../components/Badge';
import { PlayIcon, CheckIcon } from '../../../components/Icons';
import {
  ANISKIP_DURATION_OPTIONS,
  ENDING_THRESHOLD_OPTIONS,
  PLAYER_TAP_DELAY_OPTIONS,
  PREFERRED_QUALITY_OPTIONS,
  type AniSkipMode,
  type AniSkipSettingsValue,
  type EndingThresholdSeconds,
  type PlayerTapDelayMs,
  type PreferredQuality,
  type ProfileSyncSettings,
} from './settingsTypes';

interface PlayerSettingsCardProps {
  settings: ProfileSyncSettings;
  saving: boolean;
  onSave: (patch: Partial<ProfileSyncSettings>) => Promise<void>;
}

export const PlayerSettingsCard: React.FC<PlayerSettingsCardProps> = ({
  settings,
  saving,
  onSave,
}) => {
  const [autoplayNext, setAutoplayNext] = useState(settings.autoplayNext);
  const [preferredQuality, setPreferredQuality] = useState<PreferredQuality>(settings.preferredQuality);
  const [defaultServer, setDefaultServer] = useState(settings.defaultServer);
  const [playerTapDelayMs, setPlayerTapDelayMs] = useState<PlayerTapDelayMs>(settings.playerTapDelayMs);
  const [endingThresholdSeconds, setEndingThresholdSeconds] = useState<EndingThresholdSeconds>(
    settings.endingThresholdSeconds
  );
  const [aniSkip, setAniSkip] = useState<AniSkipSettingsValue>(settings.aniSkipSettings);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setAutoplayNext(settings.autoplayNext);
    setPreferredQuality(settings.preferredQuality);
    setDefaultServer(settings.defaultServer);
    setPlayerTapDelayMs(settings.playerTapDelayMs);
    setEndingThresholdSeconds(settings.endingThresholdSeconds);
    setAniSkip(settings.aniSkipSettings);
  }, [settings]);

  const handleAniSkipMode = (mode: AniSkipMode) => {
    let next = { ...aniSkip, mode };
    if (mode !== 'disabled' && !next.enableOpening && !next.enableEnding && !next.enableRecap) {
      next = { ...next, enableOpening: true, enableEnding: true, enableRecap: true };
    }
    setAniSkip(next);
  };

  const handleToggleAniSkipFlag = (key: 'enableOpening' | 'enableEnding' | 'enableRecap') => {
    const next = { ...aniSkip, [key]: !aniSkip[key] };
    if (!next.enableOpening && !next.enableEnding && !next.enableRecap) {
      next.mode = 'disabled';
    }
    setAniSkip(next);
  };

  const isDirty =
    autoplayNext !== settings.autoplayNext ||
    preferredQuality !== settings.preferredQuality ||
    (defaultServer.trim() || '9') !== settings.defaultServer ||
    playerTapDelayMs !== settings.playerTapDelayMs ||
    endingThresholdSeconds !== settings.endingThresholdSeconds ||
    aniSkip.mode !== settings.aniSkipSettings.mode ||
    aniSkip.enableOpening !== settings.aniSkipSettings.enableOpening ||
    aniSkip.enableEnding !== settings.aniSkipSettings.enableEnding ||
    aniSkip.enableRecap !== settings.aniSkipSettings.enableRecap ||
    aniSkip.buttonDuration !== settings.aniSkipSettings.buttonDuration;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedNotice(false);
    await onSave({
      autoplayNext,
      preferredQuality,
      defaultServer: defaultServer.trim() || '9',
      playerTapDelayMs,
      endingThresholdSeconds,
      aniSkipSettings: aniSkip,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const renderChip = <T extends string | number>(
    value: T,
    current: T,
    label: string,
    onSelect: (val: T) => void,
    disabled = false
  ) => {
    const active = value === current;
    return (
      <button
        key={String(value)}
        type="button"
        disabled={disabled}
        aria-pressed={active}
        onClick={() => onSelect(value)}
        style={{
          padding: '6px 12px',
          borderRadius: oledTheme.radius.sm,
          border: `1px solid ${active ? oledTheme.colors.primary : oledTheme.colors.borderStrong}`,
          backgroundColor: active ? oledTheme.colors.primarySoft : oledTheme.colors.surface,
          color: active ? oledTheme.colors.text : oledTheme.colors.textSecondary,
          fontFamily: FONT_MONO,
          fontSize: '12px',
          fontWeight: 700,
          cursor: disabled ? 'not-allowed' : 'pointer',
          opacity: disabled ? 0.5 : 1,
        }}
      >
        {label}
      </button>
    );
  };

  return (
    <Card style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <PlayIcon size={16} color={oledTheme.colors.primary} aria-hidden="true" />
          <h3 style={{ margin: 0, fontFamily: FONT_MONO, fontSize: '14px', fontWeight: 800, color: oledTheme.colors.text }}>
            PLAYER VIDEO &amp; ANISKIP
          </h3>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {isDirty && <Badge variant="warning">MODIFICATO</Badge>}
          {savedNotice && <Badge variant="success">SALVATO</Badge>}
        </div>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
        {/* Autoplay toggle + Server */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
            gap: '16px',
            alignItems: 'end',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              padding: '10px 14px',
              backgroundColor: oledTheme.colors.surfaceSubtle,
              border: `1px solid ${oledTheme.colors.border}`,
              borderRadius: oledTheme.radius.sm,
            }}
          >
            <div>
              <div style={{ fontFamily: FONT_MONO, fontSize: '12px', fontWeight: 700, color: oledTheme.colors.text }}>
                AUTOPLAY PROSSIMO EPISODIO
              </div>
              <div style={{ fontFamily: FONT_MONO, fontSize: '10px', color: oledTheme.colors.textMuted }}>
                AVVIA AUTOMATICAMENTE AL TERMINE
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={autoplayNext}
              aria-label="AUTOPLAY PROSSIMO EPISODIO"
              onClick={() => setAutoplayNext((v) => !v)}
              style={{
                padding: '6px 12px',
                borderRadius: oledTheme.radius.sm,
                border: `1px solid ${autoplayNext ? oledTheme.colors.success : oledTheme.colors.borderStrong}`,
                backgroundColor: autoplayNext ? oledTheme.colors.successSoft : oledTheme.colors.surface,
                color: autoplayNext ? oledTheme.colors.success : oledTheme.colors.textSecondary,
                fontFamily: FONT_MONO,
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {autoplayNext ? 'ON' : 'OFF'}
            </button>
          </div>

          <div>
            <label htmlFor="settings-default-server" style={commonStyles.label}>
              ID SERVER PREDEFINITO (DEFAULT: 9)
            </label>
            <input
              id="settings-default-server"
              type="text"
              value={defaultServer}
              onChange={(e) => setDefaultServer(e.target.value)}
              placeholder="9"
              maxLength={24}
              style={commonStyles.input}
            />
          </div>
        </div>

        {/* Preferred Quality */}
        <div>
          <span style={commonStyles.label}>QUALITÀ STREAM PREFERITA</span>
          <div role="group" aria-label="QUALITÀ STREAM PREFERITA" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {PREFERRED_QUALITY_OPTIONS.map((opt) =>
              renderChip(opt.value, preferredQuality, opt.label, setPreferredQuality)
            )}
          </div>
        </div>

        {/* Player Tap Delay */}
        <div>
          <span style={commonStyles.label}>RITARDO DOPPIO TAP / CONTROLLI PLAYER</span>
          <div role="group" aria-label="RITARDO DOPPIO TAP" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {PLAYER_TAP_DELAY_OPTIONS.map((opt) =>
              renderChip(opt.value, playerTapDelayMs, opt.label, setPlayerTapDelayMs)
            )}
          </div>
        </div>

        {/* Ending Threshold */}
        <div>
          <span style={commonStyles.label}>SOGLIA COMPLETAMENTO EPISODIO (SECONDI FINALI)</span>
          <div role="group" aria-label="SOGLIA COMPLETAMENTO" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {ENDING_THRESHOLD_OPTIONS.map((opt) =>
              renderChip(opt.value, endingThresholdSeconds, opt.label, setEndingThresholdSeconds)
            )}
          </div>
        </div>

        {/* AniSkip Section */}
        <div
          style={{
            borderTop: `1px solid ${oledTheme.colors.border}`,
            paddingTop: '16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
          }}
        >
          <div>
            <span style={commonStyles.label}>MODALITÀ ANISKIP</span>
            <div role="group" aria-label="MODALITÀ ANISKIP" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {(
                [
                  { value: 'manual', label: 'MANUALE (PULSANTE)' },
                  { value: 'auto', label: 'SALTO AUTOMATICO' },
                  { value: 'disabled', label: 'DISABILITATO' },
                ] as const
              ).map((opt) => renderChip(opt.value, aniSkip.mode, opt.label, handleAniSkipMode))}
            </div>
          </div>

          <div>
            <span style={commonStyles.label}>SEGMENTI ANISKIP ABILITATI</span>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {(
                [
                  { key: 'enableOpening', label: 'OPENING' },
                  { key: 'enableEnding', label: 'ENDING' },
                  { key: 'enableRecap', label: 'RECAP' },
                ] as const
              ).map((seg) => {
                const active = aniSkip[seg.key];
                return (
                  <button
                    key={seg.key}
                    type="button"
                    role="switch"
                    aria-checked={active}
                    onClick={() => handleToggleAniSkipFlag(seg.key)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: oledTheme.radius.sm,
                      border: `1px solid ${
                        active ? oledTheme.colors.success : oledTheme.colors.borderStrong
                      }`,
                      backgroundColor: active ? oledTheme.colors.successSoft : oledTheme.colors.surface,
                      color: active ? oledTheme.colors.success : oledTheme.colors.textSecondary,
                      fontFamily: FONT_MONO,
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {seg.label}: {active ? 'ON' : 'OFF'}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span style={commonStyles.label}>DURATA PULSANTE ANISKIP (SOLO MODALITÀ MANUALE)</span>
            <div role="group" aria-label="DURATA PULSANTE ANISKIP" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {ANISKIP_DURATION_OPTIONS.map((opt) =>
                renderChip(
                  opt.value,
                  aniSkip.buttonDuration,
                  opt.label,
                  (val) => setAniSkip((prev) => ({ ...prev, buttonDuration: val })),
                  aniSkip.mode !== 'manual'
                )
              )}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', borderTop: `1px solid ${oledTheme.colors.border}`, paddingTop: '14px' }}>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            loading={saving}
            icon={<CheckIcon size={14} aria-hidden="true" />}
          >
            SALVA PLAYER &amp; ANISKIP
          </Button>
        </div>
      </form>
    </Card>
  );
};
