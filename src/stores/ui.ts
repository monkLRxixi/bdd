import { create } from "zustand";

import { readBackgroundImage, writeBackgroundImage } from "@/lib/background-image";
import { accentThemes, isAccentId, type AccentId } from "@/lib/themes";

export type ThemeMode = "light" | "dark" | "system";
export type ParseBackgroundMode = "grid" | "theme" | "image";
export type ResolvedTheme = "light" | "dark";

const KEY_MODE = "bilidown-theme";
const KEY_ACCENT = "bilidown-accent";
const KEY_MOTION = "bilidown-motion";
const KEY_PARSE_BACKGROUND = "bilidown-parse-background";
const KEY_PARSE_OPACITY = "bilidown-parse-opacity";
const KEY_SIDEBAR = "bilidown-sidebar-collapsed";

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage unavailable (private mode / sandboxed webview) */
  }
}

function prefersDark(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-color-scheme: dark)").matches
  );
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );
}

function initialMode(): ThemeMode {
  const stored = read(KEY_MODE);
  if (stored === "light" || stored === "dark" || stored === "system") {
    return stored;
  }
  return "system";
}

function initialAccent(): AccentId {
  const stored = read(KEY_ACCENT);
  if (isAccentId(stored)) return stored;
  return accentThemes[0].id;
}

function initialMotion(): boolean {
  const stored = read(KEY_MOTION);
  if (stored === "on") return true;
  if (stored === "off") return false;
  return !prefersReducedMotion();
}

function initialSidebar(): boolean {
  return read(KEY_SIDEBAR) !== "0";
}

function initialParseBackground(): ParseBackgroundMode {
  const stored = read(KEY_PARSE_BACKGROUND);
  return stored === "theme" || stored === "image" ? stored : "grid";
}

function initialParseOpacity(): number {
  const stored = read(KEY_PARSE_OPACITY);
  const value = stored === null ? NaN : Number(stored);
  return Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 50;
}

export interface UiState {
  mode: ThemeMode;
  /** The theme actually in effect (system mode is resolved here). */
  resolved: ResolvedTheme;
  accent: AccentId;
  /** Whether animated transitions are allowed. */
  motion: boolean;
  sidebarCollapsed: boolean;
  parseBackgroundMode: ParseBackgroundMode;
  parseBackgroundOpacity: number;
  parseBackgroundImage: File | null | undefined;
  commandOpen: boolean;
  /** One-shot request to parse a link (raised by the command palette). */
  parseRequest: { text: string; nonce: number } | null;
  setMode: (mode: ThemeMode) => void;
  cycleMode: () => void;
  setAccent: (accent: AccentId) => void;
  setMotion: (motion: boolean) => void;
  toggleMotion: () => void;
  toggleSidebar: () => void;
  setParseBackgroundMode: (mode: ParseBackgroundMode) => void;
  setParseBackgroundOpacity: (opacity: number) => void;
  loadParseBackgroundImage: () => Promise<void>;
  saveParseBackgroundImage: (image: File | null) => Promise<void>;
  setCommandOpen: (open: boolean) => void;
  requestParse: (text: string) => void;
  clearParseRequest: () => void;
}

/** Snapshot of the persisted preferences, read once at module load. */
const boot = {
  mode: initialMode(),
  accent: initialAccent(),
  motion: initialMotion(),
  sidebarCollapsed: initialSidebar(),
  parseBackgroundMode: initialParseBackground(),
  parseBackgroundOpacity: initialParseOpacity(),
};

function resolve(mode: ThemeMode): ResolvedTheme {
  return mode === "system" ? (prefersDark() ? "dark" : "light") : mode;
}

/**
 * Writes the preferences to the document. `mutate` runs inside a View
 * Transition when animations are enabled so theme switches cross-fade
 * instead of snapping.
 */
