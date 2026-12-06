import { create } from "zustand";

import { api } from "@/lib/api";
import { isTauri } from "@/lib/tauri";
import type { Settings } from "@/lib/types";

const fallback: Settings = {
  downloadDir: "",
  qn: 127,
  codec: "avc1",
  audioId: 30280,
  saveCover: true,
  ffmpegPath: "ffmpeg",
  notifyOnComplete: true,
  soundOnComplete: true,
  concurrency: 2,
};

interface SettingsStore {
  settings: Settings;
  loaded: boolean;
  load: () => Promise<Settings>;
  save: (settings: Settings) => Promise<void>;
}

export const useSettingsStore = create<SettingsStore>()((set) => ({
  settings: fallback,
  loaded: false,

  load: async () => {
    // Browser previews have no backend; fall back silently.
    if (!isTauri) {
      set({ loaded: true });
      return fallback;
    }
    try {
      const settings = await api.getSettings();
      set({ settings, loaded: true });
      return settings;
    } catch {
      set({ loaded: true });
      return fallback;
    }
  },

  save: async (settings) => {
    await api.saveSettings(settings);
    set({ settings, loaded: true });
  },
}));
