import React, { useState, useEffect, useCallback } from 'react';
import { oledTheme, FONT_MONO, commonStyles } from '../../theme';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Badge } from '../../components/Badge';
import { ThemeToggle } from '../../components/ThemeToggle';
import { RefreshIcon, SlidersIcon } from '../../components/Icons';
import { api, type ProfileRecord } from '../../api';
import {
  DEFAULT_PROFILE_SYNC_SETTINGS,
  parseSharedSettings,
  type ProfileSyncSettings,
} from './settings/settingsTypes';
import { PlayerSettingsCard } from './settings/PlayerSettingsCard';
import { SourceSettingsCard } from './settings/SourceSettingsCard';
import { RetentionSettingsCard } from './settings/RetentionSettingsCard';
import { AdminMaintenanceCard } from './settings/AdminMaintenanceCard';
import { SecurityPanel } from './settings/SecurityPanel';

interface SettingsViewProps {
  profiles: ProfileRecord[];
  activeProfileId: string | null;
  onSelectProfile: (profileId: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  profiles,
  activeProfileId,
  onSelectProfile,
}) => {
  const targetProfileId = activeProfileId || profiles[0]?.id || null;
  const activeProfile = profiles.find((p) => p.id === targetProfileId);

  const [settings, setSettings] = useState<ProfileSyncSettings>(DEFAULT_PROFILE_SYNC_SETTINGS);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    if (!targetProfileId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.pullLibrary(0, targetProfileId);
      setSettings(parseSharedSettings(res.deltas.sharedSettings));
    } catch (err: any) {
      setError(
        err?.message ? String(err.message).toUpperCase() : 'IMPOSSIBILE CARICARE LE IMPOSTAZIONI PROFILO.'
      );
    } finally {
      setLoading(false);
    }
  }, [targetProfileId]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSavePatch = async (patch: Partial<ProfileSyncSettings>) => {
    if (!targetProfileId) return;
    setSaving(true);
    setError(null);
    try {
      await api.pushDelta({
        profileId: targetProfileId,
        sharedSettings: patch,
      });
      setSettings((prev) => parseSharedSettings({ ...prev, ...patch }));
    } catch (err: any) {
      setError(
        err?.message ? String(err.message).toUpperCase() : 'IMPOSSIBILE SALVARE LE IMPOSTAZIONI.'
      );
      throw err;
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header & Target Profile Selector */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          borderBottom: `1px solid ${oledTheme.colors.border}`,
          paddingBottom: '14px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <SlidersIcon size={18} color={oledTheme.colors.warning} aria-hidden="true" />
          <div>
            <h2
              style={{
                margin: 0,
                fontFamily: FONT_MONO,
                fontSize: '16px',
                fontWeight: 800,
                color: oledTheme.colors.text,
              }}
            >
              IMPOSTAZIONI SINCRONIZZATE &amp; SICUREZZA
            </h2>
            <p
              style={{
                margin: '2px 0 0 0',
                fontFamily: FONT_MONO,
                fontSize: '11px',
                color: oledTheme.colors.textMuted,
              }}
            >
              LE PREFERENZE PLAYER, SORGENTE E RETENTION SONO ISOLATE PER PROFILO E SINCRONIZZATE CON MOBILE/TV.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {profiles.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <label
                htmlFor="settings-profile-select"
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: '11px',
                  fontWeight: 700,
                  color: oledTheme.colors.textMuted,
                }}
              >
                PROFILO:
              </label>
              <select
                id="settings-profile-select"
                value={targetProfileId || ''}
                onChange={(e) => onSelectProfile(e.target.value)}
                style={{
                  ...commonStyles.input,
                  width: 'auto',
                  padding: '6px 10px',
                  fontSize: '12px',
                  fontWeight: 700,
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
            </div>
          )}

          <Button
            variant="secondary"
            size="sm"
            onClick={loadSettings}
            loading={loading}
            icon={<RefreshIcon size={14} color={oledTheme.colors.success} aria-hidden="true" />}
          >
            AGGIORNA
          </Button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            padding: '12px 14px',
            backgroundColor: oledTheme.colors.errorSoft,
            border: `1px solid ${oledTheme.colors.error}`,
            borderRadius: oledTheme.radius.sm,
            color: oledTheme.colors.error,
            fontFamily: FONT_MONO,
            fontSize: '12px',
          }}
        >
          {error}
        </div>
      )}

      {/* Local Web Console Theme Selector */}
      <Card style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <h3 style={{ margin: 0, fontFamily: FONT_MONO, fontSize: '14px', fontWeight: 800, color: oledTheme.colors.text }}>
              ASPETTO WEB CONSOLE
            </h3>
            <Badge variant="default">SOLO QUESTO BROWSER</Badge>
          </div>
          <p style={{ margin: 0, fontFamily: FONT_MONO, fontSize: '11px', color: oledTheme.colors.textMuted }}>
            SCEGLI TRA TEMA SCURO OLED (PREDEFINITO) E TEMA CHIARO AD ALTO CONTRASTO.
          </p>
        </div>
        <ThemeToggle variant="segmented" />
      </Card>

      {/* Active Profile Sync Banner */}
      {activeProfile && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <Badge variant="accent">
            PREFERENZE SINCRONIZZATE PROFILO: {activeProfile.name.toUpperCase()}
          </Badge>
          {settings.customDomain ? (
            <Badge variant="info">DOMINIO CUSTOM ATTIVO</Badge>
          ) : (
            <Badge variant="success">TLD: .{settings.tld.toUpperCase()}</Badge>
          )}
        </div>
      )}

      {/* Profile Synced Settings Cards */}
      <PlayerSettingsCard settings={settings} saving={saving} onSave={handleSavePatch} />
      <SourceSettingsCard settings={settings} saving={saving} onSave={handleSavePatch} />
      <RetentionSettingsCard settings={settings} saving={saving} onSave={handleSavePatch} />

      {/* Instance D1 Diagnostics & Maintenance */}
      <AdminMaintenanceCard />

      {/* Instance Security */}
      <SecurityPanel />
    </div>
  );
};
