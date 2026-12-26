# KuroTV Client Integration Guide: KuroTV_M & KuroTV_TV

This guide provides the complete technical integration specification for connecting **KuroTV Mobile (`KuroTV_M`)** and **KuroTV Android TV (`KuroTV_TV`)** to a personal **KuroTV_S** Cloudflare Workers synchronization backend using `@kurosync/sync-client`.

---

## 1. Architectural Overview

KuroTV clients store user state locally using `react-native-mmkv` for sub-millisecond synchronous reads and writes. The `@kurosync/sync-client` SDK acts as an intermediary bridge that exchanges delta mutations with KuroTV_S, preserving local responsiveness while achieving seamless multi-device synchronization.

```
┌────────────────────────────────────────────────────────┐
│             KuroTV Client (Mobile / TV)                │
│                                                        │
│  ┌─────────────────────────┐                           │
│  │   UI & Player Screens   │                           │
│  └────────────┬────────────┘                           │
│               │ state updates                          │
│  ┌────────────▼────────────┐  mergeLocalAndRemote()    │
│  │   MMKV Local Storage    │ ◄──────────────────────┐  │
│  └────────────┬────────────┘                        │  │
│               │ dirty diffs                         │  │
│  ┌────────────▼────────────┐                        │  │
│  │     KuroSyncClient      │                        │  │
│  └────────────┬────────────┘                        │  │
└───────────────┼─────────────────────────────────────┼──┘
                │ HTTPS (pushDelta / pullDelta)       │
                ▼                                     │
┌─────────────────────────────────────────────────────┼──┐
│             KuroTV_S Cloudflare Worker              │  │
│                                                     │  │
│  ┌─────────────────────────┐                        │  │
│  │  Hono Route Handlers    │                        │  │
│  │  (/api/sync/pull, push) ├────────────────────────┘  │
│  └────────────┬────────────┘                           │
│               ▼                                        │
│  ┌─────────────────────────┐                           │
│  │   Cloudflare D1 SQLite  │                           │
│  │ (<= 50 batched queries) │                           │
│  └─────────────────────────┘                           │
└────────────────────────────────────────────────────────┘
```

---

## 2. MMKV Storage Adapter Mapping

KuroTV stores data collections under dedicated keys defined in `StorageKeys` (`app-storage.ts`). The table below outlines how each local MMKV key translates to the remote delta entities:

| MMKV Storage Key                                                        | Local Type                        | Remote Delta Entity       | Primary Key / Lookup                                                                   |
| ----------------------------------------------------------------------- | --------------------------------- | ------------------------- | -------------------------------------------------------------------------------------- |
| `StorageKeys.FAVORITES` (`user.favorites`)                              | `AnimeItem[]`                     | `deltas.favorites`        | `animeId` (`id`)                                                                       |
| `StorageKeys.CONTINUE_WATCHING` (`user.continueWatching`)               | `ContinueWatchingItem[]`          | `deltas.continueWatching` | `animeId`                                                                              |
| `StorageKeys.WATCH_HISTORY` (`user.history`)                            | `WatchHistoryItem[]`              | `deltas.watchHistory`     | `animeId` + `episodeNumber`                                                            |
| `StorageKeys.WATCH_PROGRESS_PREFIX` (`user.progress.<animeId>.<epNum>`) | `WatchProgressItem`               | `deltas.watchProgress`    | `animeId` + `episodeNumber`                                                            |
| `StorageKeys.SEARCH_HISTORY` (`user.searchHistory`)                     | `SearchHistoryItem[]`             | `deltas.searchHistory`    | `query`                                                                                |
| `StorageKeys.APP_SETTINGS` / `ANISKIP_SETTINGS`                         | `AppSettings` / `AniSkipSettings` | `deltas.sharedSettings`   | `key` (`aniSkipSettings`, `autoplayNext`, `playerTapDelayMs`, etc.)                    |
| Profile-scoped MAL auth credentials                                     | `MalAuthSyncRecord \| null`       | `deltas.malAuth`          | `profile_id` (auth state only; MAL preferences sync under `sharedSettings.malSettings`; never lists, episode cache, ID map, or highwater) |

### Shared Settings Keys (`deltas.sharedSettings`)

Each key inside `sharedSettings` is stored per-profile in `shared_settings (profile_id, key, value_json, updated_at, server_updated_at)` as serialized JSON (`JSON.stringify(value)` on push, `JSON.parse(value_json)` on pull):

