import { useQuery } from "@tanstack/react-query";
import { api } from "../../api/client";
import type { NoteFull } from "../../api/types";
import { NoteEditor } from "./NoteEditor";

export function NotesPanel() {
  const note = useQuery({
    queryKey: ["note"],
    queryFn: () => api.get<{ note: NoteFull }>("/api/notes/current"),
  });

  if (note.isLoading) return <p className="text-dim empty">加载中…</p>;
  if (note.isError || !note.data)
    return <p className="text-danger empty">加载失败</p>;

  return <NoteEditor key={note.data.note.id} noteId={note.data.note.id} />;
}
