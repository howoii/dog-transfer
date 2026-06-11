import { isAbsolute, relative, resolve } from "node:path";

/**
 * 把 target 解析为 root 之内的绝对路径；若越界（路径穿越）则抛错。
 * 用于一切"由数据/请求推导出的文件路径"的安全校验。
 */
export function resolveWithin(root: string, target: string): string {
  const abs = resolve(root, target);
  const rel = relative(root, abs);
  if (rel === ".." || rel.startsWith(`..`) || isAbsolute(rel)) {
    throw new Error(`path escapes root: ${target}`);
  }
  return abs;
}
