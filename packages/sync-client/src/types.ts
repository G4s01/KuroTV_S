/**
 * KuroSync Client SDK - Type Definitions
 * Pure TypeScript, zero runtime dependencies.
 * Compatible with Hermes, React Native, Android TV, Node.js, and Web browsers.
 */

// ============================================================================
// Domain Entity Interfaces (Matching KuroTV_M MMKV Schemas)
// ============================================================================

export interface AnimeItem {
  id: string;
  title: string;
  japaneseTitle?: string | null;
  thumbnail: string;
  type?: string;
  releaseYear?: number;
  status?: string;
  totalEpisodes?: string | number;
  genres: string[];
  link: string;
  subOrDub?: string;
  updatedAt?: number;
}

export interface ContinueWatchingItem {
  animeId: string;
  title: string;
  thumbnail: string;
  episodeId: string;
  episodeNumber: number;
  totalEpisodes?: string | number;
  position: number;
  duration: number;
  percentage: number;
  updatedAt: number;
  dataId?: string;
  serverId?: string;
  isCaughtUp?: boolean;
  lastCheckedAt?: number;
}

export interface WatchHistoryItem {
  animeId: string;
  title: string;
  thumbnail: string;
  episodeId: string;
  episodeNumber: number;
  position: number;
  duration: number;
  progressPercent: number;
  updatedAt: number;
  isCompleted?: boolean;
  dataId?: string;
  serverId?: string;
}

export interface WatchProgressItem {
  animeId: string;
  animeTitle: string;
  thumbnail: string;
  episodeId: string;
  episodeNumber: number;
  totalEpisodes?: string | number;
  currentTime: number;
  duration: number;
  percentage: number;
  isCompleted: boolean;
  updatedAt: number;
  dataId?: string;
  serverId?: string;
}

export interface SearchHistoryItem {
  query: string;
  timestamp: number;
}

export type AniSkipMode = "manual" | "auto" | "disabled";

export interface AniSkipSettings {
  mode: AniSkipMode;
  enableOpening: boolean;
  enableEnding: boolean;
  enableRecap: boolean;
  buttonDuration: number;
}

export const DEFAULT_ANISKIP_SETTINGS: AniSkipSettings = {
  mode: "manual",
  enableOpening: true,
  enableEnding: true,
  enableRecap: true,
  buttonDuration: 10,
};

export type PlayerTapDelayMs = 0 | 100 | 150 | 200 | 250;

export const PLAYER_TAP_DELAY_VALUES: readonly PlayerTapDelayMs[] = [
  0, 100, 150, 200, 250,
];

export const DEFAULT_PLAYER_TAP_DELAY_MS: PlayerTapDelayMs = 200;

/**
 * Normalizes untrusted playerTapDelayMs values to one of the supported presets
 * (0 | 100 | 150 | 200 | 250), defaulting to 200ms on non-finite or invalid input.
 */
export function normalizePlayerTapDelayMs(value: unknown): PlayerTapDelayMs {
  const numeric =
    typeof value === "number"
      ? value
      : typeof value === "string" && /^(0|100|150|200|250)$/.test(value.trim())
      ? Number(value.trim())
      : NaN;

  if (
    Number.isFinite(numeric) &&
    (PLAYER_TAP_DELAY_VALUES as readonly number[]).includes(numeric)
  ) {
    return numeric === 0 ? 0 : (numeric as PlayerTapDelayMs);
  }

  return DEFAULT_PLAYER_TAP_DELAY_MS;
}

export type MalAutoSyncMode = "off" | "episodes" | "completed_only";
export type MalAudioPreference = "ask" | "sub" | "ita";

export const DEFAULT_MAL_WATCHING_THRESHOLD_EPISODES = 3;
export const MIN_MAL_WATCHING_THRESHOLD_EPISODES = 1;
export const MAX_MAL_WATCHING_THRESHOLD_EPISODES = 24;

