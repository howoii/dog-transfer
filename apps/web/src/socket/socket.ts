import { io, type Socket } from "socket.io-client";

let socket: Socket | null = null;

/** 获取（惰性创建）全局 socket 实例，与当前站点同源。 */
export function getSocket(): Socket {
  if (!socket) {
    socket = io({
      path: "/socket.io",
      withCredentials: true,
      reconnectionDelay: 500,
      reconnectionDelayMax: 4000,
    });
  }
  return socket;
}
