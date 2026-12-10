import { useId, useRef, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";

import { ParseBackground } from "@/components/home/parse-background";
import { Button } from "@/components/ui/button";
import { useUiStore, type ParseBackgroundMode } from "@/stores/ui";

const options = [
  { value: "grid", label: "主题网格" },
  { value: "theme", label: "主题纯色" },
  { value: "image", label: "自定义图片" },
] satisfies { value: ParseBackgroundMode; label: string }[];

async function canDisplayImage(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return true;
  } catch {
    return false;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function ParseBackgroundSettings() {
  const mode = useUiStore((state) => state.parseBackgroundMode);
  const setMode = useUiStore((state) => state.setParseBackgroundMode);
  const opacity = useUiStore((state) => state.parseBackgroundOpacity);
  const setOpacity = useUiStore((state) => state.setParseBackgroundOpacity);
  const file = useUiStore((state) => state.parseBackgroundImage);
  const saveImage = useUiStore((state) => state.saveParseBackgroundImage);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const fieldId = useId();
  const transparency = 100 - opacity;

  async function changeImage(image: File | null) {
    setPending(true);
    setError("");
    try {
      if (image && !(await canDisplayImage(image))) {
        setError("无法读取这张图片，请选择其他图片。");
        return;
      }
      await saveImage(image);
    } catch {
      setError(image ? "图片保存失败，请重试。" : "图片移除失败，请重试。");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_9rem] sm:items-start">
      <div className="space-y-3">
        <fieldset className="flex flex-wrap gap-1.5">
          <legend className="sr-only">解析页背景样式</legend>
          {options.map(({ value, label }) => (
            <label key={value} className="inline-flex min-h-8 cursor-pointer items-center gap-2 rounded-lg border border-border px-2.5 text-xs has-checked:border-primary/45 has-checked:bg-accent">
              <input
                type="radio"
                name={fieldId}
                value={value}
                checked={mode === value}
                disabled={pending}
                onChange={() => { setError(""); setMode(value); }}
                className="size-3.5 accent-primary"
              />
              {label}
            </label>
          ))}
        </fieldset>

        {mode === "image" ? (
          <div className="space-y-3">
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              aria-label="背景图片"
              hidden
              onChange={(event) => {
                const selected = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (selected) void changeImage(selected);
              }}
            />
            <div className="flex flex-wrap items-center gap-1.5">
              <Button variant="outline" size="sm" disabled={pending || file === undefined} onClick={() => inputRef.current?.click()}>
                <ImagePlus /> {pending ? "处理中…" : file ? "更换图片" : "选择图片"}
              </Button>
              {file ? (
                <Button variant="ghost" size="sm" disabled={pending} onClick={() => void changeImage(null)}>
                  <Trash2 /> 移除图片
                </Button>
              ) : null}
              {file ? <span title={file.name} className="min-w-0 truncate px-1 text-xs text-muted-foreground">{file.name}</span> : null}
            </div>
            <div className="max-w-xs space-y-1">
              <label htmlFor={`${fieldId}-transparency`} className="flex justify-between gap-2 text-xs">
                图片透明度 <span aria-hidden="true" className="text-muted-foreground tabular-nums">{transparency}%</span>
              </label>
              <input
                id={`${fieldId}-transparency`}
                type="range"
                min={0}
                max={100}
                step={1}
                value={transparency}
                aria-valuetext={`${transparency}%`}
                onChange={(event) => setOpacity(100 - event.currentTarget.valueAsNumber)}
                disabled={!file || pending}
                className="block h-6 w-full accent-primary disabled:opacity-50"
              />
            </div>
            {error ? <p role="alert" className="text-xs text-destructive">{error}</p> : null}
          </div>
        ) : null}
      </div>
      <div aria-hidden="true" className="overflow-hidden rounded-lg border border-border">
        <ParseBackground className="h-20" />
      </div>
    </div>
  );
}
