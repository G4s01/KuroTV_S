import {
  DEFAULT_CONFIRM_SINGLE_EPISODE_DOWNLOAD,
  DEFAULT_NOTIFICATION_SETTINGS,
  normalizeConfirmSingleEpisodeDownload,
  normalizeNotificationSettings,
  type NotificationSettings,
} from '@kurotv/common/sync';
import {
  createDefaultThemeSettings,
  normalizeThemeSettings,
  type ThemeSettings,
} from '@kurotv/common/themes';

export type AniSkipMode = 'manual' | 'auto' | 'disabled';

export interface AniSkipSettingsValue {
  mode: AniSkipMode;
  enableOpening: boolean;
  enableEnding: boolean;
  enableRecap: boolean;
  buttonDuration: number;
}

export const DEFAULT_ANISKIP_SETTINGS_VALUE: AniSkipSettingsValue = {
  mode: 'manual',
  enableOpening: true,
  enableEnding: true,
  enableRecap: true,
  buttonDuration: 10,
};

export const ANISKIP_DURATION_OPTIONS: ReadonlyArray<{ value: number; label: string }> = [
  { value: 5, label: '5S' },
  { value: 10, label: '10S' },
  { value: 15, label: '15S' },
  { value: 20, label: '20S' },
  { value: 30, label: '30S' },
  { value: 45, label: '45S' },
  { value: 60, label: '60S' },
  { value: 0, label: '∞' },
];

export type PlayerTapDelayMs = 0 | 100 | 150 | 200 | 250;

export const PLAYER_TAP_DELAY_OPTIONS: ReadonlyArray<{ value: PlayerTapDelayMs; label: string }> = [
  { value: 0, label: 'OFF' },
  { value: 100, label: '100MS' },
  { value: 150, label: '150MS' },
  { value: 200, label: '200MS' },
  { value: 250, label: '250MS' },
];

export type EndingThresholdSeconds = 90 | 60 | 30 | 0;

export const ENDING_THRESHOLD_OPTIONS: ReadonlyArray<{ value: EndingThresholdSeconds; label: string }> = [
  { value: 90, label: '90S' },
  { value: 60, label: '60S' },
  { value: 30, label: '30S' },
  { value: 0, label: 'OFF' },
];

export type PreferredQuality = 'auto' | '1080p' | '720p' | '480p' | '360p';

export const PREFERRED_QUALITY_OPTIONS: ReadonlyArray<{ value: PreferredQuality; label: string }> = [
  { value: 'auto', label: 'AUTO' },
  { value: '1080p', label: '1080P' },
  { value: '720p', label: '720P' },
  { value: '480p', label: '480P' },
  { value: '360p', label: '360P' },
];

export const SOURCE_TLD_CHIPS = ['ac', 'so', 'tv'] as const;
export const DEFAULT_SOURCE_TLD = 'so';

export type HistoryRetentionDays = -1 | 0 | 30 | 60 | 90 | 180;

export const HISTORY_RETENTION_OPTIONS: ReadonlyArray<{
  value: HistoryRetentionDays;
  label: string;
  description: string;
}> = [
  {
    value: -1,
    label: 'OFF',
    description: 'CRONOLOGIA DISATTIVATA (NASCOSTA DAI TAB; CONTINUE WATCHING RESTA SEMPRE ATTIVO).',
  },
  {
    value: 30,
    label: '30GG',
    description: 'I CONTENUTI PIÙ VECCHI DI 30 GIORNI VENGONO ELIMINATI AUTOMATICAMENTE.',
  },
  {
    value: 60,
    label: '60GG',
    description: 'I CONTENUTI PIÙ VECCHI DI 60 GIORNI VENGONO ELIMINATI AUTOMATICAMENTE.',
  },
  {
    value: 90,
    label: '90GG',
    description: 'I CONTENUTI PIÙ VECCHI DI 90 GIORNI VENGONO ELIMINATI AUTOMATICAMENTE (PREDEFINITO).',
  },
  {
    value: 180,
    label: '180GG',
    description: 'I CONTENUTI PIÙ VECCHI DI 180 GIORNI VENGONO ELIMINATI AUTOMATICAMENTE.',
  },
  {
    value: 0,
    label: 'ON',
    description: 'CRONOLOGIA ATTIVA A TEMPO INDETERMINATO SENZA SCADENZA TEMPORALE.',
  },
];

