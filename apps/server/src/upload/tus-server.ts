import type { IncomingMessage, ServerResponse } from "node:http";
import { FileStore } from "@tus/file-store";
import { Server } from "@tus/server";
import { getConfig, getPaths } from "../http/context.js";
import { resolveDeviceFromCookieHeader } from "../services/auth-context.js";
import { createUpload, failUpload } from "../services/upload.service.js";
import { getLogger } from "../utils/logger.js";
import { finalizeUpload } from "./finalizer.js";

let tusServer: Server | null = null;

export function getTusServer(): Server {
  if (tusServer) return tusServer;
  const paths = getPaths();
  const config = getConfig();

  tusServer = new Server({
    path: "/api/uploads",
    datastore: new FileStore({ directory: paths.tusTmpDir }),
    maxSize: config.upload.maxFileSizeBytes,
    respectForwardedHeaders: true,
    onUploadCreate: async (req, upload) => {
      const device = resolveDeviceFromCookieHeader(req.headers.get("cookie"));
      createUpload({
        tusUploadId: upload.id,
        originalName: upload.metadata?.filename ?? null,
        size: upload.size ?? null,
        mimeType: upload.metadata?.filetype ?? null,
        sourceDeviceId: device?.id ?? null,
      });
      return {};
    },
    onUploadFinish: async (req, upload) => {
      const device = resolveDeviceFromCookieHeader(req.headers.get("cookie"));
      if (!upload.storage?.path) {
        failUpload(upload.id, "missing storage path");
        throw new Error("tus upload storage path missing");
      }
      try {
        await finalizeUpload({
          tusUploadId: upload.id,
          sourcePath: upload.storage.path,
          size: upload.size ?? null,
          metadata: upload.metadata ?? {},
          deviceId: device?.id ?? null,
        });
      } catch (err) {
        failUpload(upload.id, (err as Error).message);
        getLogger().error({ err, tusId: upload.id }, "finalize upload failed");
        throw err;
      }
      return {};
    },
  });

  return tusServer;
}

/** Express 适配：直接把请求交给 tus 的 Node 处理器。 */
export function tusHandler(req: IncomingMessage, res: ServerResponse): void {
  void getTusServer().handle(req, res);
}
