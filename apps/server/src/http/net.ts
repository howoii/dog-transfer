import type { Request } from "express";

/** 归一化 IPv4-mapped IPv6（::ffff:1.2.3.4 -> 1.2.3.4）。 */
export function normalizeIp(ip: string | undefined): string {
  if (!ip) return "";
  return ip.startsWith("::ffff:") ? ip.slice("::ffff:".length) : ip;
}

export function isLoopbackAddress(ip: string | undefined): boolean {
  const addr = normalizeIp(ip);
  return addr === "127.0.0.1" || addr === "::1" || addr === "localhost";
}

/** 私有/局域网网段判定（含回环、链路本地）。 */
export function isLanAddress(ip: string | undefined): boolean {
  const addr = normalizeIp(ip);
  if (!addr) return false;
  if (isLoopbackAddress(addr)) return true;
  // IPv4 私网段
  if (/^10\./.test(addr)) return true;
  if (/^192\.168\./.test(addr)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(addr)) return true;
  if (/^169\.254\./.test(addr)) return true; // 链路本地
  // IPv6 私网/链路本地
  if (/^fe80:/i.test(addr)) return true;
  if (/^f[cd][0-9a-f]{2}:/i.test(addr)) return true; // ULA fc00::/7
  return false;
}

export function getRequestIp(req: Request): string {
  return normalizeIp(req.ip ?? req.socket.remoteAddress ?? "");
}
