import { create } from "zustand";

export type TabKey = "files" | "text" | "archive";

interface PendingInsert {
  text: string;
  nonce: number;
}

interface UiState {
  tab: TabKey;
  setTab: (tab: TabKey) => void;
  /** 待插入到文本编辑器的内容（来自归档「粘贴到编辑器」）。 */
  pendingInsert: PendingInsert | null;
  insertIntoEditor: (text: string) => void;
  consumeInsert: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  tab: "files",
  setTab: (tab) => set({ tab }),
  pendingInsert: null,
  insertIntoEditor: (text) =>
    set({ pendingInsert: { text, nonce: Date.now() }, tab: "text" }),
  consumeInsert: () => set({ pendingInsert: null }),
}));
