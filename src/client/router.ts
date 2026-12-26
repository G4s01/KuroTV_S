export type DashboardTab = 'library' | 'profiles' | 'devices' | 'mal' | 'settings' | 'backup';

export type LibraryTab =
  | 'continue_watching'
  | 'favorites'
  | 'history'
  | 'progress'
  | 'searches';

export type SettingsSection =
  | 'hub'
  | 'appearance'
  | 'themes'
  | 'player'
  | 'notifications'
  | 'downloads'
  | 'source'
  | 'retention'
  | 'database'
  | 'security';

export type ClientConnectDeviceType = 'desktop' | 'mobile' | 'tv';

export type ClientConnectRedirectValidation =
  | {
      ok: true;
      redirectUri: string;
      displayTarget: string;
      kind: 'loopback' | 'custom-scheme';
    }
  | {
      ok: false;
      error: string;
    };

export type ClientConnectStateValidation =
  | { ok: true; state: string }
  | { ok: false; error: string };

export type AppRoute =
  | { kind: 'pair'; code: string }
  | {
      kind: 'connect';
      redirectUri: string;
      state: string;
      deviceName: string;
      deviceType: ClientConnectDeviceType;
      platform: string;
    }
  | { kind: 'mal-callback'; search: string }
  | {
      kind: 'dashboard';
      tab: DashboardTab;
      libraryTab: LibraryTab;
      settingsSection?: SettingsSection;
      canonicalPath: string;
    };

export const DEFAULT_APP_TITLE = 'KUROSYNC — PERSONAL CLOUDFLARE SYNC CONSOLE';

const DASHBOARD_TAB_PATHS: Record<DashboardTab, string> = {
  library: '/library',
  profiles: '/profiles',
  devices: '/devices',
  mal: '/mal',
  settings: '/settings',
  backup: '/backup',
};

const LIBRARY_SUBTAB_PATHS: Record<LibraryTab, string> = {
  continue_watching: '/library',
  favorites: '/library/favorites',
  history: '/library/history',
  progress: '/library/progress',
  searches: '/library/searches',
};

const SETTINGS_SECTION_PATHS: Record<SettingsSection, string> = {
  hub: '/settings',
  appearance: '/settings/appearance',
  themes: '/settings/themes',
  player: '/settings/player',
  notifications: '/settings/notifications',
  downloads: '/settings/downloads',
  source: '/settings/source',
  retention: '/settings/retention',
  database: '/settings/database',
  security: '/settings/security',
};

export function normalizePathname(pathname: string): string {
  const trimmed = (pathname || '/').trim();
  if (!trimmed || trimmed === '/') return '/';
  const collapsed = trimmed.replace(/\/+/g, '/').replace(/\/+$/, '');
  return collapsed.startsWith('/') ? collapsed || '/' : `/${collapsed}`;
}

export function isPairPathname(pathname: string): boolean {
  const lower = normalizePathname(pathname).toLowerCase();
  return lower === '/pair' || lower.startsWith('/pair/');
}

export function isMalCallbackPathname(pathname: string): boolean {
  const lower = normalizePathname(pathname).toLowerCase();
  return lower === '/mal-callback' || lower.startsWith('/mal-callback/');
}

function normalizeConnectDeviceType(raw: string | null): ClientConnectDeviceType {
  const normalized = (raw || '').trim().toLowerCase();
  if (normalized === 'mobile' || normalized === 'tv' || normalized === 'desktop') {
    return normalized;
  }
  return 'desktop';
}

const LOOPBACK_REDIRECT_REGEX =
  /^http:\/\/(127\.0\.0\.1|localhost):([1-9][0-9]{0,4})\/kurosync-callback$/i;
const CUSTOM_SCHEME_REDIRECT_REGEX = /^kurosync:\/\/connect$/i;
const CONNECT_STATE_REGEX = /^[A-Za-z0-9._~-]{16,128}$/;

