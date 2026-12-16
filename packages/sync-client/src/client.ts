import type {
  KuroSyncClientOptions,
  ClientHealthResponse,
  DeviceLoginRequest,
  DeviceLoginResponse,
  PairingStartRequest,
  PairingStartResponse,
  PairingStatusResponse,
  PairingApproveRequest,
  PairingApproveResponse,
  DeltaPushRequest,
  DeltaPushResponse,
  RemotePullResponse,
  BackupExportData,
  BackupImportResponse,
  TokenExchangeRequest,
  TokenExchangeResponse,
  LogoutResponse,
  ProfileItem,
  CreateProfileRequest,
  UpdateProfileRequest,
  ProfileMutationResponse,
  DeleteProfileResponse,
  SwitchProfileResponse,
  DeviceType,
  ListDevicesResponse,
  UpdateDeviceRequest,
  UpdateDeviceResponse,
  RevokeDeviceResponse,
  DeleteDeviceResponse,
  PurgeRevokedDevicesResponse,
  RevokeWebSessionsRequest,
  RevokeWebSessionsResponse,
  AdminStatsResponse,
  AdminMaintenanceResponse,
  ClearTombstonesRequest,
  ClearTombstonesResponse,
} from "./types";

/**
 * KuroSyncClient
 * Pure TypeScript HTTP Client SDK for KuroTV_S Cloudflare Workers backend.
 * Zero external runtime dependencies. Compatible with Hermes, React Native, Android TV, and Web browsers.
 */
export class KuroSyncClient {
  private deviceToken?: string;

  constructor(public readonly options: KuroSyncClientOptions) {
    this.deviceToken = options.deviceToken;
  }

  setDeviceToken(token?: string): void {
    this.deviceToken = token;
  }

  getDeviceToken(): string | undefined {
    return this.deviceToken;
  }

  private getUrl(path: string): string {
    const base = this.options.baseUrl.replace(/\/+$/, "");
    const cleanPath = path.startsWith("/") ? path : `/${path}`;
    return `${base}${cleanPath}`;
  }

