import { rename } from "node:fs/promises";
import { join } from "node:path";
import { create as contentDisposition } from "content-disposition";
import { Router } from "express";
import send from "send";
import { z } from "zod";
import {
  getFileById,
  listFiles,
  renameFile,
  softDeleteFile,
  type FileRow,
} from "../../services/file.service.js";
import { emitMain } from "../../socket/emitter.js";
import { resolveWithin } from "../../utils/safe-path.js";
import { getPaths } from "../context.js";
import { AppError } from "../errors.js";
import { requireAuth } from "../middleware/auth.js";
import { parseBody } from "../validate.js";

export const filesRouter: Router = Router();

filesRouter.use(requireAuth);

function serialize(f: FileRow) {
  return {
    id: f.id,
    displayName: f.display_name,
    originalName: f.original_name,
    size: f.size,
    mimeType: f.mime_type,
    sha256: f.sha256,
    createdAt: f.created_at,
    sourceDeviceId: f.source_device_id,
    downloadUrl: `/api/files/${f.id}/download`,
  };
}

filesRouter.get("/", (_req, res) => {
  res.json({ items: listFiles().map(serialize) });
});

filesRouter.get("/:id/download", (req, res, next) => {
  const file = getFileById(req.params.id);
  if (!file || file.deleted_at || file.status !== "ready") {
    throw new AppError("FILE_NOT_FOUND", "文件不存在或已删除");
  }
  const paths = getPaths();
  // 二次校验：相对路径必须落在 storage 之内
  resolveWithin(paths.storageRoot, file.relative_path);

  const stream = send(req, file.relative_path, {
    root: paths.storageRoot,
    dotfiles: "deny",
    acceptRanges: true,
  });

  stream.on("headers", (response) => {
    response.setHeader(
      "Content-Disposition",
      contentDisposition(file.display_name),
    );
    if (file.mime_type) {
      response.setHeader("Content-Type", file.mime_type);
    }
  });
  stream.on("error", () => {
    if (!res.headersSent) {
      next(new AppError("FILE_NOT_FOUND", "文件已不存在"));
    }
  });
  stream.pipe(res);
});

const renameBody = z.object({
  displayName: z.string().trim().min(1).max(200),
});

filesRouter.patch("/:id", (req, res) => {
  const file = getFileById(req.params.id);
  if (!file || file.deleted_at) {
    throw new AppError("FILE_NOT_FOUND", "文件不存在");
  }
  const { displayName } = parseBody(renameBody, req.body);
  const updated = renameFile(file.id, displayName);
  emitMain("file:changed", { reason: "renamed", fileId: file.id });
  res.json({ ok: true, file: serialize(updated!) });
});

// 软删除：移入 trash/ 并标记删除（幂等）
filesRouter.delete("/:id", async (req, res) => {
  const file = getFileById(req.params.id);
  if (file && !file.deleted_at) {
    const paths = getPaths();
    const src = resolveWithin(paths.storageRoot, file.relative_path);
    const dest = join(paths.trashDir, `${file.id}__${file.stored_name}`);
    await rename(src, dest).catch(() => {
      /* 文件可能已不在磁盘，忽略移动失败，仍标记删除 */
    });
    softDeleteFile(file.id);
    emitMain("file:changed", { reason: "deleted", fileId: file.id });
  }
  res.json({ ok: true });
});
