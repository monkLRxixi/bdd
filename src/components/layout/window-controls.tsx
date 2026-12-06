import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Copy, Minus, Square, X } from "lucide-react";

import { isTauri } from "@/lib/tauri";
import { cn } from "@/lib/utils";

function WindowButton({
  children,
  onClick,
  danger,
  label,
}: {
  children: React.ReactNode;
  onClick: () => void;
  danger?: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        "flex h-11 w-11 items-center justify-center text-muted-foreground transition-colors",
        danger
          ? "hover:bg-red-500 hover:text-white"
          : "hover:bg-muted hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

/** Frameless-window controls (minimise / maximise / close). */
export function WindowControls() {
  const [maximized, setMaximized] = useState(false);
  const appWindow = isTauri ? getCurrentWindow() : null;

  useEffect(() => {
    if (!appWindow) return;
    let dispose: (() => void) | undefined;
    let alive = true;

    appWindow.isMaximized().then((value) => {
      if (alive) setMaximized(value);
    });
    appWindow
      .onResized(() => {
        appWindow.isMaximized().then((value) => {
          if (alive) setMaximized(value);
        });
      })
      .then((unlisten) => {
        if (alive) dispose = unlisten;
        else unlisten();
      });

    return () => {
      alive = false;
      dispose?.();
    };
  }, [appWindow]);

  return (
    <div className="flex h-full items-center">
      <WindowButton
        label="最小化"
        onClick={() => appWindow?.minimize()}
      >
        <Minus className="size-4" />
      </WindowButton>
      <WindowButton
        label={maximized ? "还原" : "最大化"}
        onClick={() => appWindow?.toggleMaximize()}
      >
        {maximized ? (
          <Copy className="size-3.5" />
        ) : (
          <Square className="size-3.5" />
        )}
      </WindowButton>
      <WindowButton label="关闭" danger onClick={() => appWindow?.close()}>
        <X className="size-4" />
      </WindowButton>
    </div>
  );
}
