import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup, within } from '@testing-library/react';
import {
  ThemeProvider,
  THEME_STORAGE_KEY,
  ACCENT_STORAGE_KEY,
  DEFAULT_ACCENT,
} from '../../src/client/theme';
import { ThemeToggle } from '../../src/client/components/ThemeToggle';
import { LibraryView } from '../../src/client/views/Dashboard/LibraryView';
import { SettingsView } from '../../src/client/views/Dashboard/SettingsView';
import { DevicesView } from '../../src/client/views/Dashboard/DevicesView';
import { ProfilesView } from '../../src/client/views/Dashboard/ProfilesView';
import { AppearanceSettingsCard } from '../../src/client/views/Dashboard/settings/AppearanceSettingsCard';
import { AdminMaintenanceCard } from '../../src/client/views/Dashboard/settings/AdminMaintenanceCard';
import { MalSyncSettingsCard } from '../../src/client/views/Dashboard/mal/MalSyncSettingsCard';
import { api } from '../../src/client/api';

function ensureLocalStorage(): Storage {
  try {
    if (window.localStorage && typeof window.localStorage.clear === 'function') {
      return window.localStorage;
    }
  } catch {
    // Fallback below if Node experimental WebStorage getter fails
  }
  const store = new Map<string, string>();
  const memoryStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
  Object.defineProperty(window, 'localStorage', { value: memoryStorage, configurable: true });
  Object.defineProperty(globalThis, 'localStorage', { value: memoryStorage, configurable: true });
  return memoryStorage;
}

