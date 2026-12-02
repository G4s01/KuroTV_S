import { Hono, type Context } from "hono";
import type { AppEnv } from "../types";
import { requireAuth } from "../middleware/auth";

export const devicesRouter = new Hono<AppEnv>();

devicesRouter.use("/devices*", requireAuth);

interface DeviceRow {
  id: string;
  profile_id: string;
  profile_name: string | null;
  name: string;
  device_type: string;
  platform: string;
  last_seen_at: number;
  created_at: number;
  revoked_at: number | null;
}

function buildDeviceFilterClauses(
  profileId?: string | null,
  deviceType?: string | null,
  tableAlias?: string
): { clauses: string[]; bindings: string[] } {
  const prefix = tableAlias ? `${tableAlias}.` : "";
  const clauses: string[] = [];
  const bindings: string[] = [];

  if (typeof profileId === "string" && profileId.trim().length > 0) {
    clauses.push(`${prefix}profile_id = ?`);
    bindings.push(profileId.trim());
  }
  if (typeof deviceType === "string" && deviceType.trim().length > 0) {
    clauses.push(`${prefix}device_type = ?`);
    bindings.push(deviceType.trim());
  }

  return { clauses, bindings };
}

devicesRouter.get("/devices", async (c) => {
  const currentDeviceId = c.get("deviceId");
  const profileIdQuery = c.req.query("profileId");
  const deviceTypeQuery = c.req.query("deviceType");

  const { clauses, bindings } = buildDeviceFilterClauses(profileIdQuery, deviceTypeQuery, "d");
  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";

  const sql = `
    SELECT d.id, d.profile_id, p.name AS profile_name, d.name, d.device_type, d.platform, d.last_seen_at, d.created_at, d.revoked_at
    FROM devices d
    LEFT JOIN profiles p ON p.id = d.profile_id
    ${whereSql}
    ORDER BY COALESCE(d.last_seen_at, d.created_at) DESC
  `;

  const stmt = c.env.DB.prepare(sql);
  const results = bindings.length > 0 ? await stmt.bind(...bindings).all<DeviceRow>() : await stmt.all<DeviceRow>();

  const devices = (results.results || []).map((row) => ({
    ...row,
    profile_name: row.profile_name ?? null,
    is_current: row.id === currentDeviceId,
  }));

  return c.json({ ok: true, devices, currentDeviceId }, 200);
});

// Purge all revoked devices in bulk (optionally scoped by profileId and/or deviceType)
devicesRouter.delete("/devices/revoked", async (c) => {
  const profileIdQuery = c.req.query("profileId");
  const deviceTypeQuery = c.req.query("deviceType");

  const { clauses, bindings } = buildDeviceFilterClauses(profileIdQuery, deviceTypeQuery);
  const allClauses = ["revoked_at IS NOT NULL", ...clauses];

  const sql = `DELETE FROM devices WHERE ${allClauses.join(" AND ")}`;
  const stmt = c.env.DB.prepare(sql);
  const res = bindings.length > 0 ? await stmt.bind(...bindings).run() : await stmt.run();

  return c.json({ ok: true, purgedCount: res.meta.changes }, 200);
});

// Revoke all active web sessions (excluding current session unless includeCurrent === true)
devicesRouter.post("/devices/revoke-web", async (c) => {
  const currentDeviceId = c.get("deviceId");
  let body: any = {};
  try {
    body = await c.req.json();
  } catch {
    // Empty body is valid
  }

  const profileIdParam =
    typeof body?.profileId === "string" && body.profileId.trim().length > 0
      ? body.profileId.trim()
      : c.req.query("profileId");
  const includeCurrent = body?.includeCurrent === true;
  const now = Date.now();

  const clauses = ["device_type = 'web'", "revoked_at IS NULL"];
  const bindings: Array<string | number> = [now];

  if (!includeCurrent && currentDeviceId) {
    clauses.push("id != ?");
    bindings.push(currentDeviceId);
  }
  if (typeof profileIdParam === "string" && profileIdParam.trim().length > 0) {
    clauses.push("profile_id = ?");
    bindings.push(profileIdParam.trim());
  }

  const res = await c.env.DB.prepare(
    `UPDATE devices SET revoked_at = ? WHERE ${clauses.join(" AND ")}`
  )
    .bind(...bindings)
    .run();

  return c.json({ ok: true, revokedCount: res.meta.changes, revokedAt: now }, 200);
});

// Update device details (custom device name or profile association)
async function handleUpdateDevice(c: Context<AppEnv>) {
  const id = c.req.param("id");
  const currentDeviceId = c.get("deviceId");
  let body: any;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON body" }, 400);
  }

  const { name, profileId } = body || {};

  const existing = await c.env.DB.prepare(`
    SELECT d.id, d.profile_id, p.name AS profile_name, d.name, d.device_type, d.platform, d.last_seen_at, d.created_at, d.revoked_at
    FROM devices d
    LEFT JOIN profiles p ON p.id = d.profile_id
    WHERE d.id = ?
  `)
    .bind(id)
    .first<DeviceRow>();

  if (!existing) {
    return c.json({ error: "Device not found" }, 404);
  }

  let newName = existing.name;
  if (name !== undefined) {
    if (typeof name !== "string" || name.trim().length === 0) {
      return c.json({ error: "Device name cannot be empty" }, 400);
    }
    newName = name.trim().slice(0, 50);
  }

  let newProfileId = existing.profile_id;
  let newProfileName = existing.profile_name ?? null;
  if (profileId !== undefined && typeof profileId === "string" && profileId.trim().length > 0) {
    const profile = await c.env.DB.prepare("SELECT id, name FROM profiles WHERE id = ?")
      .bind(profileId.trim())
      .first<{ id: string; name: string }>();
    if (!profile) {
      return c.json({ error: "Profile not found" }, 404);
    }
    newProfileId = profile.id;
    newProfileName = profile.name;
  }

  await c.env.DB.prepare(
    "UPDATE devices SET name = ?, profile_id = ? WHERE id = ?"
  )
    .bind(newName, newProfileId, id)
    .run();

  return c.json(
    {
      ok: true,
      device: {
        ...existing,
        name: newName,
        profile_id: newProfileId,
        profile_name: newProfileName,
        is_current: existing.id === currentDeviceId,
      },
    },
    200
  );
}

devicesRouter.put("/devices/:id", handleUpdateDevice);
devicesRouter.patch("/devices/:id", handleUpdateDevice);

// Delete or revoke device
devicesRouter.delete("/devices/:id", async (c) => {
  const id = c.req.param("id");
  const purge = c.req.query("purge") === "true";
  const now = Date.now();

  const existing = await c.env.DB.prepare(
    "SELECT id, revoked_at FROM devices WHERE id = ?"
  )
    .bind(id)
    .first<{ id: string; revoked_at: number | null }>();

  if (!existing) {
    return c.json({ error: "Device not found" }, 404);
  }

  // If purge is explicitly requested OR if the device was already revoked, delete permanently
  if (purge || existing.revoked_at !== null) {
    await c.env.DB.prepare("DELETE FROM devices WHERE id = ?").bind(id).run();
    return c.json({ ok: true, deletedId: id, purged: true }, 200);
  }

  // First deletion on active device marks it as revoked
  await c.env.DB.prepare("UPDATE devices SET revoked_at = ? WHERE id = ?")
    .bind(now, id)
    .run();

  return c.json({ ok: true, revokedId: id, revokedAt: now }, 200);
});
