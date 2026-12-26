import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { ThemeProvider } from '../../src/client/theme';
import { ClientConnectView } from '../../src/client/views/ClientConnectView';
import { api, type ProfileRecord } from '../../src/client/api';
import * as malOAuth from '../../src/client/malOAuth';

const TEST_PROFILES: ProfileRecord[] = [
  { id: 'prof-1', name: 'Principale', avatarColor: '#E50914', created_at: 1, updated_at: 1 },
  { id: 'prof-2', name: 'Salotto', avatarColor: '#3B82F6', created_at: 2, updated_at: 2 },
];

const VALID_STATE = 'AbCdEfGhIjKlMnOp_1234-5678';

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

describe('ClientConnectView (/connect desktop browser login)', () => {
  let assignMock: ReturnType<typeof vi.fn>;
  let originalLocation: Location;

  beforeEach(() => {
    ensureLocalStorage().clear();
    document.documentElement.dataset.theme = 'dark';
    document.documentElement.removeAttribute('data-profile-theme');
    document.documentElement.removeAttribute('style');
    originalLocation = window.location;
    assignMock = vi.fn();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: {
        ...originalLocation,
        pathname: '/connect',
        search: '',
        href: 'http://localhost/connect',
        assign: assignMock,
      },
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: originalLocation,
    });
    ensureLocalStorage().clear();
  });

  it('authorizes loopback redirect and passes device metadata to createQrToken', async () => {
    const createQrSpy = vi.spyOn(api, 'createQrToken').mockResolvedValue({
      ok: true,
      qrToken: 'qr_desktop_token_123',
      expiresAt: Date.now() + 300_000,
      expiresInSeconds: 300,
      profileId: 'prof-2',
    });
    const copySpy = vi.spyOn(malOAuth, 'copyTextSafe').mockResolvedValue(true);

    render(
      <ThemeProvider>
        <ClientConnectView
          redirectUri="http://127.0.0.1:43824/kurosync-callback"
          state={VALID_STATE}
          deviceName="Arch Workstation"
          deviceType="desktop"
          platform="linux"
          profiles={TEST_PROFILES}
          activeProfileId="prof-2"
        />
      </ThemeProvider>
    );

    expect(screen.getByText('KUROTV DESKTOP')).toBeTruthy();
    expect(screen.getByText('ARCH WORKSTATION')).toBeTruthy();
    expect(screen.getByText('LINUX')).toBeTruthy();
    expect(screen.getByText('127.0.0.1:43824')).toBeTruthy();

    const profileSelect = screen.getByLabelText('ASSOCIA AL PROFILO') as unknown as {
      value: string;
    };
    expect(profileSelect.value).toBe('prof-2');

    fireEvent.click(screen.getByRole('button', { name: 'AUTORIZZA' }));

    const expectedUrl =
      `http://127.0.0.1:43824/kurosync-callback?token=qr_desktop_token_123&state=${encodeURIComponent(VALID_STATE)}&profile=prof-2`;

    await waitFor(() => {
      expect(createQrSpy).toHaveBeenCalledWith('prof-2', {
        deviceName: 'Arch Workstation',
        deviceType: 'desktop',
        platform: 'linux',
      });
      expect(assignMock).toHaveBeenCalledWith(expectedUrl);
    });

    expect(screen.getByText('DISPOSITIVO AUTORIZZATO!')).toBeTruthy();
    expect(screen.getByTestId('connect-callback-url').textContent).toBe(expectedUrl);
    const manualLink = screen.getByRole('link', { name: 'APRI APPLICAZIONE' }) as HTMLAnchorElement;
    expect(manualLink.getAttribute('href')).toBe(expectedUrl);

    fireEvent.click(screen.getByRole('button', { name: 'COPIA URL' }));
    await waitFor(() => {
      expect(copySpy).toHaveBeenCalledWith(expectedUrl);
      expect(screen.getByRole('button', { name: 'URL COPIATO!' })).toBeTruthy();
    });
  });

  it('redirects with error=access_denied and state when cancelled', () => {
    const createQrSpy = vi.spyOn(api, 'createQrToken');

    render(
      <ThemeProvider>
        <ClientConnectView
          redirectUri="kurosync://connect"
          state={VALID_STATE}
          deviceName="KuroTV Desktop"
          deviceType="desktop"
          platform="windows"
          profiles={TEST_PROFILES}
          activeProfileId="prof-1"
        />
      </ThemeProvider>
    );

    expect(screen.getByText('kurosync://connect')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'ANNULLA' }));

    const expectedCancelUrl =
      `kurosync://connect?error=access_denied&state=${encodeURIComponent(VALID_STATE)}`;
    expect(createQrSpy).not.toHaveBeenCalled();
    expect(assignMock).toHaveBeenCalledWith(expectedCancelUrl);
    expect(screen.getByText('AUTORIZZAZIONE ANNULLATA')).toBeTruthy();
  });

  it.each([
    'https://evil.example/kurosync-callback',
    'javascript:alert(1)',
    'http://user:pass@127.0.0.1:43824/kurosync-callback',
    'http://127.0.0.1:43824/kurosync-callback#frag',
    'kurosync://evil/steal',
  ])('blocks invalid redirect_uri (%s) without authorization buttons', (badUri) => {
    const createQrSpy = vi.spyOn(api, 'createQrToken');

    render(
      <ThemeProvider>
        <ClientConnectView
          redirectUri={badUri}
          state={VALID_STATE}
          deviceName="KuroTV Desktop"
          deviceType="desktop"
          platform="desktop"
          profiles={TEST_PROFILES}
          activeProfileId="prof-1"
        />
      </ThemeProvider>
    );

    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText('RICHIESTA DI CONNESSIONE NON VALIDA')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'AUTORIZZA' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'ANNULLA' })).toBeNull();
    expect(createQrSpy).not.toHaveBeenCalled();
    expect(assignMock).not.toHaveBeenCalled();
  });

  it('blocks invalid state without authorization buttons', () => {
    render(
      <ThemeProvider>
        <ClientConnectView
          redirectUri="http://127.0.0.1:43824/kurosync-callback"
          state="too-short"
          deviceName="KuroTV Desktop"
          deviceType="desktop"
          platform="desktop"
          profiles={TEST_PROFILES}
          activeProfileId="prof-1"
        />
      </ThemeProvider>
    );

    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'AUTORIZZA' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'ANNULLA' })).toBeNull();
    expect(assignMock).not.toHaveBeenCalled();
  });

  it('keeps api.createQrToken backwards compatible and omits undefined metadata fields', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          qrToken: 'qr_1',
          expiresAt: Date.now() + 300_000,
          expiresInSeconds: 300,
          profileId: 'prof-1',
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } }
      )
    );

    await api.createQrToken('prof-1');
    const firstBody = JSON.parse(String(fetchSpy.mock.calls[0][1]?.body));
    expect(firstBody).toEqual({ profileId: 'prof-1' });

    await api.createQrToken('prof-1', {
      deviceName: 'MacBook Pro',
      deviceType: 'desktop',
      platform: 'macos',
    });
    const secondBody = JSON.parse(String(fetchSpy.mock.calls[1][1]?.body));
    expect(secondBody).toEqual({
      profileId: 'prof-1',
      deviceName: 'MacBook Pro',
      deviceType: 'desktop',
      platform: 'macos',
    });

    await api.createQrToken(undefined, { deviceType: 'desktop' });
    const thirdBody = JSON.parse(String(fetchSpy.mock.calls[2][1]?.body));
    expect(thirdBody).toEqual({ deviceType: 'desktop' });
  });
});