- **Synced keys**:
  - `aniSkipSettings` (`AniSkipSettings`)
  - `endingThresholdSeconds` (`90 | 60 | 30 | 0`)
  - `preferredQuality` (`auto | 1080p | 720p | 480p | 360p`)
  - `autoplayNext` (`boolean`)
  - `defaultServer` (`string`)
  - `tld` / `customDomain` (`string`)
  - `historyRetentionDays` / `searchHistoryRetentionDays` (`-1 | 0 | 30 | 60 | 90 | 180`)
  - `playerTapDelayMs` (`0 | 100 | 150 | 200 | 250`, default `200`, representing the OSD opening delay in milliseconds on lateral player double-tap skip zones in `KuroTV_M`; `0` means `OFF` / immediate OSD and must always be preserved cleanly despite being falsy in JS)
  - `malSettings` (`MalSyncSettings`: `autoSyncMode`, `autoSyncOnComplete`, `watchingThresholdEnabled`, `watchingThresholdEpisodes`, `audioPreference`)
  - `themeSettings` (`ThemeSettings`, single atomic object per profile — see detailed contract below)
  - `notificationSettings` (`NotificationSettings` — see detailed contract below)
  - `confirmSingleEpisodeDownload` (`boolean`, default `false`; preserves `false` explicitly and defaults non-boolean inputs to `false`)
- **Device-local only (never synced / rejected by server & backup import)**:
  - `player.brightness` (hardware display brightness)
  - `navBarMode` (system navigation bar style)
  - `customDirectoryUri` (local Android SAF folder URI)
  - `wifiOnly` (per-device mobile/Wi-Fi network preference)
  - `NOTIFICATION_STATE` (local notification runtime history: `lastEpisodeCheckAt`, `lastUpdateCheckAt`, `notifiedEpisodes`, `lastNotifiedUpdateVersionCode`, check summaries, plus OS permissions and `batteryPromptSilenced`)

#### `sharedSettings.themeSettings` Contract (Themes, 12 Curated Presets & Custom JSON)

```ts
export type AppThemeFamily = "oled" | "pikachu" | "orchid" | "rainbow" | "custom";
export type AppThemeMode = "dark" | "light";

export interface CustomThemeEntry {
  id: string;          // slug matching /^[a-z0-9][a-z0-9_-]{0,63}$/, never colliding with the 12 curated presets
  name: string;        // uppercase label, 1..32 chars
  mode: AppThemeMode;  // 'dark' | 'light'
  colors: ThemeColors; // full 19 sanitized tokens (missing tokens filled from mode defaults)
  createdAt: number;
  updatedAt: number;
}

export interface ThemeSettings {
  family: AppThemeFamily;           // legacy alias 'default' normalizes to 'oled'
  mode: AppThemeMode;               // forced to preset.mode / customTheme.mode when active
  presetId: string | null;          // one of the 12 curated preset IDs OR an ID in customThemes, else null (always null when family === 'custom')
  modes: Record<AppThemeFamily, AppThemeMode>; // last selected mode per family
  customPalettes: {
    dark: Partial<ThemeColors>;
    light: Partial<ThemeColors>;
  };
  customThemes: CustomThemeEntry[]; // user-created additional themes synced across Web/Mobile/Desktop/TV (max 24)
}
```

- **Unified Web Console Theme**: KuroTV_S no longer uses separate browser-only accent presets (`ASPETTO`). The Web Console automatically renders the active profile's `sharedSettings.themeSettings` (cached locally in `kurosync-profile-theme-override` for anti-FOUC).
- **User-Created Additional Themes (`customThemes`)**: up to **24** named themes created from KuroTV_S (or clients) are stored inside `themeSettings.customThemes` as complete 19-token palettes. When `presetId` matches an entry in `customThemes`, `resolveThemeColors()` resolves that entry directly and locks `mode` to `entry.mode`. Removing a theme from `customThemes` propagates cleanly across devices via `mergeLocalAndRemote()` (when `customThemes` is present in the remote payload, even as `[]`; omitted `customThemes` on partial deltas preserves local entries).

- **Whitelisted `presetId` values (12 curated presets)**:
  - Dual-mode pairs (2 pairs / 4 IDs): `nord-dark` ↔ `nord-light`, `emerald` ↔ `mint-daylight`.
  - Dark-only (6 IDs): `tokyo-night`, `catppuccin-mocha`, `cyberpunk`, `dracula`, `gruvbox`, `sunset-amber`.
  - Light-only (2 IDs): `paper-warm`, `sakura-light`.
  - Any unknown `presetId` is normalized to `null`. When a valid preset is active, `family` resolves to `'oled'` (unless `'custom'`, which forces `presetId: null`) and `mode` is locked to `preset.mode` so single-mode presets never fall back to base `oled`.
