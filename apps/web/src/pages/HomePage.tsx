import { useQuery } from "@tanstack/react-query";
import { api } from "../api/client";
import { ensureSession } from "../api/session";
import type { ServerInfo } from "../api/types";
import { DeviceList } from "../components/DeviceList";
import { FileList } from "../components/FileList";
import { Logo } from "../components/icons";
import { ArchiveSection } from "../components/notes/ArchiveSection";
import { NotesPanel } from "../components/notes/NotesPanel";
import { QrPanel } from "../components/QrPanel";
import { UploadPanel } from "../components/UploadPanel";
import { useRealtime } from "../socket/useRealtime";
import { useConnectionStore } from "../store/connectionStore";
import { useUiStore, type TabKey } from "../store/uiStore";

const TABS: { key: TabKey; label: string }[] = [
  { key: "files", label: "上传文件" },
  { key: "text", label: "共享文字" },
  { key: "archive", label: "归档" },
];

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

  const tab = useUiStore((s) => s.tab);
  const setTab = useUiStore((s) => s.setTab);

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
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <Logo />
          <span className="brand-name">局域网传输</span>
        </div>
        <HeaderStatus address={serverInfo.data?.activeAddress} />
      </header>

      <div className="layout">
        <aside className="sidebar">
          {isHost && <QrPanel />}
          <DeviceList canManage={isHost} />
        </aside>

        <main className="main card">
          <nav className="tabs" role="tablist">
            {TABS.map((t) => (
              <button
                key={t.key}
                role="tab"
                aria-selected={tab === t.key}
                className={`tab ${tab === t.key ? "active" : ""}`}
                onClick={() => setTab(t.key)}
              >
                {t.label}
              </button>
            ))}
          </nav>

          <div className="tab-panel">
            {tab === "files" && (
              <>
                <UploadPanel />
                <FileList />
              </>
            )}
            {tab === "text" && <NotesPanel />}
            {tab === "archive" && <ArchiveSection />}
          </div>
        </main>
      </div>
    </div>
  );
}

function HeaderStatus({ address }: { address?: string }) {
  const status = useConnectionStore((s) => s.status);
  const label =
    status === "connected" ? "在线" : status === "connecting" ? "连接中" : "离线";
  return (
    <div className={`header-status conn-${status}`}>
      <span className="status-dot" />
      <span className="status-label">{label}</span>
      {address && (
        <>
          <span className="status-sep">·</span>
          <code className="status-addr">{address}</code>
        </>
      )}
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
