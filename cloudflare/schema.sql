CREATE TABLE IF NOT EXISTS users (
  user_id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  token_version INTEGER NOT NULL DEFAULT 1,
  environment TEXT NOT NULL DEFAULT 'Production',
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_users_token_hash ON users(token_hash);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  client_event_id INTEGER,
  ts_ms INTEGER NOT NULL,
  action TEXT NOT NULL,
  signal INTEGER NOT NULL DEFAULT 0,
  feed_title TEXT NOT NULL DEFAULT '',
  domain TEXT NOT NULL DEFAULT '',
  payload_json TEXT NOT NULL,
  received_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_events_user_id_id ON events(user_id, id DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_events_user_client
  ON events(user_id, client_event_id)
  WHERE client_event_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS suggestions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'feed',
  title TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL,
  site_url TEXT NOT NULL DEFAULT '',
  feed_title TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL DEFAULT '',
  topics_json TEXT NOT NULL DEFAULT '[]',
  source_agent TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_suggestions_user_url
  ON suggestions(user_id, url);
CREATE INDEX IF NOT EXISTS idx_suggestions_user_status
  ON suggestions(user_id, status, id DESC);
