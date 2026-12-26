import React, { useState, useEffect, useCallback } from 'react';
import { resolveThemeColors } from '@kurosync/sync-client';
import { oledTheme, FONT_MONO, commonStyles, getAccentPreset, useTheme } from '../../theme';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Badge, type BadgeVariant } from '../../components/Badge';
import {
  ActivityIcon,
  ArrowLeftIcon,
  BellIcon,
  ChevronRightIcon,
  ClockIcon,
  DownloadIcon,
  LinkIcon,
  PaletteIcon,
  PlayIcon,
  RefreshIcon,
  ShieldIcon,
  SlidersIcon,
} from '../../components/Icons';
import { api, type ProfileRecord } from '../../api';
import {
  getDashboardTabPath,
  isPlainLeftClick,
  type SettingsSection,
} from '../../router';
import {
  DEFAULT_PROFILE_SYNC_SETTINGS,
  parseSharedSettings,
  type HistoryRetentionDays,
  type ProfileSyncSettings,
} from './settings/settingsTypes';
import { AppearanceSettingsCard } from './settings/AppearanceSettingsCard';
import { ThemeSyncSettingsCard } from './settings/ThemeSyncSettingsCard';
import { PlayerSettingsCard } from './settings/PlayerSettingsCard';
import { NotificationsSettingsCard } from './settings/NotificationsSettingsCard';
import { DownloadsSettingsCard } from './settings/DownloadsSettingsCard';
import { SourceSettingsCard } from './settings/SourceSettingsCard';
import { RetentionSettingsCard } from './settings/RetentionSettingsCard';
import { AdminMaintenanceCard } from './settings/AdminMaintenanceCard';
import { SecurityPanel } from './settings/SecurityPanel';
import {
  formatNotificationSettingsSummary,
  formatThemeSettingsSummary,
} from './settings/themeStudio/themeStudioHelpers';

interface SettingsViewProps {
  profiles: ProfileRecord[];
  activeProfileId: string | null;
  onSelectProfile: (profileId: string) => void;
  activeSection?: SettingsSection;
  onSelectSection?: (section: SettingsSection) => void;
}

interface HubItemConfig {
  id: Exclude<SettingsSection, 'hub'>;
  title: string;
  subtitle: string;
  summary: string;
  summaryVariant?: BadgeVariant;
  accentSwatchHex?: string;
  icon: React.ReactNode;
  iconBg: string;
  iconBorder: string;
}

interface HubGroupConfig {
  id: string;
  title: string;
  scopeBadge?: { label: string; variant: BadgeVariant };
  items: HubItemConfig[];
}

function formatRetentionShort(days: HistoryRetentionDays): string {
  if (days === -1) return 'OFF';
  if (days === 0) return 'ON';
  return `${days}GG`;
}

const SECTION_META: Record<
  Exclude<SettingsSection, 'hub'>,
  { title: string; subtitle: string; scope: 'browser' | 'profile' | 'global' }
> = {
  appearance: {
    title: 'ASPETTO',
    subtitle: 'TEMA CONSOLE E COLORE ACCENTO INTERFACCIA.',
    scope: 'browser',
  },
  themes: {
    title: 'TEMI & PALETTE',
    subtitle: 'TEMI CORE, 12 PRESET CURATI E STUDIO CUSTOM JSON SINCRONIZZATI PER PROFILO.',
    scope: 'profile',
  },
  player: {
    title: 'PLAYER & ANISKIP',
    subtitle: 'PREFERENZE RIPRODUZIONE VIDEO, SERVER E ANISKIP SINCRONIZZATE PER PROFILO.',
    scope: 'profile',
  },
  notifications: {
    title: 'NOTIFICHE',
    subtitle: 'NOTIFICHE NUOVI EPISODI, AGGIORNAMENTI APP E INTERVALLI SINCRONIZZATI PER PROFILO.',
    scope: 'profile',
  },
  downloads: {
    title: 'DOWNLOAD',
    subtitle: 'CONFERMA DOWNLOAD SINGOLO EPISODIO SINCRONIZZATA PER PROFILO.',
    scope: 'profile',
  },
  source: {
    title: 'SORGENTE ANIMEWORLD',
    subtitle: 'CONFIGURAZIONE TLD RAPIDO E DOMINIO MIRROR SINCRONIZZATA PER PROFILO.',
    scope: 'profile',
  },
  retention: {
    title: 'PRIVACY & RETENTION',
    subtitle: 'CONSERVAZIONE CRONOLOGIA VISIONE E RICERCHE SINCRONIZZATA PER PROFILO.',
    scope: 'profile',
  },
  database: {
    title: 'DATABASE & MANUTENZIONE',
    subtitle: 'DIAGNOSTICA D1/SQLITE E PULIZIA RECORD SCADUTI.',
    scope: 'global',
  },
  security: {
    title: 'SICUREZZA & ACCESSO',
    subtitle: 'GESTIONE MASTER PASSWORD E RECOVERY KEY DI EMERGENZA.',
    scope: 'global',
  },
};