describe('Web Console React UI Components (jsdom)', () => {
  beforeEach(() => {
    ensureLocalStorage().clear();
    document.documentElement.dataset.theme = 'dark';
    document.documentElement.dataset.accent = DEFAULT_ACCENT;
    document.head.innerHTML =
      '<meta name="color-scheme" content="dark" /><meta name="theme-color" content="#000000" />';
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    ensureLocalStorage().clear();
  });

  it('ThemeProvider + ThemeToggle switches between dark (SCURO) and light (CHIARO) modes with icon-only compact header button', () => {
    render(
      <ThemeProvider>
        <ThemeToggle variant="compact" />
        <ThemeToggle variant="segmented" />
      </ThemeProvider>
    );

    const compactBtn = screen.getByRole('button', { name: 'PASSA AL TEMA CHIARO' });
    expect(compactBtn.textContent?.trim()).toBe('');
    expect(document.documentElement.dataset.theme).toBe('dark');

    const scuroBtn = screen.getByRole('button', { name: 'SCURO' });
    const chiaroBtn = screen.getByRole('button', { name: 'CHIARO' });
    expect(scuroBtn.getAttribute('aria-pressed')).toBe('true');
    expect(chiaroBtn.getAttribute('aria-pressed')).toBe('false');
    expect(screen.queryByText(/OLED/i)).toBeNull();

    fireEvent.click(compactBtn);

    expect(document.documentElement.dataset.theme).toBe('light');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    expect(document.querySelector('meta[name="color-scheme"]')?.getAttribute('content')).toBe('light');

    const backBtn = screen.getByRole('button', { name: 'PASSA AL TEMA SCURO' });
    expect(backBtn.textContent?.trim()).toBe('');
    expect(chiaroBtn.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(backBtn);

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });

  it('AppearanceSettingsCard persists theme mode and accent color presets and resets defaults', () => {
    render(
      <ThemeProvider>
        <AppearanceSettingsCard />
      </ThemeProvider>
    );

    expect(document.documentElement.dataset.accent).toBe('crimson');

    const blueBtn = screen.getByRole('button', { name: 'SELEZIONA ACCENTO BLU' });
    fireEvent.click(blueBtn);

    expect(document.documentElement.dataset.accent).toBe('blue');
    expect(window.localStorage.getItem(ACCENT_STORAGE_KEY)).toBe('blue');
    expect(blueBtn.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('SCURO · BLU')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'CHIARO' }));
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(screen.getByText('CHIARO · BLU')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'RIPRISTINA PREDEFINITI' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.dataset.accent).toBe('crimson');
    expect(screen.getByText('SCURO · ROSSO')).toBeTruthy();
  });

  it('SettingsView organizes settings into a mobile-style hub with navigation to sub-sections', async () => {
    vi.spyOn(api, 'pullLibrary').mockResolvedValue({
      serverTime: 1000,
      profile: { id: 'prof-1', name: 'Principale' },
      deltas: {
        favorites: [],
        continueWatching: [],
        watchHistory: [],
        watchProgress: [],
        sharedSettings: {
          preferredQuality: '1080p',
          autoplayNext: true,
          tld: 'so',
          historyRetentionDays: 90,
          searchHistoryRetentionDays: 30,
        },
        searchHistory: [],
        malAuth: null,
      },
      tombstones: [],
    });

    render(
      <ThemeProvider>
        <SettingsView
          profiles={[
            { id: 'prof-1', name: 'Principale', avatarColor: '#E50914', created_at: 1, updated_at: 1 },
          ]}
          activeProfileId="prof-1"
          onSelectProfile={() => {}}
        />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('1080P · AUTOPLAY ON')).toBeTruthy();
    });

    expect(screen.getByRole('link', { name: /ASPETTO/i })).toBeTruthy();
    expect(screen.getByRole('link', { name: /PLAYER & ANISKIP/i })).toBeTruthy();
    expect(screen.getByRole('link', { name: /SORGENTE ANIMEWORLD/i })).toBeTruthy();
    expect(screen.getByRole('link', { name: /PRIVACY & RETENTION/i })).toBeTruthy();
    expect(screen.getByRole('link', { name: /DATABASE & MANUTENZIONE/i })).toBeTruthy();
    expect(screen.getByRole('link', { name: /SICUREZZA & ACCESSO/i })).toBeTruthy();

    // Open ASPETTO section from hub
    fireEvent.click(screen.getByRole('link', { name: /ASPETTO/i }));
    expect(screen.getByText('ASPETTO & ACCENTI TEMA')).toBeTruthy();

    // Return to hub
    fireEvent.click(screen.getByRole('link', { name: 'TORNA ALLA HUB IMPOSTAZIONI' }));
    expect(screen.getByRole('link', { name: /PLAYER & ANISKIP/i })).toBeTruthy();

    // Open PLAYER & ANISKIP section from hub
    fireEvent.click(screen.getByRole('link', { name: /PLAYER & ANISKIP/i }));
    expect(screen.getByText('PLAYER VIDEO & ANISKIP')).toBeTruthy();
  });

  it('LibraryView supports bulk clear Continue Watching and Tombstones unblocking', async () => {
    vi.spyOn(api, 'pullLibrary').mockResolvedValue({
      serverTime: 1000,
      profile: { id: 'prof-1', name: 'Principale' },
      deltas: {
        favorites: [{ id: 'fav-1', title: 'FRIEREN' }],
        continueWatching: [
          {
            animeId: 'cw-1',
            title: 'SOLO LEVELING',
            episodeId: 'ep-1',
            episodeNumber: 5,
            totalEpisodes: 12,
            position: 200,
            duration: 1400,
            percentage: 14,
            isCaughtUp: false,
          },
        ],
        watchHistory: [],
        watchProgress: [],
        sharedSettings: {},
        searchHistory: [],
        malAuth: null,
      },
      tombstones: [
        { type: 'favorite', key: 'old-anime', deletedAt: 1700000000000 },
      ],
    });
    const batchSpy = vi
      .spyOn(api, 'deleteLibraryBatch')
      .mockResolvedValue({ ok: true, serverTime: 2000, appliedCount: 1 });
    const clearTombSpy = vi
      .spyOn(api, 'clearTombstones')
      .mockResolvedValue({ ok: true, profileId: 'prof-1', deletedCount: 1 });

    render(<LibraryView activeProfileId="prof-1" />);

    await waitFor(() => {
      expect(screen.getByText('SOLO LEVELING')).toBeTruthy();
    });

    // Sub-tabs present
    expect(screen.getByText('PROGRESSI (0)')).toBeTruthy();
    expect(screen.getByText('RICERCHE (0)')).toBeTruthy();

    // Open Tombstones diagnostic panel & unlock a tombstone
    fireEvent.click(screen.getByRole('button', { name: 'TOMBSTONES (1)' }));
    await waitFor(() => {
      expect(screen.getByText('old-anime')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: 'SBLOCCA' }));
    const unlockDialog = await waitFor(() => screen.getByRole('dialog'));
    fireEvent.click(within(unlockDialog).getByRole('button', { name: 'SBLOCCA' }));

    await waitFor(() => {
      expect(clearTombSpy).toHaveBeenCalledWith({
        profileId: 'prof-1',
        entityType: 'favorite',
        entityKey: 'old-anime',
      });
    });

    // Bulk clear Continue Watching via ConfirmModal
    fireEvent.click(screen.getByRole('button', { name: 'SVUOTA CONTINUE WATCHING' }));
    const clearCwDialog = await waitFor(() => screen.getByRole('dialog'));
    fireEvent.click(within(clearCwDialog).getByRole('button', { name: 'SVUOTA CONTINUE WATCHING' }));

    await waitFor(() => {
      expect(batchSpy).toHaveBeenCalledWith(
        [expect.objectContaining({ type: 'continue_watching', key: 'cw-1' })],
        { profileId: 'prof-1' }
      );
    });
  });

  it('AdminMaintenanceCard loads D1 stats and executes manual cleanup via ConfirmModal', async () => {
    vi.spyOn(api, 'getAdminStats').mockResolvedValue({
      ok: true,
      generatedAt: Date.now(),
      counts: {
        profiles: 2,
        devices: { total: 6, active: 5, revoked: 1, mobile: 1, tv: 1, desktop: 2, web: 1 },
        favorites: 12,
        continueWatching: 3,
        watchHistory: 20,
        watchProgress: 25,
        sharedSettings: 8,
        malAuth: 1,
        tombstones: { total: 5, expired: 3 },
        pairingCodes: { total: 4, pending: 1, expired: 2 },
      },
      retention: { tombstoneDays: 90, pairingHours: 24 },
    });
    const maintSpy = vi.spyOn(api, 'runAdminMaintenance').mockResolvedValue({
      ok: true,
      purgedTombstones: 3,
      purgedPairingCodes: 2,
      ranAt: Date.now(),
    });

    render(<AdminMaintenanceCard />);

    await waitFor(() => {
      expect(screen.getByText('5 DA PULIRE')).toBeTruthy();
      expect(screen.getByText('5 (1M/1TV/2D/1W)')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: 'ESEGUI PULIZIA MANUTENZIONE' }));
    const maintDialog = await waitFor(() => screen.getByRole('dialog'));
    fireEvent.click(within(maintDialog).getByRole('button', { name: 'AVVIA PULIZIA' }));

    await waitFor(() => {
      expect(maintSpy).toHaveBeenCalledTimes(1);
      expect(screen.getByRole('status').textContent).toContain(
        '3 TOMBSTONES (>90GG) E 2 CODICI PAIRING SCADUTI RIMOSSI'
      );
    });
  });

  it('MalSyncSettingsCard promotes autoSyncMode to episodes when watchingThresholdEnabled is turned on', async () => {
    vi.spyOn(api, 'pullLibrary').mockResolvedValue({
      serverTime: 1000,
      profile: { id: 'prof-1', name: 'Principale' },
      deltas: {
        favorites: [],
        continueWatching: [],
        watchHistory: [],
        watchProgress: [],
        sharedSettings: {
          malSettings: {
            autoSyncMode: 'off',
            autoSyncOnComplete: false,
            watchingThresholdEnabled: false,
            watchingThresholdEpisodes: 3,
            audioPreference: 'ask',
          },
        },
        searchHistory: [],
        malAuth: null,
      },
      tombstones: [],
    });
    const pushSpy = vi
      .spyOn(api, 'pushDelta')
      .mockResolvedValue({ ok: true, serverTime: 2000, appliedCount: 1 });

    render(
      <MalSyncSettingsCard
        profiles={[
          { id: 'prof-1', name: 'Principale', avatarColor: '#E50914', created_at: 1, updated_at: 1 },
        ]}
        targetProfileId="prof-1"
        onChangeTargetProfileId={() => {}}
      />
    );

    await waitFor(() => {
      expect(screen.getByRole('switch', { name: 'ABILITA SOGLIA WATCHING' })).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('switch', { name: 'ABILITA SOGLIA WATCHING' }));
    fireEvent.click(screen.getByRole('button', { name: 'SALVA PREFERENZE MAL' }));

    await waitFor(() => {
      expect(pushSpy).toHaveBeenCalledWith({
        profileId: 'prof-1',
        sharedSettings: {
          malSettings: {
            autoSyncMode: 'episodes',
            autoSyncOnComplete: true,
            watchingThresholdEnabled: true,
            watchingThresholdEpisodes: 3,
            audioPreference: 'ask',
          },
        },
      });
    });
  });

  it('DevicesView renders desktop group, desktop filter, and supports profile reassignment for desktop devices', async () => {
    const listDevicesSpy = vi.spyOn(api, 'listDevices').mockResolvedValue({
      ok: true,
      currentDeviceId: 'dev-web-1',
      devices: [
        {
          id: 'dev-desk-linux',
          profile_id: 'prof-1',
          profile_name: 'Principale',
          name: 'Arch Linux Desktop',
          device_type: 'desktop',
          platform: 'linux',
          last_seen_at: 1700000000000,
          created_at: 1700000000000,
          revoked_at: null,
          is_current: false,
        },
        {
          id: 'dev-desk-win',
          profile_id: 'prof-2',
          profile_name: 'Salotto',
          name: 'Windows 11 PC',
          device_type: 'desktop',
          platform: 'windows',
          last_seen_at: 1700000001000,
          created_at: 1700000001000,
          revoked_at: null,
          is_current: false,
        },
      ],
    });
    const updateDeviceSpy = vi.spyOn(api, 'updateDevice').mockResolvedValue({
      ok: true,
      device: {
        id: 'dev-desk-linux',
        profile_id: 'prof-2',
        profile_name: 'Salotto',
        name: 'Arch Linux Workstation',
        device_type: 'desktop',
        platform: 'linux',
        last_seen_at: 1700000000000,
        created_at: 1700000000000,
        revoked_at: null,
      },
    });

    render(
      <ThemeProvider>
        <DevicesView
          activeProfileId="prof-1"
          profiles={[
            { id: 'prof-1', name: 'Principale', avatarColor: '#E50914', created_at: 1, updated_at: 1 },
            { id: 'prof-2', name: 'Salotto', avatarColor: '#3B82F6', created_at: 2, updated_at: 2 },
          ]}
          onOpenTvPair={() => {}}
        />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Arch Linux Desktop')).toBeTruthy();
      expect(screen.getByText('Windows 11 PC')).toBeTruthy();
    });

    expect(screen.getAllByText('DESKTOP (KUROTV_D) (1)')).toHaveLength(2);
    expect(screen.getByText('LINUX')).toBeTruthy();
    expect(screen.getByText('WINDOWS')).toBeTruthy();

    const desktopFilterBtn = screen.getByRole('button', { name: 'DESKTOP' });
    fireEvent.click(desktopFilterBtn);
    await waitFor(() => {
      expect(listDevicesSpy).toHaveBeenCalledWith(undefined, 'desktop');
    });

    // Edit desktop device -> profile selector must be available for desktop (device_type !== 'web')
    const editButtons = screen.getAllByRole('button', { name: 'MODIFICA' });
    fireEvent.click(editButtons[0]);

    const editDialog = await waitFor(() => screen.getByRole('dialog'));
    const nameInput = within(editDialog).getByLabelText('NOME DISPOSITIVO');
    const profileSelect = within(editDialog).getByLabelText('PROFILO ASSEGNATO');
    fireEvent.change(nameInput, { target: { value: 'Arch Linux Workstation' } });
    fireEvent.change(profileSelect, { target: { value: 'prof-2' } });
    fireEvent.click(within(editDialog).getByRole('button', { name: 'SALVA' }));

    await waitFor(() => {
      expect(updateDeviceSpy).toHaveBeenCalledWith('dev-desk-linux', {
        name: 'Arch Linux Workstation',
        profileId: 'prof-2',
      });
    });
  });

  it('ProfilesView displays DESKTOP counter in per-profile devices summary strip', async () => {
    vi.spyOn(api, 'listDevices').mockResolvedValue({
      ok: true,
      devices: [
        {
          id: 'dev-m1',
          profile_id: 'prof-1',
          name: 'Pixel 9',
          device_type: 'mobile',
          platform: 'android',
          last_seen_at: 1000,
          created_at: 1000,
          revoked_at: null,
        },
        {
          id: 'dev-d1',
          profile_id: 'prof-1',
          name: 'Arch Linux Desktop',
          device_type: 'desktop',
          platform: 'linux',
          last_seen_at: 2000,
          created_at: 2000,
          revoked_at: null,
        },
        {
          id: 'dev-d2',
          profile_id: 'prof-2',
          name: 'Windows 11 PC',
          device_type: 'desktop',
          platform: 'windows',
          last_seen_at: 3000,
          created_at: 3000,
          revoked_at: null,
        },
      ],
    });

    render(
      <ThemeProvider>
        <ProfilesView
          profiles={[
            { id: 'prof-1', name: 'Principale', avatarColor: '#E50914', created_at: 1, updated_at: 1 },
            { id: 'prof-2', name: 'Salotto', avatarColor: '#3B82F6', created_at: 2, updated_at: 2 },
          ]}
          activeProfileId="prof-1"
          onRefreshProfiles={async () => {}}
          onSelectProfile={() => {}}
          onViewDevices={() => {}}
        />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('2 ATTIVI (1 MOBILE · 1 DESKTOP)')).toBeTruthy();
      expect(screen.getByText('1 ATTIVI (1 DESKTOP)')).toBeTruthy();
    });
  });
});