export function validateClientConnectRedirectUri(
  raw: string
): ClientConnectRedirectValidation {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'REDIRECT_URI MANCANTE O NON VALIDO.' };
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'REDIRECT_URI MANCANTE.' };
  }

  if (
    trimmed.includes('#') ||
    trimmed.includes('?') ||
    trimmed.includes('@') ||
    trimmed.includes('\\') ||
    /[\s\u0000-\u001F\u007F]/.test(trimmed)
  ) {
    return {
      ok: false,
      error:
        'REDIRECT_URI NON VALIDO: CREDENZIALI, QUERY, FRAMMENTI O CARATTERI NON CONSENTITI.',
    };
  }

  const loopbackMatch = LOOPBACK_REDIRECT_REGEX.exec(trimmed);
  if (loopbackMatch) {
    const host = loopbackMatch[1].toLowerCase();
    const portStr = loopbackMatch[2];
    const port = Number(portStr);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      return {
        ok: false,
        error: 'REDIRECT_URI NON VALIDO: PORTA LOOPBACK FUORI INTERVALLO (1-65535).',
      };
    }

    try {
      const parsed = new URL(trimmed);
      if (
        parsed.protocol !== 'http:' ||
        parsed.hostname !== host ||
        parsed.pathname !== '/kurosync-callback' ||
        parsed.username !== '' ||
        parsed.password !== '' ||
        parsed.hash !== '' ||
        parsed.search !== ''
      ) {
        return {
          ok: false,
          error: 'REDIRECT_URI NON VALIDO: FORMATO LOOPBACK NON SUPPORTATO.',
        };
      }
    } catch {
      return { ok: false, error: 'REDIRECT_URI NON VALIDO.' };
    }

    const displayTarget = `${host}:${port}`;
    return {
      ok: true,
      redirectUri: `http://${displayTarget}/kurosync-callback`,
      displayTarget,
      kind: 'loopback',
    };
  }

  if (CUSTOM_SCHEME_REDIRECT_REGEX.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (
        parsed.protocol !== 'kurosync:' ||
        parsed.hostname.toLowerCase() !== 'connect' ||
        parsed.port !== '' ||
        parsed.pathname !== '' ||
        parsed.username !== '' ||
        parsed.password !== '' ||
        parsed.hash !== '' ||
        parsed.search !== ''
      ) {
        return {
          ok: false,
          error: 'REDIRECT_URI NON VALIDO: USARE ESCLUSIVAMENTE KUROSYNC://CONNECT.',
        };
      }
    } catch {
      return { ok: false, error: 'REDIRECT_URI NON VALIDO.' };
    }

    return {
      ok: true,
      redirectUri: 'kurosync://connect',
      displayTarget: 'kurosync://connect',
      kind: 'custom-scheme',
    };
  }

  return {
    ok: false,
    error:
      'REDIRECT_URI NON AUTORIZZATO: CONSENTITI SOLO LOOPBACK HTTP (127.0.0.1 / LOCALHOST) SU /KUROSYNC-CALLBACK O KUROSYNC://CONNECT.',
  };
}

export function validateClientConnectState(raw: string): ClientConnectStateValidation {
  if (typeof raw !== 'string' || !CONNECT_STATE_REGEX.test(raw)) {
    return {
      ok: false,
      error:
        'PARAMETRO STATE NON VALIDO: RICHIESTI 16-128 CARATTERI [A-Z0-9._~-].',
    };
  }
  return { ok: true, state: raw };
}

export function buildClientConnectCallbackUrl(
  redirectUri: string,
  params: Record<string, string>
): string {
  const validated = validateClientConnectRedirectUri(redirectUri);
  if (!validated.ok) {
    throw new Error(validated.error);
  }
  const searchParams = new URLSearchParams(params);
  return `${validated.redirectUri}?${searchParams.toString()}`;
}

export function getDashboardTabPath(
  tab: DashboardTab,
  libraryTab?: LibraryTab,
  settingsSection?: SettingsSection
): string {
  if (tab === 'library' && libraryTab) {
    return LIBRARY_SUBTAB_PATHS[libraryTab];
  }
  if (tab === 'settings' && settingsSection) {
    return SETTINGS_SECTION_PATHS[settingsSection];
  }
  return DASHBOARD_TAB_PATHS[tab];
}

