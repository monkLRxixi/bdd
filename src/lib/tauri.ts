/**
 * True when the page runs inside the Tauri webview.
 *
 * Browser previews (`pnpm dev` / `pnpm preview`) do not expose the internals
 * object, so anything that talks to the shell has to be skipped there instead
 * of throwing during render.
 */
export const isTauri =
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
