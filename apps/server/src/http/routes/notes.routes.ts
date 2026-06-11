import { Router } from "express";
import { z } from "zod";
import {
  archiveNote,
  createNote,
  getArchive,
  getNote,
  listActiveNotes,
  listArchives,
  notePreview,
  updateNote,
  type ArchiveRow,
  type NoteRow,
} from "../../services/note.service.js";
import { emitMain } from "../../socket/emitter.js";
import { AppError } from "../errors.js";
import { requireAuth } from "../middleware/auth.js";
import { parseBody } from "../validate.js";

export const notesRouter: Router = Router();
export const archivesRouter: Router = Router();

notesRouter.use(requireAuth);
archivesRouter.use(requireAuth);

function summary(n: NoteRow) {
  return {
    id: n.id,
    title: n.title,
    contentPreview: notePreview(n.content),
    version: n.version,
    archived: Boolean(n.archived),
    updatedAt: n.updated_at,
  };
}

function fullNote(n: NoteRow) {
  return {
    id: n.id,
    title: n.title,
    content: n.content,
    version: n.version,
    archived: Boolean(n.archived),
    updatedAt: n.updated_at,
  };
}

function archiveSummary(a: ArchiveRow) {
  return {
    id: a.id,
    noteId: a.note_id,
    title: a.title,
    contentPreview: notePreview(a.content),
    version: a.version,
    createdAt: a.created_at,
  };
}

function fullArchive(a: ArchiveRow) {
  return {
    id: a.id,
    noteId: a.note_id,
    title: a.title,
    content: a.content,
    version: a.version,
    createdAt: a.created_at,
  };
}

notesRouter.get("/", (_req, res) => {
  res.json({ items: listActiveNotes().map(summary) });
});

const createBody = z.object({ title: z.string().trim().max(120).optional() });

notesRouter.post("/", (req, res) => {
  const { title } = parseBody(createBody, req.body ?? {});
  const note = createNote(title);
  emitMain("note:list-changed", { reason: "created", noteId: note.id });
  res.json({ note: fullNote(note) });
});

notesRouter.get("/:id", (req, res) => {
  const note = getNote(req.params.id);
  if (!note) {
    throw new AppError("NOTE_NOT_FOUND", "笔记不存在");
  }
  res.json({ note: fullNote(note) });
});

const updateBody = z.object({
  baseVersion: z.number().int().nonnegative(),
  content: z.string(),
  title: z.string().max(120).optional(),
});

// REST 兜底更新（socket 不可用时）：带 baseVersion 做冲突检测
notesRouter.put("/:id", (req, res) => {
  const { baseVersion, content, title } = parseBody(updateBody, req.body);
  const result = updateNote(req.params.id, baseVersion, content, title);
  if (result.status === "archived") {
    throw new AppError("NOTE_ARCHIVED", "笔记已归档，无法编辑");
  }
  if (result.status === "conflict") {
    throw new AppError("NOTE_VERSION_CONFLICT", "版本冲突，请先同步最新内容", {
      note: fullNote(result.note),
    });
  }
  emitMain("note.updated", {
    noteId: result.note.id,
    content: result.note.content,
    title: result.note.title,
    version: result.note.version,
  });
  res.json({ note: fullNote(result.note) });
});

notesRouter.post("/:id/archive", (req, res) => {
  const note = archiveNote(req.params.id, req.device?.id ?? null);
  emitMain("note.archived", { noteId: note.id });
  emitMain("note:list-changed", { reason: "archived", noteId: note.id });
  res.json({ note: fullNote(note) });
});

// 归档快照
archivesRouter.get("/", (req, res) => {
  const noteId =
    typeof req.query.noteId === "string" ? req.query.noteId : undefined;
  res.json({ items: listArchives(noteId).map(archiveSummary) });
});

archivesRouter.get("/:id", (req, res) => {
  const archive = getArchive(req.params.id);
  if (!archive) {
    throw new AppError("NOTE_NOT_FOUND", "归档不存在");
  }
  res.json({ archive: fullArchive(archive) });
});
