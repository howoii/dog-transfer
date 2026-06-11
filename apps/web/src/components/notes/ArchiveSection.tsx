import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client";
import type { ArchiveFull, ArchiveSummary } from "../../api/types";
import { formatTime } from "../../utils/format";
import { pushToast } from "../../store/toastStore";
import { useUiStore } from "../../store/uiStore";
import { Chevron } from "../icons";

export function ArchiveSection() {
  const archives = useQuery({
    queryKey: ["note-archives"],
    queryFn: () => api.get<{ items: ArchiveSummary[] }>("/api/note-archives"),
  });
  const [openId, setOpenId] = useState<string | null>(null);

  const items = archives.data?.items ?? [];

  return (
    <section className="list-section">
      <div className="section-head">
        <span className="section-title">归档记录</span>
        <span className="count">{items.length}</span>
      </div>

      {items.length === 0 && (
        <p className="text-dim empty">还没有归档。在「共享文字」中归档后会显示在这里。</p>
      )}

      <ul className="archive-list">
        {items.map((a) => (
          <li key={a.id} className={`archive-item ${openId === a.id ? "open" : ""}`}>
            <button
              className="archive-head"
              onClick={() => setOpenId(openId === a.id ? null : a.id)}
            >
              <Chevron open={openId === a.id} />
              <span className="archive-title">
                {a.title?.trim() || a.contentPreview || "（空白）"}
              </span>
              <span className="archive-meta text-dim">
                v{a.version} · {formatTime(a.createdAt)}
              </span>
            </button>
            {openId === a.id && <ArchiveViewer id={a.id} />}
          </li>
        ))}
      </ul>
    </section>
  );
}

function ArchiveViewer({ id }: { id: string }) {
  const qc = useQueryClient();
  const insertIntoEditor = useUiStore((s) => s.insertIntoEditor);
  const query = useQuery({
    queryKey: ["note-archive", id],
    queryFn: () => api.get<{ archive: ArchiveFull }>(`/api/note-archives/${id}`),
  });

  const remove = useMutation({
    mutationFn: () => api.del(`/api/note-archives/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["note-archives"] }),
  });

  if (query.isLoading) return <div className="archive-body text-dim">加载中…</div>;
  const archive = query.data?.archive;
  if (!archive) return <div className="archive-body text-danger">加载失败</div>;

  async function copy() {
    const text = archive!.content;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        pushToast("success", "已复制");
        return;
      }
    } catch {
      /* fall through */
    }
    pushToast("info", "当前环境不支持复制，请手动选择复制");
  }

  return (
    <div className="archive-body">
      <pre className="archive-content">{archive.content || "（空白）"}</pre>
      <div className="archive-actions">
        <button className="icon-btn" onClick={copy}>
          复制
        </button>
        <button
          className="icon-btn"
          onClick={() => {
            insertIntoEditor(archive.content);
            pushToast("success", "已粘贴到编辑器");
          }}
        >
          粘贴到编辑器
        </button>
        <button
          className="icon-btn danger"
          disabled={remove.isPending}
          onClick={() => {
            if (window.confirm("确定删除此归档？")) remove.mutate();
          }}
        >
          删除
        </button>
      </div>
    </div>
  );
}
