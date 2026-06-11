import { getDb } from "../db/index.js";
import { sha256Hex } from "../utils/hash.js";
import { newId, randomToken } from "../utils/ids.js";
import { isExpired, isoAfterSeconds, nowIso } from "../utils/time.js";

export interface SessionRow {
  id: string;
  token_hash: string;
  role: string;
  created_at: string;
  expires_at: string | null;
  revoked_at: string | null;
}

export interface CreatedSession {
  id: string;
  token: string;
}

export function createSession(role: string, ttlSeconds: number): CreatedSession {
  const id = newId("sess");
  const token = randomToken(32);
  const tokenHash = sha256Hex(token);
  getDb()
    .prepare(
      `INSERT INTO sessions (id, token_hash, role, created_at, expires_at)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .run(id, tokenHash, role, nowIso(), isoAfterSeconds(ttlSeconds));
  return { id, token };
}

export function getSessionByToken(token: string): SessionRow | null {
  const row = getDb()
    .prepare("SELECT * FROM sessions WHERE token_hash = ?")
    .get(sha256Hex(token)) as SessionRow | undefined;
  return row ?? null;
}

export function getSessionById(id: string): SessionRow | null {
  const row = getDb()
    .prepare("SELECT * FROM sessions WHERE id = ?")
    .get(id) as SessionRow | undefined;
  return row ?? null;
}

export function isSessionValid(session: SessionRow): boolean {
  if (session.revoked_at) {
    return false;
  }
  if (session.expires_at && isExpired(session.expires_at)) {
    return false;
  }
  return true;
}

export function revokeSession(id: string): void {
  getDb()
    .prepare("UPDATE sessions SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL")
    .run(nowIso(), id);
}
