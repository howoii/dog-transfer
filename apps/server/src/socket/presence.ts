/**
 * 设备在线状态跟踪（内存）：
 * - 一个设备可能有多个连接（多标签页），用 socketId 集合计数。
 * - 断开后给一个宽限期，避免刷新/瞬断导致列表闪烁；宽限期内重连则保持在线。
 */
const connections = new Map<string, Set<string>>();
const offlineTimers = new Map<string, NodeJS.Timeout>();

const OFFLINE_GRACE_MS = 4000;

/** 标记某连接上线；返回是否为「离线 -> 在线」的状态翻转（用于决定是否广播）。 */
export function markOnline(deviceId: string, socketId: string): boolean {
  const timer = offlineTimers.get(deviceId);
  if (timer) {
    clearTimeout(timer);
    offlineTimers.delete(deviceId);
  }
  let set = connections.get(deviceId);
  const wasOnline = Boolean(set && set.size > 0);
  if (!set) {
    set = new Set();
    connections.set(deviceId, set);
  }
  set.add(socketId);
  return !wasOnline;
}

/**
 * 标记某连接下线；当该设备已无任何连接时，启动宽限计时，
 * 计时结束仍无连接则回调 onOffline（此时才视为真正离线）。
 */
export function markOffline(
  deviceId: string,
  socketId: string,
  onOffline: () => void,
): void {
  const set = connections.get(deviceId);
  if (!set) return;
  set.delete(socketId);
  if (set.size > 0) return;

  connections.delete(deviceId);
  const timer = setTimeout(() => {
    offlineTimers.delete(deviceId);
    onOffline();
  }, OFFLINE_GRACE_MS);
  offlineTimers.set(deviceId, timer);
}

/** 当前在线的设备 ID 集合（含宽限期内、尚未判定离线的设备）。 */
export function onlineDeviceIds(): Set<string> {
  const ids = new Set<string>(connections.keys());
  for (const id of offlineTimers.keys()) {
    ids.add(id);
  }
  return ids;
}
