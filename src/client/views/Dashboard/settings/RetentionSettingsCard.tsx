import React, { useState, useEffect } from 'react';
import { oledTheme, FONT_MONO, commonStyles } from '../../../theme';
import { Card } from '../../../components/Card';
import { Button } from '../../../components/Button';
import { Badge } from '../../../components/Badge';
import { ClockIcon, CheckIcon } from '../../../components/Icons';
import {
  HISTORY_RETENTION_OPTIONS,
  SEARCH_RETENTION_OPTIONS,
  type HistoryRetentionDays,
  type ProfileSyncSettings,
} from './settingsTypes';

interface RetentionSettingsCardProps {
  settings: ProfileSyncSettings;
  saving: boolean;
  onSave: (patch: Partial<ProfileSyncSettings>) => Promise<void>;
}

export const RetentionSettingsCard: React.FC<RetentionSettingsCardProps> = ({
  settings,
  saving,
  onSave,
}) => {
  const [historyRetentionDays, setHistoryRetentionDays] = useState<HistoryRetentionDays>(
    settings.historyRetentionDays
  );
  const [searchHistoryRetentionDays, setSearchHistoryRetentionDays] =
    useState<HistoryRetentionDays>(settings.searchHistoryRetentionDays);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setHistoryRetentionDays(settings.historyRetentionDays);
    setSearchHistoryRetentionDays(settings.searchHistoryRetentionDays);
  }, [settings]);

  const isDirty =
    historyRetentionDays !== settings.historyRetentionDays ||
    searchHistoryRetentionDays !== settings.searchHistoryRetentionDays;

  const activeHistoryOption = HISTORY_RETENTION_OPTIONS.find((o) => o.value === historyRetentionDays);
  const activeSearchOption = SEARCH_RETENTION_OPTIONS.find(
    (o) => o.value === searchHistoryRetentionDays
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedNotice(false);
    await onSave({
      historyRetentionDays,
      searchHistoryRetentionDays,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <Card style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <ClockIcon size={16} color={oledTheme.colors.warning} aria-hidden="true" />
          <h3 style={{ margin: 0, fontFamily: FONT_MONO, fontSize: '14px', fontWeight: 800, color: oledTheme.colors.text }}>
            PRIVACY &amp; RETENTION CRONOLOGIA
          </h3>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {isDirty && <Badge variant="warning">MODIFICATO</Badge>}
          {savedNotice && <Badge variant="success">SALVATO</Badge>}
        </div>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
        <div>
          <span style={commonStyles.label}>CONSERVAZIONE CRONOLOGIA VISIONE</span>
          <div role="group" aria-label="CONSERVAZIONE CRONOLOGIA VISIONE" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {HISTORY_RETENTION_OPTIONS.map((opt) => {
              const active = opt.value === historyRetentionDays;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setHistoryRetentionDays(opt.value)}
                  style={{
                    padding: '6px 12px',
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
          {activeHistoryOption && (
            <p style={{ margin: '6px 0 0 0', fontFamily: FONT_MONO, fontSize: '11px', color: oledTheme.colors.textMuted }}>
              {activeHistoryOption.description}
            </p>
          )}
        </div>

        <div style={{ borderTop: `1px solid ${oledTheme.colors.border}`, paddingTop: '14px' }}>
          <span style={commonStyles.label}>CONSERVAZIONE CRONOLOGIA RICERCHE</span>
          <div role="group" aria-label="CONSERVAZIONE CRONOLOGIA RICERCHE" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {SEARCH_RETENTION_OPTIONS.map((opt) => {
              const active = opt.value === searchHistoryRetentionDays;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSearchHistoryRetentionDays(opt.value)}
                  style={{
                    padding: '6px 12px',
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
          {activeSearchOption && (
            <p style={{ margin: '6px 0 0 0', fontFamily: FONT_MONO, fontSize: '11px', color: oledTheme.colors.textMuted }}>
              {activeSearchOption.description}
            </p>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', borderTop: `1px solid ${oledTheme.colors.border}`, paddingTop: '14px' }}>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            loading={saving}
            icon={<CheckIcon size={14} aria-hidden="true" />}
          >
            SALVA RETENTION
          </Button>
        </div>
      </form>
    </Card>
  );
};