export function parseAppRoute(pathname: string, search: string = ''): AppRoute {
  const normalized = normalizePathname(pathname);
  const lower = normalized.toLowerCase();

  if (lower === '/pair' || lower.startsWith('/pair/')) {
    const params = new URLSearchParams(search);
    return {
      kind: 'pair',
      code: params.get('code') || '',
    };
  }

  if (lower === '/connect') {
    const params = new URLSearchParams(search);
    const deviceName = (params.get('device_name') || '').trim() || 'KuroTV Desktop';
    const platform = (params.get('platform') || '').trim() || 'desktop';
    return {
      kind: 'connect',
      redirectUri: params.get('redirect_uri') || '',
      state: params.get('state') || '',
      deviceName,
      deviceType: normalizeConnectDeviceType(params.get('device_type')),
      platform,
    };
  }

  if (lower === '/mal-callback' || lower.startsWith('/mal-callback/')) {
    return {
      kind: 'mal-callback',
      search: search || '?',
    };
  }

  if (lower === '/') {
    return {
      kind: 'dashboard',
      tab: 'library',
      libraryTab: 'continue_watching',
      canonicalPath: '/',
    };
  }

  if (lower === '/library' || lower === '/library/continue-watching' || lower === '/library/continue_watching') {
    return {
      kind: 'dashboard',
      tab: 'library',
      libraryTab: 'continue_watching',
      canonicalPath: '/library',
    };
  }

  if (lower === '/library/favorites') {
    return {
      kind: 'dashboard',
      tab: 'library',
      libraryTab: 'favorites',
      canonicalPath: '/library/favorites',
    };
  }

  if (lower === '/library/history') {
    return {
      kind: 'dashboard',
      tab: 'library',
      libraryTab: 'history',
      canonicalPath: '/library/history',
    };
  }

  if (lower === '/library/progress') {
    return {
      kind: 'dashboard',
      tab: 'library',
      libraryTab: 'progress',
      canonicalPath: '/library/progress',
    };
  }

  if (lower === '/library/searches') {
    return {
      kind: 'dashboard',
      tab: 'library',
      libraryTab: 'searches',
      canonicalPath: '/library/searches',
    };
  }

  if (lower === '/profiles') {
    return {
      kind: 'dashboard',
      tab: 'profiles',
      libraryTab: 'continue_watching',
      canonicalPath: '/profiles',
    };
  }

  if (lower === '/devices') {
    return {
      kind: 'dashboard',
      tab: 'devices',
      libraryTab: 'continue_watching',
      canonicalPath: '/devices',
    };
  }

  if (lower === '/mal') {
    return {
      kind: 'dashboard',
      tab: 'mal',
      libraryTab: 'continue_watching',
      canonicalPath: '/mal',
    };
  }

  if (lower === '/settings') {
    return {
      kind: 'dashboard',
      tab: 'settings',
      libraryTab: 'continue_watching',
      canonicalPath: '/settings',
    };
  }

  if (lower === '/settings/appearance' || lower === '/settings/aspetto') {
    return {
      kind: 'dashboard',
      tab: 'settings',
      libraryTab: 'continue_watching',
      settingsSection: 'appearance',
      canonicalPath: '/settings/appearance',
    };
  }

  if (lower === '/settings/themes' || lower === '/settings/temi') {
    return {
      kind: 'dashboard',
      tab: 'settings',
      libraryTab: 'continue_watching',
      settingsSection: 'themes',
      canonicalPath: '/settings/themes',
    };
  }

  if (lower === '/settings/player') {
    return {
      kind: 'dashboard',
      tab: 'settings',
      libraryTab: 'continue_watching',
      settingsSection: 'player',
      canonicalPath: '/settings/player',
    };
  }

  if (lower === '/settings/notifications' || lower === '/settings/notifiche') {
    return {
      kind: 'dashboard',
      tab: 'settings',
      libraryTab: 'continue_watching',
      settingsSection: 'notifications',
      canonicalPath: '/settings/notifications',
    };
  }

  if (lower === '/settings/downloads' || lower === '/settings/download') {
    return {
      kind: 'dashboard',
      tab: 'settings',
      libraryTab: 'continue_watching',
      settingsSection: 'downloads',
      canonicalPath: '/settings/downloads',
    };
  }

  if (lower === '/settings/source' || lower === '/settings/sorgente') {
    return {
      kind: 'dashboard',
      tab: 'settings',
      libraryTab: 'continue_watching',
      settingsSection: 'source',
      canonicalPath: '/settings/source',
    };
  }

  if (lower === '/settings/retention' || lower === '/settings/privacy') {
    return {
      kind: 'dashboard',
      tab: 'settings',
      libraryTab: 'continue_watching',
      settingsSection: 'retention',
      canonicalPath: '/settings/retention',
    };
  }

  if (
    lower === '/settings/database' ||
    lower === '/settings/maintenance' ||
    lower === '/settings/manutenzione'
  ) {
    return {
      kind: 'dashboard',
      tab: 'settings',
      libraryTab: 'continue_watching',
      settingsSection: 'database',
      canonicalPath: '/settings/database',
    };
  }

  if (lower === '/settings/security' || lower === '/settings/sicurezza') {
    return {
      kind: 'dashboard',
      tab: 'settings',
      libraryTab: 'continue_watching',
      settingsSection: 'security',
      canonicalPath: '/settings/security',
    };
  }

  if (lower === '/backup') {
    return {
      kind: 'dashboard',
      tab: 'backup',
      libraryTab: 'continue_watching',
      canonicalPath: '/backup',
    };
  }

  return {
    kind: 'dashboard',
    tab: 'library',
    libraryTab: 'continue_watching',
    canonicalPath: '/',
  };
}

