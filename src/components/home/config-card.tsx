import { useId } from "react";
import { motion } from "motion/react";
import {
  AlertCircle,
  Download,
  Film,
  Image as ImageIcon,
  Loader2,
  Music,
  Sparkles,
} from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Segmented } from "@/components/ui/segmented";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { riseItem, springSoft } from "@/lib/motion";
import { formatBytes } from "@/lib/format";
import type {
  DownloadKind,
  DownloadMode,
  StreamsPayload,
  VideoInfo,
} from "@/lib/types";
import { cn } from "@/lib/utils";

interface ConfigCardProps {
  video: VideoInfo;
  kind: DownloadKind;
  onKindChange: (kind: DownloadKind) => void;
  mode: DownloadMode;
  onModeChange: (mode: DownloadMode) => void;
  streams: StreamsPayload | null;
  loading: boolean;
  error: string;
  qn: number;
  onQnChange: (qn: number) => void;
  codec: string;
  onCodecChange: (codec: string) => void;
  audioId: number | null;
  onAudioIdChange: (id: number) => void;
  saveCover: boolean;
  onSaveCoverChange: (value: boolean) => void;
  selectedCount: number;
  canDownload: boolean;
  starting: boolean;
  onStart: () => void;
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <Label className="text-[11.5px] font-medium text-muted-foreground">
          {label}
        </Label>
        {hint ? (
          <span className="text-[10.5px] text-muted-foreground/80">{hint}</span>
        ) : null}
      </div>
      {children}
    </div>
  );
}

const codecLabels: Record<string, string> = {
  avc1: "H.264 · 兼容优先",
  hev1: "H.265 · 体积更小",
  av01: "AV1 · 最新编码",
};

