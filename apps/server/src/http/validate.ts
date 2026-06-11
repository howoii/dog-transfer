import type { ZodType } from "zod";
import { AppError } from "./errors.js";

/** 用 Zod 校验请求体，失败抛出统一的 INVALID_PAYLOAD 错误。 */
export function parseBody<T>(schema: ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    const issues = result.error.issues.map((i) => ({
      path: i.path.join("."),
      message: i.message,
    }));
    throw new AppError("INVALID_PAYLOAD", "请求参数不合法", { issues });
  }
  return result.data;
}
