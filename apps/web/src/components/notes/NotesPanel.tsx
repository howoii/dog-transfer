import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client";
import type { NoteFull, NoteSummary } from "../../api/types";
import { formatTime } from "../../utils/format";
import { NoteEditor } from "./NoteEditor";
import { ArchiveSection } from "./ArchiveSection";

export function NotesPanel() {
  const qc = useQueryClient();
  const notes = useQuery({
    queryKey: ["notes"],
    queryFn: () => api.get<{ items: NoteSummary[] }>("/api/notes"),
  });

  const [selectedId, setSelectedId] = useState<string | null>(null);

  const items = notes.data?.items ?? [];

  // 保证选中项始终有效：失效或为空时回退到第一条
  useEffect(() => {
    if (items.length === 0) {
      if (selectedId !== null) setSelectedId(null);
      return;
    }
    if (!selectedId || !items.some((n) => n.id === selectedId)) {
      setSelectedId(items[0].id);
    }
  }, [items, selectedId]);

  const create = useMutation({
    mutationFn: () => api.post<{ note: NoteFull }>("/api/notes", {}),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["notes"] });
      setSelectedId(res.note.id);
    },
  });

  function titleOf(n: NoteSummary) {
    return n.title?.trim() || n.contentPreview || "（空白笔记）";
  }

  return (
    <>
      <section className="card">
        <div className="card-title">
          <span>共享文字</span>
          <button
            className="btn btn-ghost"
            disabled={create.isPending}
            onClick={() => create.mutate()}
          >
            新建
          </button>
        </div>

        {items.length === 0 ? (
          <p className="text-dim">还没有笔记，点击「新建」开始。</p>
        ) : (
          <div className="notes-layout">
            <ul className="note-list">
              {items.map((n) => (
                <li key={n.id}>
                  <button
                    className={`note-list-item ${
                      n.id === selectedId ? "active" : ""
                    }`}
                    onClick={() => setSelectedId(n.id)}
                  >
                    <span className="note-list-title">{titleOf(n)}</span>
                    <span className="note-list-meta text-dim">
                      {formatTime(n.updatedAt)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="note-editor-wrap">
              {selectedId && <NoteEditor key={selectedId} noteId={selectedId} />}
            </div>
          </div>
        )}
      </section>

      <ArchiveSection />
    </>
  );
}
