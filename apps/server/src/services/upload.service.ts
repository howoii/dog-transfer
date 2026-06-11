import { getDb } from "../db/index.js";
import { newId } from "../utils/ids.js";
import { nowIso } from "../utils/time.js";

export interface CreateUploadInput {
  tusUploadId: string;
  originalName: string | null;
  size: number | null;
  mimeType: string | null;
  sourceDeviceId: string | null;
}

export function createUpload(input: CreateUploadInput): void {
  getDb()
    .prepare(
      `INSERT INTO uploads
        (id, tus_upload_id, original_name, size, mime_type, status, source_device_id, created_at)
       VALUES (?, ?, ?, ?, ?, 'in_progress', ?, ?)
       ON CONFLICT(tus_upload_id) DO NOTHING`,
    )
    .run(
      newId("up"),
      input.tusUploadId,
      input.originalName,
      input.size,
      input.mimeType,
      input.sourceDeviceId,
      nowIso(),
    );
}

export function completeUpload(tusUploadId: string, fileId: string): void {
  getDb()
    .prepare(
      `UPDATE uploads SET status = 'completed', file_id = ?, finished_at = ?
       WHERE tus_upload_id = ?`,
    )
    .run(fileId, nowIso(), tusUploadId);
}

export function failUpload(tusUploadId: string, message: string): void {
  getDb()
    .prepare(
      `UPDATE uploads SET status = 'failed', failed_at = ?, error_message = ?
       WHERE tus_upload_id = ?`,
    )
    .run(nowIso(), message, tusUploadId);
}
