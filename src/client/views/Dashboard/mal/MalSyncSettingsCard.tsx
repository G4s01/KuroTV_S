import React, { useState, useEffect, useCallback } from 'react';
import { oledTheme, FONT_MONO, commonStyles } from '../../../theme';
import { Card } from '../../../components/Card';
import { Button } from '../../../components/Button';
import { Badge } from '../../../components/Badge';
import { CheckIcon, SlidersIcon } from '../../../components/Icons';
import { api, type ProfileRecord } from '../../../api';
import {
  DEFAULT_MAL_SETTINGS,
  MAL_AUDIO_OPTIONS,
  MAL_AUTO_SYNC_OPTIONS,
  MAX_MAL_WATCHING_THRESHOLD_EPISODES,
  MIN_MAL_WATCHING_THRESHOLD_EPISODES,
  normalizeMalSettings,
  type MalAudioPreference,
  type MalAutoSyncMode,
  type MalSettings,
} from './malTypes';

interface MalSyncSettingsCardProps {
  profiles: ProfileRecord[];
  targetProfileId: string;
  onChangeTargetProfileId: (profileId: string) => void;
}

export const MalSyncSettingsCard: React.FC<MalSyncSettingsCardProps> = ({
  profiles,
  targetProfileId,
  onChangeTargetProfileId,
}) => {
  const [savedSettings, setSavedSettings] = useState<MalSettings>(DEFAULT_MAL_SETTINGS);
  const [draft, setDraft] = useState<MalSettings>(DEFAULT_MAL_SETTINGS);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const loadMalSettings = useCallback(async () => {
    if (!targetProfileId) return;
    setLoading(true);
    setError(null);
    setSavedNotice(false);
    try {
      const res = await api.pullLibrary(0, targetProfileId);
      const normalized = normalizeMalSettings(res.deltas.sharedSettings?.malSettings);
      setSavedSettings(normalized);
      setDraft(normalized);
    } catch (err: any) {
      setError(
        err?.message ? String(err.message).toUpperCase() : 'IMPOSSIBILE CARICARE LE PREFERENZE MAL.'
      );
    } finally {
      setLoading(false);
    }
  }, [targetProfileId]);

  useEffect(() => {
    loadMalSettings();
  }, [loadMalSettings]);

  const handleSelectMode = (mode: MalAutoSyncMode) => {
    setDraft((prev) =>
      normalizeMalSettings({
        ...prev,
        autoSyncMode: mode,
        autoSyncOnComplete: mode !== 'off',
      })
    );
  };

  const handleToggleWatchingThreshold = () => {
    setDraft((prev) => {
      const nextEnabled = !prev.watchingThresholdEnabled;
      return normalizeMalSettings({
        ...prev,
        watchingThresholdEnabled: nextEnabled,
        ...(nextEnabled && prev.autoSyncMode === 'off' ? { autoSyncMode: 'episodes' } : {}),
      });
    });
  };

  const handleStepThreshold = (delta: number) => {
    setDraft((prev) => {
      const nextCount = Math.max(
        MIN_MAL_WATCHING_THRESHOLD_EPISODES,
        Math.min(MAX_MAL_WATCHING_THRESHOLD_EPISODES, prev.watchingThresholdEpisodes + delta)
      );
      return normalizeMalSettings({
        ...prev,
        watchingThresholdEpisodes: nextCount,
      });
    });
  };

  const handleSelectAudio = (pref: MalAudioPreference) => {
    setDraft((prev) =>
      normalizeMalSettings({
        ...prev,
        audioPreference: pref,
      })
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetProfileId) return;
    setSaving(true);
    setError(null);
    setSavedNotice(false);
    const cleanPayload = normalizeMalSettings(draft);
    try {
      await api.pushDelta({
        profileId: targetProfileId,
        sharedSettings: {
          malSettings: cleanPayload,
        },
      });
      setSavedSettings(cleanPayload);
      setDraft(cleanPayload);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } catch (err: any) {
      setError(
        err?.message ? String(err.message).toUpperCase() : 'IMPOSSIBILE SALVARE LE PREFERENZE MAL.'
      );
    } finally {
      setSaving(false);
    }
  };

  const isDirty =
    draft.autoSyncMode !== savedSettings.autoSyncMode ||
    draft.watchingThresholdEnabled !== savedSettings.watchingThresholdEnabled ||
    draft.watchingThresholdEpisodes !== savedSettings.watchingThresholdEpisodes ||
    draft.audioPreference !== savedSettings.audioPreference;

  const activeModeOption = MAL_AUTO_SYNC_OPTIONS.find((o) => o.value === draft.autoSyncMode);
  const selectedProfile = profiles.find((p) => p.id === targetProfileId);

  return (
    <Card
      style={{
        border: `1px solid ${oledTheme.colors.border}`,
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <SlidersIcon size={16} color={oledTheme.colors.malText} aria-hidden="true" />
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
              PREFERENZE SINCRONIZZAZIONE MAL{selectedProfile ? ` — ${selectedProfile.name.toUpperCase()}` : ''}
            </h3>
            <p style={{ margin: '2px 0 0 0', fontFamily: FONT_MONO, fontSize: '10px', color: oledTheme.colors.textMuted }}>
              SINCRONIZZATE PER PROFILO VIA SHAREDSETTINGS.MALSETTINGS (SENZA CACHE O LISTE LOCALI)
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {profiles.length > 1 && (
            <select
              aria-label="PROFILO PER PREFERENZE MAL"
              value={targetProfileId}
              onChange={(e) => onChangeTargetProfileId(e.target.value)}
              style={{
                ...commonStyles.input,
                width: 'auto',
                padding: '6px 10px',
                fontSize: '12px',
                cursor: 'pointer',
              }}
            >
              {profiles.map((p) => (
                <option
                  key={p.id}
                  value={p.id}
                  style={{ backgroundColor: oledTheme.colors.card, color: oledTheme.colors.text }}
                >
                  {p.name.toUpperCase()}
                </option>
              ))}
            </select>
          )}
          {isDirty && <Badge variant="warning">MODIFICATO</Badge>}
          {savedNotice && <Badge variant="success">SALVATO</Badge>}
        </div>
      </div>

      {error && (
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
          {error}
        </div>
      )}

      {loading ? (
        <div style={{ padding: '16px 0', textAlign: 'center', fontFamily: FONT_MONO, fontSize: '11px', color: oledTheme.colors.textMuted }}>
          CARICAMENTO PREFERENZE MAL...
        </div>
      ) : (
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Auto Sync Mode */}
          <div>
            <span style={commonStyles.label}>MODALITÀ AUTO-SYNC MYANIMELIST</span>
            <div role="group" aria-label="MODALITÀ AUTO-SYNC" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {MAL_AUTO_SYNC_OPTIONS.map((opt) => {
                const active = draft.autoSyncMode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleSelectMode(opt.value)}
                    style={{
                      padding: '7px 14px',
                      borderRadius: oledTheme.radius.sm,
                      border: `1px solid ${active ? oledTheme.colors.primary : oledTheme.colors.borderStrong}`,
                      backgroundColor: active ? oledTheme.colors.primarySoft : oledTheme.colors.surface,
                      color: active ? oledTheme.colors.text : oledTheme.colors.textSecondary,
                      fontFamily: FONT_MONO,
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            {activeModeOption && (
              <p style={{ margin: '6px 0 0 0', fontFamily: FONT_MONO, fontSize: '11px', color: oledTheme.colors.textMuted }}>
                {activeModeOption.description}
              </p>
            )}
          </div>

          {/* Watching Threshold + Audio Preference */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: '14px',
            }}
          >
            <div
              style={{
                padding: '12px',
                backgroundColor: oledTheme.colors.surfaceSubtle,
                border: `1px solid ${oledTheme.colors.border}`,
                borderRadius: oledTheme.radius.sm,
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                <div>
                  <div style={{ fontFamily: FONT_MONO, fontSize: '12px', fontWeight: 700, color: oledTheme.colors.text }}>
                    SOGLIA WATCHING AUTOMATICA
                  </div>
                  <div style={{ fontFamily: FONT_MONO, fontSize: '10px', color: oledTheme.colors.textMuted }}>
                    PASSA A WATCHING DOPO N EPISODI VISTI
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.watchingThresholdEnabled}
                  aria-label="ABILITA SOGLIA WATCHING"
                  onClick={handleToggleWatchingThreshold}
                  style={{
                    padding: '6px 12px',
                    borderRadius: oledTheme.radius.sm,
                    border: `1px solid ${
                      draft.watchingThresholdEnabled ? oledTheme.colors.success : oledTheme.colors.borderStrong
                    }`,
                    backgroundColor: draft.watchingThresholdEnabled
                      ? oledTheme.colors.successSoft
                      : oledTheme.colors.surface,
                    color: draft.watchingThresholdEnabled
                      ? oledTheme.colors.success
                      : oledTheme.colors.textSecondary,
                    fontFamily: FONT_MONO,
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {draft.watchingThresholdEnabled ? 'ON' : 'OFF'}
                </button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                <span style={{ fontFamily: FONT_MONO, fontSize: '11px', color: oledTheme.colors.textSecondary }}>
                  NUMERO EPISODI (1–24):
                </span>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={!draft.watchingThresholdEnabled || draft.watchingThresholdEpisodes <= MIN_MAL_WATCHING_THRESHOLD_EPISODES}
                    onClick={() => handleStepThreshold(-1)}
                    aria-label="DIMINUISCI SOGLIA EPISODI"
                  >
                    -
                  </Button>
                  <span
                    style={{
                      minWidth: '48px',
                      textAlign: 'center',
                      fontFamily: FONT_MONO,
                      fontSize: '13px',
                      fontWeight: 800,
                      color: oledTheme.colors.text,
                    }}
                  >
                    {draft.watchingThresholdEpisodes} EP
                  </span>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={!draft.watchingThresholdEnabled || draft.watchingThresholdEpisodes >= MAX_MAL_WATCHING_THRESHOLD_EPISODES}
                    onClick={() => handleStepThreshold(1)}
                    aria-label="AUMENTA SOGLIA EPISODI"
                  >
                    +
                  </Button>
                </div>
              </div>
            </div>

            <div
              style={{
                padding: '12px',
                backgroundColor: oledTheme.colors.surfaceSubtle,
                border: `1px solid ${oledTheme.colors.border}`,
                borderRadius: oledTheme.radius.sm,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '10px',
              }}
            >
              <div>
                <div style={{ fontFamily: FONT_MONO, fontSize: '12px', fontWeight: 700, color: oledTheme.colors.text }}>
                  PREFERENZA AUDIO RICERCA MAL
                </div>
                <div style={{ fontFamily: FONT_MONO, fontSize: '10px', color: oledTheme.colors.textMuted }}>
                  APERTURA DIRETTA DA LISTE MYANIMELIST
                </div>
              </div>

              <div role="group" aria-label="PREFERENZA AUDIO MAL" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {MAL_AUDIO_OPTIONS.map((opt) => {
                  const active = draft.audioPreference === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleSelectAudio(opt.value)}
                      style={{
                        flex: 1,
                        padding: '7px 10px',
                        borderRadius: oledTheme.radius.sm,
                        border: `1px solid ${active ? oledTheme.colors.primary : oledTheme.colors.borderStrong}`,
                        backgroundColor: active ? oledTheme.colors.primarySoft : oledTheme.colors.surface,
                        color: active ? oledTheme.colors.text : oledTheme.colors.textSecondary,
                        fontFamily: FONT_MONO,
                        fontSize: '12px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', borderTop: `1px solid ${oledTheme.colors.border}`, paddingTop: '12px' }}>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={saving}
              icon={<CheckIcon size={14} aria-hidden="true" />}
            >
              SALVA PREFERENZE MAL
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
};
