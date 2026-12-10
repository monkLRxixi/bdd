import { useEffect, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui";

export function ParseBackground({ children, className }: { children?: ReactNode; className?: string }) {
  const mode = useUiStore((state) => state.parseBackgroundMode);
  const opacity = useUiStore((state) => state.parseBackgroundOpacity);
  const file = useUiStore((state) => state.parseBackgroundImage);
  const loadImage = useUiStore((state) => state.loadParseBackgroundImage);
  const [source, setSource] = useState<{ file: File; url: string }>();

  useEffect(() => {
    if (mode === "image" && file === undefined) void loadImage();
  }, [mode, file, loadImage]);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setSource({ file, url });
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <div
      data-parse-background={mode}
      className={cn("relative isolate bg-background", mode === "grid" && "parse-grid", className)}
    >
      {mode === "image" && source && source.file === file ? (
        <img
          src={source.url}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 size-full object-cover forced-colors:hidden"
          style={{ opacity: opacity / 100 }}
        />
      ) : null}
      {children}
    </div>
  );
}