- **19 `ThemeColors` tokens** (4 groups, sanitized via `sanitizeCustomThemeColors`):
  - `accent` (6): `primary`, `primaryHover`, `accent`, `focusRing`, `focusCard`, `focusGlow` (**`allowAlpha: true`**).
  - `surfaces` (5): `background`, `card`, `surface`, `surfaceSubtle`, `overlay` (**`allowAlpha: true`**).
  - `textBorder` (5): `text`, `textSecondary`, `textMuted`, `border`, `borderActive`.
  - `semantic` (3): `success`, `warning`, `error`.
  - Opaque tokens (all 17 except `focusGlow` and `overlay`) reject any color with `alpha < 1` and normalize to uppercase `#RRGGBB`. Alpha-enabled tokens accept `#RGB`, `#RGBA`, `#RRGGBB`, `#RRGGBBAA`, `rgb(...)`, `rgba(...)`, and `'transparent'`.
- **JSON Import/Export format (compatible across `KuroTV_M`, `KuroTV_D`, and `KuroTV_S`)**:
  - Single-mode envelope: `{ "version": 1, "mode": "dark" | "light", "colors": { ... } }`.
  - Flat token map: `{ "primary": "#7AA2F7", "background": "#0A0E17", ... }`.
  - Dual-mode envelope: `{ "version": 1, "customPalettes": { "dark": { ... }, "light": { ... } } }`.
- **Merge behavior (`mergeLocalAndRemote()`)**: partial updates inside `customPalettes` (e.g. updating only `light` when `dark` is omitted) preserve the untouched local mode palette, while explicit empty objects (e.g. `customPalettes: { dark: {} }`) propagate resets. Partial `modes` objects merge per-family cleanly.

#### `sharedSettings.notificationSettings` Contract

```ts
export type EpisodeCheckIntervalMinutes = 15 | 30 | 60 | 180 | 360 | 720 | 1440;
export type UpdateCheckIntervalMinutes = 60 | 360 | 720 | 1440 | 4320 | 10080;

export interface NotificationSettings {
  enabled: boolean;                                          // default true
  episodesEnabled: boolean;                                  // default true
  includeFavorites: boolean;                                 // default false
  episodeCheckIntervalMinutes: EpisodeCheckIntervalMinutes;  // default 60
  updatesEnabled: boolean;                                   // default true
  updateCheckIntervalMinutes: UpdateCheckIntervalMinutes;    // default 720
}
```

- Booleans `false` are strictly preserved on push, pull, merge, and backup import (never coerced to defaults).
- Invalid or out-of-whitelist interval numbers normalize to their respective defaults (`60` for episodes, `720` for updates).
- `NOTIFICATION_STATE`, OS notification permissions, and `batteryPromptSilenced` stay strictly local on each client device.

### Tombstone Mapping

When an entity is deleted locally:

- Favorites: append tombstone `{ type: 'favorite', key: animeId, deletedAt: Date.now() }`.
- Continue Watching: append tombstone `{ type: 'continue_watching', key: animeId, deletedAt: Date.now() }`.
- Watch History: append tombstone `{ type: 'watch_history', key: `${animeId}:${episodeNumber}`, deletedAt: Date.now() }`.
- Watch Progress: append tombstone `{ type: 'watch_progress', key: `${animeId}:${episodeNumber}`, deletedAt: Date.now() }`.
- Search History: append tombstone `{ type: 'search_history', key: query, deletedAt: Date.now() }`.
- MyAnimeList Auth (disconnect/logout from MAL): append tombstone `{ type: 'mal_auth', key: 'default', deletedAt: Date.now() }` (`mergeLocalAndRemote()` honors both `'mal_auth:default'` and `'mal_auth:malAuth'`).

---

## 3. Playback Progress Debouncing & Flush Rules

To protect Cloudflare Free Tier quotas (100,000 writes/day) while guaranteeing accurate watch positions across devices, the player progress sync MUST adhere to the following debouncing rules:

### Standard Debounce Interval

- During continuous video playback, dispatch progress updates to the sync queue every **45 to 60 seconds**.
- Do NOT push on every video playback tick (e.g. 250ms or 1s intervals).

