import { describe, it, expect, beforeEach } from "vitest";
import { env } from "cloudflare:test";
import { TestHarness, clearDatabase } from "./helpers/harness";
import { ensureSchema } from "../src/worker/schema";
import { resetRateLimits } from "../src/worker/rate-limit";
import { NINETY_DAYS_MS, TWENTY_FOUR_HOURS_MS } from "../src/worker/maintenance";

async function sha256Hex(data: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(data));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function seedProfileAndDevice(options: {
  profileId: string;
  profileName: string;
  token: string;
  deviceType: "web" | "mobile" | "tv" | "desktop";
  platform?: string;
  deviceName: string;
}): Promise<void> {
  const tokenHash = await sha256Hex(options.token);
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare(`
      INSERT INTO profiles (id, name, avatar_color, created_at, updated_at)
      VALUES (?, ?, '#E50914', ?, ?)
      ON CONFLICT(id) DO UPDATE SET name = excluded.name
    `).bind(options.profileId, options.profileName, now, now),
    env.DB.prepare(`
      INSERT INTO devices (id, profile_id, name, device_type, platform, token_hash, last_seen_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      crypto.randomUUID(),
      options.profileId,
      options.deviceName,
      options.deviceType,
      options.platform ?? options.deviceType,
      tokenHash,
      now,
      now
    ),
  ]);
}

const TOKEN_WEB = "kuro_admin_web_token";
const TOKEN_MOBILE = "kuro_admin_mobile_token";
const TOKEN_TV = "kuro_admin_tv_token";
const TOKEN_DESKTOP = "kuro_admin_desktop_token";

describe("Admin Diagnostics, D1 Maintenance & Tombstone Unblocking (/api/admin/*)", () => {
  let webHarness: TestHarness;
  let mobileHarness: TestHarness;
  let tvHarness: TestHarness;
  let desktopHarness: TestHarness;
  let unauthHarness: TestHarness;

  beforeEach(async () => {
    resetRateLimits();
    await ensureSchema(env.DB);
    await clearDatabase(env.DB);

    await seedProfileAndDevice({
      profileId: "prof-1",
      profileName: "Principale",
      token: TOKEN_WEB,
      deviceType: "web",
      deviceName: "Web Console",
    });
    await seedProfileAndDevice({
      profileId: "prof-1",
      profileName: "Principale",
      token: TOKEN_MOBILE,
      deviceType: "mobile",
      deviceName: "Android Phone",
    });
    await seedProfileAndDevice({
      profileId: "prof-2",
      profileName: "Salotto",
      token: TOKEN_TV,
      deviceType: "tv",
      deviceName: "Android TV",
    });
    await seedProfileAndDevice({
      profileId: "prof-1",
      profileName: "Principale",
      token: TOKEN_DESKTOP,
      deviceType: "desktop",
      platform: "linux",
      deviceName: "Arch Linux Desktop",
    });

    webHarness = new TestHarness().setBearerToken(TOKEN_WEB);
    mobileHarness = new TestHarness().setBearerToken(TOKEN_MOBILE);
    tvHarness = new TestHarness().setBearerToken(TOKEN_TV);
    desktopHarness = new TestHarness().setBearerToken(TOKEN_DESKTOP);
    unauthHarness = new TestHarness();
  });

  it("blocks unauthenticated and non-web sessions from /api/admin/* endpoints", async () => {
    const resUnauth = await unauthHarness.get("/api/admin/stats");
    expect(resUnauth.status).toBe(401);

    const resMobileStats = await mobileHarness.get("/api/admin/stats");
    expect(resMobileStats.status).toBe(403);

    const resTvMaint = await tvHarness.post("/api/admin/maintenance");
    expect(resTvMaint.status).toBe(403);

    const resMobileClear = await mobileHarness.request("/api/admin/tombstones", {
      method: "DELETE",
      body: { profileId: "prof-1" },
    });
    expect(resMobileClear.status).toBe(403);

    const resDesktopStats = await desktopHarness.get("/api/admin/stats");
    expect(resDesktopStats.status).toBe(403);

    const resDesktopMaint = await desktopHarness.post("/api/admin/maintenance");
    expect(resDesktopMaint.status).toBe(403);

    const resDesktopClear = await desktopHarness.request("/api/admin/tombstones", {
      method: "DELETE",
      body: { profileId: "prof-1" },
    });
    expect(resDesktopClear.status).toBe(403);
  });

  it("returns accurate aggregate counts and executes manual maintenance safely", async () => {
    const now = Date.now();
    const expiredTombTime = now - NINETY_DAYS_MS - 60_000;
    const recentTombTime = now - 60_000;
    const expiredPairCreated = now - TWENTY_FOUR_HOURS_MS - 60_000;
    const validPairExpires = now + 300_000;

    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO favorites (profile_id, anime_id, title, thumbnail, genres_json, link, updated_at, server_updated_at) VALUES ('prof-1', 'frieren', 'Frieren', 't', '[]', 'l', ?, ?)"
      ).bind(now, now),
      env.DB.prepare(
        "INSERT INTO tombstones (profile_id, entity_type, entity_key, deleted_at, server_deleted_at) VALUES ('prof-1', 'favorite', 'old-fav', ?, ?)"
      ).bind(expiredTombTime, expiredTombTime),
      env.DB.prepare(
        "INSERT INTO tombstones (profile_id, entity_type, entity_key, deleted_at, server_deleted_at) VALUES ('prof-1', 'favorite', 'fresh-fav', ?, ?)"
      ).bind(recentTombTime, recentTombTime),
      env.DB.prepare(
        "INSERT INTO pairing_codes (code, pair_secret_hash, device_name, device_type, platform, status, expires_at, created_at) VALUES ('OLD123', 'h1', 'Old TV', 'tv', 'android-tv', 'expired', ?, ?)"
      ).bind(expiredPairCreated, expiredPairCreated),
      env.DB.prepare(
        "INSERT INTO pairing_codes (code, pair_secret_hash, device_name, device_type, platform, status, expires_at, created_at) VALUES ('NEW123', 'h2', 'New TV', 'tv', 'android-tv', 'pending', ?, ?)"
      ).bind(validPairExpires, now),
    ]);

    const statsBefore = await webHarness.get("/api/admin/stats");
    expect(statsBefore.status).toBe(200);
    expect(statsBefore.body.ok).toBe(true);
    expect(statsBefore.body.counts.profiles).toBe(2);
    expect(statsBefore.body.counts.devices.active).toBe(4);
    expect(statsBefore.body.counts.devices.desktop).toBe(1);
    expect(statsBefore.body.counts.devices.mobile).toBe(1);
    expect(statsBefore.body.counts.devices.tv).toBe(1);
    expect(statsBefore.body.counts.devices.web).toBe(1);
    expect(statsBefore.body.counts.favorites).toBe(1);
    expect(statsBefore.body.counts.tombstones).toEqual({ total: 2, expired: 1 });
    expect(statsBefore.body.counts.pairingCodes).toEqual({ total: 2, pending: 1, expired: 1 });

    const maintRes = await webHarness.post("/api/admin/maintenance");
    expect(maintRes.status).toBe(200);
    expect(maintRes.body.ok).toBe(true);
    expect(maintRes.body.purgedTombstones).toBe(1);
    expect(maintRes.body.purgedPairingCodes).toBe(1);

    const statsAfter = await webHarness.get("/api/admin/stats");
    expect(statsAfter.status).toBe(200);
    expect(statsAfter.body.counts.tombstones).toEqual({ total: 1, expired: 0 });
    expect(statsAfter.body.counts.pairingCodes).toEqual({ total: 1, pending: 1, expired: 0 });
  });

  it("clears single or profile-scoped tombstones without affecting other profiles", async () => {
    const now = Date.now();
    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO tombstones (profile_id, entity_type, entity_key, deleted_at, server_deleted_at) VALUES ('prof-1', 'favorite', 'aot', ?, ?)"
      ).bind(now, now),
      env.DB.prepare(
        "INSERT INTO tombstones (profile_id, entity_type, entity_key, deleted_at, server_deleted_at) VALUES ('prof-1', 'mal_auth', 'default', ?, ?)"
      ).bind(now, now),
      env.DB.prepare(
        "INSERT INTO tombstones (profile_id, entity_type, entity_key, deleted_at, server_deleted_at) VALUES ('prof-2', 'favorite', 'aot', ?, ?)"
      ).bind(now, now),
    ]);

    const delSingle = await webHarness.request("/api/admin/tombstones", {
      method: "DELETE",
      body: { profileId: "prof-1", entityType: "favorite", entityKey: "aot" },
    });
    expect(delSingle.status).toBe(200);
    expect(delSingle.body.deletedCount).toBe(1);

    const delRemainingP1 = await webHarness.request("/api/admin/tombstones", {
      method: "DELETE",
      body: { profileId: "prof-1" },
    });
    expect(delRemainingP1.status).toBe(200);
    expect(delRemainingP1.body.deletedCount).toBe(1);

    const prof2Row = await env.DB.prepare(
      "SELECT COUNT(*) AS cnt FROM tombstones WHERE profile_id = 'prof-2'"
    ).first<{ cnt: number }>();
    expect(prof2Row?.cnt).toBe(1);
  });
});