export const SEARCH_RETENTION_OPTIONS: ReadonlyArray<{
  value: HistoryRetentionDays;
  label: string;
  description: string;
}> = [
  {
    value: -1,
    label: 'OFF',
    description: 'CRONOLOGIA RICERCHE DISATTIVATA (NON MEMORIZZA LE RICERCHE FUTURE).',
  },
  {
    value: 30,
    label: '30GG',
    description: 'LE RICERCHE PIÙ VECCHIE DI 30 GIORNI VENGONO ELIMINATE AUTOMATICAMENTE.',
  },
  {
    value: 60,
    label: '60GG',
    description: 'LE RICERCHE PIÙ VECCHIE DI 60 GIORNI VENGONO ELIMINATE AUTOMATICAMENTE.',
  },
  {
    value: 90,
    label: '90GG',
    description: 'LE RICERCHE PIÙ VECCHIE DI 90 GIORNI VENGONO ELIMINATE AUTOMATICAMENTE (PREDEFINITO).',
  },
  {
    value: 0,
    label: 'ON',
    description: 'CRONOLOGIA RICERCHE ATTIVA A TEMPO INDETERMINATO SENZA SCADENZA.',
  },
];

export interface ProfileSyncSettings {
  aniSkipSettings: AniSkipSettingsValue;
  playerTapDelayMs: PlayerTapDelayMs;
  autoplayNext: boolean;
  endingThresholdSeconds: EndingThresholdSeconds;
  preferredQuality: PreferredQuality;
  defaultServer: string;
  tld: string;
  customDomain: string;
  historyRetentionDays: HistoryRetentionDays;
  searchHistoryRetentionDays: HistoryRetentionDays;
  themeSettings: ThemeSettings;
  notificationSettings: NotificationSettings;
  confirmSingleEpisodeDownload: boolean;
}

export const DEFAULT_PROFILE_SYNC_SETTINGS: ProfileSyncSettings = {
  aniSkipSettings: { ...DEFAULT_ANISKIP_SETTINGS_VALUE },
  playerTapDelayMs: 200,
  autoplayNext: true,
  endingThresholdSeconds: 90,
  preferredQuality: 'auto',
  defaultServer: '9',
  tld: DEFAULT_SOURCE_TLD,
  customDomain: '',
  historyRetentionDays: 90,
  searchHistoryRetentionDays: 90,
  themeSettings: createDefaultThemeSettings(),
  notificationSettings: { ...DEFAULT_NOTIFICATION_SETTINGS },
  confirmSingleEpisodeDownload: DEFAULT_CONFIRM_SINGLE_EPISODE_DOWNLOAD,
};

function normalizeAniSkipSettings(raw: unknown): AniSkipSettingsValue {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_ANISKIP_SETTINGS_VALUE };
  }
  const obj = raw as Record<string, unknown>;
  const mode: AniSkipMode =
    obj.mode === 'manual' || obj.mode === 'auto' || obj.mode === 'disabled'
      ? obj.mode
      : DEFAULT_ANISKIP_SETTINGS_VALUE.mode;
  const durationNum =
    typeof obj.buttonDuration === 'number' && Number.isFinite(obj.buttonDuration)
      ? obj.buttonDuration
      : DEFAULT_ANISKIP_SETTINGS_VALUE.buttonDuration;
  const validDurations = ANISKIP_DURATION_OPTIONS.map((o) => o.value);
  const buttonDuration = validDurations.includes(durationNum)
    ? durationNum
    : DEFAULT_ANISKIP_SETTINGS_VALUE.buttonDuration;

  return {
    mode,
    enableOpening: obj.enableOpening !== false,
    enableEnding: obj.enableEnding !== false,
    enableRecap: obj.enableRecap !== false,
    buttonDuration,
  };
}