### Immediate Flush Triggers

Sync must immediately flush pending playback progress without debounce delay when any of the following lifecycle events occur:

1. **Video Pause**: The user pauses playback.
2. **Completion Threshold Reached**: The progress reaches or exceeds **90%** (or the user-defined `endingThresholdSeconds`).
3. **Player Screen Exit**: The player component unmounts or navigation pops back to the anime details or home screen.
4. **App Blur / Background Transition**: `AppState` transitions from `'active'` to `'inactive'` or `'background'`.

### Implementation Pattern

```typescript
import { useEffect, useRef } from "react";
import { AppState, type AppStateStatus } from "react-native";
import { syncManager } from "./sync-manager";

export function usePlaybackSync(
  animeId: string,
  episodeNumber: number,
  duration: number,
) {
  const lastPushedPos = useRef<number>(0);
  const currentPos = useRef<number>(0);
  const debounceTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const flush = async (isCompleted = false) => {
    if (
      Math.abs(currentPos.current - lastPushedPos.current) > 2 ||
      isCompleted
    ) {
      lastPushedPos.current = currentPos.current;
      await syncManager.recordProgress({
        animeId,
        episodeNumber,
        currentTime: currentPos.current,
        duration,
        percentage: duration > 0 ? (currentPos.current / duration) * 100 : 0,
        isCompleted,
        updatedAt: Date.now(),
      });
    }
  };

  useEffect(() => {
    // 45-second debounce loop during active playback
    debounceTimer.current = setInterval(() => {
      flush(false);
    }, 45000);

    const subscription = AppState.addEventListener(
      "change",
      (nextState: AppStateStatus) => {
        if (nextState !== "active") {
          flush(false);
        }
      },
    );

    return () => {
      if (debounceTimer.current) clearInterval(debounceTimer.current);
      subscription.remove();
      // Immediate flush on player unmount
      flush(false);
    };
  }, [animeId, episodeNumber, duration]);

  const onProgress = (position: number) => {
    currentPos.current = position;
    if (duration > 0 && position / duration >= 0.9) {
      flush(true);
    }
  };

  const onPause = () => {
    flush(false);
  };

  return { onProgress, onPause };
}
```

---

## 4. App Lifecycle Synchronization Hooks

Clients synchronize bidirectionally based on mobile and Android TV application state transitions:

```
                      ┌──────────────────────┐
                      │    App Cold Start    │
                      └──────────┬───────────┘
                                 │
                     pullDelta() │ mergeLocalAndRemote()
                                 ▼
                      ┌──────────────────────┐
       ┌─────────────►│  AppState: 'active'  │◄────────────┐
       │              │     (Foreground)     │             │
       │              └──────────┬───────────┘             │
       │                         │                         │
       │ App returns to focus    │ App goes to background  │
       │ pullDelta(lastSyncTime) │ pushDelta(pendingQueue) │
       │                         ▼                         │
       │              ┌──────────────────────┐             │
       └──────────────┤AppState: 'background'├─────────────┘
                      │     (Background)     │
                      └──────────────────────┘
```

### Foreground Transition (`active`)

1. Read `lastSyncTimestamp` from MMKV (`sync.last_timestamp`).
2. Invoke `client.pullDelta(lastSyncTimestamp)`.
3. Feed current MMKV state and remote pull deltas into `mergeLocalAndRemote()`.
4. Atomically persist merged results back to MMKV.
5. Notify active React navigation hooks and UI stores to re-render fresh library items.
6. Record `newLastSyncTimestamp = remotePull.serverTime`.

### Background / Exit Transition (`background` / `inactive`)

1. Gather all queued/unpushed mutations recorded during the session.
2. If pending mutations exist, dispatch `client.pushDelta(pendingMutations)`.
3. Clear mutation queue upon successful HTTP 200 response.

---

## 5. TV Simple-Login Pairing Protocol (Step-by-Step)

The pairing protocol allows an Android TV device without a physical keyboard to authenticate effortlessly in seconds via an unambiguous 6-character code or QR scan.

