/**
 * KuroSync Web Console Typed API Client
 * Wraps backend endpoints with token injection and error handling.
 */

export interface HealthResponse {
  ok: boolean;
  initialized: boolean;
  version: string;
  error?: string;
}

export interface SetupResponse {
  ok: boolean;
  profileId?: string;
  sessionToken?: string;
  token?: string;
  deviceId?: string;
  recoveryKey?: string;
  profile?: { id: string; name: string };
  error?: string;
  message?: string;
}

export interface RecoveryStatusResponse {
  ok: boolean;
  adminSecretActive: boolean;
  recoveryConfigured: boolean;
}

export interface SecurityStatusResponse {
  ok: boolean;
  adminSecretActive: boolean;
  recoveryConfigured: boolean;
  updatedAt: number | null;
}

export interface LoginResponse {
  ok: boolean;
  token?: string;
  sessionToken?: string;
  deviceId?: string;
  profileId?: string;
  profile?: { id: string; name: string };
  error?: string;
  message?: string;
}

export type DeviceType = 'tv' | 'mobile' | 'desktop' | 'web';

export interface PairInfoResponse {
  ok: boolean;
  code: string;
  deviceName: string;
  deviceType: 'tv' | 'mobile' | 'desktop';
  platform: string;
  status: 'pending' | 'approved' | 'expired' | 'consumed';
  expiresAt: number;
  error?: string;
}

export interface ProfileRecord {
  id: string;
  name: string;
  avatarColor: string;
  avatar_color?: string;
  created_at: number;
  updated_at: number;
}

export interface DeviceRecord {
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

export interface ContinueWatchingViewItem {
  animeId: string;
  title: string;
  thumbnail?: string;
  episodeId: string;
  episodeNumber: number;
  totalEpisodes?: number;
  position: number;
  duration: number;
  percentage: number;
  isCaughtUp: boolean;
  lastCheckedAt?: number;
  updatedAt?: number;
}

export interface FavoriteViewItem {
  id: string;
  title: string;
  japaneseTitle?: string;
  thumbnail?: string;
  type?: string;
  releaseYear?: string;
  status?: string;
  totalEpisodes?: number;
  genres?: string[];
  link?: string;
  subOrDub?: string;
  updatedAt?: number;
}

export interface WatchHistoryViewItem {
  animeId: string;
  title: string;
  thumbnail?: string;
  episodeId: string;
  episodeNumber: number;
  position: number;
  duration: number;
  progressPercent: number;
  isCompleted: boolean;
  updatedAt?: number;
}

export interface WatchProgressViewItem {
  animeId: string;
  animeTitle: string;
  thumbnail?: string;
  episodeId: string;
  episodeNumber: number;
  totalEpisodes?: string | number;
  currentTime: number;
  duration: number;
  percentage: number;
  isCompleted: boolean;
  updatedAt?: number;
  dataId?: string;
  serverId?: string;
}

export interface SearchHistoryViewItem {
  query: string;
  timestamp: number;
}

export interface TombstoneViewItem {
  type: string;
  key: string;
  deletedAt: number;
}

export interface PullLibraryResponse {
  serverTime: number;
  profile: { id: string; name: string };
  deltas: {
    favorites: FavoriteViewItem[];
    continueWatching: ContinueWatchingViewItem[];
    watchHistory: WatchHistoryViewItem[];
    watchProgress: WatchProgressViewItem[];
    sharedSettings: Record<string, any>;
    searchHistory: SearchHistoryViewItem[];
    malAuth?: any | null;
  };
  tombstones: TombstoneViewItem[];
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

export interface MalAccountSummary {
  profileId: string;
  profileName: string;
  avatarColor: string;
  connected: boolean;
  clientId: string | null;
  tokenType: string | null;
  expiresAt: number | null;
  isExpired: boolean;
  username: string | null;
  userId: number | null;
  picture: string | null;
  updatedAt: number | null;
  serverUpdatedAt: number | null;
  revokedAt: number | null;
}

export class KuroSyncApi {
  private token: string | null = null;
  private activeProfileId: string | null = null;

  constructor() {
    if (typeof window !== 'undefined' && window.localStorage) {
      this.token = localStorage.getItem('kurosync_token');
      this.activeProfileId = localStorage.getItem('kurosync_profile_id');
    }
  }

  public setToken(token: string | null) {
    this.token = token;
    if (typeof window !== 'undefined' && window.localStorage) {
      if (token) {
        localStorage.setItem('kurosync_token', token);
      } else {
        localStorage.removeItem('kurosync_token');
      }
    }
  }

  public getToken(): string | null {
    return this.token;
  }

