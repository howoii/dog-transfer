import { api, ApiError } from "./client";
import type { Device } from "./types";

export interface MeResult {
  device: Device;
  role: string;
}

/**
 * 确保当前浏览器拥有会话：
 * - 已配对（手机或已自举的本机）：直接返回。
 * - 未配对但来自本机回环：自动建立主机会话后返回。
 * - 未配对且非本机：抛出 401，由界面提示需扫码配对。
 */
export async function ensureSession(): Promise<MeResult> {
  try {
    return await api.get<MeResult>("/api/devices/me");
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      await api.post("/api/host-session");
      return api.get<MeResult>("/api/devices/me");
    }
    throw err;
  }
}
