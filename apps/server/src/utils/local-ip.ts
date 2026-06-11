import { networkInterfaces } from "node:os";
import { getLogger } from "./logger.js";

/** 枚举本机非内网回环的 IPv4 地址。枚举失败时返回空数组而非抛错。 */
export function getLanIPv4Addresses(): string[] {
  const result: string[] = [];
  let ifaces: ReturnType<typeof networkInterfaces>;
  try {
    ifaces = networkInterfaces();
  } catch (err) {
    getLogger().warn({ err }, "无法枚举网络接口，局域网地址列表为空");
    return result;
  }
  for (const list of Object.values(ifaces)) {
    for (const info of list ?? []) {
      if (info.family === "IPv4" && !info.internal) {
        result.push(info.address);
      }
    }
  }
  return result;
}

/** 拼出可访问的 base url 列表（含 localhost 与各局域网地址）。 */
export function buildBaseUrls(opts: {
  port: number;
  https: boolean;
}): { localhost: string; lan: string[] } {
  const proto = opts.https ? "https" : "http";
  const lan = getLanIPv4Addresses().map(
    (ip) => `${proto}://${ip}:${opts.port}`,
  );
  return { localhost: `${proto}://localhost:${opts.port}`, lan };
}