export interface MalSettings {
  autoSyncMode: MalAutoSyncMode;
  autoSyncOnComplete: boolean;
  watchingThresholdEnabled: boolean;
  watchingThresholdEpisodes: number;
  audioPreference: MalAudioPreference;
}

export const DEFAULT_MAL_SETTINGS: MalSettings = {
  autoSyncMode: "off",
  autoSyncOnComplete: false,
  watchingThresholdEnabled: false,
  watchingThresholdEpisodes: DEFAULT_MAL_WATCHING_THRESHOLD_EPISODES,
  audioPreference: "ask",
};

/**
 * Normalizes untrusted MyAnimeList app settings so mode, completion fallback flag,
 * episode threshold (1..24), and audio preference remain consistent across clients.
 */
export function normalizeMalSettings(value: unknown): MalSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ...DEFAULT_MAL_SETTINGS };
  }

  const raw = value as Record<string, unknown>;

  let autoSyncMode: MalAutoSyncMode = DEFAULT_MAL_SETTINGS.autoSyncMode;
  if (
    raw.autoSyncMode === "off" ||
    raw.autoSyncMode === "episodes" ||
    raw.autoSyncMode === "completed_only"
  ) {
    autoSyncMode = raw.autoSyncMode;
  } else if (typeof raw.autoSyncOnComplete === "boolean") {
    autoSyncMode = raw.autoSyncOnComplete ? "episodes" : "off";
  }

  const rawThreshold = raw.watchingThresholdEpisodes;
  const numericThreshold =
    typeof rawThreshold === "number"
      ? rawThreshold
      : typeof rawThreshold === "string" && rawThreshold.trim().length > 0
      ? Number(rawThreshold.trim())
      : NaN;

  const watchingThresholdEpisodes = Number.isFinite(numericThreshold)
    ? Math.max(
        MIN_MAL_WATCHING_THRESHOLD_EPISODES,
        Math.min(MAX_MAL_WATCHING_THRESHOLD_EPISODES, Math.round(numericThreshold))
      )
    : DEFAULT_MAL_WATCHING_THRESHOLD_EPISODES;

  const audioPreference: MalAudioPreference =
    raw.audioPreference === "sub" ||
    raw.audioPreference === "ita" ||
    raw.audioPreference === "ask"
      ? raw.audioPreference
      : DEFAULT_MAL_SETTINGS.audioPreference;

  return {
    autoSyncMode,
    autoSyncOnComplete: autoSyncMode !== "off",
    watchingThresholdEnabled: Boolean(raw.watchingThresholdEnabled),
    watchingThresholdEpisodes,
    audioPreference,
  };
}

import {
  type AppThemeFamily,
  type AppThemeMode,
  type ThemeColors,
  type ThemeSettings,
} from "./themePresets";

export * from "./colorUtils";
export * from "./themePresets";

// ============================================================================
// Notification Settings (matching KuroTV_M src/services/notifications/types.ts)
// ============================================================================

export type EpisodeCheckIntervalMinutes = 15 | 30 | 60 | 180 | 360 | 720 | 1440;
export type UpdateCheckIntervalMinutes = 60 | 360 | 720 | 1440 | 4320 | 10080;

export const EPISODE_CHECK_INTERVAL_VALUES: readonly EpisodeCheckIntervalMinutes[] = [
  15, 30, 60, 180, 360, 720, 1440,
];

export const UPDATE_CHECK_INTERVAL_VALUES: readonly UpdateCheckIntervalMinutes[] = [
  60, 360, 720, 1440, 4320, 10080,
];

export interface NotificationSettings {
  enabled: boolean;
  episodesEnabled: boolean;
  includeFavorites: boolean;
  episodeCheckIntervalMinutes: EpisodeCheckIntervalMinutes;
  updatesEnabled: boolean;
  updateCheckIntervalMinutes: UpdateCheckIntervalMinutes;
}

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabled: true,
  episodesEnabled: true,
  includeFavorites: false,
  episodeCheckIntervalMinutes: 60,
  updatesEnabled: true,
  updateCheckIntervalMinutes: 720,
};