  private getHeaders(extraHeaders?: Record<string, string>): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: "application/json",
      ...extraHeaders,
    };
    if (this.deviceToken) {
      headers["Authorization"] = `Bearer ${this.deviceToken}`;
    }
    return headers;
  }

  private async handleErrorResponse(res: Response, fallbackAction: string): Promise<never> {
    let errorMessage = `${fallbackAction} failed with status: ${res.status}`;
    try {
      const data = await res.json();
      if (data && typeof data === "object") {
        const msg = (data as any).message || (data as any).error;
        if (msg) {
          errorMessage = `${fallbackAction} failed (${res.status}): ${msg}`;
        }
      }
    } catch {
      // Body not JSON or already consumed
    }
    throw new Error(errorMessage);
  }

  // --------------------------------------------------------------------------
  // 1. Health & Status
  // --------------------------------------------------------------------------
  async checkHealth(): Promise<ClientHealthResponse> {
    const res = await fetch(this.getUrl("/api/health"), {
      method: "GET",
      headers: this.getHeaders(),
    });

    if (!res.ok) {
      await this.handleErrorResponse(res, "Health check");
    }

    return (await res.json()) as ClientHealthResponse;
  }

  // --------------------------------------------------------------------------
  // 2. Device Direct Login (Password + Profile)
  // --------------------------------------------------------------------------
  async loginDevice(req: DeviceLoginRequest): Promise<DeviceLoginResponse> {
    const res = await fetch(this.getUrl("/api/auth/device-login"), {
      method: "POST",
      headers: this.getHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(req),
    });

    if (!res.ok) {
      await this.handleErrorResponse(res, "Device login");
    }

    const data = (await res.json()) as DeviceLoginResponse;
    if (data.deviceToken) {
      this.deviceToken = data.deviceToken;
    }
    return data;
  }

  // --------------------------------------------------------------------------
  // 2b. Ephemeral QR Token Exchange & Device Logout
  // --------------------------------------------------------------------------
  async exchangeToken(req: TokenExchangeRequest): Promise<TokenExchangeResponse> {
    const res = await fetch(this.getUrl("/api/auth/exchange"), {
      method: "POST",
      headers: this.getHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(req),
    });

    if (!res.ok) {
      await this.handleErrorResponse(res, "Token exchange");
    }

    const data = (await res.json()) as TokenExchangeResponse;
    if (data.deviceToken) {
      this.deviceToken = data.deviceToken;
    }
    return data;
  }

  async logout(): Promise<LogoutResponse> {
    const res = await fetch(this.getUrl("/api/auth/logout"), {
      method: "POST",
      headers: this.getHeaders({ "Content-Type": "application/json" }),
    });

    if (!res.ok) {
      await this.handleErrorResponse(res, "Logout");
    }

    const data = (await res.json()) as LogoutResponse;
    this.deviceToken = undefined;
    return data;
  }

  // --------------------------------------------------------------------------
  // 2c. Netflix-Style Profile Selector & Profile Switcher
  // --------------------------------------------------------------------------
  /**
   * List profiles using master password (for Netflix-style profile selector before login)
   */
  async listProfilesWithPassword(password: string): Promise<ProfileItem[]> {
    const res = await fetch(this.getUrl("/api/auth/profiles"), {
      method: "POST",
      headers: this.getHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ password }),
    });

    if (!res.ok) {
      await this.handleErrorResponse(res, "List profiles with password");
    }

    const data = (await res.json()) as { ok: boolean; profiles: ProfileItem[] };
    return data.profiles || [];
  }

  /**
   * List profiles using current authenticated deviceToken
   */
  async listProfiles(): Promise<ProfileItem[]> {
    const res = await fetch(this.getUrl("/api/profiles"), {
      method: "GET",
      headers: this.getHeaders(),
    });

    if (!res.ok) {
      await this.handleErrorResponse(res, "List profiles");
    }

    const data = (await res.json()) as { ok: boolean; profiles: ProfileItem[] };
    return data.profiles || [];
  }

  /**
   * Switch the active profile for the currently connected device session
   */
  async switchProfile(profileId: string): Promise<SwitchProfileResponse> {
    const res = await fetch(this.getUrl("/api/auth/switch-profile"), {
      method: "POST",
      headers: this.getHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ profileId }),
    });

    if (!res.ok) {
      await this.handleErrorResponse(res, "Switch profile");
    }

    return (await res.json()) as SwitchProfileResponse;
  }

  /**
   * Create a new user profile
   */
  async createProfile(req: CreateProfileRequest): Promise<ProfileMutationResponse> {
    const res = await fetch(this.getUrl("/api/profiles"), {
      method: "POST",
      headers: this.getHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(req),
    });

    if (!res.ok) {
      await this.handleErrorResponse(res, "Create profile");
    }

    return (await res.json()) as ProfileMutationResponse;
  }

  /**
   * Update an existing profile's name or avatar color
   */
  async updateProfile(id: string, req: UpdateProfileRequest): Promise<ProfileMutationResponse> {
    const res = await fetch(this.getUrl(`/api/profiles/${encodeURIComponent(id)}`), {
      method: "PUT",
      headers: this.getHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(req),
    });

    if (!res.ok) {
      await this.handleErrorResponse(res, "Update profile");
    }

    return (await res.json()) as ProfileMutationResponse;
  }

  /**
   * Delete a profile and all its isolated viewing data
   */
  async deleteProfile(id: string): Promise<DeleteProfileResponse> {
    const res = await fetch(this.getUrl(`/api/profiles/${encodeURIComponent(id)}`), {
      method: "DELETE",
      headers: this.getHeaders(),
    });

    if (!res.ok) {
      await this.handleErrorResponse(res, "Delete profile");
    }

    return (await res.json()) as DeleteProfileResponse;
  }

  // --------------------------------------------------------------------------
  // 2d. Connected Devices & Web Sessions Management
  // --------------------------------------------------------------------------
  private getDeviceQuery(options?: {
    profileId?: string;
    deviceType?: DeviceType;
  }): string {
    const parts: string[] = [];
    if (options?.profileId && options.profileId.trim().length > 0) {
      parts.push(`profileId=${encodeURIComponent(options.profileId.trim())}`);
    }
    if (options?.deviceType && options.deviceType.trim().length > 0) {
      parts.push(`deviceType=${encodeURIComponent(options.deviceType.trim())}`);
    }
    return parts.length > 0 ? `?${parts.join("&")}` : "";
  }

  /**
   * List connected and revoked devices/web sessions (optionally filtered by profileId or deviceType)
   */
  async listDevices(options?: {
    profileId?: string;
    deviceType?: DeviceType;
  }): Promise<ListDevicesResponse> {
    const qs = this.getDeviceQuery(options);
    const res = await fetch(this.getUrl(`/api/devices${qs}`), {
      method: "GET",
      headers: this.getHeaders(),
    });

    if (!res.ok) {
      await this.handleErrorResponse(res, "List devices");
    }

    return (await res.json()) as ListDevicesResponse;
  }

  /**
   * Rename a connected device/web session or reassign its profile
   */
  async updateDevice(id: string, req: UpdateDeviceRequest): Promise<UpdateDeviceResponse> {
    const res = await fetch(this.getUrl(`/api/devices/${encodeURIComponent(id)}`), {
      method: "PUT",
      headers: this.getHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(req),
    });

    if (!res.ok) {
      await this.handleErrorResponse(res, "Update device");
    }

    return (await res.json()) as UpdateDeviceResponse;
  }

  /**
   * Revoke an active device/web session (or permanently delete if already revoked)
   */
  async revokeDevice(id: string): Promise<RevokeDeviceResponse> {
    const res = await fetch(this.getUrl(`/api/devices/${encodeURIComponent(id)}`), {
      method: "DELETE",
      headers: this.getHeaders(),
    });

    if (!res.ok) {
      await this.handleErrorResponse(res, "Revoke device");
    }

    return (await res.json()) as RevokeDeviceResponse;
  }

  /**
   * Permanently delete a device/web session record from the database
   */
  async deleteDevicePermanently(id: string): Promise<DeleteDeviceResponse> {
    const res = await fetch(this.getUrl(`/api/devices/${encodeURIComponent(id)}?purge=true`), {
      method: "DELETE",
      headers: this.getHeaders(),
    });

    if (!res.ok) {
      await this.handleErrorResponse(res, "Delete device permanently");
    }

    return (await res.json()) as DeleteDeviceResponse;
  }

  /**
   * Purge all revoked devices/sessions in bulk
   */
  async purgeRevokedDevices(options?: {
    profileId?: string;
    deviceType?: DeviceType;
  }): Promise<PurgeRevokedDevicesResponse> {
    const qs = this.getDeviceQuery(options);
    const res = await fetch(this.getUrl(`/api/devices/revoked${qs}`), {
      method: "DELETE",
      headers: this.getHeaders(),
    });

    if (!res.ok) {
      await this.handleErrorResponse(res, "Purge revoked devices");
    }

    return (await res.json()) as PurgeRevokedDevicesResponse;
  }

  /**
   * Revoke all active web console sessions (excluding current session unless includeCurrent is true)
   */
  async revokeWebSessions(req?: RevokeWebSessionsRequest): Promise<RevokeWebSessionsResponse> {
    const res = await fetch(this.getUrl("/api/devices/revoke-web"), {
      method: "POST",
      headers: this.getHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(req || {}),
    });

    if (!res.ok) {
      await this.handleErrorResponse(res, "Revoke web sessions");
    }

    return (await res.json()) as RevokeWebSessionsResponse;
  }

  // --------------------------------------------------------------------------
  // 3. Simple-Login TV Pairing Flow
  // --------------------------------------------------------------------------
  async startTvPairing(req: PairingStartRequest): Promise<PairingStartResponse> {
    const res = await fetch(this.getUrl("/api/pair/start"), {
      method: "POST",
      headers: this.getHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(req),
    });

    if (!res.ok) {
      await this.handleErrorResponse(res, "Start TV pairing");
    }

    return (await res.json()) as PairingStartResponse;
  }

  async pollTvPairing(code: string, pairSecret: string): Promise<PairingStatusResponse> {
    const normalizedCode = code.trim().toUpperCase();
    const res = await fetch(
      this.getUrl(`/api/pair/status?code=${encodeURIComponent(normalizedCode)}`),
      {
        method: "GET",
        headers: this.getHeaders({
          "X-Pair-Secret": pairSecret,
        }),
      }
    );

    if (!res.ok) {
      await this.handleErrorResponse(res, "Poll TV pairing");
    }

    const data = (await res.json()) as PairingStatusResponse;
    if (data.status === "approved" && data.deviceToken) {
      this.deviceToken = data.deviceToken;
    }
    return data;
  }

  async approveTvPairing(req: PairingApproveRequest): Promise<PairingApproveResponse> {
    const res = await fetch(this.getUrl("/api/pair/approve"), {
      method: "POST",
      headers: this.getHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(req),
    });

    if (!res.ok) {
      await this.handleErrorResponse(res, "Approve TV pairing");
    }

    return (await res.json()) as PairingApproveResponse;
  }

  // --------------------------------------------------------------------------
  // 4. Delta Synchronization (Pull & Push)
  // --------------------------------------------------------------------------
  async pullDelta(since = 0): Promise<RemotePullResponse> {
    const res = await fetch(this.getUrl(`/api/sync/pull?since=${since}`), {
      method: "GET",
      headers: this.getHeaders(),
    });

    if (!res.ok) {
      await this.handleErrorResponse(res, "Pull delta");
    }

    return (await res.json()) as RemotePullResponse;
  }

  async pushDelta(delta: DeltaPushRequest): Promise<DeltaPushResponse> {
    const res = await fetch(this.getUrl("/api/sync/push"), {
      method: "POST",
      headers: this.getHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(delta),
    });

    if (!res.ok) {
      await this.handleErrorResponse(res, "Push delta");
    }

    return (await res.json()) as DeltaPushResponse;
  }

  // --------------------------------------------------------------------------
  // 5. Backup Export & Import
  // --------------------------------------------------------------------------
  async exportBackup(profileId?: string): Promise<BackupExportData> {
    const query = profileId ? `?profileId=${encodeURIComponent(profileId)}` : "";
    const res = await fetch(this.getUrl(`/api/sync/export${query}`), {
      method: "GET",
      headers: this.getHeaders(),
    });

    if (!res.ok) {
      await this.handleErrorResponse(res, "Export backup");
    }

    return (await res.json()) as BackupExportData;
  }

  async importBackup(backup: BackupExportData): Promise<BackupImportResponse> {
    const res = await fetch(this.getUrl("/api/sync/import"), {
      method: "POST",
      headers: this.getHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ backup }),
    });

    if (!res.ok) {
      await this.handleErrorResponse(res, "Import backup");
    }

    return (await res.json()) as BackupImportResponse;
  }

  // --------------------------------------------------------------------------
  // 6. Web Console Admin Diagnostics & Maintenance
  // --------------------------------------------------------------------------
  async getAdminStats(): Promise<AdminStatsResponse> {
    const res = await fetch(this.getUrl("/api/admin/stats"), {
      method: "GET",
      headers: this.getHeaders(),
    });

    if (!res.ok) {
      await this.handleErrorResponse(res, "Fetch admin stats");
    }

    return (await res.json()) as AdminStatsResponse;
  }

  async runAdminMaintenance(): Promise<AdminMaintenanceResponse> {
    const res = await fetch(this.getUrl("/api/admin/maintenance"), {
      method: "POST",
      headers: this.getHeaders(),
    });

    if (!res.ok) {
      await this.handleErrorResponse(res, "Run admin maintenance");
    }

    return (await res.json()) as AdminMaintenanceResponse;
  }

  async clearTombstones(req: ClearTombstonesRequest): Promise<ClearTombstonesResponse> {
    const res = await fetch(this.getUrl("/api/admin/tombstones"), {
      method: "DELETE",
      headers: this.getHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(req),
    });

    if (!res.ok) {
      await this.handleErrorResponse(res, "Clear tombstones");
    }

    return (await res.json()) as ClearTombstonesResponse;
  }
}
