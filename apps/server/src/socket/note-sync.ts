import type { Server, Socket } from "socket.io";
import { AppError } from "../http/errors.js";
import { updateNote } from "../services/note.service.js";
import { getLogger } from "../utils/logger.js";
import { MAIN_ROOM } from "./emitter.js";

interface NoteUpdatePayload {
  noteId: string;
  baseVersion: number;
  content: string;
  title?: string;
}

type Ack = (response: unknown) => void;

/**
 * 「全文 + 版本号」文字同步：
 * - 客户端 emit "note.update" 带 ack 回调。
 * - 服务端校验归档/版本，成功则 version+1 并向其他设备广播 "note.updated"。
 * - 冲突时通过 ack 返回最新内容，由发送端决定是否覆盖（不静默丢弃）。
 */
export function registerNoteHandlers(_io: Server, socket: Socket): void {
  socket.on("note.update", (payload: NoteUpdatePayload, ack?: Ack) => {
    if (
      !payload ||
      typeof payload.noteId !== "string" ||
      typeof payload.baseVersion !== "number" ||
      typeof payload.content !== "string"
    ) {
      ack?.({ error: "INVALID_PAYLOAD" });
      return;
    }

    try {
      const result = updateNote(
        payload.noteId,
        payload.baseVersion,
        payload.content,
        payload.title,
      );

      if (result.status === "archived") {
        ack?.({ error: "NOTE_ARCHIVED" });
        return;
      }
      if (result.status === "conflict") {
        ack?.({
          conflict: true,
          note: {
            noteId: result.note.id,
            content: result.note.content,
            title: result.note.title,
            version: result.note.version,
          },
        });
        return;
      }

      ack?.({ ok: true, version: result.note.version });
      // 仅广播给其他设备；发送端以 ack 为准
      socket.to(MAIN_ROOM).emit("note.updated", {
        noteId: result.note.id,
        content: result.note.content,
        title: result.note.title,
        version: result.note.version,
      });
    } catch (err) {
      const code = err instanceof AppError ? err.code : "INTERNAL_ERROR";
      getLogger().error({ err, noteId: payload.noteId }, "note.update failed");
      ack?.({ error: code });
    }
  });
}
