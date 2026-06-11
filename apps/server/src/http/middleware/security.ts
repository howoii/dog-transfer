import type { RequestHandler } from "express";
import { getConfig } from "../context.js";
import { AppError } from "../errors.js";
import { getRequestIp, isLanAddress } from "../net.js";

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * 仅允许局域网/回环来源访问。除非显式开启 network.allowPublicNetwork。
 * 对公网 IP 直接 403，降低暴露面。
 */
export const lanOnly: RequestHandler = (req, _res, next) => {
  const config = getConfig();
  if (!config.security.lanOnly || config.network.allowPublicNetwork) {
    return next();
  }
  const ip = getRequestIp(req);
  if (isLanAddress(ip)) {
    return next();
  }
  throw new AppError("NETWORK_NOT_ALLOWED", "仅允许局域网内访问");
};

function hostOf(value: string | undefined): string | null {
  if (!value) return null;
  try {
    return new URL(value).host;
  } catch {
    return null;
  }
}

/**
 * 简易 CSRF 防护：对写操作校验 Origin/Referer 的 host 与当前 Host 一致。
 * 非浏览器客户端（无 Origin/Referer）放行，便于脚本与 tus 客户端。
 */
export const originCheck: RequestHandler = (req, _res, next) => {
  const config = getConfig();
  if (!config.security.originCheck || !MUTATING.has(req.method)) {
    return next();
  }
  const sourceHost = hostOf(req.headers.origin) ?? hostOf(req.headers.referer);
  if (!sourceHost) {
    return next();
  }
  const host = req.headers.host;
  if (host && sourceHost === host) {
    return next();
  }
  throw new AppError("FORBIDDEN", "跨站来源被拒绝");
};
