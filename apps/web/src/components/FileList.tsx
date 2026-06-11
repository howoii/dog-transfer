import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client";
import type { FileItem } from "../api/types";
import { formatTime, humanSize } from "../utils/format";
import { FileIcon, fileKind } from "./icons";

export function FileList() {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["files"],
    queryFn: () => api.get<{ items: FileItem[] }>("/api/files"),
    refetchInterval: 15_000,
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.del(`/api/files/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["files"] }),
  });

  const rename = useMutation({
    mutationFn: (v: { id: string; displayName: string }) =>
      api.patch(`/api/files/${v.id}`, { displayName: v.displayName }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["files"] }),
  });

  const items = query.data?.items ?? [];

  return (
    <section className="list-section">
      <div className="section-head">
        <span className="section-title">文件列表</span>
        <span className="count">{items.length}</span>
      </div>

      {items.length === 0 && (
        <p className="text-dim empty">还没有文件，上传后会显示在这里。</p>
      )}

      <ul className="file-list">
        {items.map((f) => (
          <FileRow
            key={f.id}
            file={f}
            onRename={(displayName) => rename.mutate({ id: f.id, displayName })}
            onDelete={() => {
              if (window.confirm(`确定删除「${f.displayName}」吗？`)) {
                remove.mutate(f.id);
              }
            }}
          />
        ))}
      </ul>
    </section>
  );
}

function FileRow({
  file,
  onRename,
  onDelete,
}: {
  file: FileItem;
  onRename: (displayName: string) => void;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(file.displayName);

  function commit() {
    const name = draft.trim();
    setEditing(false);
    if (name && name !== file.displayName) {
      onRename(name);
    } else {
      setDraft(file.displayName);
    }
  }

  return (
    <li className="file-item">
      <FileIcon kind={fileKind(file.displayName, file.mimeType)} />
      <div className="file-main">
        {editing ? (
          <input
            className="file-edit"
            value={draft}
            autoFocus
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === "Enter") commit();
              if (e.key === "Escape") {
                setDraft(file.displayName);
                setEditing(false);
              }
            }}
          />
        ) : (
          <span className="file-name" title={file.displayName}>
            {file.displayName}
          </span>
        )}
        <span className="file-meta text-dim">
          {humanSize(file.size)} · {formatTime(file.createdAt)}
        </span>
      </div>
      <div className="file-actions">
        <a className="icon-btn" href={file.downloadUrl} download title="下载">
          下载
        </a>
        <button className="icon-btn" onClick={() => setEditing(true)} title="重命名">
          重命名
        </button>
        <button className="icon-btn danger" onClick={onDelete} title="删除">
          删除
        </button>
      </div>
    </li>
  );
}
