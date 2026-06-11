/** 从 User-Agent 粗略推断一个易读的设备名，作为默认设备名。 */
export function guessDeviceName(ua: string | undefined): string {
  if (!ua) return "未知设备";
  const os = matchOs(ua);
  const browser = matchBrowser(ua);
  if (os && browser) return `${os} ${browser}`;
  return os || browser || "未知设备";
}

function matchOs(ua: string): string {
  if (/iPhone/i.test(ua)) return "iPhone";
  if (/iPad/i.test(ua)) return "iPad";
  if (/Android/i.test(ua)) return "Android";
  if (/Mac OS X|Macintosh/i.test(ua)) return "Mac";
  if (/Windows/i.test(ua)) return "Windows";
  if (/Linux/i.test(ua)) return "Linux";
  return "";
}

function matchBrowser(ua: string): string {
  if (/Edg\//i.test(ua)) return "Edge";
  if (/CriOS|Chrome\//i.test(ua)) return "Chrome";
  if (/Firefox\//i.test(ua)) return "Firefox";
  if (/Version\/.*Safari/i.test(ua)) return "Safari";
  return "";
}
