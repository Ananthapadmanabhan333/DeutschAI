import { openDatabaseSync, type SQLiteDatabase } from "expo-sqlite";

/**
 * The device's offline store (docs/OFFLINE.md): downloaded chapters, their recordings and the
 * outbox of learning events waiting to upload. Rows carry the user id, so another account on
 * the same phone never sees them; signing out removes them.
 */
let database: SQLiteDatabase | null = null;

const SCHEMA = `
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS chapters (
  module_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  course_title TEXT NOT NULL,
  cefr_level TEXT NOT NULL,
  version TEXT NOT NULL,
  pack TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  downloaded_at TEXT NOT NULL,
  PRIMARY KEY (module_id, user_id)
);
CREATE TABLE IF NOT EXISTS audio_files (
  asset_id TEXT PRIMARY KEY NOT NULL,
  uri TEXT NOT NULL,
  size_bytes INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS outbox (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  type TEXT NOT NULL,
  occurred_at TEXT NOT NULL,
  payload TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  result TEXT,
  failures INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS outbox_pending ON outbox (user_id, status, occurred_at);
`;

export function db(): SQLiteDatabase {
  if (!database) {
    database = openDatabaseSync("deutschai.db");
    database.execSync(SCHEMA);
  }
  return database;
}
