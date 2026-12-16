-- KuroTV_S Database Schema Migration: 0005_desktop_device_type.sql
-- Rebuilds devices table to allow device_type = 'desktop' for KuroTV_D (Windows & Linux)
-- while preserving all existing devices, pairing_codes.issued_device_id references, and indexes.
-- Compatible with Cloudflare D1 (SQLite)

PRAGMA defer_foreign_keys = ON;

CREATE TABLE devices_new (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  device_type TEXT NOT NULL CHECK(device_type IN ('mobile', 'tv', 'web', 'desktop')),
  platform TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  last_seen_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  revoked_at INTEGER
);

INSERT INTO devices_new (
  id,
  profile_id,
  name,
  device_type,
  platform,
  token_hash,
  last_seen_at,
  created_at,
  revoked_at
)
SELECT
  id,
  profile_id,
  name,
  device_type,
  platform,
  token_hash,
  last_seen_at,
  created_at,
  revoked_at
FROM devices;

-- Preserve pairing_codes.issued_device_id links across DROP TABLE devices (ON DELETE SET NULL)
CREATE TABLE _pairing_issued_device_backup (
  code TEXT PRIMARY KEY,
  issued_device_id TEXT NOT NULL
);

INSERT INTO _pairing_issued_device_backup (code, issued_device_id)
SELECT code, issued_device_id
FROM pairing_codes
WHERE issued_device_id IS NOT NULL;

DROP TABLE devices;

ALTER TABLE devices_new RENAME TO devices;

UPDATE pairing_codes
SET issued_device_id = (
  SELECT b.issued_device_id
  FROM _pairing_issued_device_backup b
  WHERE b.code = pairing_codes.code
)
WHERE code IN (SELECT code FROM _pairing_issued_device_backup);

DROP TABLE _pairing_issued_device_backup;

CREATE INDEX IF NOT EXISTS idx_devices_profile_id ON devices(profile_id);
CREATE INDEX IF NOT EXISTS idx_devices_token_hash ON devices(token_hash);
