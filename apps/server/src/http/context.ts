import type { ResolvedPaths } from "../config/index.js";
import type { AppConfig } from "../config/schema.js";

export const APP_VERSION = "1.0.0";

export interface AppContext {
  config: AppConfig;
  paths: ResolvedPaths;
}

let ctx: AppContext | null = null;

export function setContext(c: AppContext): void {
  ctx = c;
}

export function getContext(): AppContext {
  if (!ctx) {
    throw new Error("AppContext 尚未初始化");
  }
  return ctx;
}

export function getConfig(): AppConfig {
  return getContext().config;
}

export function getPaths(): ResolvedPaths {
  return getContext().paths;
}

/**
 * 选出对外展示的"当前访问地址"：
 * 优先 publicBaseUrl，其次配置的 preferredAddress，再次第一个局域网地址，最后 localhost。
 */
export function resolveActiveAddress(localhost: string, lan: string[]): string {
  const { config } = getContext();
  if (config.server.publicBaseUrl) {
    return config.server.publicBaseUrl;
  }
  if (config.network.preferredAddress) {
    return config.network.preferredAddress;
  }
  return lan[0] ?? localhost;
}
