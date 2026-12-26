import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  getCustomThemePresetById,
  getUserCustomThemeById,
  normalizeThemeSettings,
  resolveThemeColors,
  type ThemeSettings,
} from '@kurosync/sync-client';
import { oledTheme, FONT_MONO, commonStyles, getContrastTextColor, useTheme } from './theme';
import { Navbar } from './components/Navbar';
import { SetupWizard } from './views/SetupWizard';
import { MasterLogin } from './views/MasterLogin';
import { TvPairView } from './views/TvPairView';
import { ClientConnectView } from './views/ClientConnectView';
import { LibraryView } from './views/Dashboard/LibraryView';
import { ProfilesView } from './views/Dashboard/ProfilesView';
import { DevicesView } from './views/Dashboard/DevicesView';
import { SettingsView } from './views/Dashboard/SettingsView';
import { BackupView } from './views/Dashboard/BackupView';
import { MalView, type MalViewStatusMessage } from './views/Dashboard/MalView';
import { Modal } from './components/Modal';
import { MobilePairModal } from './components/MobilePairModal';
import { Button } from './components/Button';
import { completeMalOAuthFromSearch } from './malOAuth';
import {
  FilmIcon,
  UserIcon,
  TvIcon,
  MalIcon,
  SlidersIcon,
  DownloadIcon,
  CheckIcon,
} from './components/Icons';
import {
  DEFAULT_APP_TITLE,
  getDashboardTabPath,
  getRouteTitle,
  isMalCallbackPathname,
  isPlainLeftClick,
  parseAppRoute,
  type DashboardTab,
  type SettingsSection,
} from './router';
import {
  api,
  type HealthResponse,
  type MalAccountSummary,
  type ProfileRecord,
} from './api';

const AVATAR_COLORS = [
  '#E50914',
  '#3B82F6',
  '#10B981',
  '#F59E0B',
  '#8B5CF6',
  '#EC4899',
  '#14B8A6',
  '#64748B',
];

export type { DashboardTab };

function readBrowserLocation(): { pathname: string; search: string } {
  if (typeof window === 'undefined') {
    return { pathname: '/', search: '' };
  }
  return {
    pathname: window.location.pathname || '/',
    search: window.location.search || '',
  };
}

