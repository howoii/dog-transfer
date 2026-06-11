import { getDb } from "../db/index.js";
import { newId } from "../utils/ids.js";
import { nowIso } from "../utils/time.js";

export interface DeviceRow {
  id: string;
  session_id: string;
  name: string | null;
  user_agent: string | null;
  ip_address: string | null;
  created_at: string;
  last_seen_at: string | null;
  revoked_at: string | null;
}

export interface CreateDeviceInput {
  sessionId: string;
  name: string | null;
  userAgent: string | null;
  ip: string | null;
}

export function createDevice(input: CreateDeviceInput): DeviceRow {
  const id = newId("dev");
  const now = nowIso();
  getDb()
    .prepare(
      `INSERT INTO devices (id, session_id, name, user_agent, ip_address, created_at, last_seen_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(id, input.sessionId, input.name, input.userAgent, input.ip, now, now);
  return getDeviceById(id)!;
}

export function getDeviceById(id: string): DeviceRow | null {
  const row = getDb()
    .prepare("SELECT * FROM devices WHERE id = ?")
    .get(id) as DeviceRow | undefined;
  return row ?? null;
}

export function getDeviceBySessionId(sessionId: string): DeviceRow | null {
  const row = getDb()
    .prepare("SELECT * FROM devices WHERE session_id = ? ORDER BY created_at DESC LIMIT 1")
    .get(sessionId) as DeviceRow | undefined;
  return row ?? null;
}

export function listActiveDevices(): DeviceRow[] {
  return getDb()
    .prepare(
      "SELECT * FROM devices WHERE revoked_at IS NULL ORDER BY created_at ASC",
    )
    .all() as unknown as DeviceRow[];
}

export function touchDevice(id: string): void {
  getDb()
    .prepare("UPDATE devices SET last_seen_at = ? WHERE id = ?")
    .run(nowIso(), id);
}

export function revokeDevice(id: string): void {
  getDb()
    .prepare("UPDATE devices SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL")
    .run(nowIso(), id);
}
