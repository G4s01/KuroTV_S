import React, { useEffect, useState } from 'react';
import {
  EPISODE_CHECK_INTERVAL_VALUES,
  UPDATE_CHECK_INTERVAL_VALUES,
  formatIntervalLabel,
  formatIntervalShort,
  normalizeNotificationSettings,
  type EpisodeCheckIntervalMinutes,
  type NotificationSettings,
  type UpdateCheckIntervalMinutes,
} from '@kurosync/sync-client';
import { FONT_MONO, commonStyles, oledTheme } from '../../../theme';
import { Card } from '../../../components/Card';
import { Button } from '../../../components/Button';
import { Badge } from '../../../components/Badge';
import { BellIcon, CheckIcon } from '../../../components/Icons';
import type { ProfileSyncSettings } from './settingsTypes';

interface NotificationsSettingsCardProps {
  settings: ProfileSyncSettings;
  saving: boolean;
  onSave: (patch: Partial<ProfileSyncSettings>) => Promise<void>;
}

export const NotificationsSettingsCard: React.FC<NotificationsSettingsCardProps> = ({
  settings,
  saving,
  onSave,
}) => {
  const [draft, setDraft] = useState<NotificationSettings>(() =>
    normalizeNotificationSettings(settings.notificationSettings)
  );
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setDraft(normalizeNotificationSettings(settings.notificationSettings));
  }, [settings.notificationSettings]);

  const savedNorm = normalizeNotificationSettings(settings.notificationSettings);
  const isDirty =
    draft.enabled !== savedNorm.enabled ||
    draft.episodesEnabled !== savedNorm.episodesEnabled ||
    draft.includeFavorites !== savedNorm.includeFavorites ||
    draft.episodeCheckIntervalMinutes !== savedNorm.episodeCheckIntervalMinutes ||
    draft.updatesEnabled !== savedNorm.updatesEnabled ||
    draft.updateCheckIntervalMinutes !== savedNorm.updateCheckIntervalMinutes;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedNotice(false);
    await onSave({ notificationSettings: normalizeNotificationSettings(draft) });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const renderSwitchRow = (
    title: string,
    description: string,
    checked: boolean,
    onToggle: () => void,
    disabled = false
  ) => (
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
        opacity: disabled ? 0.5 : 1,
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
          {title}
        </div>
        <div
          style={{
            fontFamily: FONT_MONO,
            fontSize: '10px',
            color: oledTheme.colors.textMuted,
            marginTop: '2px',
          }}
        >
          {description}
        </div>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={title}
        disabled={disabled}
        onClick={onToggle}
        style={{
          padding: '6px 12px',
          borderRadius: oledTheme.radius.sm,
          border: `1px solid ${
            checked ? oledTheme.colors.success : oledTheme.colors.borderStrong
          }`,
          backgroundColor: checked
            ? oledTheme.colors.successSoft
            : oledTheme.colors.surface,
          color: checked ? oledTheme.colors.success : oledTheme.colors.textSecondary,
          fontFamily: FONT_MONO,
          fontSize: '11px',
          fontWeight: 700,
          cursor: disabled ? 'not-allowed' : 'pointer',
          flexShrink: 0,
        }}
      >
        {checked ? 'ON' : 'OFF'}
      </button>
    </div>
  );

  const episodesDisabled = !draft.enabled || !draft.episodesEnabled;
  const updatesDisabled = !draft.enabled || !draft.updatesEnabled;

  return (
    <Card style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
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
          <BellIcon size={16} color={oledTheme.colors.info} aria-hidden="true" />
          <h3
            style={{
              margin: 0,
              fontFamily: FONT_MONO,
              fontSize: '14px',
              fontWeight: 800,
              color: oledTheme.colors.text,
            }}
          >
            NOTIFICHE &amp; CONTROLLI BACKGROUND
          </h3>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {isDirty && <Badge variant="warning">MODIFICATO</Badge>}
          {savedNotice && <Badge variant="success">SALVATO</Badge>}
        </div>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
        {/* General */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <span style={commonStyles.label}>GENERALE</span>
          {renderSwitchRow(
            'NOTIFICHE IN BACKGROUND',
            'ABILITA I CONTROLLI PERIODICI PER NUOVI EPISODI E AGGIORNAMENTI APP.',
            draft.enabled,
            () => setDraft((prev) => ({ ...prev, enabled: !prev.enabled }))
          )}
        </div>

        {/* New Episodes */}
        <div
          style={{
            borderTop: `1px solid ${oledTheme.colors.border}`,
            paddingTop: '16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          <span style={commonStyles.label}>NUOVI EPISODI</span>

          {renderSwitchRow(
            'AVVISI EPISODI IN USCITA',
            'INVIA UNA NOTIFICA QUANDO ESCE UN NUOVO EPISODIO DEGLI ANIME SEGUITI.',
            draft.episodesEnabled,
            () => setDraft((prev) => ({ ...prev, episodesEnabled: !prev.episodesEnabled })),
            !draft.enabled
          )}

          {renderSwitchRow(
            'INCLUDI ANIME NEI PREFERITI',
            'CONTROLLA ANCHE GLI ANIME IN CORSO SALVATI NEI PREFERITI.',
            draft.includeFavorites,
            () => setDraft((prev) => ({ ...prev, includeFavorites: !prev.includeFavorites })),
            episodesDisabled
          )}

          <div style={{ opacity: episodesDisabled ? 0.5 : 1 }}>
            <span style={commonStyles.label}>
              INTERVALLO CONTROLLO EPISODI ({formatIntervalLabel(draft.episodeCheckIntervalMinutes)})
            </span>
            <div
              role="group"
              aria-label="INTERVALLO CONTROLLO EPISODI"
              style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}
            >
              {EPISODE_CHECK_INTERVAL_VALUES.map((val: EpisodeCheckIntervalMinutes) => {
                const active = draft.episodeCheckIntervalMinutes === val;
                return (
                  <button
                    key={val}
                    type="button"
                    disabled={episodesDisabled}
                    aria-pressed={active}
                    onClick={() =>
                      setDraft((prev) => ({ ...prev, episodeCheckIntervalMinutes: val }))
                    }
                    style={{
                      padding: '6px 12px',
                      borderRadius: oledTheme.radius.sm,
                      border: `1px solid ${
                        active ? oledTheme.colors.primary : oledTheme.colors.borderStrong
                      }`,
                      backgroundColor: active
                        ? oledTheme.colors.primarySoft
                        : oledTheme.colors.surface,
                      color: active ? oledTheme.colors.text : oledTheme.colors.textSecondary,
                      fontFamily: FONT_MONO,
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: episodesDisabled ? 'not-allowed' : 'pointer',
                    }}
                  >
                    {formatIntervalShort(val)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* App Updates */}
        <div
          style={{
            borderTop: `1px solid ${oledTheme.colors.border}`,
            paddingTop: '16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          <span style={commonStyles.label}>AGGIORNAMENTI APP</span>

          {renderSwitchRow(
            'AVVISI NUOVE VERSIONI',
            'NOTIFICA QUANDO È DISPONIBILE UN NUOVO AGGIORNAMENTO OTA/APK.',
            draft.updatesEnabled,
            () => setDraft((prev) => ({ ...prev, updatesEnabled: !prev.updatesEnabled })),
            !draft.enabled
          )}

          <div style={{ opacity: updatesDisabled ? 0.5 : 1 }}>
            <span style={commonStyles.label}>
              INTERVALLO CONTROLLO AGGIORNAMENTI (
              {formatIntervalLabel(draft.updateCheckIntervalMinutes)})
            </span>
            <div
              role="group"
              aria-label="INTERVALLO CONTROLLO AGGIORNAMENTI"
              style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}
            >
              {UPDATE_CHECK_INTERVAL_VALUES.map((val: UpdateCheckIntervalMinutes) => {
                const active = draft.updateCheckIntervalMinutes === val;
                return (
                  <button
                    key={val}
                    type="button"
                    disabled={updatesDisabled}
                    aria-pressed={active}
                    onClick={() =>
                      setDraft((prev) => ({ ...prev, updateCheckIntervalMinutes: val }))
                    }
                    style={{
                      padding: '6px 12px',
                      borderRadius: oledTheme.radius.sm,
                      border: `1px solid ${
                        active ? oledTheme.colors.primary : oledTheme.colors.borderStrong
                      }`,
                      backgroundColor: active
                        ? oledTheme.colors.primarySoft
                        : oledTheme.colors.surface,
                      color: active ? oledTheme.colors.text : oledTheme.colors.textSecondary,
                      fontFamily: FONT_MONO,
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: updatesDisabled ? 'not-allowed' : 'pointer',
                    }}
                  >
                    {formatIntervalShort(val)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Device-local notice */}
        <div
          style={{
            padding: '10px 12px',
            backgroundColor: oledTheme.colors.infoSoft,
            border: `1px solid ${oledTheme.colors.info}`,
            borderRadius: oledTheme.radius.sm,
            fontFamily: FONT_MONO,
            fontSize: '11px',
            color: oledTheme.colors.textSecondary,
            lineHeight: 1.45,
          }}
        >
          NOTA: I PERMESSI DI SISTEMA ANDROID, LO STORICO DELLE NOTIFICHE GIÀ INVIATE (
          <code className="raw-token">NOTIFICATION_STATE</code>) E LO STATO DEL RISPARMIO BATTERIA
          RESTANO LOCALI SU OGNI DISPOSITIVO E NON VENGONO SINCRONIZZATI.
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            borderTop: `1px solid ${oledTheme.colors.border}`,
            paddingTop: '14px',
          }}
        >
          <Button
            type="submit"
            variant="primary"
            size="sm"
            loading={saving}
            icon={<CheckIcon size={14} aria-hidden="true" />}
          >
            SALVA NOTIFICHE
          </Button>
        </div>
      </form>
    </Card>
  );
};
