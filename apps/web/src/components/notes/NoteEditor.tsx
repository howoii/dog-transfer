import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client";
import type { NoteFull, NoteUpdatedEvent } from "../../api/types";
import { getSocket } from "../../socket/socket";
import { pushToast } from "../../store/toastStore";
import { useUiStore } from "../../store/uiStore";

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
 * 单笔记编辑器：始终存在一个文本框，操作仅有 复制 / 粘贴 / 归档。
 * 采用「全文 + 版本号」协议：本地编辑去抖后经 socket 上报，冲突/远端更新均不静默覆盖。
 */
export function NoteEditor({ noteId }: { noteId: string }) {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["note", noteId],
    queryFn: () => api.get<{ note: NoteFull }>(`/api/notes/${noteId}`),
  });

  const [content, setContent] = useState("");
  const [archived, setArchived] = useState(false);
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [banner, setBanner] = useState<RemoteBanner | null>(null);
  const [ready, setReady] = useState(false);

  const contentRef = useRef("");
  const versionRef = useRef(0);
  const dirtyRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const note = query.data?.note;
    if (!note || ready) return;
    setContent(note.content);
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

  useEffect(() => {
    const socket = getSocket();
    const onUpdated = (msg: NoteUpdatedEvent) => {
      if (msg.noteId !== noteId) return;
      if (!dirtyRef.current) {
        setContent(msg.content);
        contentRef.current = msg.content;
        versionRef.current = msg.version;
      } else {
        setBanner({ kind: "remote", content: msg.content, version: msg.version });
      }
    };
    socket.on("note.updated", onUpdated);
    return () => {
      socket.off("note.updated", onUpdated);
    };
  }, [noteId]);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    },
    [],
  );

  // 来自归档「粘贴到编辑器」：把归档内容插入当前文本框
  const pendingInsert = useUiStore((s) => s.pendingInsert);
  const consumeInsert = useUiStore((s) => s.consumeInsert);
  const insertNonce = pendingInsert?.nonce;
  useEffect(() => {
    if (!pendingInsert || archived || !ready) return;
    insertAtCursor(pendingInsert.text);
    consumeInsert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [insertNonce, ready]);

  const archive = useMutation({
    mutationFn: () => api.post(`/api/notes/${noteId}/archive`),
    onSuccess: () => {
      // 归档后服务端已创建新笔记，刷新当前笔记与归档列表
      qc.invalidateQueries({ queryKey: ["note"] });
      qc.invalidateQueries({ queryKey: ["note-archives"] });
    },
  });

  function acceptRemote() {
    if (!banner) return;
    setContent(banner.content);
    contentRef.current = banner.content;
    versionRef.current = banner.version;
    dirtyRef.current = false;
    setBanner(null);
    setStatus("saved");
  }

  function keepLocal() {
    if (!banner) return;
    versionRef.current = banner.version;
    setBanner(null);
    dirtyRef.current = true;
    scheduleFlush();
  }

  async function copy() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(content);
        pushToast("success", "已复制");
        return;
      }
    } catch {
      /* 回退到 execCommand */
    }
    const el = textareaRef.current;
    if (el) {
      const prevStart = el.selectionStart;
      const prevEnd = el.selectionEnd;
      el.focus();
      el.select();
      let ok = false;
      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      }
      el.setSelectionRange(prevStart, prevEnd);
      pushToast(ok ? "success" : "error", ok ? "已复制" : "复制失败，请手动选择复制");
      return;
    }
    pushToast("error", "当前环境不支持复制，请手动选择复制");
  }

  function insertAtCursor(text: string) {
    const el = textareaRef.current;
    if (!el) {
      onChange(content + text);
      return;
    }
    const start = el.selectionStart ?? content.length;
    const end = el.selectionEnd ?? content.length;
    onChange(content.slice(0, start) + text + content.slice(end));
    requestAnimationFrame(() => {
      const pos = start + text.length;
      el.focus();
      el.setSelectionRange(pos, pos);
    });
  }

  async function paste() {
    // 手机经 HTTP（非安全上下文）访问时浏览器禁用剪贴板读取，回退为提示
    if (!navigator.clipboard?.readText) {
      pushToast("info", "当前环境不支持读取剪贴板，请在文本框中长按粘贴");
      return;
    }
    try {
      const text = await navigator.clipboard.readText();
      if (text) insertAtCursor(text);
    } catch {
      pushToast("info", "无法读取剪贴板，请在文本框中长按粘贴");
    }
  }

  if (query.isLoading || !ready) {
    return <p className="text-dim empty">加载中…</p>;
  }
  if (query.isError) {
    return <p className="text-danger empty">笔记加载失败</p>;
  }

  return (
    <div className="note-card">
      <div className="note-card-head">
        <span className="note-card-title">共享文字</span>
        <SaveStatusLabel status={status} archived={archived} />
        <div className="spacer" />
        <button className="icon-btn" onClick={copy} title="复制全部">
          复制
        </button>
        {!archived && (
          <button className="icon-btn" onClick={paste} title="从剪贴板粘贴">
            粘贴
          </button>
        )}
        {!archived && (
          <button
            className="icon-btn"
            disabled={archive.isPending}
            title="归档（归档后只读）"
            onClick={() => {
              if (
                window.confirm("归档后将不可再编辑，仅能查看和复制。确定归档？")
              ) {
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
            <button className="icon-btn" onClick={acceptRemote}>
              采用远端
            </button>
            <button className="icon-btn" onClick={keepLocal}>
              保留本地并覆盖
            </button>
          </div>
        </div>
      )}

      {archived && <p className="text-dim note-readonly-hint">此笔记已归档，只读。</p>}
      <textarea
        ref={textareaRef}
        className="note-textarea"
        value={content}
        readOnly={archived}
        placeholder="在此输入，任意设备的修改会实时同步…"
        onChange={(e) => onChange(e.target.value)}
      />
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
  const cls =
    status === "error" || status === "offline" ? "text-danger" : "text-dim";
  return <span className={`save-status ${cls}`}>{map[status]}</span>;
}