/** Everything needed to turn the parsed video into download tasks. */
export function ConfigCard({
  video,
  kind,
  onKindChange,
  mode,
  onModeChange,
  streams,
  loading,
  error,
  qn,
  onQnChange,
  codec,
  onCodecChange,
  audioId,
  onAudioIdChange,
  saveCover,
  onSaveCoverChange,
  selectedCount,
  canDownload,
  starting,
  onStart,
}: ConfigCardProps) {
  const qualityLayoutId = useId();

  const quality = streams?.qualities.find((item) => item.id === qn);
  const codecItems = (quality?.codecs ?? ["avc1"]).map((value) => ({
    value,
    label: codecLabels[value] ?? value,
  }));
  const audioItems = (streams?.audios ?? []).map((item) => ({
    value: String(item.id),
    label: item.label,
  }));

  const summary = (() => {
    const parts: string[] = [];
    if (kind === "cover") {
      parts.push("封面 JPG");
    } else {
      parts.push(
        selectedCount > 1 ? `${selectedCount} 个分 P` : "1 个视频",
      );
      if (kind === "audio") {
        parts.push("音频 M4A");
      } else if (mode === "dash") {
        parts.push(quality?.label ?? "高清");
        parts.push(codecLabels[codec]?.split(" · ")[0] ?? codec);
      } else {
        parts.push(streams?.mp4?.label ?? "MP4");
      }
    }
    return parts.join(" · ");
  })();

  const buttonLabel = starting
    ? "创建中"
    : kind === "cover"
      ? "下载封面"
      : kind === "audio"
        ? selectedCount > 1
          ? `下载 ${selectedCount} 个音频`
          : "下载音频"
        : selectedCount > 1
          ? `下载 ${selectedCount} 个分 P`
          : "开始下载";

  return (
    <motion.section
      variants={riseItem}
      className="surface-card overflow-hidden p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[14px] font-semibold">下载配置</h3>
        {kind === "video" && streams?.note ? (
          <span className="inline-flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400">
            <Sparkles className="size-3" />
            {streams.note}
          </span>
        ) : null}
      </div>

      <div className="mt-3.5 space-y-3.5">
        <Segmented<DownloadKind>
          ariaLabel="下载内容"
          value={kind}
          onValueChange={onKindChange}
          options={[
            { value: "video", label: "视频", icon: <Film className="size-3.5" /> },
            { value: "audio", label: "音频", icon: <Music className="size-3.5" /> },
            {
              value: "cover",
              label: "封面",
              icon: <ImageIcon className="size-3.5" />,
            },
          ]}
        />

        {kind === "video" ? (
          <Segmented<DownloadMode>
            ariaLabel="下载方式"
            size="sm"
            value={mode}
            onValueChange={onModeChange}
            options={[
              { value: "dash", label: "DASH 音视频合并", hint: "高画质" },
              {
                value: "mp4",
                label: "单文件 MP4",
                hint: streams?.mp4 ? "免 ffmpeg" : "不可用",
                disabled: !streams?.mp4,
              },
            ]}
          />
        ) : null}

        {error && kind !== "cover" ? (
          <Alert variant="destructive">
            <AlertCircle />
            <AlertDescription className="text-xs">{error}</AlertDescription>
          </Alert>
        ) : null}

        {kind === "cover" ? (
          <p className="rounded-lg bg-muted/50 px-3 py-2.5 text-[12px] leading-relaxed text-muted-foreground">
            仅保存该视频的封面图片（JPG），不会下载视频或音频流。
            {video.isMulti ? "多 P 视频共用一张封面。" : ""}
          </p>
        ) : loading ? (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-1.5">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-10 w-full rounded-lg" />
              ))}
            </div>
            <Skeleton className="h-9 w-full rounded-lg" />
          </div>
        ) : streams ? (
          <>
            {kind === "audio" ? (
              <Field label="音轨" hint="保存为 M4A">
                <Select
                  value={audioId ? String(audioId) : ""}
                  onValueChange={(value) => {
                    if (value != null) onAudioIdChange(Number(value));
                  }}
                  items={audioItems}
                >
                  <SelectTrigger className="h-9 w-full">
                    <SelectValue placeholder="选择音轨" />
                  </SelectTrigger>
                  <SelectContent>
                    {streams.audios.map((item) => (
                      <SelectItem key={item.id} value={String(item.id)}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            ) : mode === "dash" ? (
              <>
                <Field label="画质" hint={quality?.detail}>
                  <div className="grid grid-cols-2 gap-1.5">
                    {streams.qualities.map((item) => {
                      const active = item.id === qn;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onQnChange(item.id)}
                          aria-pressed={active}
                          className={cn(
                            "relative flex h-10 items-center justify-between gap-2 rounded-lg border px-2.5 text-left transition-colors",
                            active
                              ? "border-primary/40 text-accent-foreground"
                              : "border-border/70 hover:border-border hover:bg-muted/50",
                          )}
                        >
                          {active ? (
                            <motion.span
                              layoutId={qualityLayoutId}
                              transition={springSoft}
                              className="absolute inset-0 rounded-lg bg-accent"
                            />
                          ) : null}
                          <span className="relative z-10 truncate text-[12.5px] font-medium">
                            {item.label}
                          </span>
                          <span className="relative z-10 shrink-0 text-[10px] text-muted-foreground tabular-nums">
                            {item.width}×{item.height}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </Field>

                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="编码">
                    <Select
                      value={codec}
                      onValueChange={(value) => {
                        if (value != null) onCodecChange(value);
                      }}
                      items={codecItems}
                    >
                      <SelectTrigger className="h-9 w-full">
                        <SelectValue placeholder="选择编码" />
                      </SelectTrigger>
                      <SelectContent>
                        {codecItems.map((item) => (
                          <SelectItem key={item.value} value={item.value}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>

                  <Field label="音轨">
                    <Select
                      value={audioId ? String(audioId) : ""}
                      onValueChange={(value) => {
                        if (value != null) onAudioIdChange(Number(value));
                      }}
                      items={audioItems}
                    >
                      <SelectTrigger className="h-9 w-full">
                        <SelectValue placeholder="选择音轨" />
                      </SelectTrigger>
                      <SelectContent>
                        {streams.audios.map((item) => (
                          <SelectItem key={item.id} value={String(item.id)}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                </div>
              </>
            ) : (
              <div className="flex h-10 items-center rounded-lg border border-border/70 bg-muted/40 px-3 text-[12px] text-muted-foreground">
                {streams.mp4
                  ? `${streams.mp4.label} · 约 ${formatBytes(streams.mp4.size)}${
                      streams.mp4.parts > 1 ? ` · ${streams.mp4.parts} 段` : ""
                    }`
                  : "当前视频没有可用的 MP4 流"}
              </div>
            )}
          </>
        ) : null}

        {kind !== "cover" ? (
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-border/60 px-3 py-2 transition-colors hover:bg-muted/40">
            <span className="text-[12.5px]">同时保存封面</span>
            <Switch
              checked={saveCover}
              onCheckedChange={onSaveCoverChange}
              size="sm"
            />
          </label>
        ) : null}

        <div className="space-y-2 border-t border-border/60 pt-3.5">
          <Button
            size="lg"
            className="h-10 w-full rounded-xl text-[13px]"
            disabled={!canDownload}
            onClick={onStart}
          >
            {starting ? (
              <Loader2 className="animate-spin" />
            ) : (
              <Download />
            )}
            {buttonLabel}
          </Button>
          <p className="truncate text-center text-[11px] text-muted-foreground">
            {canDownload ? summary : "请先选择要下载的分 P 与可用画质"}
          </p>
        </div>
      </div>
    </motion.section>
  );
}