```
Android TV                              KuroTV_S Worker                    Mobile / Web Console
    │                                          │                                     │
    │  1. POST /api/pair/start                 │                                     │
    ├─────────────────────────────────────────►│                                     │
    │  ◄───────────────────────────────────────┤                                     │
    │  { code: "K7X9P2", pairSecret: "..." }   │                                     │
    │                                          │                                     │
    │  [Display Code & QR on TV screen]        │                                     │
    │                                          │                                     │
    │  2. GET /api/pair/status?code=K7X9P2     │                                     │
    │     (Poll every 3s with X-Pair-Secret)   │                                     │
    ├─────────────────────────────────────────►│                                     │
    │  ◄───────────────────────────────────────┤                                     │
    │  { status: "pending" }                   │                                     │
    │                                          │  3. Scan QR or open /pair           │
    │                                          │     Enter PIN & select profile      │
    │                                          │  4. POST /api/pair/approve          │
    │                                          │◄────────────────────────────────────┤
    │                                          │  { ok: true, deviceId: "..." }      │
    │                                          ├────────────────────────────────────►│
    │  5. GET /api/pair/status?code=K7X9P2     │                                     │
    │     (Next poll cycle)                    │                                     │
    ├─────────────────────────────────────────►│                                     │
    │  ◄───────────────────────────────────────┤                                     │
    │  { status: "approved", deviceToken }     │ [Atomic consumption of pairing code]│
    │                                          │                                     │
    │  [Store deviceToken in MMKV]             │                                     │
    │  [Transition to Home Screen]             │                                     │
```

### TV Device Implementation Steps

1. **Start Pairing**: Call `client.startTvPairing({ deviceName: "Living Room TV", deviceType: "tv", platform: "android-tv" })`.
2. **Display UI**: Render the 6-character uppercase `code` in monospace and draw a QR code pointing to `verifyUrl`.
3. **Polling Loop**:
   - Poll `client.pollTvPairing(code, pairSecret)` every 3000 ms.
   - Stop polling if timeout expires (300 seconds / 5 minutes).
   - If response `status === 'approved'`, save `deviceToken` to MMKV and route to TV home screen.

### Mobile App / Web Console Approval Steps

1. The user scans the QR code or navigates to `/pair?code=K7X9P2`.
2. The user selects the desired Profile (e.g. "Principale" or "Salotto TV").
3. Mobile app calls `client.approveTvPairing({ code: "K7X9P2", profileId: "prof-1", deviceLabel: "Living Room TV" })`.
4. Backend issues credentials and links the TV to the profile.

---

## 6. Smartphone Single-Use QR Connect Flow (`POST /api/auth/qr-token` & `/api/auth/exchange`)

For mobile devices, KuroTV_S provides an instantaneous zero-typing connection flow using ephemeral, strictly single-use QR codes.

```
Web Console                               KuroTV_S Worker                    Mobile App (KuroTV_M)
    │                                            │                                     │
    │  1. POST /api/auth/qr-token                │                                     │
    │     { profileId: "prof-1" }                │                                     │
    ├───────────────────────────────────────────►│                                     │
    │  ◄─────────────────────────────────────────┤                                     │
    │  { qrToken: "qr_...", expiresAt: ... }    │                                     │
    │                                            │                                     │
    │  [Renders QR Code with ISO 18004 SVG]     │                                     │
    │  kurotv://sync?token=qr_...&endpoint=...   │                                     │
    │                                            │  2. Scan QR from Web Console        │
    │                                            │     Deep-link opens KuroTV_M        │
    │                                            │  3. POST /api/auth/exchange         │
    │                                            │     { token: "qr_...", ... }        │
    │                                            │◄────────────────────────────────────┤
    │                                            │  [Atomic Check & Consume (status='consumed')]
    │                                            │  [Creates Device row in D1]         │
    │                                            ├────────────────────────────────────►│
    │                                            │  { ok: true, deviceToken: "..." }   │
    │                                            │                                     │
    │                                            │  [Store deviceToken in MMKV]        │
    │                                            │  [Run initial pullDelta()]          │
```

### Protocol Guarantees:

- **Strictly Single-Use**: When `POST /api/auth/exchange` is called, the backend executes an atomic SQLite transaction:
  ```sql
  UPDATE pairing_codes SET status = 'consumed' WHERE code = ? AND status = 'approved'
  ```
  If this row was already consumed or concurrently accessed, the backend immediately rejects the request with HTTP **410 Gone**. The token can never be intercepted or replayed.
- **5-Minute Ephemeral TTL**: Every QR token expires automatically after 300 seconds. If scanned after expiration, it returns HTTP 410.
- **Web Console Countdown & Regeneration**: The Web Console displays an active live timer for the remaining validity and offers a one-click "RIGENERA QR" action to seamlessly generate fresh tokens without reloading.

### Client Implementation Pattern:

