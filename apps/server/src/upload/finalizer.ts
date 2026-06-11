import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { copyFile, rename, stat, unlink } from "node:fs/promises";
import { extname, join } from "node:path";
import mime from "mime-types";
import sanitizeFilename from "sanitize-filename";
import { getPaths } from "../http/context.js";
import { createFile, type FileRow } from "../services/file.service.js";
import { completeUpload } from "../services/upload.service.js";
import { emitMain } from "../socket/emitter.js";
import { getLogger } from "../utils/logger.js";
import { newId } from "../utils/ids.js";

export interface FinalizeInput {
  tusUploadId: string;
  sourcePath: string;
  size: number | null;
  metadata: Record<string, string | null>;
  deviceId: string | null;
}

/**
 * 上传完成后的收尾：
 * 1. 用 fs.rename 把临时文件移入 files/（跨分区回退为 copy+unlink）。
 * 2. 计算 size/mime/sha256，写入 files 表，标记 upload 完成。
 * 3. 清理 tus 的 .json 元信息文件。
 */
export async function finalizeUpload(input: FinalizeInput): Promise<FileRow> {
  const paths = getPaths();
  const log = getLogger();

  const rawName = input.metadata.filename?.trim() || "file";
  const safeName = sanitizeFilename(rawName) || "file";
  const ext = extname(safeName);
  const fileId = newId("file");
  const storedName = ext ? `${fileId}${ext}` : fileId;
  const destPath = join(paths.filesDir, storedName);

  await moveFile(input.sourcePath, destPath);

  const size = input.size ?? (await stat(destPath)).size;
  const sha256 = await hashFile(destPath);
  const mimeType =
    input.metadata.filetype?.trim() ||
    (mime.lookup(safeName) || null) ||
    null;

  const record = createFile({
    id: fileId,
    originalName: rawName,
    displayName: safeName,
    storedDir: "files",
    storedName,
    relativePath: join("files", storedName),
    size,
    mimeType: typeof mimeType === "string" ? mimeType : null,
    sha256,
    sourceDeviceId: input.deviceId,
  });

  completeUpload(input.tusUploadId, fileId);

  // 清理 tus 的 .json 元信息（数据文件已被移走）
  await unlink(`${input.sourcePath}.json`).catch(() => {});

  log.info({ fileId, storedName, size }, "upload finalized");
  emitMain("file:changed", { reason: "added", fileId });
  return record;
}

async function moveFile(src: string, dest: string): Promise<void> {
  try {
    await rename(src, dest);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "EXDEV") {
      // 跨分区：rename 不可用，回退为 copy + 删除源文件
      await copyFile(src, dest);
      await unlink(src).catch(() => {});
      return;
    }
    throw err;
  }
}

function hashFile(path: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = createHash("sha256");
    const stream = createReadStream(path);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("end", () => resolve(hash.digest("hex")));
    stream.on("error", reject);
  });
}