  public setActiveProfileId(profileId: string | null) {
    this.activeProfileId = profileId;
    if (typeof window !== 'undefined' && window.localStorage) {
      if (profileId) {
        localStorage.setItem('kurosync_profile_id', profileId);
      } else {
        localStorage.removeItem('kurosync_profile_id');
      }
    }
  }

  public getActiveProfileId(): string | null {
    return this.activeProfileId;
  }

  public async logout(): Promise<void> {
    try {
      if (this.token) {
        await this.request('/api/auth/logout', { method: 'POST' });
      }
    } catch (e) {
      console.warn('Backend logout notification failed:', e);
    } finally {
      this.setToken(null);
      this.setActiveProfileId(null);
    }
  }

  /**
   * Generate Ephemeral Single-Use QR Connect Token
   */
  public async createQrToken(
    profileId?: string,
    device?: {
      deviceName?: string;
      deviceType?: 'mobile' | 'tv' | 'desktop';
      platform?: string;
    }
  ): Promise<{
    ok: boolean;
    qrToken: string;
    expiresAt: number;
    expiresInSeconds: number;
    profileId: string;
  }> {
    const body: Record<string, string> = {};
    if (profileId !== undefined) body.profileId = profileId;
    if (device?.deviceName !== undefined) body.deviceName = device.deviceName;
    if (device?.deviceType !== undefined) body.deviceType = device.deviceType;
    if (device?.platform !== undefined) body.platform = device.platform;

    return this.request<{
      ok: boolean;
      qrToken: string;
      expiresAt: number;
      expiresInSeconds: number;
      profileId: string;
    }>('/api/auth/qr-token', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  private async request<T>(
    path: string,
    options: RequestInit = {}
  ): Promise<T> {
    const headers = new Headers(options.headers || {});
    headers.set('Accept', 'application/json');

    if (this.token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${this.token}`);
    }

    if (this.activeProfileId && !headers.has('X-Profile-Id')) {
      headers.set('X-Profile-Id', this.activeProfileId);
    }

    if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const response = await fetch(path, {
      ...options,
      headers,
    });

    const data: any = await response.json().catch(() => ({}));

    if (!response.ok) {
      const errorMsg =
        (data && (data.error || data.message)) ||
        `HTTP ${response.status}: ${response.statusText}`;
      const err = new Error(errorMsg);
      (err as any).status = response.status;
      (err as any).data = data;
      throw err;
    }

    return data as T;
  }

  /**
   * Check reachability and initialization status
   */
  public async checkHealth(): Promise<HealthResponse> {
    return this.request<HealthResponse>('/api/health');
  }

  /**
   * First-run Zero-Config Setup
   */
  public async setup(
    masterPassword: string,
    initialProfileName: string = 'Principale',
    avatarColor: string = '#E50914'
  ): Promise<SetupResponse> {
    const res = await this.request<SetupResponse>('/api/setup', {
      method: 'POST',
      body: JSON.stringify({
        masterPassword,
        initialProfileName,
        avatarColor,
        createSession: true,
      }),
    });

    if (res.sessionToken || res.token) {
      this.setToken(res.sessionToken || res.token || null);
    }
    if (res.profileId) {
      this.setActiveProfileId(res.profileId);
    }
    return res;
  }

  /**
   * Master Password Login
   */
  public async login(password: string): Promise<LoginResponse> {
    const res = await this.request<LoginResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    });

    if (res.sessionToken || res.token) {
      this.setToken(res.sessionToken || res.token || null);
    }
    if (res.profileId) {
      this.setActiveProfileId(res.profileId);
    }
    return res;
  }

  /**
   * Password & Recovery Key Management
   */
  public async getRecoveryStatus(): Promise<RecoveryStatusResponse> {
    return this.request<RecoveryStatusResponse>('/api/auth/recovery-status');
  }

  public async getSecurityStatus(): Promise<SecurityStatusResponse> {
    return this.request<SecurityStatusResponse>('/api/auth/security');
  }

  public async changeMasterPassword(
    currentPassword: string,
    newPassword: string
  ): Promise<{ ok: boolean; revokedWebSessions: number; message: string }> {
    return this.request<{ ok: boolean; revokedWebSessions: number; message: string }>(
      '/api/auth/change-password',
      {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      }
    );
  }

  public async regenerateRecoveryKey(
    password: string
  ): Promise<{ ok: boolean; recoveryKey: string }> {
    return this.request<{ ok: boolean; recoveryKey: string }>(
      '/api/auth/recovery-key/regenerate',
      {
        method: 'POST',
        body: JSON.stringify({ password }),
      }
    );
  }

  public async resetPasswordWithRecoveryKey(
    recoveryKey: string,
    newPassword: string
  ): Promise<{ ok: boolean; recoveryKey: string; revokedWebSessions: number; message: string }> {
    return this.request<{
      ok: boolean;
      recoveryKey: string;
      revokedWebSessions: number;
      message: string;
    }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ recoveryKey, newPassword }),
    });
  }

  /**
   * Inspect pairing code metadata without private secret
   */
  public async getPairInfo(code: string): Promise<PairInfoResponse> {
    return this.request<PairInfoResponse>(
      `/api/pair/info?code=${encodeURIComponent(code.trim())}`
    );
  }

  /**
   * Approve TV pairing code
   */
  public async approvePair(
    code: string,
    profileId: string,
    deviceLabel?: string
  ): Promise<{ ok: boolean; deviceId: string }> {
    return this.request<{ ok: boolean; deviceId: string }>('/api/pair/approve', {
      method: 'POST',
      body: JSON.stringify({
        code: code.trim().toUpperCase(),
        profileId,
        deviceLabel: deviceLabel?.trim(),
      }),
    });
  }

  /**
   * Profiles CRUD
   */
  public async listProfiles(): Promise<{ ok: boolean; profiles: ProfileRecord[] }> {
    return this.request<{ ok: boolean; profiles: ProfileRecord[] }>('/api/profiles');
  }

  public async createProfile(
    name: string,
    avatarColor: string = '#E50914'
  ): Promise<{ ok: boolean; profile: ProfileRecord }> {
    return this.request<{ ok: boolean; profile: ProfileRecord }>('/api/profiles', {
      method: 'POST',
      body: JSON.stringify({ name, avatarColor }),
    });
  }

  public async updateProfile(
    id: string,
    data: { name?: string; avatarColor?: string }
  ): Promise<{ ok: boolean; profile: ProfileRecord }> {
    return this.request<{ ok: boolean; profile: ProfileRecord }>(
      `/api/profiles/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(data),
      }
    );
  }

  public async deleteProfile(id: string): Promise<{ ok: boolean; deletedId: string }> {
    return this.request<{ ok: boolean; deletedId: string }>(`/api/profiles/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  /**
   * Connected Devices
   */
  public async listDevices(
    profileId?: string,
    deviceType?: DeviceType
  ): Promise<{ ok: boolean; devices: DeviceRecord[]; currentDeviceId?: string }> {
    const params = new URLSearchParams();
    if (profileId) params.set('profileId', profileId);
    if (deviceType) params.set('deviceType', deviceType);
    const qs = params.toString();
    return this.request<{ ok: boolean; devices: DeviceRecord[]; currentDeviceId?: string }>(
      `/api/devices${qs ? `?${qs}` : ''}`
    );
  }

  public async revokeDevice(id: string): Promise<{ ok: boolean; revokedId?: string; revokedAt?: number; deletedId?: string; purged?: boolean }> {
    return this.request<{ ok: boolean; revokedId?: string; revokedAt?: number; deletedId?: string; purged?: boolean }>(
      `/api/devices/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
      }
    );
  }