```typescript
// In KuroTV_M deep link or camera scan handler:
const qrToken = urlParams.get("token");
const workerEndpoint = urlParams.get("endpoint");

const client = new KuroSyncClient({ baseUrl: workerEndpoint });
try {
  const result = await client.exchangeToken({
    token: qrToken,
    deviceName: "Smartphone Personal",
    platform: "android",
  });

  // Save device token to MMKV and initiate first sync
  mmkv.set("sync.device_token", result.deviceToken);
  mmkv.set("sync.profile_id", result.profileId);
  await client.pullDelta(0);
} catch (error: any) {
  // If status is 410, prompt user to regenerate the QR in Web Console
  console.error("QR Code non valido o già utilizzato:", error.message);
}
```

---

## 7. Device Logout & Session Revocation (`client.logout()` / `POST /api/auth/logout`)

When logging out from the KuroTV Mobile app, Android TV, or Web Console, the session must be actively invalidated on the backend:

1. **Client Disconnect**:
   ```typescript
   // KuroTV Client Logout handler:
   try {
     await syncClient.logout();
   } finally {
     // Always wipe local credentials even if network is offline
     mmkv.delete("sync.device_token");
     mmkv.delete("sync.last_timestamp");
   }
   ```
2. **Backend Revocation**:
   `POST /api/auth/logout` looks up the calling device via its Bearer token SHA-256 hash and executes:
   ```sql
   UPDATE devices SET revoked_at = ? WHERE id = ?
   ```
3. **Immediate Lockout**:
   Once `revoked_at` is set, any subsequent attempt to synchronize (`pullDelta`, `pushDelta`, etc.) receives HTTP **401 Unauthorized** instantly.
4. **Web Console Management**:
   In the **Dispositivi** tab of the Web Console:
   - Disconnected devices are displayed as `DISCONNESSO` with their revocation timestamp.
   - Users can permanently delete individual disconnected devices with `DELETE /api/devices/:id`.
   - Users can click **PULISCI DISCONNESSI** (`DELETE /api/devices/revoked`) to bulk-purge all historical disconnected sessions matching the current filter in a single operation.
   - Users can click **DISCONNETTI ALTRE SESSIONI WEB** (`POST /api/devices/revoke-web`) to invalidate other Web Console sessions without logging out mobile or TV devices.

---

## 8. Netflix-Style Profile Selector & Profile Switcher

KuroTV_S provides native endpoints designed specifically to power a **Netflix-style Profile Selection UI** (displaying avatar colors, names, and IDs) both **prior to login** and **in-app on the fly**:

### 1. Pre-Login Profile Selector (Master Password Flow)

When the user connects via Master Password rather than QR code:

1. User enters the backend URL and Master Password.
2. The client calls:
   ```typescript
   const profiles = await syncClient.listProfilesWithPassword(masterPassword);
   ```
   _(Under the hood: `POST /api/auth/profiles` with `{ password }`)_
3. The app renders a grid of profiles with their respective `avatarColor` (e.g. `#E50914`, `#00E5FF`, `#10B981`) and names.
4. When the user taps a profile:
   ```typescript
   const response = await syncClient.loginDevice({
     password: masterPassword,
     profileId: selectedProfile.id,
     deviceName: "Google Pixel 8 Pro", // Custom device name
     deviceType: "mobile",
     platform: "android",
   });
   mmkv.set("sync.device_token", response.deviceToken);
   mmkv.set("sync.profile_id", response.profile.id);
   ```

### 2. In-App Profile Switcher (Authenticated Session)

A connected mobile or TV device can switch profiles dynamically at any moment without re-authenticating or re-pairing:

```typescript
// 1. Fetch available profiles for current instance:
const profiles = await syncClient.listProfiles(); // GET /api/profiles

// 2. User taps another profile -> switch device binding on backend:
const result = await syncClient.switchProfile(newProfileId); // POST /api/auth/switch-profile

// 3. Update local MMKV storage and pull new profile deltas:
mmkv.set("sync.profile_id", result.profileId);
await syncClient.pullDelta(0); // Full pull for newly active profile
```

---

## 9. Custom Device Naming & Web Administration

### 1. Sending Custom Device Names from Mobile App

When logging in (`loginDevice`) or scanning QR (`exchangeToken`), the app can pass a friendly hardware name:

```typescript
await syncClient.exchangeToken({
  token: qrToken,
  deviceName: "Xiaomi 13T Pro", // e.g. DeviceInfo.getModel()
  deviceType: "mobile",
  platform: "android",
});
```

