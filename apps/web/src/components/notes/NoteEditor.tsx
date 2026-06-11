import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client";
import type { NoteFull, NoteUpdatedEvent } from "../../api/types";
import { getSocket } from "../../socket/socket";

type SaveStatus = "idle" | "saving" | "saved" | "error" | "offline";

interface RemoteBanner {
  kind: "conflict" | "remote";
  content: string;
  version: number;
}

interface AckResponse {
  ok?: boolean;
  version?: number;
  conflict?: boolean;
  note?: { content: string; version: number };
  error?: string;
}

const DEBOUNCE_MS = 600;

/**
 * 单个笔记编辑器（按 noteId 以 key 方式挂载，切换笔记即重置状态）。
 * 采用「全文 + 版本号」协议：本地编辑去抖后经 socket 上报，冲突/远端更新均不静默覆盖。
 */
export function NoteEditor({ noteId }: { noteId: string }) {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["note", noteId],
    queryFn: () => api.get<{ note: NoteFull }>(`/api/notes/${noteId}`),
  });

  const [content, setContent] = useState("");
  const [version, setVersion] = useState(0);
  const [archived, setArchived] = useState(false);
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [banner, setBanner] = useState<RemoteBanner | null>(null);
  const [ready, setReady] = useState(false);

  const contentRef = useRef("");
  const versionRef = useRef(0);
  const dirtyRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  // 首次加载用服务端内容初始化（组件以 noteId 为 key，切换即重新挂载）
  useEffect(() => {
    const note = query.data?.note;
    if (!note || ready) return;
    setContent(note.content);
    setVersion(note.version);
    setArchived(note.archived);
    contentRef.current = note.content;
    versionRef.current = note.version;
    setReady(true);
  }, [query.data, ready]);

  const flush = useCallback(() => {
    const socket = getSocket();
    const payloadContent = contentRef.current;
    const payloadVersion = versionRef.current;
    if (!socket.connected) {
      setStatus("offline");
      return;
    }
    setStatus("saving");
    socket.emit(
      "note.update",
      { noteId, baseVersion: payloadVersion, content: payloadContent },
      (resp: AckResponse) => {
        if (resp?.ok && typeof resp.version === "number") {
          versionRef.current = resp.version;
          setVersion(resp.version);
          if (contentRef.current === payloadContent) {
            dirtyRef.current = false;
            setStatus("saved");
          } else {
            scheduleFlush();
          }
        } else if (resp?.conflict && resp.note) {
          setBanner({
            kind: "conflict",
            content: resp.note.content,
            version: resp.note.version,
          });
          setStatus("idle");
        } else if (resp?.error === "NOTE_ARCHIVED") {
          setArchived(true);
          setStatus("idle");
        } else {
          setStatus("error");
        }
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noteId]);

  const scheduleFlush = useCallback(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(flush, DEBOUNCE_MS);
  }, [flush]);

  function onChange(next: string) {
    setContent(next);
    contentRef.current = next;
    dirtyRef.current = true;
    setStatus("idle");
    scheduleFlush();
  }

  // 接收其他设备的实时更新与归档通知
  useEffect(() => {
    const socket = getSocket();
    const onUpdated = (msg: NoteUpdatedEvent) => {
      if (msg.noteId !== noteId) return;
      if (!dirtyRef.current) {
        setContent(msg.content);
        contentRef.current = msg.content;
        versionRef.current = msg.version;
        setVersion(msg.version);
      } else {
        setBanner({ kind: "remote", content: msg.content, version: msg.version });
      }
    };
    const onArchived = (msg: { noteId: string }) => {
      if (msg.noteId === noteId) setArchived(true);
    };
    socket.on("note.updated", onUpdated);
    socket.on("note.archived", onArchived);
    return () => {
      socket.off("note.updated", onUpdated);
      socket.off("note.archived", onArchived);
    };
  }, [noteId]);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const archive = useMutation({
    mutationFn: () => api.post(`/api/notes/${noteId}/archive`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notes"] });
      qc.invalidateQueries({ queryKey: ["note-archives"] });
    },
  });

  function acceptRemote() {
    if (!banner) return;
    setContent(banner.content);
    contentRef.current = banner.content;
    versionRef.current = banner.version;
    setVersion(banner.version);
    dirtyRef.current = false;
    setBanner(null);
    setStatus("saved");
  }

  function keepLocal() {
    if (!banner) return;
    // 以远端版本为新基线，下次保存即覆盖远端
    versionRef.current = banner.version;
    setVersion(banner.version);
    setBanner(null);
    dirtyRef.current = true;
    scheduleFlush();
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(content);
    } catch {
      /* 复制失败静默处理 */
    }
  }

  if (query.isLoading || !ready) {
    return <p className="text-dim">加载中…</p>;
  }
  if (query.isError) {
    return <p className="text-danger">笔记加载失败</p>;
  }

  return (
    <div className="note-editor">
      <div className="note-editor-bar">
        <span className="text-dim">v{version}</span>
        <SaveStatusLabel status={status} archived={archived} />
        <div className="spacer" />
        <button className="btn btn-ghost" onClick={copy}>
          复制
        </button>
        {!archived && (
          <button
            className="btn btn-ghost"
            disabled={archive.isPending}
            onClick={() => {
              if (window.confirm("归档后将不可再编辑，仅能查看和复制。确定归档？")) {
                archive.mutate();
              }
            }}
          >
            归档
          </button>
        )}
      </div>

      {banner && (
        <div className="note-banner">
          <span>
            {banner.kind === "conflict"
              ? "保存时检测到版本冲突（其他设备已更新）。"
              : "其他设备刚刚更新了此笔记。"}
          </span>
          <div className="note-banner-actions">
            <button className="btn btn-ghost" onClick={acceptRemote}>
              采用远端
            </button>
            <button className="btn btn-ghost" onClick={keepLocal}>
              保留本地并覆盖
            </button>
          </div>
        </div>
      )}

      {archived ? (
        <>
          <p className="text-dim">此笔记已归档，只读。</p>
          <textarea className="note-textarea" value={content} readOnly />
        </>
      ) : (
        <textarea
          className="note-textarea"
          value={content}
          placeholder="在此输入，任意设备的修改会实时同步…"
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </div>
  );
}

function SaveStatusLabel({
  status,
  archived,
}: {
  status: SaveStatus;
  archived: boolean;
}) {
  if (archived) return <span className="text-dim">已归档</span>;
  const map: Record<SaveStatus, string> = {
    idle: "",
    saving: "保存中…",
    saved: "已同步",
    error: "保存失败",
    offline: "离线，待重连",
  };
  const cls = status === "error" || status === "offline" ? "text-danger" : "text-dim";
  return <span className={cls}>{map[status]}</span>;
}
