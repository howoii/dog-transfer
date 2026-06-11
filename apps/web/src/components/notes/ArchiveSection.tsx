import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../api/client";
import type { ArchiveFull, ArchiveSummary } from "../../api/types";
import { formatTime } from "../../utils/format";

export function ArchiveSection() {
  const archives = useQuery({
    queryKey: ["note-archives"],
    queryFn: () => api.get<{ items: ArchiveSummary[] }>("/api/note-archives"),
  });
  const [openId, setOpenId] = useState<string | null>(null);

  const items = archives.data?.items ?? [];
  if (items.length === 0) return null;

  return (
    <section className="card">
      <div className="card-title">
        <span>归档</span>
        <span className="badge">{items.length}</span>
      </div>
      <ul className="archive-list">
        {items.map((a) => (
          <li key={a.id} className="archive-item">
            <button
              className="archive-head"
              onClick={() => setOpenId(openId === a.id ? null : a.id)}
            >
              <span className="archive-title">
                {a.title?.trim() || a.contentPreview || "（空白）"}
              </span>
              <span className="text-dim">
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
  const query = useQuery({
    queryKey: ["note-archive", id],
    queryFn: () => api.get<{ archive: ArchiveFull }>(`/api/note-archives/${id}`),
  });

  if (query.isLoading) return <p className="text-dim">加载中…</p>;
  const archive = query.data?.archive;
  if (!archive) return <p className="text-danger">加载失败</p>;

  async function copy() {
    try {
      await navigator.clipboard.writeText(archive!.content);
    } catch {
      /* 忽略 */
    }
  }

  return (
    <div className="archive-viewer">
      <textarea className="note-textarea" value={archive.content} readOnly />
      <div className="archive-viewer-bar">
        <button className="btn btn-ghost" onClick={copy}>
          复制
        </button>
      </div>
    </div>
  );
}
