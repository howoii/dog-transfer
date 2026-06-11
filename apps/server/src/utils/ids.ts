import { nanoid } from "nanoid";

/** 生成带前缀的业务 id，例如 newId("file") -> "file_V1StGXR8_Z5j"。 */
export function newId(prefix: string): string {
  return `${prefix}_${nanoid(12)}`;
}

/** 生成 URL-safe 随机串（用于配对码、token 等）。 */
export function randomToken(length = 24): string {
  return nanoid(length);
}