function applyToDom(mutate: () => void, animate: boolean) {
  const run = () => {
    mutate();
    const state = useUiStore.getState();
    const root = document.documentElement;
    const resolved = resolve(state.mode);
    root.classList.toggle("dark", resolved === "dark");
    root.dataset.accent = state.accent;
    root.dataset.motion = state.motion ? "full" : "reduced";
    root.style.colorScheme = resolved;
  };

  const viewTransition = (
    document as Document & {
      startViewTransition?: (callback: () => void) => unknown;
    }
  ).startViewTransition;

  if (animate && state().motion && typeof viewTransition === "function") {
    try {
      viewTransition.call(document, run);
      return;
    } catch {
      /* fall through to the plain path */
    }
  }

  if (animate && state().motion) {
    document.documentElement.classList.add("theme-switching");
    run();
    window.setTimeout(() => {
      document.documentElement.classList.remove("theme-switching");
    }, 320);
    return;
  }

  run();
}

const state = () => useUiStore.getState();

export const useUiStore = create<UiState>()((set, get) => ({
  mode: boot.mode,
  resolved: resolve(boot.mode),
  accent: boot.accent,
  motion: boot.motion,
  sidebarCollapsed: boot.sidebarCollapsed,
  parseBackgroundMode: boot.parseBackgroundMode,
  parseBackgroundOpacity: boot.parseBackgroundOpacity,
  parseBackgroundImage: undefined,
  commandOpen: false,
  parseRequest: null,

  setMode: (mode) => {
    write(KEY_MODE, mode);
    set({ mode, resolved: resolve(mode) });
    applyToDom(() => {}, true);
  },

  cycleMode: () => {
    const order: ThemeMode[] = ["light", "dark", "system"];
    const next = order[(order.indexOf(get().mode) + 1) % order.length];
    get().setMode(next);
  },

  setAccent: (accent) => {
    write(KEY_ACCENT, accent);
    set({ accent });
    applyToDom(() => {}, true);
  },

  setMotion: (motion) => {
    write(KEY_MOTION, motion ? "on" : "off");
    set({ motion });
    applyToDom(() => {}, false);
  },

  toggleMotion: () => get().setMotion(!get().motion),

  toggleSidebar: () =>
    set((current) => {
      const sidebarCollapsed = !current.sidebarCollapsed;
      write(KEY_SIDEBAR, sidebarCollapsed ? "1" : "0");
      return { sidebarCollapsed };
    }),

  setParseBackgroundMode: (parseBackgroundMode) => {
    write(KEY_PARSE_BACKGROUND, parseBackgroundMode);
    set({ parseBackgroundMode });
  },

  setParseBackgroundOpacity: (parseBackgroundOpacity) => {
    write(KEY_PARSE_OPACITY, String(parseBackgroundOpacity));
    set({ parseBackgroundOpacity });
  },

  loadParseBackgroundImage: async () => {
    if (get().parseBackgroundImage !== undefined) return;
    const image = await readBackgroundImage().catch(() => undefined);
    if (get().parseBackgroundImage === undefined) set({ parseBackgroundImage: image ?? null });
  },

  saveParseBackgroundImage: async (image) => {
    await writeBackgroundImage(image);
    set({ parseBackgroundImage: image });
  },

  setCommandOpen: (commandOpen) => set({ commandOpen }),

  requestParse: (text) =>
    set({ parseRequest: { text, nonce: Date.now() }, commandOpen: false }),

  clearParseRequest: () => set({ parseRequest: null }),
}));

// First paint: apply without animating.
applyToDom(() => {}, false);

// Follow the OS when the user picked "system".
if (typeof window !== "undefined" && window.matchMedia) {
  const query = window.matchMedia("(prefers-color-scheme: dark)");
  const onChange = () => {
    if (useUiStore.getState().mode !== "system") return;
    useUiStore.setState({ resolved: resolve("system") });
    applyToDom(() => {}, true);
  };
  query.addEventListener?.("change", onChange);
}
