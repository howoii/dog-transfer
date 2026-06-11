export function nowIso(): string {
  return new Date().toISOString();
}

export function isoAfterSeconds(seconds: number): string {
  return new Date(Date.now() + seconds * 1000).toISOString();
}

/** 判断 ISO 时间是否已过期（早于当前时间）。 */
export function isExpired(iso: string): boolean {
  return new Date(iso).getTime() <= Date.now();
}
