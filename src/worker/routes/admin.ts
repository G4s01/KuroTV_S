import { Hono } from "hono";
import type { AppEnv } from "../types";
import { requireAuth } from "../middleware/auth";
import {
  NINETY_DAYS_MS,
  TWENTY_FOUR_HOURS_MS,
  purgeExpiredPairingCodes,
  purgeOldTombstones,
} from "../maintenance";

export const adminRouter = new Hono<AppEnv>();

// Strictly restrict all /api/admin/* endpoints to authenticated Web Console sessions
adminRouter.use("/admin/*", requireAuth, async (c, next) => {
  if (c.get("deviceType") !== "web") {
    return c.json(
      {
        error: "Forbidden",
        message: "Admin diagnostics endpoints are restricted to web console sessions",
      },
      403
    );
  }
  await next();
});

function toCount(value: unknown): number {
  const num = Number(value ?? 0);
  return Number.isFinite(num) ? num : 0;
}

/**
 * GET /api/admin/stats
 * Returns aggregate D1 table counts and maintenance eligibility metrics.
 */
adminRouter.get("/admin/stats", async (c) => {
  const now = Date.now();
  const tombstoneCutoff = now - NINETY_DAYS_MS;
  const pairingCutoff = now - TWENTY_FOUR_HOURS_MS;

  const results = await c.env.DB.batch([
    c.env.DB.prepare("SELECT COUNT(*) AS cnt FROM profiles"),
    c.env.DB.prepare(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN revoked_at IS NULL THEN 1 ELSE 0 END) AS active,
        SUM(CASE WHEN revoked_at IS NOT NULL THEN 1 ELSE 0 END) AS revoked,
        SUM(CASE WHEN revoked_at IS NULL AND device_type = 'mobile' THEN 1 ELSE 0 END) AS mobile,
        SUM(CASE WHEN revoked_at IS NULL AND device_type = 'tv' THEN 1 ELSE 0 END) AS tv,
        SUM(CASE WHEN revoked_at IS NULL AND device_type = 'desktop' THEN 1 ELSE 0 END) AS desktop,
        SUM(CASE WHEN revoked_at IS NULL AND device_type = 'web' THEN 1 ELSE 0 END) AS web
      FROM devices
    `),
    c.env.DB.prepare("SELECT COUNT(*) AS cnt FROM favorites"),
    c.env.DB.prepare("SELECT COUNT(*) AS cnt FROM continue_watching"),
    c.env.DB.prepare("SELECT COUNT(*) AS cnt FROM watch_history"),
    c.env.DB.prepare("SELECT COUNT(*) AS cnt FROM watch_progress"),
    c.env.DB.prepare("SELECT COUNT(*) AS cnt FROM shared_settings"),
    c.env.DB.prepare("SELECT COUNT(*) AS cnt FROM mal_auth"),
    c.env.DB.prepare(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN deleted_at < ? THEN 1 ELSE 0 END) AS expired
      FROM tombstones
    `).bind(tombstoneCutoff),
    c.env.DB.prepare(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'pending' AND expires_at >= ? THEN 1 ELSE 0 END) AS pending,
        SUM(CASE WHEN expires_at < ? OR (status = 'consumed' AND created_at < ?) THEN 1 ELSE 0 END) AS expired
      FROM pairing_codes
    `).bind(now, pairingCutoff, pairingCutoff),
  ]);

  const scalar = (idx: number) => toCount((results[idx]?.results?.[0] as any)?.cnt);
  const devRow = (results[1]?.results?.[0] || {}) as Record<string, unknown>;
  const tombRow = (results[8]?.results?.[0] || {}) as Record<string, unknown>;
  const pairRow = (results[9]?.results?.[0] || {}) as Record<string, unknown>;

  return c.json(
    {
      ok: true,
      generatedAt: now,
      counts: {
        profiles: scalar(0),
        devices: {
          total: toCount(devRow.total),
          active: toCount(devRow.active),
          revoked: toCount(devRow.revoked),
          mobile: toCount(devRow.mobile),
          tv: toCount(devRow.tv),
          desktop: toCount(devRow.desktop),
          web: toCount(devRow.web),
        },
        favorites: scalar(2),
        continueWatching: scalar(3),
        watchHistory: scalar(4),
        watchProgress: scalar(5),
        sharedSettings: scalar(6),
        malAuth: scalar(7),
        tombstones: {
          total: toCount(tombRow.total),
          expired: toCount(tombRow.expired),
        },
        pairingCodes: {
          total: toCount(pairRow.total),
          pending: toCount(pairRow.pending),
          expired: toCount(pairRow.expired),
        },
      },
      retention: {
        tombstoneDays: 90,
        pairingHours: 24,
      },
    },
    200
  );
});

/**
 * POST /api/admin/maintenance
 * Triggers on-demand purge of expired tombstones (>90d) and pairing codes (>24h).
 */
adminRouter.post("/admin/maintenance", async (c) => {
  const now = Date.now();
  const [purgedTombstones, purgedPairingCodes] = await Promise.all([
    purgeOldTombstones(c.env.DB, now),
    purgeExpiredPairingCodes(c.env.DB, now),
  ]);

  return c.json(
    {
      ok: true,
      purgedTombstones,
      purgedPairingCodes,
      ranAt: now,
    },
    200
  );
});

/**
 * DELETE /api/admin/tombstones
 * Removes a single tombstone or all tombstones for a target profile so entities can re-sync.
 */
adminRouter.delete("/admin/tombstones", async (c) => {
  let body: any;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON body" }, 400);
  }

  const profileId =
    typeof body?.profileId === "string" ? body.profileId.trim() : "";
  if (!profileId) {
    return c.json({ error: "profileId is required" }, 400);
  }

  const profile = await c.env.DB.prepare("SELECT id FROM profiles WHERE id = ?")
    .bind(profileId)
    .first<{ id: string }>();
  if (!profile) {
    return c.json({ error: "Profile not found" }, 404);
  }

  const entityType =
    typeof body?.entityType === "string" && body.entityType.trim().length > 0
      ? body.entityType.trim()
      : null;
  const entityKey =
    typeof body?.entityKey === "string" && body.entityKey.trim().length > 0
      ? body.entityKey.trim()
      : null;

  if (entityKey && !entityType) {
    return c.json({ error: "entityType is required when entityKey is specified" }, 400);
  }

  let res: D1Result<unknown>;
  if (entityType && entityKey) {
    res = await c.env.DB.prepare(
      "DELETE FROM tombstones WHERE profile_id = ? AND entity_type = ? AND entity_key = ?"
    )
      .bind(profileId, entityType, entityKey)
      .run();
  } else if (entityType) {
    res = await c.env.DB.prepare(
      "DELETE FROM tombstones WHERE profile_id = ? AND entity_type = ?"
    )
      .bind(profileId, entityType)
      .run();
  } else {
    res = await c.env.DB.prepare("DELETE FROM tombstones WHERE profile_id = ?")
      .bind(profileId)
      .run();
  }

  return c.json(
    {
      ok: true,
      profileId,
      deletedCount: res.meta.changes || 0,
    },
    200
  );
});
