import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useConnectionStore } from "../store/connectionStore";
import { getSocket } from "./socket";

/**
 * 建立实时连接并把服务端事件映射为查询失效：
 * - connect：标记已连接，并全量刷新（断线重连兜底）。
 * - file:changed / device:changed / note:* ：失效对应查询。
 */
export function useRealtime(enabled: boolean): void {
  const qc = useQueryClient();
  const setStatus = useConnectionStore((s) => s.setStatus);

  useEffect(() => {
    if (!enabled) return;
    const socket = getSocket();

    const onConnect = () => {
      setStatus("connected");
      // 重连后全量拉取，作为事件丢失的兜底
      void qc.invalidateQueries();
    };
    const onDisconnect = () => setStatus("disconnected");
    const onReconnectAttempt = () => setStatus("connecting");
    const invalidateFiles = () =>
      void qc.invalidateQueries({ queryKey: ["files"] });
    const invalidateDevices = () =>
      void qc.invalidateQueries({ queryKey: ["devices"] });
    const invalidateNotes = () => {
      void qc.invalidateQueries({ queryKey: ["note"] });
      void qc.invalidateQueries({ queryKey: ["note-archives"] });
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.io.on("reconnect_attempt", onReconnectAttempt);
    socket.on("file:changed", invalidateFiles);
    socket.on("device:changed", invalidateDevices);
    socket.on("note:list-changed", invalidateNotes);

    if (socket.connected) {
      onConnect();
    } else if (socket.disconnected) {
      socket.connect();
    }

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.io.off("reconnect_attempt", onReconnectAttempt);
      socket.off("file:changed", invalidateFiles);
      socket.off("device:changed", invalidateDevices);
      socket.off("note:list-changed", invalidateNotes);
    };
  }, [enabled, qc, setStatus]);
}