export function normalizeEpisodeCheckInterval(value: unknown): EpisodeCheckIntervalMinutes {
  if (typeof value === "number" && Number.isFinite(value)) {
    for (const candidate of EPISODE_CHECK_INTERVAL_VALUES) {
      if (candidate === value) return candidate;
    }
  }
  return DEFAULT_NOTIFICATION_SETTINGS.episodeCheckIntervalMinutes;
}

export function normalizeUpdateCheckInterval(value: unknown): UpdateCheckIntervalMinutes {
  if (typeof value === "number" && Number.isFinite(value)) {
    for (const candidate of UPDATE_CHECK_INTERVAL_VALUES) {
      if (candidate === value) return candidate;
    }
  }
  return DEFAULT_NOTIFICATION_SETTINGS.updateCheckIntervalMinutes;
}

/**
 * Normalizes untrusted notification settings while strictly preserving `false` booleans.
 * Excludes OS permissions, battery prompt flags, and runtime `NOTIFICATION_STATE`.
 */
export function normalizeNotificationSettings(value: unknown): NotificationSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ...DEFAULT_NOTIFICATION_SETTINGS };
  }
  const raw = value as Record<string, unknown>;
  return {
    enabled:
      typeof raw.enabled === "boolean"
        ? raw.enabled
        : DEFAULT_NOTIFICATION_SETTINGS.enabled,
    episodesEnabled:
      typeof raw.episodesEnabled === "boolean"
        ? raw.episodesEnabled
        : DEFAULT_NOTIFICATION_SETTINGS.episodesEnabled,
    includeFavorites:
      typeof raw.includeFavorites === "boolean"
        ? raw.includeFavorites
        : DEFAULT_NOTIFICATION_SETTINGS.includeFavorites,
    episodeCheckIntervalMinutes: normalizeEpisodeCheckInterval(raw.episodeCheckIntervalMinutes),
    updatesEnabled:
      typeof raw.updatesEnabled === "boolean"
        ? raw.updatesEnabled
        : DEFAULT_NOTIFICATION_SETTINGS.updatesEnabled,
    updateCheckIntervalMinutes: normalizeUpdateCheckInterval(raw.updateCheckIntervalMinutes),
  };
}

export function formatIntervalShort(minutes: number): string {
  if (minutes < 60) return `${minutes}M`;
  if (minutes < 1440) {
    const hours = Math.round(minutes / 60);
    return `${hours}H`;
  }
  const days = Math.round(minutes / 1440);
  return `${days}GG`;
}