export const SettingsView: React.FC<SettingsViewProps> = ({
  profiles,
  activeProfileId,
  onSelectProfile,
  activeSection,
  onSelectSection,
}) => {
  const [internalSection, setInternalSection] = useState<SettingsSection>('hub');
  const section = activeSection ?? internalSection;

  const [hoveredItem, setHoveredItem] = useState<string | null>(null);
  const [backHovered, setBackHovered] = useState(false);

  const { theme, isDark, accent, profileThemeSync, applyProfileThemeOverride } = useTheme();
  const profileThemeSyncRef = React.useRef(profileThemeSync);
  profileThemeSyncRef.current = profileThemeSync;
  const activePreset = getAccentPreset(accent);
  const accentSwatchHex = isDark ? activePreset.darkHex : activePreset.lightHex;
  const themeFormalLabel = theme === 'dark' ? 'SCURO' : 'CHIARO';

  const targetProfileId = activeProfileId || profiles[0]?.id || null;
  const activeProfile = profiles.find((p) => p.id === targetProfileId);

  const [settings, setSettings] = useState<ProfileSyncSettings>(DEFAULT_PROFILE_SYNC_SETTINGS);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSelectSection = (nextSection: SettingsSection) => {
    if (onSelectSection) {
      onSelectSection(nextSection);
    } else {
      setInternalSection(nextSection);
    }
  };

  const loadSettings = useCallback(async () => {
    if (!targetProfileId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.pullLibrary(0, targetProfileId);
      const parsed = parseSharedSettings(res.deltas.sharedSettings);
      setSettings(parsed);
      if (profileThemeSyncRef.current && res.deltas.sharedSettings?.themeSettings) {
        applyProfileThemeOverride(
          resolveThemeColors(parsed.themeSettings),
          parsed.themeSettings.mode,
          true
        );
      }
    } catch (err: any) {
      setError(
        err?.message
          ? String(err.message).toUpperCase()
          : 'IMPOSSIBILE CARICARE LE IMPOSTAZIONI PROFILO.'
      );
    } finally {
      setLoading(false);
    }
  }, [targetProfileId, applyProfileThemeOverride]);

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

  const renderProfileSelector = () => (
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
  );

  const errorBanner = error ? (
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
  ) : null;

  if (section !== 'hub') {
    const meta = SECTION_META[section];
    const hubHref = getDashboardTabPath('settings', undefined, 'hub');
    const isProfileScoped = meta.scope === 'profile';

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <a
              href={hubHref}
              aria-label="TORNA ALLA HUB IMPOSTAZIONI"
              onClick={(e) => {
                if (isPlainLeftClick(e)) {
                  e.preventDefault();
                  handleSelectSection('hub');
                }
              }}
              onMouseEnter={() => setBackHovered(true)}
              onMouseLeave={() => setBackHovered(false)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 12px',
                borderRadius: oledTheme.radius.sm,
                border: `1px solid ${oledTheme.colors.borderStrong}`,
                backgroundColor: backHovered
                  ? oledTheme.colors.surfaceHover
                  : oledTheme.colors.surface,
                color: oledTheme.colors.text,
                fontFamily: FONT_MONO,
                fontSize: '11px',
                fontWeight: 700,
                textDecoration: 'none',
                cursor: 'pointer',
              }}
            >
              <ArrowLeftIcon size={14} aria-hidden="true" />
              <span>IMPOSTAZIONI</span>
            </a>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h2
                  style={{
                    margin: 0,
                    fontFamily: FONT_MONO,
                    fontSize: '16px',
                    fontWeight: 800,
                    color: oledTheme.colors.text,
                  }}
                >
                  {meta.title}
                </h2>
                {meta.scope === 'browser' && (
                  <Badge variant="default">SOLO QUESTO BROWSER</Badge>
                )}
                {meta.scope === 'profile' && activeProfile && (
                  <Badge variant="accent">PROFILO: {activeProfile.name.toUpperCase()}</Badge>
                )}
                {meta.scope === 'global' && <Badge variant="info">ISTANZA GLOBALE</Badge>}
              </div>
              <p
                style={{
                  margin: '2px 0 0 0',
                  fontFamily: FONT_MONO,
                  fontSize: '11px',
                  color: oledTheme.colors.textMuted,
                }}
              >
                {meta.subtitle}
              </p>
            </div>
          </div>

          {isProfileScoped && renderProfileSelector()}
        </div>

        {isProfileScoped && errorBanner}

        {section === 'appearance' && <AppearanceSettingsCard />}
        {section === 'themes' && (
          <ThemeSyncSettingsCard settings={settings} saving={saving} onSave={handleSavePatch} />
        )}
        {section === 'player' && (
          <PlayerSettingsCard settings={settings} saving={saving} onSave={handleSavePatch} />
        )}
        {section === 'notifications' && (
          <NotificationsSettingsCard settings={settings} saving={saving} onSave={handleSavePatch} />
        )}
        {section === 'downloads' && (
          <DownloadsSettingsCard settings={settings} saving={saving} onSave={handleSavePatch} />
        )}
        {section === 'source' && (
          <SourceSettingsCard settings={settings} saving={saving} onSave={handleSavePatch} />
        )}
        {section === 'retention' && (
          <RetentionSettingsCard settings={settings} saving={saving} onSave={handleSavePatch} />
        )}
        {section === 'database' && <AdminMaintenanceCard />}
        {section === 'security' && <SecurityPanel />}
      </div>
    );
  }

  const groups: HubGroupConfig[] = [
    {
      id: 'console',
      title: 'CONSOLE WEB',
      scopeBadge: { label: 'SOLO QUESTO BROWSER', variant: 'default' },
      items: [
        {
          id: 'appearance',
          title: 'ASPETTO',
          subtitle: 'TEMA SCURO O CHIARO E COLORE ACCENTO INTERFACCIA',
          summary: `${themeFormalLabel} · ${activePreset.label}`,
          summaryVariant: 'accent',
          accentSwatchHex,
          icon: <PaletteIcon size={17} color={oledTheme.colors.primary} aria-hidden="true" />,
          iconBg: oledTheme.colors.primarySoft,
          iconBorder: oledTheme.colors.primary,
        },
      ],
    },
    {
      id: 'profile',
      title: 'PREFERENZE SINCRONIZZATE',
      scopeBadge: activeProfile
        ? { label: `PROFILO: ${activeProfile.name.toUpperCase()}`, variant: 'accent' }
        : undefined,
      items: [
        {
          id: 'themes',
          title: 'TEMI & PALETTE',
          subtitle: 'TEMI CORE, 12 PRESET CURATI E STUDIO CUSTOM JSON DUAL-MODE',
          summary: formatThemeSettingsSummary(settings.themeSettings),
          summaryVariant: 'accent',
          accentSwatchHex: resolveThemeColors(settings.themeSettings).primary,
          icon: <PaletteIcon size={17} color={oledTheme.colors.primary} aria-hidden="true" />,
          iconBg: oledTheme.colors.primarySoft,
          iconBorder: oledTheme.colors.primary,
        },
        {
          id: 'player',
          title: 'PLAYER & ANISKIP',
          subtitle: 'AUTOPLAY, QUALITÀ STREAM, SERVER, TAP DELAY E SKIP SIGLE',
          summary: `${settings.preferredQuality.toUpperCase()} · ${
            settings.autoplayNext ? 'AUTOPLAY ON' : 'AUTOPLAY OFF'
          }`,
          summaryVariant: 'default',
          icon: <PlayIcon size={17} color={oledTheme.colors.primary} aria-hidden="true" />,
          iconBg: oledTheme.colors.primarySoft,
          iconBorder: oledTheme.colors.primary,
        },
        {
          id: 'notifications',
          title: 'NOTIFICHE',
          subtitle: 'AVVISI NUOVI EPISODI, AGGIORNAMENTI APP E INTERVALLI BACKGROUND',
          summary: formatNotificationSettingsSummary(settings.notificationSettings),
          summaryVariant: settings.notificationSettings.enabled ? 'info' : 'default',
          icon: <BellIcon size={17} color={oledTheme.colors.info} aria-hidden="true" />,
          iconBg: oledTheme.colors.infoSoft,
          iconBorder: oledTheme.colors.info,
        },
        {
          id: 'downloads',
          title: 'DOWNLOAD',
          subtitle: 'MODALE CONFERMA PRIMA DEL DOWNLOAD DI UN SINGOLO EPISODIO',
          summary: settings.confirmSingleEpisodeDownload ? 'CONFERMA ON' : 'CONFERMA OFF',
          summaryVariant: settings.confirmSingleEpisodeDownload ? 'success' : 'default',
          icon: <DownloadIcon size={17} color={oledTheme.colors.warning} aria-hidden="true" />,
          iconBg: oledTheme.colors.warningSoft,
          iconBorder: oledTheme.colors.warning,
        },
        {
          id: 'source',
          title: 'SORGENTE ANIMEWORLD',
          subtitle: 'ESTENSIONE DOMINIO RAPIDA (TLD) O MIRROR PERSONALIZZATO',
          summary: settings.customDomain
            ? 'DOMINIO CUSTOM'
            : `TLD .${settings.tld.toUpperCase()}`,
          summaryVariant: settings.customDomain ? 'info' : 'success',
          icon: <LinkIcon size={17} color={oledTheme.colors.info} aria-hidden="true" />,
          iconBg: oledTheme.colors.infoSoft,
          iconBorder: oledTheme.colors.info,
        },
        {
          id: 'retention',
          title: 'PRIVACY & RETENTION',
          subtitle: 'CONSERVAZIONE CRONOLOGIA VISIONE E CRONOLOGIA RICERCHE',
          summary: `VISIONE ${formatRetentionShort(
            settings.historyRetentionDays
          )} · RICERCHE ${formatRetentionShort(settings.searchHistoryRetentionDays)}`,
          summaryVariant: 'warning',
          icon: <ClockIcon size={17} color={oledTheme.colors.warning} aria-hidden="true" />,
          iconBg: oledTheme.colors.warningSoft,
          iconBorder: oledTheme.colors.warning,
        },
      ],
    },
    {
      id: 'system',
      title: 'ISTANZA & SICUREZZA',
      scopeBadge: { label: 'ISTANZA GLOBALE', variant: 'info' },
      items: [
        {
          id: 'database',
          title: 'DATABASE & MANUTENZIONE',
          subtitle: 'STATISTICHE D1/SQLITE E PULIZIA TOMBSTONES / CODICI PAIRING',
          summary: 'DIAGNOSTICA',
          summaryVariant: 'success',
          icon: <ActivityIcon size={17} color={oledTheme.colors.success} aria-hidden="true" />,
          iconBg: oledTheme.colors.successSoft,
          iconBorder: oledTheme.colors.success,
        },
        {
          id: 'security',
          title: 'SICUREZZA & ACCESSO',
          subtitle: 'MASTER PASSWORD, SESSIONI WEB E RECOVERY KEY DI EMERGENZA',
          summary: 'SICUREZZA',
          summaryVariant: 'danger',
          icon: <ShieldIcon size={17} color={oledTheme.colors.error} aria-hidden="true" />,
          iconBg: oledTheme.colors.errorSoft,
          iconBorder: oledTheme.colors.error,
        },
      ],
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Hub Header */}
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
              IMPOSTAZIONI
            </h2>
            <p
              style={{
                margin: '2px 0 0 0',
                fontFamily: FONT_MONO,
                fontSize: '11px',
                color: oledTheme.colors.textMuted,
              }}
            >
              HUB IMPOSTAZIONI CONSOLE, PREFERENZE PROFILO SINCRONIZZATE E SICUREZZA ISTANZA.
            </p>
          </div>
        </div>

        {renderProfileSelector()}
      </div>

      {errorBanner}

      {/* Categorized Mobile-Style Hub Groups */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {groups.map((group) => (
          <section key={group.id} aria-labelledby={`settings-group-${group.id}`}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '8px',
                marginBottom: '8px',
                padding: '0 2px',
              }}
            >
              <h3
                id={`settings-group-${group.id}`}
                style={{
                  margin: 0,
                  fontFamily: FONT_MONO,
                  fontSize: '11px',
                  fontWeight: 800,
                  letterSpacing: '0.08em',
                  color: oledTheme.colors.textMuted,
                }}
              >
                {group.title}
              </h3>
              {group.scopeBadge && (
                <Badge variant={group.scopeBadge.variant}>{group.scopeBadge.label}</Badge>
              )}
            </div>

            <Card style={{ padding: 0, overflow: 'hidden' }}>
              {group.items.map((item, idx) => {
                const href = getDashboardTabPath('settings', undefined, item.id);
                const isHovered = hoveredItem === item.id;
                return (
                  <a
                    key={item.id}
                    href={href}
                    onClick={(e) => {
                      if (isPlainLeftClick(e)) {
                        e.preventDefault();
                        handleSelectSection(item.id);
                      }
                    }}
                    onMouseEnter={() => setHoveredItem(item.id)}
                    onMouseLeave={() => setHoveredItem(null)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '14px',
                      padding: '14px 16px',
                      textDecoration: 'none',
                      backgroundColor: isHovered ? oledTheme.colors.surfaceHover : 'transparent',
                      borderTop: idx > 0 ? `1px solid ${oledTheme.colors.border}` : 'none',
                      cursor: 'pointer',
                      transition: 'background-color 0.15s ease',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
                      <span
                        aria-hidden="true"
                        style={{
                          width: '38px',
                          height: '38px',
                          borderRadius: oledTheme.radius.sm,
                          backgroundColor: item.iconBg,
                          border: `1px solid ${item.iconBorder}`,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {item.icon}
                      </span>

                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontFamily: FONT_MONO,
                            fontSize: '13px',
                            fontWeight: 800,
                            color: oledTheme.colors.text,
                            letterSpacing: '0.04em',
                          }}
                        >
                          {item.title}
                        </div>
                        <div
                          style={{
                            fontFamily: FONT_MONO,
                            fontSize: '11px',
                            color: oledTheme.colors.textMuted,
                            marginTop: '2px',
                          }}
                        >
                          {item.subtitle}
                        </div>
                      </div>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        flexShrink: 0,
                      }}
                    >
                      <Badge variant={item.summaryVariant || 'default'}>
                        {item.accentSwatchHex && (
                          <span
                            aria-hidden="true"
                            style={{
                              display: 'inline-block',
                              width: '8px',
                              height: '8px',
                              borderRadius: '50%',
                              backgroundColor: item.accentSwatchHex,
                              marginRight: '6px',
                            }}
                          />
                        )}
                        {item.summary}
                      </Badge>
                      <ChevronRightIcon
                        size={16}
                        color={oledTheme.colors.textMuted}
                        aria-hidden="true"
                      />
                    </div>
                  </a>
                );
              })}
            </Card>
          </section>
        ))}
      </div>
    </div>
  );
};