function normalizeRetention(raw: unknown, allowed: ReadonlyArray<HistoryRetentionDays>): HistoryRetentionDays {
  const num =
    typeof raw === 'number'
      ? raw
      : typeof raw === 'string' && raw.trim().length > 0
      ? Number(raw.trim())
      : NaN;
  if (Number.isFinite(num) && (allowed as readonly number[]).includes(num)) {
    return num as HistoryRetentionDays;
  }
  return 90;
}

export function parseSharedSettings(raw: Record<string, any> | undefined | null): ProfileSyncSettings {
  const src = raw && typeof raw === 'object' ? raw : {};

  const tapNum = Number(src.playerTapDelayMs);
  const tapDelay: PlayerTapDelayMs = ([0, 100, 150, 200, 250] as const).includes(
    tapNum as PlayerTapDelayMs
  )
    ? (tapNum as PlayerTapDelayMs)
    : 200;

  const endNum = Number(src.endingThresholdSeconds);
  const endingThreshold: EndingThresholdSeconds = ([90, 60, 30, 0] as const).includes(
    endNum as EndingThresholdSeconds
  )
    ? (endNum as EndingThresholdSeconds)
    : 90;

  const quality: PreferredQuality = (['auto', '1080p', '720p', '480p', '360p'] as const).includes(
    src.preferredQuality
  )
    ? src.preferredQuality
    : 'auto';

  const tldClean =
    typeof src.tld === 'string' && src.tld.trim().length > 0
      ? src.tld.replace(/^\.+/, '').trim().toLowerCase()
      : DEFAULT_SOURCE_TLD;

  const customDomain =
    typeof src.customDomain === 'string' ? src.customDomain.trim().replace(/\/+$/, '') : '';

  const defaultServer =
    typeof src.defaultServer === 'string' && src.defaultServer.trim().length > 0
      ? src.defaultServer.trim()
      : '9';

  return {
    aniSkipSettings: normalizeAniSkipSettings(src.aniSkipSettings),
    playerTapDelayMs: tapDelay,
    autoplayNext: src.autoplayNext !== false,
    endingThresholdSeconds: endingThreshold,
    preferredQuality: quality,
    defaultServer,
    tld: tldClean,
    customDomain,
    historyRetentionDays: normalizeRetention(
      src.historyRetentionDays,
      HISTORY_RETENTION_OPTIONS.map((o) => o.value)
    ),
    searchHistoryRetentionDays: normalizeRetention(
      src.searchHistoryRetentionDays,
      SEARCH_RETENTION_OPTIONS.map((o) => o.value)
    ),
    themeSettings: normalizeThemeSettings(src.themeSettings),
    notificationSettings: normalizeNotificationSettings(src.notificationSettings),
    confirmSingleEpisodeDownload: normalizeConfirmSingleEpisodeDownload(
      src.confirmSingleEpisodeDownload
    ),
  };
}

/**
 * Selects a standard AnimeWorld TLD and clears `customDomain` so KuroTV_M's
 * `AppStorage.setTld` contract replaces any previous custom base URL cleanly.
 */
export function buildSourceTldPatch(tld: string): { tld: string; customDomain: string } {
  const cleaned = tld.replace(/^\.+/, '').trim().toLowerCase() || DEFAULT_SOURCE_TLD;
  return {
    tld: cleaned,
    customDomain: '',
  };
}

export function validateAndNormalizeCustomDomain(
  rawUrl: string
): { ok: true; customDomain: string; tld?: string } | { ok: false; error: string } {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  if (!trimmed) {
    return { ok: true, customDomain: '' };
  }
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return { ok: false, error: 'INSERISCI UN DOMINIO VALIDO (ES. HTTPS://WWW.ANIMEWORLD.SO).' };
    }
    const parts = parsed.hostname.split('.');
    const extractedTld = parts[parts.length - 1]?.toLowerCase();
    return {
      ok: true,
      customDomain: `${parsed.protocol}//${parsed.host}${parsed.pathname === '/' ? '' : parsed.pathname}`.replace(
        /\/+$/,
        ''
      ),
      tld: extractedTld || undefined,
    };
  } catch {
    return { ok: false, error: 'URL NON VALIDO. USA IL FORMATO HTTPS://DOMINIO.ESTENSIONE.' };
  }
}
