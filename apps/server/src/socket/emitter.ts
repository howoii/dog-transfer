import type { Server } from "socket.io";

let io: Server | null = null;

export const MAIN_ROOM = "main";

export function setSocketServer(server: Server): void {
  io = server;
}

export function getSocketServer(): Server | null {
  return io;
}

/** 向主房间广播事件（所有已连接设备）。 */
export function emitMain(event: string, payload: unknown = {}): void {
  io?.to(MAIN_ROOM).emit(event, payload);
}

/** 强制断开某设备的所有连接（设备被移除时调用）。 */
export function disconnectDevice(deviceId: string): void {
  if (!io) return;
  for (const socket of io.sockets.sockets.values()) {
    if (socket.data.deviceId === deviceId) {
      socket.disconnect(true);
    }
  }
}