  public async deleteDevicePermanently(id: string): Promise<{ ok: boolean; deletedId: string; purged: boolean }> {
    return this.request<{ ok: boolean; deletedId: string; purged: boolean }>(
      `/api/devices/${encodeURIComponent(id)}?purge=true`,
      {
        method: 'DELETE',
      }
    );
  }

  public async purgeRevokedDevices(
    profileId?: string,
    deviceType?: DeviceType
  ): Promise<{ ok: boolean; purgedCount: number }> {
    const params = new URLSearchParams();
    if (profileId) params.set('profileId', profileId);
    if (deviceType) params.set('deviceType', deviceType);
    const qs = params.toString();
    return this.request<{ ok: boolean; purgedCount: number }>(
      `/api/devices/revoked${qs ? `?${qs}` : ''}`,
      {
        method: 'DELETE',
      }
    );
  }

  public async revokeWebSessions(options?: {
    profileId?: string;
    includeCurrent?: boolean;
  }): Promise<{ ok: boolean; revokedCount: number; revokedAt: number }> {
    return this.request<{ ok: boolean; revokedCount: number; revokedAt: number }>(
      '/api/devices/revoke-web',
      {
        method: 'POST',
        body: JSON.stringify(options || {}),
      }
    );
  }

  public async updateDevice(
    id: string,
    data: { name?: string; profileId?: string }
  ): Promise<{ ok: boolean; device: DeviceRecord }> {
    return this.request<{ ok: boolean; device: DeviceRecord }>(
      `/api/devices/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(data),
      }
    );
  }

  /**
   * Delta Sync & Library
   */
  public async pullLibrary(since: number = 0, profileId?: string): Promise<PullLibraryResponse> {
    const prof = profileId || this.activeProfileId;
    const url = prof
      ? `/api/sync/pull?since=${since}&profileId=${encodeURIComponent(prof)}`
      : `/api/sync/pull?since=${since}`;
    return this.request<PullLibraryResponse>(url);
  }

  public async pushDelta(payload: {
    favorites?: any[];
    continueWatching?: any[];
    watchHistory?: any[];
    watchProgress?: any[];
    sharedSettings?: Record<string, any>;
    searchHistory?: any[];
    malAuth?: any | null;
    deletions?: Array<{ type: string; key: string; deletedAt?: number }>;
    profileId?: string;
  }): Promise<{ ok: boolean; serverTime: number; appliedCount: number }> {
    const prof = payload.profileId || this.activeProfileId;
    return this.request<{ ok: boolean; serverTime: number; appliedCount: number }>('/api/sync/push', {
      method: 'POST',
      body: JSON.stringify({ ...payload, profileId: prof || undefined }),
    });
  }

  public async deleteLibraryItem(
    type: 'continue_watching' | 'favorite' | 'watch_history' | 'watch_progress',
    key: string,
    profileId?: string
  ): Promise<void> {
    await this.pushDelta({
      profileId: profileId || this.activeProfileId || undefined,
      deletions: [{ type, key, deletedAt: Date.now() }],
    });
  }

  public async deleteLibraryBatch(
    deletions: Array<{ type: string; key: string; deletedAt?: number }>,
    options?: {
      profileId?: string;
      searchHistory?: SearchHistoryViewItem[];
    }
  ): Promise<{ ok: boolean; serverTime: number; appliedCount: number }> {
    const now = Date.now();
    return this.pushDelta({
      profileId: options?.profileId || this.activeProfileId || undefined,
      searchHistory: options?.searchHistory,
      deletions: deletions.map((d) => ({
        type: d.type,
        key: d.key,
        deletedAt: d.deletedAt ?? now,
      })),
    });
  }

  /**
   * Backup & Restore
   */
  public async exportBackup(profileId?: string): Promise<any> {
    const url = profileId
      ? `/api/sync/export?profileId=${encodeURIComponent(profileId)}`
      : '/api/sync/export';
    return this.request<any>(url);
  }

  public async importBackup(
    payload: any
  ): Promise<{ ok: boolean; restoredCount: number; message?: string; counts?: any }> {
    return this.request<{ ok: boolean; restoredCount: number; message?: string; counts?: any }>(
      '/api/sync/import',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  }

  /**
   * MyAnimeList Per-Profile Accounts & OAuth Management
   */
  public async listMalAccounts(
    profileId?: string
  ): Promise<{ ok: boolean; accounts: MalAccountSummary[] }> {
    const url = profileId
      ? `/api/mal/accounts?profileId=${encodeURIComponent(profileId)}`
      : '/api/mal/accounts';
    return this.request<{ ok: boolean; accounts: MalAccountSummary[] }>(url);
  }

  public async exchangeMalOAuth(payload: {
    profileId: string;
    clientId: string;
    code: string;
    codeVerifier: string;
    redirectUri: string;
  }): Promise<{ ok: boolean; account: MalAccountSummary }> {
    return this.request<{ ok: boolean; account: MalAccountSummary }>('/api/mal/oauth/exchange', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  public async refreshMalAccount(
    profileId: string
  ): Promise<{ ok: boolean; account: MalAccountSummary }> {
    return this.request<{ ok: boolean; account: MalAccountSummary }>(
      `/api/mal/accounts/${encodeURIComponent(profileId)}/refresh`,
      { method: 'POST' }
    );
  }

  public async disconnectMalAccount(
    profileId: string
  ): Promise<{
    ok: boolean;
    profileId: string;
    disconnectedAt: number;
    account: MalAccountSummary;
  }> {
    return this.request<{
      ok: boolean;
      profileId: string;
      disconnectedAt: number;
      account: MalAccountSummary;
    }>(`/api/mal/accounts/${encodeURIComponent(profileId)}`, {
      method: 'DELETE',
    });
  }

  /**
   * Web Console Admin Diagnostics & D1 Maintenance
   */
  public async getAdminStats(): Promise<AdminStatsResponse> {
    return this.request<AdminStatsResponse>('/api/admin/stats');
  }

  public async runAdminMaintenance(): Promise<AdminMaintenanceResponse> {
    return this.request<AdminMaintenanceResponse>('/api/admin/maintenance', {
      method: 'POST',
    });
  }

  public async clearTombstones(payload: {
    profileId: string;
    entityType?: string;
    entityKey?: string;
  }): Promise<{ ok: boolean; profileId: string; deletedCount: number }> {
    return this.request<{ ok: boolean; profileId: string; deletedCount: number }>(
      '/api/admin/tombstones',
      {
        method: 'DELETE',
        body: JSON.stringify(payload),
      }
    );
  }
}

export const api = new KuroSyncApi();
