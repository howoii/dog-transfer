import { DatabaseSync } from "node:sqlite";
import { getLogger } from "../utils/logger.js";
import { migrations } from "./schema.js";

let db: DatabaseSync | null = null;

/** 初始化数据库：开启 WAL 与外键，执行迁移。 */
export function initDb(dbFile: string): DatabaseSync {
  const database = new DatabaseSync(dbFile);
  database.exec("PRAGMA journal_mode = WAL;");
  database.exec("PRAGMA synchronous = NORMAL;");
  database.exec("PRAGMA foreign_keys = ON;");
  database.exec("PRAGMA busy_timeout = 5000;");

  runMigrations(database);
  db = database;
  return database;
}

export function getDb(): DatabaseSync {
  if (!db) {
    throw new Error("数据库尚未初始化，请先调用 initDb()");
  }
  return db;
}

/** 在事务中执行回调；异常时回滚。 */
export function transaction<T>(fn: () => T): T {
  const database = getDb();
  database.exec("BEGIN");
  try {
    const result = fn();
    database.exec("COMMIT");
    return result;
  } catch (err) {
    database.exec("ROLLBACK");
    throw err;
  }
}

function runMigrations(database: DatabaseSync): void {
  const log = getLogger();
  database.exec(
    `CREATE TABLE IF NOT EXISTS _migrations (
      id TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    );`,
  );

  const applied = new Set(
    database
      .prepare("SELECT id FROM _migrations")
      .all()
      .map((row) => (row as { id: string }).id),
  );

  const insert = database.prepare(
    "INSERT INTO _migrations (id, applied_at) VALUES (?, ?)",
  );

  for (const migration of migrations) {
    if (applied.has(migration.id)) {
      continue;
    }
    database.exec("BEGIN");
    try {
      database.exec(migration.sql);
      insert.run(migration.id, new Date().toISOString());
      database.exec("COMMIT");
      log.info({ migration: migration.id }, "applied migration");
    } catch (err) {
      database.exec("ROLLBACK");
      throw err;
    }
  }
}