### 2. Renaming & Reassigning Devices from Web Console (`PUT /api/devices/:id`)

Administrators can rename devices or reassign mobile/TV devices to another profile directly from the Web Console under **Dispositivi**:

- Click **MODIFICA** on any device card.
- Update the custom label (e.g. `"SAMSUNG S24 DI MARCO"`, `"TV CAMERA LETTO"`) or select a different target `profileId` (for `mobile`/`tv` devices).
- The change is saved instantly via `PUT /api/devices/:id` (`{ name?: string, profileId?: string }`).

---

## 10. Smart "IN PARI" (Caught-Up) Sync Flow

In KuroTV, an anime marked as **"IN PARI"** (`isCaughtUp = true`) indicates that the user has watched the most recently released episode of an ongoing simulcast series and is waiting for new episodes to air.

### 1. Dual Passive & Remote Detection in KuroTV_M

- **Home List Check (`syncCaughtUpWithHomeList`)**: Zero-network passive check comparing home carousel banners with caught-up titles. If a new episode number is detected in recent releases, the anime is promoted to the front of the Continue Watching list at position 0.
- **Background Remote Scraper (`syncCaughtUpWithRemote`)**: Periodically (every 4 hours), the client checks the scraper backend for new episode releases or series completion.

### 2. Multi-Device Conflict Prevention

When synchronizing Continue Watching across devices, `mergeLocalAndRemote()` prevents state corruption through these invariants:

- **Episode Regression Prevention**: If Device A watched Episode 13 locally, while a sync delta arrives from Device B containing Episode 12 with `isCaughtUp = true`:
  - The SDK preserves Episode 13 metadata (`episodeNumber: 13`, `episodeId`, `dataId`, `position`, `percentage`).
  - The SDK does **NOT** adopt `isCaughtUp = true` from the older Episode 12.
- **Advance Progression**: If Device B watched ahead to Episode 14, the SDK immediately promotes local state to Episode 14 and inherits the newer `isCaughtUp` flag.
- **Tombstone Dominance**: If the user dismisses or removes an anime from Continue Watching on any device, a tombstone is generated (`continue_watching:<animeId>`). Subsequent pulls will purge the item across all connected devices regardless of episode number or position.

---

## 11. MyAnimeList Auth (`malAuth`) Synchronization & Capability Detection

KuroTV_S supports profile-isolated synchronization of **MyAnimeList OAuth credentials only** via the `mal_auth` table and `deltas.malAuth` (`MalAuthSyncRecord`).

### Strict Domain Boundaries

- **Synced fields only**: `clientId`, `accessToken`, `refreshToken`, `expiresAt`, `tokenType`, `username`, `userId`, `picture`, `updatedAt`, plus `'mal_auth'` tombstones. Profile MAL sync preferences (`autoSyncMode`, `autoSyncOnComplete`, `watchingThresholdEnabled`, `watchingThresholdEpisodes`, `audioPreference`) sync separately under `sharedSettings.malSettings`.
- **Never synced**: MAL anime/manga lists, episode caches, ID mappings, ignored anime lists, pending update queues, or local MAL highwater timestamps.
- **Zero Worker secrets**: No MAL application secret or hardcoded `clientId` lives in the Worker; the client supplies `clientId` in `MalAuthSyncRecord`.
- **Per-profile isolation**: Each `mal_auth` row is keyed by `profile_id` (`ON DELETE CASCADE` to `profiles(id)` and cleaned up on `DELETE /api/profiles/:id`).

### Capability Detection & Delta Semantics

- `GET /api/sync/pull` **always** includes the `malAuth` property inside `deltas` (`MalAuthSyncRecord | null`), allowing `KuroTV_M` to detect server support cleanly via `'malAuth' in remotePull.deltas`.
- `deltas.malAuth === null` means _"no `malAuth` record exists or it was not modified since `since`"_ — `mergeLocalAndRemote()` preserves existing `local.malAuth` unless a `'mal_auth'` tombstone dominates it.
- Deletions (MAL disconnect/logout) are signaled via `deletions: [{ type: 'mal_auth', key: 'default', deletedAt }]` and propagated through `tombstones`.
- **Conflict Resolution**:
  - `POST /api/sync/push` validates that `clientId`, `accessToken`, and `refreshToken` are non-empty strings.
  - Updates resolve Last-Write-Wins via client `updatedAt >= existing.updated_at` while committing `server_updated_at` for reliable `since` delta replication across offline devices.
  - A `'mal_auth'` tombstone blocks stale pushes where `updatedAt <= tombstone.deleted_at`; a newer re-login (`updatedAt > tombstone.deleted_at`) invalidates the tombstone and restores `mal_auth`.