export function getRouteTitle(route: AppRoute): string {
  if (route.kind === 'pair') {
    return 'ACCOPPIA TV — KUROSYNC';
  }
  if (route.kind === 'connect') {
    return 'AUTORIZZA DISPOSITIVO — KUROSYNC';
  }
  if (route.kind === 'mal-callback') {
    return 'MYANIMELIST — KUROSYNC';
  }
  switch (route.tab) {
    case 'library':
      if (route.libraryTab === 'favorites') return 'FAVORITES — LIBRERIA — KUROSYNC';
      if (route.libraryTab === 'history') return 'WATCH HISTORY — LIBRERIA — KUROSYNC';
      if (route.libraryTab === 'progress') return 'PROGRESSI EPISODI — LIBRERIA — KUROSYNC';
      if (route.libraryTab === 'searches') return 'CRONOLOGIA RICERCHE — LIBRERIA — KUROSYNC';
      return 'LIBRERIA — KUROSYNC';
    case 'profiles':
      return 'PROFILI — KUROSYNC';
    case 'devices':
      return 'DISPOSITIVI — KUROSYNC';
    case 'mal':
      return 'MYANIMELIST — KUROSYNC';
    case 'settings':
      if (route.settingsSection === 'appearance') return 'ASPETTO — IMPOSTAZIONI — KUROSYNC';
      if (route.settingsSection === 'themes') return 'TEMI & PALETTE — IMPOSTAZIONI — KUROSYNC';
      if (route.settingsSection === 'player') return 'PLAYER & ANISKIP — IMPOSTAZIONI — KUROSYNC';
      if (route.settingsSection === 'notifications') return 'NOTIFICHE — IMPOSTAZIONI — KUROSYNC';
      if (route.settingsSection === 'downloads') return 'DOWNLOAD — IMPOSTAZIONI — KUROSYNC';
      if (route.settingsSection === 'source') return 'SORGENTE ANIMEWORLD — IMPOSTAZIONI — KUROSYNC';
      if (route.settingsSection === 'retention') return 'PRIVACY & RETENTION — IMPOSTAZIONI — KUROSYNC';
      if (route.settingsSection === 'database') return 'DATABASE & MANUTENZIONE — IMPOSTAZIONI — KUROSYNC';
      if (route.settingsSection === 'security') return 'SICUREZZA & ACCESSO — IMPOSTAZIONI — KUROSYNC';
      return 'IMPOSTAZIONI — KUROSYNC';
    case 'backup':
      return 'BACKUP — KUROSYNC';
  }
}

export function isPlainLeftClick(event: {
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  defaultPrevented: boolean;
}): boolean {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey &&
    !event.defaultPrevented
  );
}
