import { getDb, transaction } from "../db/index.js";
import { AppError } from "../http/errors.js";
import { newId } from "../utils/ids.js";
import { nowIso } from "../utils/time.js";

export interface NoteRow {
  id: string;
  title: string | null;
  content: string;
  version: number;
  archived: number;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ArchiveRow {
  id: string;
  note_id: string;
  title: string | null;
  content: string;
  version: number;
  created_at: string;
  created_by_device_id: string | null;
}

export type UpdateResult =
  | { status: "ok"; note: NoteRow }
  | { status: "conflict"; note: NoteRow }
  | { status: "archived" };

const PREVIEW_LEN = 80;

export function createNote(title?: string): NoteRow {
  const id = newId("note");
  const now = nowIso();
  getDb()
    .prepare(
      `INSERT INTO notes (id, title, content, version, archived, created_at, updated_at)
       VALUES (?, ?, '', 0, 0, ?, ?)`,
    )
    .run(id, title?.trim() || null, now, now);
  return getNote(id)!;
}

export function getNote(id: string): NoteRow | null {
  const row = getDb()
    .prepare("SELECT * FROM notes WHERE id = ?")
    .get(id) as NoteRow | undefined;
  return row ?? null;
}

/** 取当前唯一活动笔记；没有则自动创建一个空笔记（单笔记模型）。 */
export function getOrCreateActiveNote(): NoteRow {
  const existing = getDb()
    .prepare(
      "SELECT * FROM notes WHERE archived = 0 ORDER BY updated_at DESC LIMIT 1",
    )
    .get() as NoteRow | undefined;
  return existing ?? createNote();
}

/** 活跃（未归档）笔记，最近更新优先。 */
export function listActiveNotes(): NoteRow[] {
  return getDb()
    .prepare(
      "SELECT * FROM notes WHERE archived = 0 ORDER BY updated_at DESC",
    )
    .all() as unknown as NoteRow[];
}

export function notePreview(content: string): string {
  const oneLine = content.replace(/\s+/g, " ").trim();
  return oneLine.length > PREVIEW_LEN
    ? `${oneLine.slice(0, PREVIEW_LEN)}…`
    : oneLine;
}

/**
 * 全文 + 版本号更新：
 * - 笔记不存在 -> 抛 NOTE_NOT_FOUND
 * - 已归档 -> 返回 archived（只读）
 * - baseVersion 与当前不一致 -> 返回 conflict（附最新内容）
 * - 否则写入并 version+1
 * 整个判断与写入在单事务中完成，避免竞态。
 */
export function updateNote(
  id: string,
  baseVersion: number,
  content: string,
  title?: string,
): UpdateResult {
  return transaction<UpdateResult>(() => {
    const note = getNote(id);
    if (!note) {
      throw new AppError("NOTE_NOT_FOUND", "笔记不存在");
    }
    if (note.archived) {
      return { status: "archived" };
    }
    if (note.version !== baseVersion) {
      return { status: "conflict", note };
    }
    const now = nowIso();
    const nextTitle = title !== undefined ? title.trim() || null : note.title;
    getDb()
      .prepare(
        "UPDATE notes SET content = ?, title = ?, version = version + 1, updated_at = ? WHERE id = ?",
      )
      .run(content, nextTitle, now, id);
    return { status: "ok", note: getNote(id)! };
  });
}

/**
 * 归档：在单事务中读快照 -> 写 note_archives -> 标记 archived，避免与更新竞态。
 * 已归档则抛 NOTE_ARCHIVED。
 */
export function archiveNote(id: string, deviceId: string | null): NoteRow {
  return transaction<NoteRow>(() => {
    const note = getNote(id);
    if (!note) {
      throw new AppError("NOTE_NOT_FOUND", "笔记不存在");
    }
    if (note.archived) {
      throw new AppError("NOTE_ARCHIVED", "笔记已归档");
    }
    const now = nowIso();
    getDb()
      .prepare(
        `INSERT INTO note_archives (id, note_id, title, content, version, created_at, created_by_device_id)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(newId("arch"), note.id, note.title, note.content, note.version, now, deviceId);
    getDb()
      .prepare(
        "UPDATE notes SET archived = 1, archived_at = ?, updated_at = ? WHERE id = ?",
      )
      .run(now, now, id);
    return getNote(id)!;
  });
}

export function listArchives(noteId?: string): ArchiveRow[] {
  if (noteId) {
    return getDb()
      .prepare(
        "SELECT * FROM note_archives WHERE note_id = ? ORDER BY created_at DESC",
      )
      .all(noteId) as unknown as ArchiveRow[];
  }
  return getDb()
    .prepare("SELECT * FROM note_archives ORDER BY created_at DESC")
    .all() as unknown as ArchiveRow[];
}

export function getArchive(id: string): ArchiveRow | null {
  const row = getDb()
    .prepare("SELECT * FROM note_archives WHERE id = ?")
    .get(id) as ArchiveRow | undefined;
  return row ?? null;
}

export function deleteArchive(id: string): void {
  getDb().prepare("DELETE FROM note_archives WHERE id = ?").run(id);
}
