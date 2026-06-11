import { getDb } from "../db/index.js";
import { AppError } from "../http/errors.js";
import { sha256Hex } from "../utils/hash.js";
import { newId, randomToken } from "../utils/ids.js";
import { isExpired, isoAfterSeconds, nowIso } from "../utils/time.js";

export interface CreatedPairCode {
  pairCodeId: string;
  code: string;
  expiresAt: string;
}

interface PairCodeRow {
  id: string;
  code_hash: string;
  status: string;
  created_at: string;
  expires_at: string;
  used_at: string | null;
  used_by_device_id: string | null;
}

/** 生成短期配对码，仅保存其 hash。 */
export function createPairCode(ttlSeconds: number): CreatedPairCode {
  const pairCodeId = newId("pair");
  const code = randomToken(10);
  const expiresAt = isoAfterSeconds(ttlSeconds);
  getDb()
    .prepare(
      `INSERT INTO pair_codes (id, code_hash, status, created_at, expires_at)
       VALUES (?, ?, 'active', ?, ?)`,
    )
    .run(pairCodeId, sha256Hex(code), nowIso(), expiresAt);
  return { pairCodeId, code, expiresAt };
}

/**
 * 校验配对码（有效期内可多次使用，便于多设备扫同一二维码）。
 * 校验通过后更新最近使用时间；失败抛出明确错误。
 */
export function verifyPairCode(code: string): PairCodeRow {
  const row = getDb()
    .prepare("SELECT * FROM pair_codes WHERE code_hash = ?")
    .get(sha256Hex(code)) as PairCodeRow | undefined;

  if (!row || row.status !== "active") {
    throw new AppError("PAIR_CODE_INVALID", "配对码无效");
  }
  if (isExpired(row.expires_at)) {
    throw new AppError("PAIR_CODE_EXPIRED", "配对码已过期，请在电脑端重新生成");
  }
  return row;
}

export function markPairCodeUsed(pairCodeId: string, deviceId: string): void {
  getDb()
    .prepare(
      "UPDATE pair_codes SET used_at = ?, used_by_device_id = ? WHERE id = ?",
    )
    .run(nowIso(), deviceId, pairCodeId);
}

/** 使某个配对码立即失效（重新生成二维码时调用，可作废旧码）。 */
export function expireAllActivePairCodes(): void {
  getDb()
    .prepare("UPDATE pair_codes SET status = 'expired' WHERE status = 'active'")
    .run();
}
