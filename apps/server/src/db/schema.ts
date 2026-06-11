/**
 * 数据库 schema 与迁移定义。
 * SQL 内联在此（而非外部 .sql 文件），避免 tsc 构建时还要单独拷贝资源。
 * 每条迁移在 `_migrations` 表中按 id 记录，只执行一次。
 */

export interface Migration {
  id: string;
  sql: string;
}

export const migrations: Migration[] = [
  {
    id: "0001_init",
    sql: `
CREATE TABLE IF NOT EXISTS files (
  id TEXT PRIMARY KEY,
  original_name TEXT NOT NULL,
  display_name TEXT NOT NULL,
  stored_dir TEXT NOT NULL,
  stored_name TEXT NOT NULL,
  relative_path TEXT NOT NULL,
  size INTEGER NOT NULL,
  mime_type TEXT,
  sha256 TEXT,
  status TEXT NOT NULL DEFAULT 'ready',
  source_device_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_files_created_at ON files(created_at);
CREATE INDEX IF NOT EXISTS idx_files_status ON files(status);

CREATE TABLE IF NOT EXISTS uploads (
  id TEXT PRIMARY KEY,
  tus_upload_id TEXT NOT NULL,
  file_id TEXT,
  original_name TEXT,
  size INTEGER,
  mime_type TEXT,
  status TEXT NOT NULL,
  source_device_id TEXT,
  created_at TEXT NOT NULL,
  finished_at TEXT,
  failed_at TEXT,
  error_message TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_uploads_tus_upload_id ON uploads(tus_upload_id);

CREATE TABLE IF NOT EXISTS pair_codes (
  id TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  used_by_device_id TEXT
);
CREATE INDEX IF NOT EXISTS idx_pair_codes_expires_at ON pair_codes(expires_at);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'device',
  created_at TEXT NOT NULL,
  expires_at TEXT,
  revoked_at TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions(token_hash);

CREATE TABLE IF NOT EXISTS devices (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  name TEXT,
  user_agent TEXT,
  ip_address TEXT,
  created_at TEXT NOT NULL,
  last_seen_at TEXT,
  revoked_at TEXT,
  FOREIGN KEY(session_id) REFERENCES sessions(id)
);
CREATE INDEX IF NOT EXISTS idx_devices_session_id ON devices(session_id);

CREATE TABLE IF NOT EXISTS notes (
  id TEXT PRIMARY KEY,
  title TEXT,
  content TEXT NOT NULL DEFAULT '',
  version INTEGER NOT NULL DEFAULT 0,
  archived INTEGER NOT NULL DEFAULT 0,
  archived_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notes_archived ON notes(archived);

CREATE TABLE IF NOT EXISTS note_archives (
  id TEXT PRIMARY KEY,
  note_id TEXT NOT NULL,
  title TEXT,
  content TEXT NOT NULL,
  version INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  created_by_device_id TEXT,
  FOREIGN KEY(note_id) REFERENCES notes(id)
);
CREATE INDEX IF NOT EXISTS idx_note_archives_note_id ON note_archives(note_id);
CREATE INDEX IF NOT EXISTS idx_note_archives_created_at ON note_archives(created_at);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
`,
  },
];
