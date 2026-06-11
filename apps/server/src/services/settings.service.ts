import { getDb } from "../db/index.js";
import { newId } from "../utils/ids.js";
import { nowIso } from "../utils/time.js";

export function getSetting(key: string): string | null {
  const row = getDb()
    .prepare("SELECT value FROM settings WHERE key = ?")
    .get(key) as { value: string } | undefined;
  return row?.value ?? null;
}

export function setSetting(key: string, value: string): void {
  getDb()
    .prepare(
      `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    )
    .run(key, value, nowIso());
}

/** 返回稳定的 serverId（首次启动生成并持久化）。 */
export function getOrCreateServerId(): string {
  const existing = getSetting("server_id");
  if (existing) {
    return existing;
  }
  const id = newId("srv");
  setSetting("server_id", id);
  return id;
}