export function formatIntervalLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} MINUTI`;
  if (minutes === 60) return "1 ORA";
  if (minutes < 1440) return `${Math.round(minutes / 60)} ORE`;
  if (minutes === 1440) return "24 ORE";
  return `${Math.round(minutes / 1440)} GIORNI`;
}

// ============================================================================
// Download Confirmation Preference (matching KuroTV_M DownloadSettings)
// ============================================================================

export const DEFAULT_CONFIRM_SINGLE_EPISODE_DOWNLOAD = false;

/**
 * Normalizes `confirmSingleEpisodeDownload`: preserves `false` explicitly and
 * returns `false` for any non-boolean input.
 */
export function normalizeConfirmSingleEpisodeDownload(raw: unknown): boolean {
  return typeof raw === "boolean" ? raw : DEFAULT_CONFIRM_SINGLE_EPISODE_DOWNLOAD;
}

export type { AppThemeFamily, AppThemeMode, ThemeColors, ThemeSettings };

export interface SharedSettings {
  aniSkipSettings?: AniSkipSettings;
  endingThresholdSeconds?: number;
  preferredQuality?: string;
  autoplayNext?: boolean;
  defaultServer?: string;
  tld?: string;
  customDomain?: string;
  historyRetentionDays?: number;
  searchHistoryRetentionDays?: number;
  playerTapDelayMs?: PlayerTapDelayMs | number;
  malSettings?: MalSettings;
  themeSettings?: ThemeSettings;
  notificationSettings?: NotificationSettings;
  confirmSingleEpisodeDownload?: boolean;
  search_history?: SearchHistoryItem[];
  [key: string]: any;
}

export interface MalAuthSyncRecord {
  profileId?: string;
  clientId: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  tokenType: string;
  username?: string;
  userId?: number;
  picture?: string;
  updatedAt: number;
}

// ============================================================================
// API DTOs (Request / Response Contracts)
// ============================================================================

export interface KuroSyncClientOptions {
  baseUrl: string;
  deviceToken?: string;
}

export interface ClientHealthResponse {
  ok: boolean;
  initialized: boolean;
  version: string;
  error?: string;
}

export interface DeviceLoginRequest {
  password: string;
  profileId: string;
  deviceName?: string;
  deviceType?: "mobile" | "tv" | "desktop" | "web" | string;
  platform?: string;
}

export interface DeviceLoginResponse {
  ok: boolean;
  deviceToken: string;
  deviceId: string;
  profile: {
    id: string;
    name: string;
  };
}

export interface PairingStartRequest {
  deviceName: string;
  deviceType?: "tv" | "mobile" | "desktop" | string;
  platform?: string;
}

export interface PairingStartResponse {
  code: string;
  pairSecret: string;
  expiresIn: number;
  verifyUrl: string;
}

export interface PairingStatusResponse {
  status: "pending" | "approved" | "expired" | "consumed" | string;
  deviceToken?: string;
  deviceId?: string;
  profileId?: string;
  profileName?: string;
}

export interface PairingApproveRequest {
  code: string;
  profileId: string;
  deviceLabel?: string;
}

export interface PairingApproveResponse {
  ok: boolean;
  deviceId: string;
}

export interface TokenExchangeRequest {
  token: string;
  deviceName?: string;
  deviceType?: "mobile" | "tv" | "desktop" | string;
  platform?: string;
}

export interface TokenExchangeResponse {
  ok: boolean;
  deviceToken: string;
  deviceId: string;
  profileId: string;
}

export interface LogoutResponse {
  ok: boolean;
  message: string;
}

export interface TombstoneItem {
  type:
    | "favorite"
    | "continue_watching"
    | "watch_history"
    | "watch_progress"
    | "shared_settings"
    | "search_history"
    | "mal_auth"
    | string;
  key: string;
  deletedAt: number;
}

export interface DeltaPushDeletion {
  type:
    | "favorite"
    | "continue_watching"
    | "watch_history"
    | "watch_progress"
    | "shared_settings"
    | "search_history"
    | "mal_auth"
    | string;
  key: string;
  deletedAt?: number;
}

export interface DeltaPushRequest {
  favorites?: AnimeItem[];
  continueWatching?: ContinueWatchingItem[];
  watchHistory?: WatchHistoryItem[];
  watchProgress?: WatchProgressItem[];
  sharedSettings?: Record<string, any>;
  searchHistory?: SearchHistoryItem[];
  malAuth?: MalAuthSyncRecord | null;
  deletions?: DeltaPushDeletion[];
}

export interface DeltaPushResponse {
  ok: boolean;
  serverTime: number;
  appliedCount: number;
}

export interface RemotePullResponse {
  serverTime: number;
  profile?: { id: string; name: string };
  deltas: {
    favorites: AnimeItem[];
    continueWatching: ContinueWatchingItem[];
    watchHistory: WatchHistoryItem[];
    watchProgress: WatchProgressItem[];
    sharedSettings: Record<string, any>;
    searchHistory: SearchHistoryItem[];
    malAuth?: MalAuthSyncRecord | null;
  };
  tombstones: TombstoneItem[];
}

export interface BackupExportData {
  version: number;
  exportedAt: number;
  profiles: any[];
  favorites: any[];
  continueWatching: any[];
  watchHistory: any[];
  watchProgress: any[];
  sharedSettings: any[];
  malAuth?: any[];
  tombstones: any[];
}

export interface BackupImportResponse {
  ok: boolean;
  restoredCount: number;
}

export interface ProfileItem {
  id: string;
  name: string;
  avatarColor: string;
  avatar_color?: string;
  created_at?: number;
  updated_at?: number;
}

export interface SwitchProfileResponse {
  ok: boolean;
  profileId: string;
  profile: ProfileItem;
}

export interface CreateProfileRequest {
  name: string;
  avatarColor?: string;
}

export interface UpdateProfileRequest {
  name?: string;
  avatarColor?: string;
}

export interface ProfileMutationResponse {
  ok: boolean;
  profile: ProfileItem;
}

export interface DeleteProfileResponse {
  ok: boolean;
  deletedId: string;
}

export type DeviceType = "tv" | "mobile" | "desktop" | "web" | string;

export interface DeviceItem {
  id: string;
  profile_id: string;
  profile_name?: string | null;
  name: string;
  device_type: DeviceType;
  platform: string;
  last_seen_at: number;
  created_at: number;
  revoked_at: number | null;
  is_current?: boolean;
}

export interface ListDevicesResponse {
  ok: boolean;
  devices: DeviceItem[];
  currentDeviceId?: string;
}

export interface UpdateDeviceRequest {
  name?: string;
  profileId?: string;
}

export interface UpdateDeviceResponse {
  ok: boolean;
  device: DeviceItem;
}

export interface RevokeDeviceResponse {
  ok: boolean;
  revokedId?: string;
  revokedAt?: number;
  deletedId?: string;
  purged?: boolean;
}

export interface DeleteDeviceResponse {
  ok: boolean;
  deletedId: string;
  purged: boolean;
}

export interface PurgeRevokedDevicesResponse {
  ok: boolean;
  purgedCount: number;
}

export interface RevokeWebSessionsRequest {
  profileId?: string;
  includeCurrent?: boolean;
}

export interface RevokeWebSessionsResponse {
  ok: boolean;
  revokedCount: number;
  revokedAt: number;
}

export interface AdminStatsResponse {
  ok: boolean;
  generatedAt: number;
  counts: {
    profiles: number;
    devices: {
      total: number;
      active: number;
      revoked: number;
      mobile: number;
      tv: number;
      desktop?: number;
      web: number;
    };
    favorites: number;
    continueWatching: number;
    watchHistory: number;
    watchProgress: number;
    sharedSettings: number;
    malAuth: number;
    tombstones: {
      total: number;
      expired: number;
    };
    pairingCodes: {
      total: number;
      pending: number;
      expired: number;
    };
  };
  retention: {
    tombstoneDays: number;
    pairingHours: number;
  };
}

export interface AdminMaintenanceResponse {
  ok: boolean;
  purgedTombstones: number;
  purgedPairingCodes: number;
  ranAt: number;
}

export interface ClearTombstonesRequest {
  profileId: string;
  entityType?: string;
  entityKey?: string;
}

export interface ClearTombstonesResponse {
  ok: boolean;
  profileId: string;
  deletedCount: number;
}

// ============================================================================
// Local Storage & Merge Engine State
// ============================================================================

export interface LocalStorageState {
  favorites: AnimeItem[];
  continueWatching: ContinueWatchingItem[];
  watchHistory: WatchHistoryItem[];
  watchProgress: WatchProgressItem[];
  sharedSettings: Record<string, any>;
  searchHistory: SearchHistoryItem[];
  malAuth?: MalAuthSyncRecord | null;
}

export interface MergeResult {
  state: LocalStorageState;
  appliedDeletions: number;
  appliedUpserts: number;
}
