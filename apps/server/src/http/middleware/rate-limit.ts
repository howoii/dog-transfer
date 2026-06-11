import type { RequestHandler } from "express";
import { getConfig } from "../context.js";
import { AppError } from "../errors.js";
import { getRequestIp } from "../net.js";

interface Bucket {
  count: number;
  resetAt: number;
}

interface RateLimitOptions {
  windowMs: number;
  max: number;
  /** 返回 true 则跳过该请求的限流（例如大文件分片上传）。 */
  skip?: (path: string) => boolean;
}

/**
 * 进程内固定窗口限流（按客户端 IP）。局域网小规模场景足够，
 * 无需引入额外依赖或共享存储。
 */
export function createRateLimiter(opts: RateLimitOptions): RequestHandler {
  const store = new Map<string, Bucket>();

  return (req, _res, next) => {
    if (!getConfig().security.rateLimit) return next();
    if (opts.skip?.(req.path)) return next();

    const now = Date.now();
    const key = getRequestIp(req) || "unknown";
    let bucket = store.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + opts.windowMs };
      store.set(key, bucket);
    }
    bucket.count += 1;
    if (bucket.count > opts.max) {
      throw new AppError("RATE_LIMITED", "请求过于频繁，请稍后再试");
    }
    next();
  };
}
