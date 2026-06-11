import { parse as parseCookie } from "cookie";
import { SESSION_COOKIE } from "../http/cookies.js";
import { getDeviceBySessionId, type DeviceRow } from "./device.service.js";
import { getSessionByToken, isSessionValid } from "./session.service.js";

/**
 * 从原始 Cookie 头解析出有效设备（用于 tus 钩子、Socket.IO 握手等无 cookie-parser 的场景）。
 * 任何一步失败都返回 null。
 */
export function resolveDeviceFromCookieHeader(
  header: string | null | undefined,
): DeviceRow | null {
  if (!header) return null;
  const token = parseCookie(header)[SESSION_COOKIE];
  if (!token) return null;
  const session = getSessionByToken(token);
  if (!session || !isSessionValid(session)) return null;
  const device = getDeviceBySessionId(session.id);
  if (!device || device.revoked_at) return null;
  return device;
}
