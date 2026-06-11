import { createHash } from "node:crypto";

/** 计算字符串/Buffer 的 sha256 十六进制摘要。 */
export function sha256Hex(input: string | Buffer): string {
  return createHash("sha256").update(input).digest("hex");
}
