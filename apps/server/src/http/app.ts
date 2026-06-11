import { existsSync } from "node:fs";
import { resolve } from "node:path";
import cookieParser from "cookie-parser";
import express, { type Express, type RequestHandler } from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { repoRoot } from "../config/index.js";
import { tusHandler } from "../upload/tus-server.js";
import { getLogger } from "../utils/logger.js";
import { newId } from "../utils/ids.js";
import "./express-augment.js";
import { requireAuth } from "./middleware/auth.js";
import { errorHandler, notFoundHandler } from "./middleware/error-handler.js";
import { createRateLimiter } from "./middleware/rate-limit.js";
import { lanOnly, originCheck } from "./middleware/security.js";
import { devicesRouter } from "./routes/devices.routes.js";
import { filesRouter } from "./routes/files.routes.js";
import { archivesRouter, notesRouter } from "./routes/notes.routes.js";
import { pairRouter } from "./routes/pair.routes.js";
import { serverRouter } from "./routes/server.routes.js";

export function createApp(): Express {
  const app = express();

  // 反向获取真实 IP（局域网内一般无代理，这里仅做基础设置）
  app.set("trust proxy", "loopback");
  app.disable("x-powered-by");

  app.use(
    helmet({
      // 局域网 HTTP 场景，关闭会干扰跨设备访问的策略；CSP 后续按需开启
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
    }),
  );

  app.use(
    pinoHttp({
      logger: getLogger(),
      genReqId: (_req, res) => {
        const id = newId("req");
        res.setHeader("x-request-id", id);
        return id;
      },
      // 降噪：成功请求用 debug，异常用对应级别
      customLogLevel: (_req, res, err) => {
        if (err || res.statusCode >= 500) return "error";
        if (res.statusCode >= 400) return "warn";
        return "debug";
      },
    }),
  );

  app.use(cookieParser());

  // 安全：仅允许局域网来源 + 写操作的同源校验（CSRF 基础防护）
  app.use(lanOnly);
  app.use(originCheck);

  // 全局限流（跳过上传分片与 socket，避免误伤大文件与长连接轮询）
  const globalLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 1200,
    skip: (path) =>
      path.startsWith("/api/uploads") || path.startsWith("/socket.io"),
  });
  app.use(globalLimiter);

  // 配对相关接口严格限流，降低暴力猜测风险
  const pairLimiter = createRateLimiter({ windowMs: 60_000, max: 30 });
  app.use(["/api/pair", "/api/pair-codes", "/api/host-session"], pairLimiter);

  // tus 上传：必须在 express.json 之前挂载，避免 body 被消费；
  // OPTIONS 预检放行（用于客户端探测 tus 能力），其余方法要求已配对会话。
  const uploadAuth: RequestHandler = (req, res, next) => {
    if (req.method === "OPTIONS") return next();
    return requireAuth(req, res, next);
  };
  app.all("/api/uploads", uploadAuth, tusHandler);
  app.all("/api/uploads/*splat", uploadAuth, tusHandler);

  app.use(express.json({ limit: "1mb" }));

  // REST API
  app.use("/api/server", serverRouter);
  app.use("/api", pairRouter);
  app.use("/api/devices", devicesRouter);
  app.use("/api/files", filesRouter);
  app.use("/api/notes", notesRouter);
  app.use("/api/note-archives", archivesRouter);

  // 生产环境托管前端构建产物（开发环境由 Vite 提供）
  serveWebClient(app);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

function serveWebClient(app: Express): void {
  const webDist = resolve(repoRoot, "apps/web/dist");
  if (!existsSync(webDist)) {
    return;
  }
  app.use(express.static(webDist));
  // SPA 回退：非 API/socket 的 GET 请求返回 index.html
  app.use((req, res, next) => {
    if (req.method !== "GET") return next();
    if (req.path.startsWith("/api") || req.path.startsWith("/socket.io")) {
      return next();
    }
    res.sendFile(resolve(webDist, "index.html"));
  });
}
