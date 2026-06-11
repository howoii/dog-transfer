import { getDb } from "../db/index.js";
import { nowIso } from "../utils/time.js";

export interface FileRow {
  id: string;
  original_name: string;
  display_name: string;
  stored_dir: string;
  stored_name: string;
  relative_path: string;
  size: number;
  mime_type: string | null;
  sha256: string | null;
  status: string;
  source_device_id: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface CreateFileInput {
  id: string;
  originalName: string;
  displayName: string;
  storedDir: string;
  storedName: string;
  relativePath: string;
  size: number;
  mimeType: string | null;
  sha256: string | null;
  sourceDeviceId: string | null;
}

export function createFile(input: CreateFileInput): FileRow {
  const now = nowIso();
  getDb()
    .prepare(
      `INSERT INTO files
        (id, original_name, display_name, stored_dir, stored_name, relative_path,
         size, mime_type, sha256, status, source_device_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'ready', ?, ?, ?)`,
    )
    .run(
      input.id,
      input.originalName,
      input.displayName,
      input.storedDir,
      input.storedName,
      input.relativePath,
      input.size,
      input.mimeType,
      input.sha256,
      input.sourceDeviceId,
      now,
      now,
    );
  return getFileById(input.id)!;
}

export function getFileById(id: string): FileRow | null {
  const row = getDb()
    .prepare("SELECT * FROM files WHERE id = ?")
    .get(id) as FileRow | undefined;
  return row ?? null;
}

export function listFiles(): FileRow[] {
  return getDb()
    .prepare(
      `SELECT * FROM files
       WHERE status = 'ready' AND deleted_at IS NULL
       ORDER BY created_at DESC`,
    )
    .all() as unknown as FileRow[];
}

export function renameFile(id: string, displayName: string): FileRow | null {
  getDb()
    .prepare(
      "UPDATE files SET display_name = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL",
    )
    .run(displayName, nowIso(), id);
  return getFileById(id);
}

export function softDeleteFile(id: string): void {
  const now = nowIso();
  getDb()
    .prepare(
      "UPDATE files SET status = 'deleted', deleted_at = ?, updated_at = ? WHERE id = ?",
    )
    .run(now, now, id);
}
