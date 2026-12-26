import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup, within } from '@testing-library/react';
import { DEFAULT_NOTIFICATION_SETTINGS } from '@kurotv/common/sync';
import { createDefaultThemeSettings } from '@kurotv/common/themes';
import {
  PROFILE_THEME_OVERRIDE_KEY,
  ThemeProvider,
} from '../../src/client/theme';
import { SettingsView } from '../../src/client/views/Dashboard/SettingsView';
import { ThemeSyncSettingsCard } from '../../src/client/views/Dashboard/settings/ThemeSyncSettingsCard';
import { NotificationsSettingsCard } from '../../src/client/views/Dashboard/settings/NotificationsSettingsCard';
import { DownloadsSettingsCard } from '../../src/client/views/Dashboard/settings/DownloadsSettingsCard';
import { DEFAULT_PROFILE_SYNC_SETTINGS } from '../../src/client/views/Dashboard/settings/settingsTypes';
import { api } from '../../src/client/api';

function ensureLocalStorage(): Storage {
  try {
    if (window.localStorage && typeof window.localStorage.clear === 'function') {
      return window.localStorage;
    }
  } catch {
    // Fallback below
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

describe('Settings Sync Cards UI (Unified Themes, Custom Theme CRUD, Notifications, Downloads)', () => {
  beforeEach(() => {
    ensureLocalStorage().clear();
    document.documentElement.dataset.theme = 'dark';
    document.documentElement.removeAttribute('data-profile-theme');
    document.documentElement.removeAttribute('style');
    document.head.innerHTML =
      '<meta name="color-scheme" content="dark" /><meta name="theme-color" content="#000000" />';
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    ensureLocalStorage().clear();
  });

  it('ThemeSyncSettingsCard shows sticky live preview always, hides studio until customizing, locks single-mode presets, and applies live theme to KuroSync console', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);

    render(
      <ThemeProvider>
        <ThemeSyncSettingsCard
          settings={DEFAULT_PROFILE_SYNC_SETTINGS}
          saving={false}
          onSave={onSave}
        />
      </ThemeProvider>
    );

    const gallery = screen.getByRole('group', { name: 'GALLERIA TEMI E PRESET' });
    expect(within(gallery).getAllByRole('button')).toHaveLength(14);
    expect(screen.getByTestId('theme-card-custom')).toBeTruthy();

    // Sticky preview is always visible; studio is hidden until customizing
    expect(screen.getByRole('complementary', { name: 'ANTEPRIMA TEMA FISSA' })).toBeTruthy();
    expect(screen.getByText('ANTEPRIMA LIVE (FISSA)')).toBeTruthy();
    expect(screen.queryByText('STUDIO PERSONALIZZATO')).toBeNull();

    // Select single-mode light preset 'paper-warm' -> locks mode toggle to SOLO LIGHT and updates live console CSS vars
    fireEvent.click(screen.getByTestId('theme-card-preset:paper-warm'));
    const modeBtn = screen.getByRole('button', { name: 'PRESET SOLO LIGHT' });
    expect((modeBtn as HTMLButtonElement).disabled).toBe(true);
    expect(modeBtn.textContent).toContain('SOLO LIGHT');
    expect(screen.getAllByText('CARTA CALDA · LIGHT').length).toBeGreaterThanOrEqual(1);
    expect(document.documentElement.dataset.profileTheme).toBe('custom');
    expect(document.documentElement.style.getPropertyValue('--ks-primary')).toBe('#B45309');
    expect(screen.queryByText('STUDIO PERSONALIZZATO')).toBeNull();

    // Select dual-mode preset 'nord' -> starts on nord-light since mode is light, clicking again flips to nord-dark
    fireEvent.click(screen.getByTestId('theme-card-dual:nord'));
    expect(screen.getAllByText('NORD CHIARO · LIGHT').length).toBeGreaterThanOrEqual(1);
    fireEvent.click(screen.getByTestId('theme-card-dual:nord'));
    expect(screen.getAllByText('NORD · DARK').length).toBeGreaterThanOrEqual(1);

    // Save persists normalized themeSettings and caches override for anti-FOUC
    fireEvent.click(screen.getAllByRole('button', { name: 'SALVA TEMA' })[0]);
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({
        themeSettings: expect.objectContaining({
          family: 'oled',
          mode: 'dark',
          presetId: 'nord-dark',
          customThemes: [],
        }),
      });
    });
    expect(window.localStorage.getItem(PROFILE_THEME_OVERRIDE_KEY)).toBeTruthy();
  });

  it('supports creating, editing, renaming, and deleting additional customThemes synced with mobile', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);

    render(
      <ThemeProvider>
        <ThemeSyncSettingsCard
          settings={DEFAULT_PROFILE_SYNC_SETTINGS}
          saving={false}
          onSave={onSave}
        />
      </ThemeProvider>
    );

    // Studio initially hidden
    expect(screen.queryByText('STUDIO PERSONALIZZATO')).toBeNull();

    // Create a new additional theme via modal
    fireEvent.click(screen.getByRole('button', { name: 'NUOVO TEMA' }));
    const createDialog = screen.getByRole('dialog', { name: 'CREA NUOVO TEMA' });
    fireEvent.change(within(createDialog).getByLabelText('NOME TEMA'), {
      target: { value: 'Midnight Gold' },
    });
    fireEvent.click(within(createDialog).getByRole('button', { name: 'CREA E APRI STUDIO' }));

    // Studio opens automatically in edit mode for the new theme while sticky preview stays visible
    expect(screen.getByText('MODIFICA: MIDNIGHT GOLD')).toBeTruthy();
    expect(screen.getByRole('complementary', { name: 'ANTEPRIMA TEMA FISSA' })).toBeTruthy();
    expect(screen.getByText('TEMI AGGIUNTIVI CREATI (1 / 24)')).toBeTruthy();

    // Rename inside studio and change primary hex
    fireEvent.change(screen.getByLabelText('NOME TEMA:'), {
      target: { value: 'Amber Night' },
    });
    expect(screen.getByText('MODIFICA: AMBER NIGHT')).toBeTruthy();
    fireEvent.change(document.getElementById('studio-color-text-input')!, {
      target: { value: '#F59E0B' },
    });

    // Save -> sends customThemes array with updated entry
    fireEvent.click(screen.getAllByRole('button', { name: 'SALVA TEMA' })[0]);
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({
        themeSettings: expect.objectContaining({
          family: 'oled',
          mode: 'dark',
          customThemes: [
            expect.objectContaining({
              name: 'AMBER NIGHT',
              mode: 'dark',
              colors: expect.objectContaining({ primary: '#F59E0B' }),
            }),
          ],
        }),
      });
    });

    // Selecting a curated theme closes the studio automatically
    fireEvent.click(screen.getByTestId('theme-card-core:oled'));
    expect(screen.queryByText('MODIFICA: AMBER NIGHT')).toBeNull();

    // Delete the custom theme via ConfirmModal
    fireEvent.click(screen.getByRole('button', { name: 'ELIMINA TEMA AMBER NIGHT' }));
    const deleteDialog = screen.getByRole('dialog', { name: 'ELIMINA TEMA AGGIUNTIVO' });
    fireEvent.click(within(deleteDialog).getByRole('button', { name: 'ELIMINA' }));
    expect(screen.getByText('TEMI AGGIUNTIVI CREATI (0 / 24)')).toBeTruthy();
  });

  it('CustomThemeStudio supports 19 tokens, independent dark/light switching, auto-derive, JSON import/export validation, and ConfirmModal reset', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);

    render(
      <ThemeProvider>
        <ThemeSyncSettingsCard
          settings={{
            ...DEFAULT_PROFILE_SYNC_SETTINGS,
            themeSettings: {
              ...createDefaultThemeSettings(),
              family: 'custom',
              mode: 'dark',
              presetId: null,
              customPalettes: {
                dark: { primary: '#E50914' },
                light: { primary: '#2563EB' },
              },
            },
          }}
          saving={false}
          onSave={onSave}
        />
      </ThemeProvider>
    );

    // Filter chips match 19 / 6 / 5 / 5 / 3
    expect(screen.getByRole('tab', { name: 'TUTTI (19)' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'ACCENTO (6)' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'SUPERFICI (5)' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'TESTI (5)' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'STATI (3)' })).toBeTruthy();

    // Auto-derive populates accent family tokens
    fireEvent.click(screen.getByRole('button', { name: 'AUTO-DERIVA' }));
    expect(screen.getByText(/7 \/ 19 TOKEN PERSONALIZZATI/)).toBeTruthy();

    // Alpha slider only appears for focusGlow and overlay
    expect(document.getElementById('studio-alpha-slider')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /ALONE ACCENTO:/i }));
    expect(document.getElementById('studio-alpha-slider')).toBeTruthy();

    // JSON modal: reject invalid JSON, accept valid flat map
    fireEvent.click(screen.getByRole('button', { name: 'IMPORTA / ESPORTA JSON' }));
    const dialog = screen.getByRole('dialog', { name: 'IMPORTA / ESPORTA JSON PALETTE' });
    const textarea = within(dialog).getByLabelText('JSON PALETTE TEMA PERSONALIZZATO');

    fireEvent.change(textarea, { target: { value: '{not-json' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'APPLICA JSON' }));
    expect(within(dialog).getByRole('alert').textContent).toContain('JSON NON VALIDO');

    fireEvent.change(textarea, {
      target: { value: '{"primary":"#00f5d4","overlay":"rgba(5, 2, 10, 0.8)"}' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'APPLICA JSON' }));
    expect(within(dialog).getByRole('status').textContent).toContain('IMPORTATI 2 COLORI');
    fireEvent.click(within(dialog).getAllByRole('button', { name: 'CHIUDI' })[0]);

    // Switch studio to LIGHT independently
    fireEvent.click(screen.getByRole('button', { name: 'MODIFICA LIGHT' }));
    expect(screen.getByText(/1 \/ 19 TOKEN PERSONALIZZATI · MODALITÀ LIGHT/)).toBeTruthy();

    // Reset current mode via ConfirmModal (no window.confirm)
    fireEvent.click(screen.getByRole('button', { name: 'RESET MODALITÀ' }));
    const confirmDialog = screen.getByRole('dialog', { name: 'RIPRISTINA TEMA PERSONALIZZATO' });
    fireEvent.click(within(confirmDialog).getByRole('button', { name: 'RIPRISTINA' }));
    expect(screen.getByText(/0 \/ 19 TOKEN PERSONALIZZATI · MODALITÀ LIGHT/)).toBeTruthy();

    // Save keeps dark overrides intact while light was reset
    fireEvent.click(screen.getAllByRole('button', { name: 'SALVA TEMA' })[0]);
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({
        themeSettings: expect.objectContaining({
          family: 'custom',
          customPalettes: {
            dark: { primary: '#00F5D4', overlay: 'rgba(5, 2, 10, 0.8)' },
            light: {},
          },
        }),
      });
    });

    // Closing studio hides it while preview stays visible
    fireEvent.click(screen.getByRole('button', { name: 'CHIUDI STUDIO' }));
    expect(screen.queryByText('STUDIO PERSONALIZZATO')).toBeNull();
    expect(screen.getByRole('complementary', { name: 'ANTEPRIMA TEMA FISSA' })).toBeTruthy();
  });

  it('NotificationsSettingsCard handles dependent disables and preserves false values on save', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);

    render(
      <ThemeProvider>
        <NotificationsSettingsCard
          settings={{
            ...DEFAULT_PROFILE_SYNC_SETTINGS,
            notificationSettings: { ...DEFAULT_NOTIFICATION_SETTINGS },
          }}
          saving={false}
          onSave={onSave}
        />
      </ThemeProvider>
    );

    const favSwitch = screen.getByRole('switch', { name: 'INCLUDI ANIME NEI PREFERITI' });
    fireEvent.click(favSwitch);
    expect(favSwitch.getAttribute('aria-checked')).toBe('true');

    const epGroup = screen.getByRole('group', { name: 'INTERVALLO CONTROLLO EPISODI' });
    fireEvent.click(within(epGroup).getByRole('button', { name: '15M' }));

    const updGroup = screen.getByRole('group', { name: 'INTERVALLO CONTROLLO AGGIORNAMENTI' });
    fireEvent.click(within(updGroup).getByRole('button', { name: '3GG' }));

    const masterSwitch = screen.getByRole('switch', { name: 'NOTIFICHE IN BACKGROUND' });
    fireEvent.click(masterSwitch);
    expect((favSwitch as HTMLButtonElement).disabled).toBe(true);
    expect((within(epGroup).getByRole('button', { name: '15M' }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'SALVA NOTIFICHE' }));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({
        notificationSettings: {
          enabled: false,
          episodesEnabled: true,
          includeFavorites: true,
          episodeCheckIntervalMinutes: 15,
          updatesEnabled: true,
          updateCheckIntervalMinutes: 4320,
        },
      });
    });
  });

  it('DownloadsSettingsCard toggles confirmSingleEpisodeDownload and mentions local-only keys', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);

    render(
      <ThemeProvider>
        <DownloadsSettingsCard
          settings={{ ...DEFAULT_PROFILE_SYNC_SETTINGS, confirmSingleEpisodeDownload: false }}
          saving={false}
          onSave={onSave}
        />
      </ThemeProvider>
    );

    expect(screen.getByText('customDirectoryUri')).toBeTruthy();
    expect(screen.getByText('wifiOnly')).toBeTruthy();

    const toggle = screen.getByRole('switch', { name: 'CONFERMA DOWNLOAD SINGOLO EPISODIO' });
    expect(toggle.getAttribute('aria-checked')).toBe('false');

    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-checked')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'SALVA DOWNLOAD' }));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({ confirmSingleEpisodeDownload: true });
    });
  });

  it('SettingsView hub displays unified TEMI & PALETTE (no ASPETTO), notifications, and downloads summaries and navigates cleanly', async () => {
    vi.spyOn(api, 'pullLibrary').mockResolvedValue({
      serverTime: 1000,
      profile: { id: 'prof-1', name: 'Principale' },
      deltas: {
        favorites: [],
        continueWatching: [],
        watchHistory: [],
        watchProgress: [],
        sharedSettings: {
          themeSettings: {
            family: 'oled',
            mode: 'dark',
            presetId: 'tokyo-night',
          },
          notificationSettings: {
            enabled: true,
            episodesEnabled: true,
            includeFavorites: false,
            episodeCheckIntervalMinutes: 60,
            updatesEnabled: true,
            updateCheckIntervalMinutes: 720,
          },
          confirmSingleEpisodeDownload: true,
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
      expect(screen.getByText('TOKYO NIGHT · DARK')).toBeTruthy();
      expect(screen.getByText('ON · EP 1H · APP 12H')).toBeTruthy();
      expect(screen.getByText('CONFERMA ON')).toBeTruthy();
    });

    expect(screen.queryByRole('link', { name: /ASPETTO/i })).toBeNull();

    fireEvent.click(screen.getByRole('link', { name: /TEMI & PALETTE/i }));
    expect(screen.getByText('TEMI, PRESET & PALETTE (CONSOLE + DISPOSITIVI)')).toBeTruthy();

    fireEvent.click(screen.getByRole('link', { name: 'TORNA ALLA HUB IMPOSTAZIONI' }));
    fireEvent.click(screen.getByRole('link', { name: /NOTIFICHE/i }));
    expect(screen.getByText('NOTIFICHE & CONTROLLI BACKGROUND')).toBeTruthy();

    fireEvent.click(screen.getByRole('link', { name: 'TORNA ALLA HUB IMPOSTAZIONI' }));
    fireEvent.click(screen.getByRole('link', { name: /DOWNLOAD/i }));
    expect(screen.getByText('DOWNLOAD EPISODI')).toBeTruthy();
  });
});
