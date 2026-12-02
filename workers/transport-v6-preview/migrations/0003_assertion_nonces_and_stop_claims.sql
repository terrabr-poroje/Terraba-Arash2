-- Preview-only migration for signed site assertion replay protection and
-- one-time mission-stop claims.
CREATE TABLE IF NOT EXISTS site_assertion_nonces (
  jti TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE mission_stops ADD COLUMN completion_token TEXT;
