import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface HistoryEntry {
  bvid: string;
  aid: number;
  title: string;
  cover: string;
  ownerName: string;
  duration: number;
  pages: number;
  at: number;
}

const LIMIT = 8;

interface HistoryStore {
  items: HistoryEntry[];
  push: (entry: HistoryEntry) => void;
  remove: (bvid: string) => void;
  clear: () => void;
}

/** Recently parsed videos, so a re-download takes one click. */
export const useHistoryStore = create<HistoryStore>()(
  persist(
    (set) => ({
      items: [],

      push: (entry) =>
        set((state) => ({
          items: [
            entry,
            ...state.items.filter((item) => item.bvid !== entry.bvid),
          ].slice(0, LIMIT),
        })),

      remove: (bvid) =>
        set((state) => ({
          items: state.items.filter((item) => item.bvid !== bvid),
        })),

      clear: () => set({ items: [] }),
    }),
    { name: "bilidown-history", version: 1 },
  ),
);