export const App: React.FC = () => {
  const { applyProfileThemeOverride, clearProfileThemeOverride } = useTheme();
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loadingHealth, setLoadingHealth] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(!!api.getToken());
  const [profiles, setProfiles] = useState<ProfileRecord[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(api.getActiveProfileId());
  const [activeThemeSettings, setActiveThemeSettings] = useState<ThemeSettings | null>(null);
  const [locationState, setLocationState] = useState<{ pathname: string; search: string }>(
    readBrowserLocation
  );
  const [isMobilePairModalOpen, setIsMobilePairModalOpen] = useState(false);
  const [isTvPairModalOpen, setIsTvPairModalOpen] = useState(false);
  const [devicesRefreshTick, setDevicesRefreshTick] = useState(0);
  const [isCreateProfileModalOpen, setIsCreateProfileModalOpen] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');
  const [newProfileColor, setNewProfileColor] = useState('#E50914');
  const [creatingProfile, setCreatingProfile] = useState(false);
  const [createProfileError, setCreateProfileError] = useState<string | null>(null);
  const [malAccounts, setMalAccounts] = useState<MalAccountSummary[]>([]);
  const [malPreselectProfileId, setMalPreselectProfileId] = useState<string | null>(null);
  const [devicesPreselectProfileId, setDevicesPreselectProfileId] = useState<string | null>(null);
  const [malStatusBanner, setMalStatusBanner] = useState<MalViewStatusMessage | null>(null);
  const [malRefreshTick, setMalRefreshTick] = useState(0);
  const [pendingMalCallbackSearch, setPendingMalCallbackSearch] = useState<string | null>(() => {
    const initialLoc = readBrowserLocation();
    const initialRoute = parseAppRoute(initialLoc.pathname, initialLoc.search);
    return initialRoute.kind === 'mal-callback' ? initialRoute.search : null;
  });
  const isMountedRef = useRef(true);

  const route = parseAppRoute(locationState.pathname, locationState.search);
  const activeTab: DashboardTab =
    route.kind === 'dashboard'
      ? route.tab
      : route.kind === 'mal-callback'
      ? 'mal'
      : 'library';
  const activeLibraryTab =
    route.kind === 'dashboard' ? route.libraryTab : 'continue_watching';
  const activeSettingsSection: SettingsSection =
    route.kind === 'dashboard' ? route.settingsSection ?? 'hub' : 'hub';
  const pairCodeParam = route.kind === 'pair' ? route.code : '';

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const updateRouteFromLocation = useCallback(() => {
    if (typeof window === 'undefined') return;
    const nextLoc = readBrowserLocation();
    setLocationState(nextLoc);
    const parsed = parseAppRoute(nextLoc.pathname, nextLoc.search);
    if (parsed.kind === 'mal-callback') {
      setPendingMalCallbackSearch(parsed.search);
    }
  }, []);

  useEffect(() => {
    updateRouteFromLocation();
    window.addEventListener('popstate', updateRouteFromLocation);
    return () => window.removeEventListener('popstate', updateRouteFromLocation);
  }, [updateRouteFromLocation]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (route.kind === 'dashboard' && locationState.pathname !== route.canonicalPath) {
      const nextUrl = `${route.canonicalPath}${locationState.search}`;
      window.history.replaceState({}, '', nextUrl);
      setLocationState({ pathname: route.canonicalPath, search: locationState.search });
    }
  }, [route, locationState.pathname, locationState.search]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (loadingHealth) {
      document.title = DEFAULT_APP_TITLE;
      return;
    }
    if (health && !health.initialized) {
      document.title = 'SETUP — KUROSYNC';
      return;
    }
    if (!isAuthenticated) {
      document.title = 'ACCESSO — KUROSYNC';
      return;
    }
    document.title = getRouteTitle(route);
  }, [loadingHealth, health, isAuthenticated, route]);

  const navigate = useCallback(
    (path: string, options?: { replace?: boolean }) => {
      if (typeof window === 'undefined') return;
      const currentUrl = `${window.location.pathname}${window.location.search}`;
      if (currentUrl !== path) {
        if (options?.replace) {
          window.history.replaceState({}, '', path);
        } else {
          window.history.pushState({}, '', path);
        }
      }
      updateRouteFromLocation();
    },
    [updateRouteFromLocation]
  );

  const checkInstanceHealth = useCallback(async () => {
    setLoadingHealth(true);
    try {
      const res = await api.checkHealth();
      setHealth(res);
    } catch {
      setHealth({ ok: false, initialized: false, version: '1.0.0' });
    } finally {
      setLoadingHealth(false);
    }
  }, []);

  useEffect(() => {
    checkInstanceHealth();
  }, [checkInstanceHealth]);

  const loadProfiles = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await api.listProfiles();
      const loaded = res.profiles || [];
      setProfiles(loaded);
      if (loaded.length > 0) {
        const stored = api.getActiveProfileId();
        const exists = loaded.some((p) => p.id === stored);
        const selectedId = exists ? stored! : loaded[0].id;
        api.setActiveProfileId(selectedId);
        setActiveProfileId(selectedId);
      }
    } catch {
      setIsAuthenticated(false);
      api.logout();
    }
  }, [isAuthenticated]);

  const loadMalAccounts = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await api.listMalAccounts();
      setMalAccounts(res.accounts || []);
    } catch {
      // Ignore transient error; MalView surfaces explicit errors when active
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated) {
      loadProfiles();
      loadMalAccounts();
    }
  }, [isAuthenticated, loadProfiles, loadMalAccounts]);

  const handleSelectProfile = useCallback((id: string) => {
    api.setActiveProfileId(id);
    setActiveProfileId(id);
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !pendingMalCallbackSearch || typeof window === 'undefined') return;

    const search = pendingMalCallbackSearch;
    const malPath = getDashboardTabPath('mal');
    if (isMalCallbackPathname(window.location.pathname)) {
      window.history.replaceState({}, '', malPath);
      setLocationState({ pathname: malPath, search: '' });
    }
    setMalStatusBanner({
      type: 'loading',
      text: 'COMPLETAMENTO COLLEGAMENTO MYANIMELIST IN CORSO...',
    });

    completeMalOAuthFromSearch(search).then((outcome) => {
      if (!isMountedRef.current) return;
      setPendingMalCallbackSearch(null);
      setMalStatusBanner({
        type: outcome.ok ? 'success' : 'error',
        text: outcome.message,
      });
      if (outcome.ok) {
        if (outcome.profileId) {
          handleSelectProfile(outcome.profileId);
        }
        setMalRefreshTick((n) => n + 1);
        loadMalAccounts();
      }
    });
  }, [isAuthenticated, pendingMalCallbackSearch, loadMalAccounts, handleSelectProfile]);

  const handleCreateProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProfileName.trim()) return;
    setCreatingProfile(true);
    setCreateProfileError(null);
    try {
      const res = await api.createProfile(newProfileName.trim(), newProfileColor);
      await loadProfiles();
      setIsCreateProfileModalOpen(false);
      setNewProfileName('');
      if (res?.profile?.id) {
        handleSelectProfile(res.profile.id);
      }
    } catch (err: any) {
      setCreateProfileError(
        String(err?.message || 'IMPOSSIBILE CREARE IL PROFILO.').toUpperCase()
      );
    } finally {
      setCreatingProfile(false);
    }
  };

  useEffect(() => {
    if (!isAuthenticated || !activeProfileId) return;
    let cancelled = false;
    api
      .pullLibrary(0, activeProfileId)
      .then((res) => {
        if (cancelled) return;
        const normalized = normalizeThemeSettings(res.deltas.sharedSettings?.themeSettings);
        setActiveThemeSettings(normalized);
        applyProfileThemeOverride(resolveThemeColors(normalized), normalized.mode, true);
      })
      .catch(() => {
        // Ignore transient sync fetch errors; cached theme override stays active
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, activeProfileId, applyProfileThemeOverride]);

  const activeCuratedPreset =
    activeThemeSettings && activeThemeSettings.family !== 'custom'
      ? getCustomThemePresetById(activeThemeSettings.presetId)
      : undefined;
  const activeUserTheme =
    activeThemeSettings && activeThemeSettings.family !== 'custom' && !activeCuratedPreset
      ? getUserCustomThemeById(activeThemeSettings.customThemes, activeThemeSettings.presetId)
      : undefined;
  const isNavbarModeLocked = Boolean(
    (activeCuratedPreset && !activeCuratedPreset.pairedPresetId) || activeUserTheme
  );
  const navbarThemeToggleTitle = isNavbarModeLocked
    ? `TEMA ${(activeCuratedPreset?.name ?? activeUserTheme?.name ?? '').toUpperCase()} SOLO ${activeThemeSettings?.mode.toUpperCase()}`
    : undefined;

  const handleToggleProfileThemeMode = useCallback(async () => {
    if (!activeProfileId || !activeThemeSettings || isNavbarModeLocked) return;
    const nextMode = activeThemeSettings.mode === 'dark' ? 'light' : 'dark';
    const nextSettings: ThemeSettings = activeCuratedPreset?.pairedPresetId
      ? normalizeThemeSettings({
          ...activeThemeSettings,
          family: 'oled',
          mode: nextMode,
          presetId: activeCuratedPreset.pairedPresetId,
        })
      : normalizeThemeSettings({
          ...activeThemeSettings,
          mode: nextMode,
          presetId: null,
          modes: {
            ...activeThemeSettings.modes,
            [activeThemeSettings.family]: nextMode,
          },
        });

    setActiveThemeSettings(nextSettings);
    applyProfileThemeOverride(resolveThemeColors(nextSettings), nextSettings.mode, true);
    try {
      await api.pushDelta({
        profileId: activeProfileId,
        sharedSettings: { themeSettings: nextSettings },
      });
    } catch {
      // Keep applied locally for responsiveness; user can re-save from TEMI & PALETTE
    }
  }, [
    activeProfileId,
    activeThemeSettings,
    activeCuratedPreset,
    isNavbarModeLocked,
    applyProfileThemeOverride,
  ]);

  const handleThemeSettingsUpdated = useCallback(
    (next: ThemeSettings) => {
      const normalized = normalizeThemeSettings(next);
      setActiveThemeSettings(normalized);
      applyProfileThemeOverride(resolveThemeColors(normalized), normalized.mode, true);
    },
    [applyProfileThemeOverride]
  );

  const handleLogout = () => {
    api.logout();
    clearProfileThemeOverride();
    setActiveThemeSettings(null);
    setIsAuthenticated(false);
    setProfiles([]);
    setActiveProfileId(null);
    setMalAccounts([]);
    setMalPreselectProfileId(null);
    setMalStatusBanner(null);
  };

  const handleLoginSuccess = () => {
    setIsAuthenticated(true);
    loadProfiles();
  };

  const handleSetupSuccess = () => {
    setIsAuthenticated(true);
    checkInstanceHealth();
    loadProfiles();
  };

  if (loadingHealth) {
    return (
      <div
        style={{
          minHeight: '100vh',
          backgroundColor: oledTheme.colors.background,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'column',
          gap: '16px',
        }}
      >
        <span
          aria-hidden="true"
          style={{
            display: 'inline-block',
            width: '28px',
            height: '28px',
            border: `2px solid ${oledTheme.colors.primarySoft}`,
            borderTopColor: oledTheme.colors.primary,
            borderRadius: '50%',
            animation: 'kuro-spin 0.6s linear infinite',
          }}
        />
        <span
          style={{
            fontFamily: FONT_MONO,
            fontSize: '12px',
            letterSpacing: '0.1em',
            color: oledTheme.colors.textMuted,
          }}
        >
          CONNESSIONE A KUROSYNC...
        </span>
      </div>
    );
  }

  if (health && !health.initialized) {
    return <SetupWizard onSetupSuccess={handleSetupSuccess} />;
  }

  if (!isAuthenticated) {
    return <MasterLogin onLoginSuccess={handleLoginSuccess} />;
  }

  if (route.kind === 'pair') {
    return (
      <TvPairView
        initialCode={pairCodeParam}
        profiles={profiles}
        onComplete={() => {
          loadProfiles();
        }}
        onNavigateHome={() => navigate('/')}
      />
    );
  }

  if (route.kind === 'connect') {
    return (
      <ClientConnectView
        redirectUri={route.redirectUri}
        state={route.state}
        deviceName={route.deviceName}
        deviceType={route.deviceType}
        platform={route.platform}
        profiles={profiles}
        activeProfileId={activeProfileId}
      />
    );
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: oledTheme.colors.background,
        color: oledTheme.colors.text,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <Navbar
        profiles={profiles}
        activeProfileId={activeProfileId}
        onSelectProfile={handleSelectProfile}
        onOpenCreateProfile={() => {
          setNewProfileName('');
          setNewProfileColor('#E50914');
          setCreateProfileError(null);
          setIsCreateProfileModalOpen(true);
        }}
        onOpenMobilePair={() => setIsMobilePairModalOpen(true)}
        onOpenTvPair={() => setIsTvPairModalOpen(true)}
        onLogout={handleLogout}
        onNavigate={(routePath) => navigate(routePath)}
        onToggleThemeMode={activeThemeSettings ? handleToggleProfileThemeMode : undefined}
        themeToggleDisabled={isNavbarModeLocked}
        themeToggleTitle={navbarThemeToggleTitle}
      />

      <main
        style={{
          flex: 1,
          maxWidth: '1200px',
          width: '100%',
          margin: '0 auto',
          padding: '24px 20px',
          display: 'flex',
          flexDirection: 'column',
          gap: '24px',
        }}
      >
        <nav
          aria-label="SEZIONI CONSOLE"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            borderBottom: `1px solid ${oledTheme.colors.border}`,
            paddingBottom: '12px',
            overflowX: 'auto',
          }}
        >
          {(
            [
              {
                id: 'library',
                label: 'LIBRERIA',
                icon: <FilmIcon size={15} color={oledTheme.colors.primary} aria-hidden="true" />,
              },
              {
                id: 'profiles',
                label: 'PROFILI',
                icon: <UserIcon size={15} color={oledTheme.colors.info} aria-hidden="true" />,
              },
              {
                id: 'devices',
                label: 'DISPOSITIVI',
                icon: <TvIcon size={15} color={oledTheme.colors.success} aria-hidden="true" />,
              },
              {
                id: 'mal',
                label: 'MYANIMELIST',
                icon: <MalIcon size={16} aria-hidden="true" />,
              },
              {
                id: 'settings',
                label: 'IMPOSTAZIONI',
                icon: <SlidersIcon size={15} color={oledTheme.colors.warning} aria-hidden="true" />,
              },
              {
                id: 'backup',
                label: 'BACKUP',
                icon: <DownloadIcon size={15} color={oledTheme.colors.warning} aria-hidden="true" />,
              },
            ] as const
          ).map((tab) => {
            const isActive = activeTab === tab.id;
            const href = getDashboardTabPath(tab.id);
            return (
              <a
                key={tab.id}
                href={href}
                aria-current={isActive ? 'page' : undefined}
                onClick={(e) => {
                  if (isPlainLeftClick(e)) {
                    e.preventDefault();
                    navigate(href);
                  }
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '8px 16px',
                  fontFamily: FONT_MONO,
                  fontSize: '13px',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  textDecoration: 'none',
                  borderRadius: oledTheme.radius.sm,
                  border: `1px solid ${isActive ? oledTheme.colors.primary : 'transparent'}`,
                  backgroundColor: isActive ? oledTheme.colors.primarySoft : 'transparent',
                  color: isActive ? oledTheme.colors.text : oledTheme.colors.textSecondary,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {tab.icon}
                {tab.label}
              </a>
            );
          })}
        </nav>

        {activeTab === 'library' && (
          <LibraryView
            activeProfileId={activeProfileId}
            activeSubTab={activeLibraryTab}
            onSelectSubTab={(subTab) => navigate(getDashboardTabPath('library', subTab))}
          />
        )}
        {activeTab === 'profiles' && (
          <ProfilesView
            profiles={profiles}
            activeProfileId={activeProfileId}
            malAccounts={malAccounts}
            onRefreshProfiles={async () => {
              await loadProfiles();
              await loadMalAccounts();
            }}
            onSelectProfile={handleSelectProfile}
            onManageMal={(profileId) => {
              setMalPreselectProfileId(profileId);
              navigate(getDashboardTabPath('mal'));
            }}
            onViewDevices={(profileId) => {
              setDevicesPreselectProfileId(profileId);
              navigate(getDashboardTabPath('devices'));
            }}
          />
        )}
        {activeTab === 'devices' && (
          <DevicesView
            activeProfileId={activeProfileId}
            profiles={profiles}
            preselectedProfileFilter={devicesPreselectProfileId}
            onClearPreselectedProfileFilter={() => setDevicesPreselectProfileId(null)}
            onOpenTvPair={() => setIsTvPairModalOpen(true)}
            refreshTrigger={devicesRefreshTick}
          />
        )}
        {activeTab === 'mal' && (
          <MalView
            profiles={profiles}
            activeProfileId={activeProfileId}
            preselectedProfileId={malPreselectProfileId}
            onClearPreselectedProfile={() => setMalPreselectProfileId(null)}
            externalStatus={malStatusBanner}
            onClearExternalStatus={() => setMalStatusBanner(null)}
            refreshTrigger={malRefreshTick}
            onAccountsUpdated={setMalAccounts}
          />
        )}
        {activeTab === 'settings' && (
          <SettingsView
            profiles={profiles}
            activeProfileId={activeProfileId}
            onSelectProfile={handleSelectProfile}
            activeSection={activeSettingsSection}
            onSelectSection={(section) =>
              navigate(getDashboardTabPath('settings', undefined, section))
            }
            onThemeSettingsUpdated={handleThemeSettingsUpdated}
          />
        )}
        {activeTab === 'backup' && (
          <BackupView
            profiles={profiles}
            onRestoreSuccess={() => {
              loadProfiles();
              loadMalAccounts();
            }}
          />
        )}
      </main>

      <MobilePairModal
        isOpen={isMobilePairModalOpen}
        onClose={() => setIsMobilePairModalOpen(false)}
        activeProfileId={activeProfileId}
        profiles={profiles}
        onSuccess={() => {
          setDevicesRefreshTick((n) => n + 1);
          loadProfiles();
        }}
      />

      <Modal
        isOpen={isTvPairModalOpen}
        onClose={() => setIsTvPairModalOpen(false)}
        title="AUTORIZZA ANDROID TV"
        maxWidth="460px"
      >
        <TvPairView
          isModal
          profiles={profiles}
          onComplete={() => {
            setIsTvPairModalOpen(false);
            setDevicesRefreshTick((n) => n + 1);
            loadProfiles();
          }}
          onNavigateHome={() => setIsTvPairModalOpen(false)}
        />
      </Modal>

      <Modal
        isOpen={isCreateProfileModalOpen}
        onClose={() => setIsCreateProfileModalOpen(false)}
        title="CREA NUOVO PROFILO"
        maxWidth="440px"
      >
        <form
          onSubmit={handleCreateProfileSubmit}
          style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}
        >
          {createProfileError && (
            <div
              role="alert"
              style={{
                padding: '10px 12px',
                backgroundColor: oledTheme.colors.errorSoft,
                border: `1px solid ${oledTheme.colors.error}`,
                borderRadius: oledTheme.radius.sm,
                color: oledTheme.colors.error,
                fontSize: '12px',
                fontFamily: FONT_MONO,
              }}
            >
              {createProfileError}
            </div>
          )}

          <div>
            <label htmlFor="quick-create-profile-name" style={commonStyles.label}>
              NOME PROFILO
            </label>
            <input
              id="quick-create-profile-name"
              type="text"
              value={newProfileName}
              onChange={(e) => setNewProfileName(e.target.value)}
              placeholder="ES. CAMERA, OSPITI, SALOTTO..."
              required
              autoFocus
              maxLength={30}
              style={{ ...commonStyles.input, fontSize: '13px' }}
            />
          </div>

          <div>
            <span style={commonStyles.label}>COLORE AVATAR</span>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {AVATAR_COLORS.map((c) => {
                const isSelected = newProfileColor === c;
                return (
                  <button
                    key={c}
                    type="button"
                    aria-label={`SELEZIONA COLORE ${c}`}
                    aria-pressed={isSelected}
                    onClick={() => setNewProfileColor(c)}
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '50%',
                      backgroundColor: c,
                      border: isSelected ? `2px solid ${oledTheme.colors.text}` : '2px solid transparent',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {isSelected && (
                      <CheckIcon size={16} color={getContrastTextColor(c)} aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '8px',
              marginTop: '12px',
            }}
          >
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsCreateProfileModalOpen(false)}
            >
              ANNULLA
            </Button>
            <Button type="submit" variant="primary" loading={creatingProfile}>
              CREA PROFILO
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
