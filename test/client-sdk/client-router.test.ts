import { describe, it, expect } from 'vitest';
import {
  buildClientConnectCallbackUrl,
  getDashboardTabPath,
  getRouteTitle,
  isMalCallbackPathname,
  isPairPathname,
  isPlainLeftClick,
  normalizePathname,
  parseAppRoute,
  validateClientConnectRedirectUri,
  validateClientConnectState,
  type DashboardTab,
  type LibraryTab,
  type SettingsSection,
} from '../../src/client/router';

describe('Client Web Console Router (Reload Persistence)', () => {
  it('round-trips every dashboard section path so page reloads preserve active tab', () => {
    const tabs: DashboardTab[] = ['library', 'profiles', 'devices', 'mal', 'settings', 'backup'];

    for (const tab of tabs) {
      const path = getDashboardTabPath(tab);
      const parsed = parseAppRoute(path, '');
      expect(parsed).toEqual({
        kind: 'dashboard',
        tab,
        libraryTab: 'continue_watching',
        canonicalPath: path,
      });
    }
  });

  it('round-trips library sub-sections so page reloads preserve active sub-tab', () => {
    const subTabs: LibraryTab[] = [
      'continue_watching',
      'favorites',
      'history',
      'progress',
      'searches',
    ];

    for (const subTab of subTabs) {
      const path = getDashboardTabPath('library', subTab);
      const parsed = parseAppRoute(path, '');
      expect(parsed).toEqual({
        kind: 'dashboard',
        tab: 'library',
        libraryTab: subTab,
        canonicalPath: path,
      });
    }

    expect(parseAppRoute('/library/continue-watching')).toEqual({
      kind: 'dashboard',
      tab: 'library',
      libraryTab: 'continue_watching',
      canonicalPath: '/library',
    });
  });

  it('normalizes trailing slashes, duplicate slashes, and uppercase paths', () => {
    expect(normalizePathname('/')).toBe('/');
    expect(normalizePathname('/mal/')).toBe('/mal');
    expect(normalizePathname('///profiles///')).toBe('/profiles');

    expect(parseAppRoute('/MAL/')).toEqual({
      kind: 'dashboard',
      tab: 'mal',
      libraryTab: 'continue_watching',
      canonicalPath: '/mal',
    });

    expect(parseAppRoute('/LIBRARY/FAVORITES/')).toEqual({
      kind: 'dashboard',
      tab: 'library',
      libraryTab: 'favorites',
      canonicalPath: '/library/favorites',
    });

    expect(parseAppRoute('/LIBRARY/PROGRESS/')).toEqual({
      kind: 'dashboard',
      tab: 'library',
      libraryTab: 'progress',
      canonicalPath: '/library/progress',
    });

    expect(parseAppRoute('/LIBRARY/SEARCHES/')).toEqual({
      kind: 'dashboard',
      tab: 'library',
      libraryTab: 'searches',
      canonicalPath: '/library/searches',
    });

    expect(parseAppRoute('/SETTINGS/')).toEqual({
      kind: 'dashboard',
      tab: 'settings',
      libraryTab: 'continue_watching',
      canonicalPath: '/settings',
    });

  const settingsSections: Exclude<SettingsSection, 'hub'>[] = [
      'themes',
      'player',
      'notifications',
      'downloads',
      'source',
      'retention',
      'database',
      'security',
    ];
    for (const section of settingsSections) {
      const path = getDashboardTabPath('settings', undefined, section);
      expect(parseAppRoute(path, '')).toEqual({
        kind: 'dashboard',
        tab: 'settings',
        libraryTab: 'continue_watching',
        settingsSection: section,
        canonicalPath: path,
      });
    }

    // Legacy /settings/appearance & /settings/aspetto redirect cleanly to unified /settings/themes
    expect(parseAppRoute('/SETTINGS/ASPETTO/')).toEqual({
      kind: 'dashboard',
      tab: 'settings',
      libraryTab: 'continue_watching',
      settingsSection: 'themes',
      canonicalPath: '/settings/themes',
    });
    expect(parseAppRoute('/settings/appearance')).toEqual({
      kind: 'dashboard',
      tab: 'settings',
      libraryTab: 'continue_watching',
      settingsSection: 'themes',
      canonicalPath: '/settings/themes',
    });
    expect(parseAppRoute('/SETTINGS/TEMI/')).toEqual({
      kind: 'dashboard',
      tab: 'settings',
      libraryTab: 'continue_watching',
      settingsSection: 'themes',
      canonicalPath: '/settings/themes',
    });
    expect(parseAppRoute('/settings/notifiche')).toEqual({
      kind: 'dashboard',
      tab: 'settings',
      libraryTab: 'continue_watching',
      settingsSection: 'notifications',
      canonicalPath: '/settings/notifications',
    });
    expect(parseAppRoute('/settings/download')).toEqual({
      kind: 'dashboard',
      tab: 'settings',
      libraryTab: 'continue_watching',
      settingsSection: 'downloads',
      canonicalPath: '/settings/downloads',
    });
    expect(parseAppRoute('/settings/manutenzione')).toEqual({
      kind: 'dashboard',
      tab: 'settings',
      libraryTab: 'continue_watching',
      settingsSection: 'database',
      canonicalPath: '/settings/database',
    });
  });

  it('preserves /pair and /mal-callback routes without colliding with /mal', () => {
    expect(isPairPathname('/pair')).toBe(true);
    expect(isPairPathname('/pair/')).toBe(true);
    expect(isPairPathname('/mal')).toBe(false);

    expect(isMalCallbackPathname('/mal-callback')).toBe(true);
    expect(isMalCallbackPathname('/mal-callback/')).toBe(true);
    expect(isMalCallbackPathname('/mal')).toBe(false);

    expect(parseAppRoute('/pair', '?code=K7R49P')).toEqual({
      kind: 'pair',
      code: 'K7R49P',
    });

    expect(parseAppRoute('/mal-callback', '?code=oauth_code&state=csrf_state')).toEqual({
      kind: 'mal-callback',
      search: '?code=oauth_code&state=csrf_state',
    });
  });

  it('falls back to home library route on unknown paths', () => {
    expect(parseAppRoute('/unknown/section')).toEqual({
      kind: 'dashboard',
      tab: 'library',
      libraryTab: 'continue_watching',
      canonicalPath: '/',
    });
  });

  it('generates uppercase titles for all routes in compliance with CAPS LOCK UI rules', () => {
    const routes = [
      parseAppRoute('/'),
      parseAppRoute('/library'),
      parseAppRoute('/library/favorites'),
      parseAppRoute('/library/history'),
      parseAppRoute('/library/progress'),
      parseAppRoute('/library/searches'),
      parseAppRoute('/profiles'),
      parseAppRoute('/devices'),
      parseAppRoute('/mal'),
      parseAppRoute('/settings'),
      parseAppRoute('/settings/themes'),
      parseAppRoute('/settings/player'),
      parseAppRoute('/settings/notifications'),
      parseAppRoute('/settings/downloads'),
      parseAppRoute('/settings/source'),
      parseAppRoute('/settings/retention'),
      parseAppRoute('/settings/database'),
      parseAppRoute('/settings/security'),
      parseAppRoute('/backup'),
      parseAppRoute('/pair', '?code=ABC123'),
      parseAppRoute(
        '/connect',
        '?redirect_uri=http%3A%2F%2F127.0.0.1%3A43824%2Fkurosync-callback&state=abc123def456ghij'
      ),
      parseAppRoute('/mal-callback', '?code=xyz'),
    ];

    for (const r of routes) {
      const title = getRouteTitle(r);
      expect(title.length).toBeGreaterThan(0);
      expect(title).toBe(title.toUpperCase());
    }
  });

  it('handles anchor plain left-clicks while allowing browser modified clicks (new tab/window)', () => {
    expect(
      isPlainLeftClick({
        button: 0,
        metaKey: false,
        ctrlKey: false,
        shiftKey: false,
        altKey: false,
        defaultPrevented: false,
      })
    ).toBe(true);

    expect(
      isPlainLeftClick({
        button: 1,
        metaKey: false,
        ctrlKey: false,
        shiftKey: false,
        altKey: false,
        defaultPrevented: false,
      })
    ).toBe(false);

    expect(
      isPlainLeftClick({
        button: 0,
        metaKey: true,
        ctrlKey: false,
        shiftKey: false,
        altKey: false,
        defaultPrevented: false,
      })
    ).toBe(false);

    expect(
      isPlainLeftClick({
        button: 0,
        metaKey: false,
        ctrlKey: true,
        shiftKey: false,
        altKey: false,
        defaultPrevented: false,
      })
    ).toBe(false);
  });

  it('parses /connect route query parameters with defaults and case-insensitivity', () => {
    const parsed = parseAppRoute(
      '/CONNECT/',
      '?redirect_uri=http%3A%2F%2F127.0.0.1%3A43824%2Fkurosync-callback&state=AbCdEfGhIjKlMnOp1234&device_name=Arch%20Desktop&device_type=DESKTOP&platform=linux'
    );
    expect(parsed).toEqual({
      kind: 'connect',
      redirectUri: 'http://127.0.0.1:43824/kurosync-callback',
      state: 'AbCdEfGhIjKlMnOp1234',
      deviceName: 'Arch Desktop',
      deviceType: 'desktop',
      platform: 'linux',
    });
    expect(getRouteTitle(parsed)).toBe('AUTORIZZA DISPOSITIVO — KUROSYNC');

    const withDefaults = parseAppRoute('/connect', '?state=valid_state_123456');
    expect(withDefaults).toEqual({
      kind: 'connect',
      redirectUri: '',
      state: 'valid_state_123456',
      deviceName: 'KuroTV Desktop',
      deviceType: 'desktop',
      platform: 'desktop',
    });

    const invalidType = parseAppRoute('/connect', '?device_type=fridge');
    expect(invalidType.kind).toBe('connect');
    if (invalidType.kind === 'connect') {
      expect(invalidType.deviceType).toBe('desktop');
    }

    const mobileType = parseAppRoute('/connect', '?device_type=mobile&platform=android');
    expect(mobileType.kind).toBe('connect');
    if (mobileType.kind === 'connect') {
      expect(mobileType.deviceType).toBe('mobile');
      expect(mobileType.platform).toBe('android');
    }
  });

  it('validates /connect redirect_uri strictly against open redirects', () => {
    expect(
      validateClientConnectRedirectUri('http://127.0.0.1:43824/kurosync-callback')
    ).toEqual({
      ok: true,
      redirectUri: 'http://127.0.0.1:43824/kurosync-callback',
      displayTarget: '127.0.0.1:43824',
      kind: 'loopback',
    });

    expect(
      validateClientConnectRedirectUri('http://localhost:8080/kurosync-callback')
    ).toEqual({
      ok: true,
      redirectUri: 'http://localhost:8080/kurosync-callback',
      displayTarget: 'localhost:8080',
      kind: 'loopback',
    });

    expect(
      validateClientConnectRedirectUri('http://127.0.0.1:80/kurosync-callback')
    ).toEqual({
      ok: true,
      redirectUri: 'http://127.0.0.1:80/kurosync-callback',
      displayTarget: '127.0.0.1:80',
      kind: 'loopback',
    });

    expect(
      validateClientConnectRedirectUri('http://localhost:65535/kurosync-callback')
    ).toEqual({
      ok: true,
      redirectUri: 'http://localhost:65535/kurosync-callback',
      displayTarget: 'localhost:65535',
      kind: 'loopback',
    });

    expect(validateClientConnectRedirectUri('kurosync://connect')).toEqual({
      ok: true,
      redirectUri: 'kurosync://connect',
      displayTarget: 'kurosync://connect',
      kind: 'custom-scheme',
    });

    const rejected = [
      '',
      '   ',
      'https://evil.example/kurosync-callback',
      'http://evil.example:43824/kurosync-callback',
      'http://localhost.evil.example:43824/kurosync-callback',
      'http://127.0.0.2:43824/kurosync-callback',
      'http://127.0.0.1:43824/other',
      'http://127.0.0.1:43824/kurosync-callback/',
      'http://127.0.0.1:43824/kurosync-callback?foo=bar',
      'http://127.0.0.1:43824/kurosync-callback#frag',
      'http://127.0.0.1:43824/kurosync-callback#',
      'http://user:pass@127.0.0.1:43824/kurosync-callback',
      'http://@127.0.0.1:43824/kurosync-callback',
      'http://localhost:43824\\@evil.example/kurosync-callback',
      'http://127.0.0.1/kurosync-callback',
      'http://127.0.0.1:0/kurosync-callback',
      'http://127.0.0.1:65536/kurosync-callback',
      'https://127.0.0.1:43824/kurosync-callback',
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'kurosync://evil',
      'kurosync://connect/other',
      'kurosync://user@connect',
      'kurosync://connect#frag',
      'kurosync://connect?a=1',
      'kurosync://connect:8080',
    ];

    for (const bad of rejected) {
      const res = validateClientConnectRedirectUri(bad);
      expect(res.ok, `expected rejection for ${JSON.stringify(bad)}`).toBe(false);
    }
  });

  it('validates /connect state parameter and builds safe callback URLs', () => {
    expect(validateClientConnectState('AbCd_1234.efgh-5678~')).toEqual({
      ok: true,
      state: 'AbCd_1234.efgh-5678~',
    });
    expect(validateClientConnectState('short').ok).toBe(false);
    expect(validateClientConnectState('a'.repeat(129)).ok).toBe(false);
    expect(validateClientConnectState('invalid state with spaces!!').ok).toBe(false);

    const url = buildClientConnectCallbackUrl(
      'http://127.0.0.1:43824/kurosync-callback',
      { token: 'qr_123', state: 'AbCd_1234.efgh-5678~', profile: 'prof-1' }
    );
    expect(url).toBe(
      'http://127.0.0.1:43824/kurosync-callback?token=qr_123&state=AbCd_1234.efgh-5678%7E&profile=prof-1'
    );

    const customUrl = buildClientConnectCallbackUrl('kurosync://connect', {
      error: 'access_denied',
      state: 'AbCd_1234.efgh-5678~',
    });
    expect(customUrl).toBe(
      'kurosync://connect?error=access_denied&state=AbCd_1234.efgh-5678%7E'
    );

    expect(() =>
      buildClientConnectCallbackUrl('https://evil.example/kurosync-callback', {
        token: 'qr_123',
      })
    ).toThrow();
  });
});
