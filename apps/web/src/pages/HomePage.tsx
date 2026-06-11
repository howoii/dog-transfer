import { useQuery } from "@tanstack/react-query";
import { api } from "../api/client";
import { ensureSession } from "../api/session";
import type { ServerInfo } from "../api/types";
import { ConnectionBadge } from "../components/ConnectionBadge";
import { DeviceList } from "../components/DeviceList";
import { FileList } from "../components/FileList";
import { NotesPanel } from "../components/notes/NotesPanel";
import { QrPanel } from "../components/QrPanel";
import { UploadPanel } from "../components/UploadPanel";
import { useRealtime } from "../socket/useRealtime";

export function HomePage() {
  const session = useQuery({
    queryKey: ["me"],
    queryFn: ensureSession,
    retry: false,
  });

  const serverInfo = useQuery({
    queryKey: ["serverInfo"],
    queryFn: () => api.get<ServerInfo>("/api/server/info"),
    enabled: session.isSuccess,
  });

  useRealtime(session.isSuccess);

  if (session.isLoading) {
    return <CenterNote text="正在连接…" />;
  }

  if (session.isError) {
    return (
      <CenterNote text="尚未配对。请在电脑端扫描二维码后再访问，或确认本页在电脑本机打开。" />
    );
  }

  const isHost = session.data?.role === "host";

  return (
    <div className="app-shell">
      <header className="app-header">
        <h1>局域网传输</h1>
        <div className="header-meta">
          <ConnectionBadge />
          <span className="text-dim">
            {session.data?.device.name ?? "本机"}
          </span>
          {serverInfo.data && (
            <code className="text-dim">{serverInfo.data.activeAddress}</code>
          )}
        </div>
      </header>

      <main className="app-grid">
        <div className="col">
          {isHost && <QrPanel />}
          <DeviceList canManage={isHost} />
        </div>
        <div className="col">
          <UploadPanel />
          <FileList />
          <NotesPanel />
        </div>
      </main>
    </div>
  );
}

function CenterNote({ text }: { text: string }) {
  return (
    <div className="center-note">
      <p>{text}</p>
    </div>
  );
}