### Web Console MAL Management & Direct OAuth PKCE (`/api/mal/*`)

- Administrators can also inspect, link, refresh, and disconnect per-profile MAL associations directly from the Web Console **MYANIMELIST** tab (`MalView.tsx`):
  - `GET /api/mal/accounts`: returns sanitized connection metadata across all profiles for `web` sessions without exposing raw `accessToken`/`refreshToken` (`mobile`/`tv` tokens are restricted to their own `profile_id`).
  - `POST /api/mal/oauth/exchange`: performs server-side PKCE `plain` token exchange against MyAnimeList (avoiding browser CORS limits) using the Web Console's dynamic `<window.location.origin>/mal-callback` redirect URI, clears any prior `'mal_auth'` tombstone, and persists the resulting `MalAuthSyncRecord` so paired `KuroTV_M` clients receive it on the next sync pull.
  - `POST /api/mal/accounts/:profileId/refresh` & `DELETE /api/mal/accounts/:profileId`: refresh active OAuth tokens/`@me` metadata or unlink MAL cleanly while committing a `'mal_auth'` tombstone for connected clients.
  - On `myanimelist.net/apiconfig/create`, register **App Type: `Android`** or **`other`** (not `web`) and add both `<origin>/mal-callback` and `kurotv://mal-callback` on separate lines under **App Redirect URL** so the same `Client ID` works seamlessly across Web Panel and `KuroTV_M`.

> **Web-Only Diagnostics & Maintenance (`/api/admin/*`)**:
> Web Console sessions (`device_type === 'web'`) also have access to `GET /api/admin/stats`, `POST /api/admin/maintenance` (manual >90d tombstone & >24h pairing-code purge), and `DELETE /api/admin/tombstones` (unblocking tombstones from `LIBRERIA`). Device tokens (`mobile`/`tv`) receive HTTP **403 Forbidden** on `/api/admin/*`. Profiles never use PIN locks (`pin_hash` remains unused).

---

## 12. Zero-Dependency Client Initialization Example

```typescript
import {
  KuroSyncClient,
  mergeLocalAndRemote,
  type LocalStorageState,
} from "@kurosync/sync-client";
import { MMKV } from "react-native-mmkv";

const mmkv = new MMKV({ id: "kurotv-storage" });

export const syncClient = new KuroSyncClient({
  baseUrl: "https://kurosync.your-domain.workers.dev",
  deviceToken: mmkv.getString("sync.device_token"),
});

export async function performFullSync(): Promise<void> {
  const token = syncClient.getDeviceToken();
  if (!token) return;

  const lastSync = mmkv.getNumber("sync.last_timestamp") || 0;
  const remotePull = await syncClient.pullDelta(lastSync);

  const localState: LocalStorageState = {
    favorites: JSON.parse(mmkv.getString("user.favorites") || "[]"),
    continueWatching: JSON.parse(
      mmkv.getString("user.continueWatching") || "[]",
    ),
    watchHistory: JSON.parse(mmkv.getString("user.history") || "[]"),
    watchProgress: [], // Gathered from user.progress.*
    sharedSettings: JSON.parse(mmkv.getString("settings.appSettings") || "{}"),
    searchHistory: JSON.parse(mmkv.getString("user.searchHistory") || "[]"),
    malAuth: JSON.parse(mmkv.getString("auth.malAuth") || "null"),
  };

  const { state: mergedState } = mergeLocalAndRemote(localState, remotePull);

  mmkv.set("user.favorites", JSON.stringify(mergedState.favorites));
  mmkv.set(
    "user.continueWatching",
    JSON.stringify(mergedState.continueWatching),
  );
  mmkv.set("user.history", JSON.stringify(mergedState.watchHistory));
  mmkv.set("user.searchHistory", JSON.stringify(mergedState.searchHistory));
  if ("malAuth" in remotePull.deltas) {
    if (mergedState.malAuth) {
      mmkv.set("auth.malAuth", JSON.stringify(mergedState.malAuth));
    } else {
      mmkv.delete("auth.malAuth");
    }
  }
  mmkv.set("sync.last_timestamp", remotePull.serverTime);
}
```
