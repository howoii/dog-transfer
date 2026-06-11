import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import { getConfig } from "../http/context.js";
import { isLanAddress, normalizeIp } from "../http/net.js";
import { resolveDeviceFromCookieHeader } from "../services/auth-context.js";
import { touchDevice } from "../services/device.service.js";
import { getLogger } from "../utils/logger.js";
import { emitMain, MAIN_ROOM, setSocketServer } from "./emitter.js";
import { registerNoteHandlers } from "./note-sync.js";

export function initSocketServer(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    path: "/socket.io",
    serveClient: false,
  });

  // 握手鉴权：局域网来源校验 + 解析 Cookie -> 有效设备，否则拒绝连接
  io.use((socket, next) => {
    const config = getConfig();
    if (config.security.lanOnly && !config.network.allowPublicNetwork) {
      const ip = normalizeIp(socket.handshake.address);
      if (!isLanAddress(ip)) {
        next(new Error("network_not_allowed"));
        return;
      }
    }
    const device = resolveDeviceFromCookieHeader(
      socket.handshake.headers.cookie,
    );
    if (!device) {
      next(new Error("unauthorized"));
      return;
    }
    socket.data.deviceId = device.id;
    socket.data.deviceName = device.name ?? "";
    next();
  });

  io.on("connection", (socket) => {
    const deviceId = socket.data.deviceId as string;
    void socket.join(MAIN_ROOM);
    touchDevice(deviceId);
    emitMain("device:changed");
    getLogger().debug({ deviceId, sid: socket.id }, "socket connected");

    registerNoteHandlers(io, socket);

    socket.on("disconnect", () => {
      emitMain("device:changed");
      getLogger().debug({ deviceId, sid: socket.id }, "socket disconnected");
    });
  });

  setSocketServer(io);
  return io;
}
