import { useQuery } from "@tanstack/react-query";
import { api } from "../../api/client";
import type { NoteFull } from "../../api/types";
import { NoteEditor } from "./NoteEditor";
import { ArchiveSection } from "./ArchiveSection";

export function NotesPanel() {
  const note = useQuery({
    queryKey: ["note"],
    queryFn: () => api.get<{ note: NoteFull }>("/api/notes/current"),
  });

  return (
    <>
      <section className="card">
        <div className="card-title">
          <span>共享文字</span>
        </div>
        {note.isLoading && <p className="text-dim">加载中…</p>}
        {note.isError && <p className="text-danger">加载失败</p>}
        {note.data && (
          <NoteEditor key={note.data.note.id} noteId={note.data.note.id} />
        )}
      </section>

      <ArchiveSection />
    </>
  );
}
