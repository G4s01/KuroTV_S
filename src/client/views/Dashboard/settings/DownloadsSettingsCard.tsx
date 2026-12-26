import React, { useEffect, useState } from 'react';
import { normalizeConfirmSingleEpisodeDownload } from '@kurosync/sync-client';
import { FONT_MONO, oledTheme } from '../../../theme';
import { Card } from '../../../components/Card';
import { Button } from '../../../components/Button';
import { Badge } from '../../../components/Badge';
import { CheckIcon, DownloadIcon } from '../../../components/Icons';
import type { ProfileSyncSettings } from './settingsTypes';

interface DownloadsSettingsCardProps {
  settings: ProfileSyncSettings;
  saving: boolean;
  onSave: (patch: Partial<ProfileSyncSettings>) => Promise<void>;
}

export const DownloadsSettingsCard: React.FC<DownloadsSettingsCardProps> = ({
  settings,
  saving,
  onSave,
}) => {
  const [confirmSingle, setConfirmSingle] = useState<boolean>(() =>
    normalizeConfirmSingleEpisodeDownload(settings.confirmSingleEpisodeDownload)
  );
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setConfirmSingle(normalizeConfirmSingleEpisodeDownload(settings.confirmSingleEpisodeDownload));
  }, [settings.confirmSingleEpisodeDownload]);

  const savedValue = normalizeConfirmSingleEpisodeDownload(settings.confirmSingleEpisodeDownload);
  const isDirty = confirmSingle !== savedValue;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedNotice(false);
    await onSave({ confirmSingleEpisodeDownload: confirmSingle });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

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
          <DownloadIcon size={16} color={oledTheme.colors.warning} aria-hidden="true" />
          <h3
            style={{
              margin: 0,
              fontFamily: FONT_MONO,
              fontSize: '14px',
              fontWeight: 800,
              color: oledTheme.colors.text,
            }}
          >
            DOWNLOAD EPISODI
          </h3>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {isDirty && <Badge variant="warning">MODIFICATO</Badge>}
          {savedNotice && <Badge variant="success">SALVATO</Badge>}
        </div>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            padding: '12px 14px',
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
              CONFERMA DOWNLOAD SINGOLO EPISODIO
            </div>
            <div
              style={{
                fontFamily: FONT_MONO,
                fontSize: '10px',
                color: oledTheme.colors.textMuted,
                marginTop: '2px',
              }}
            >
              CHIEDI CONFERMA PRIMA DI AVVIARE IL DOWNLOAD DI UN SINGOLO EPISODIO.
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={confirmSingle}
            aria-label="CONFERMA DOWNLOAD SINGOLO EPISODIO"
            onClick={() => setConfirmSingle((prev) => !prev)}
            style={{
              padding: '6px 12px',
              borderRadius: oledTheme.radius.sm,
              border: `1px solid ${
                confirmSingle ? oledTheme.colors.success : oledTheme.colors.borderStrong
              }`,
              backgroundColor: confirmSingle
                ? oledTheme.colors.successSoft
                : oledTheme.colors.surface,
              color: confirmSingle ? oledTheme.colors.success : oledTheme.colors.textSecondary,
              fontFamily: FONT_MONO,
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            {confirmSingle ? 'ON' : 'OFF'}
          </button>
        </div>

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
          NOTA: IL PERCORSO CARTELLA SAF (<code className="raw-token">customDirectoryUri</code>) E
          L&apos;OPZIONE SOLO WI-FI (<code className="raw-token">wifiOnly</code>) RESTANO
          CONFIGURAZIONI LOCALI DI CIASCUN DISPOSITIVO.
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
            SALVA DOWNLOAD
          </Button>
        </div>
      </form>
    </Card>
  );
};
