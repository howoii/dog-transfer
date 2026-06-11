import type { Request, RequestHandler } from "express";
import {
  getDeviceBySessionId,
  touchDevice,
} from "../../services/device.service.js";
import {
  getSessionByToken,
  isSessionValid,
  type SessionRow,
} from "../../services/session.service.js";
import { SESSION_COOKIE } from "../cookies.js";
import { AppError } from "../errors.js";
import { isLoopbackAddress, getRequestIp } from "../net.js";

/** 强制鉴权：校验 session Cookie 与设备状态，注入 req.appSession / req.device。 */
export const requireAuth: RequestHandler = (req, _res, next) => {
  const token = readToken(req);
  if (!token) {
    throw new AppError("UNAUTHORIZED", "未授权，请先扫码配对");
  }
  const session = getSessionByToken(token);
  if (!session || !isSessionValid(session)) {
    throw new AppError("UNAUTHORIZED", "会话无效或已过期，请重新配对");
  }
  const device = getDeviceBySessionId(session.id);
  if (!device || device.revoked_at) {
    throw new AppError("DEVICE_REVOKED", "当前设备已被移除");
  }
  touchDevice(device.id);
  req.appSession = session;
  req.device = device;
  next();
};

function readToken(req: Request): string | null {
  const raw = (req.cookies as Record<string, unknown> | undefined)?.[
    SESSION_COOKIE
  ];
  return typeof raw === "string" && raw.length > 0 ? raw : null;
}

function getValidSession(req: Request): SessionRow | null {
  const token = readToken(req);
  if (!token) return null;
  const session = getSessionByToken(token);
  return session && isSessionValid(session) ? session : null;
}

/** 是否具备"主机权限"：本机回环访问，或已持有有效会话。用于限制创建配对码。 */
export function hasHostAccess(req: Request): boolean {
  if (isLoopbackAddress(getRequestIp(req))) {
    return true;
  }
  return getValidSession(req) !== null;
}
