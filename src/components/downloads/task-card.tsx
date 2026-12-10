import { CheckCircle2, Clock, FolderOpen, Loader2, Trash2, Video, X, XCircle } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { api, errorText } from "@/lib/api";
import { etaText, formatBytes, formatSpeed } from "@/lib/format";
import type { TaskStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import { isActive, useDownloadStore, type DownloadTask } from "@/stores/downloads";

const statuses = {
  downloading: { label: "下载中", icon: Loader2, tone: "text-primary" },
  merging: { label: "合并中", icon: Loader2, tone: "text-primary" },
  queued: { label: "排队中", icon: Clock, tone: "text-muted-foreground" },
  done: { label: "已完成", icon: CheckCircle2, tone: "text-success" },
  error: { label: "失败", icon: XCircle, tone: "text-destructive" },
  canceled: { label: "已取消", icon: X, tone: "text-muted-foreground" },
} satisfies Record<TaskStatus, { label: string; icon: typeof Clock; tone: string }>;

function phaseLabel(task: DownloadTask): string {
  if (task.status === "merging") return task.message || "正在合并音视频";
  if (task.status === "error") return task.message || "下载失败";
  switch (task.phase) {
    case "prepare":
      return "正在获取播放地址";
    case "video":
      return "下载视频流";
    case "audio":
      return task.kind === "audio" ? "下载音频" : "下载音频流";
    case "mp4":
      return "下载 MP4";
    case "cover":
      return "保存封面";
    case "merge":
      return "正在合并音视频";
    default:
      return task.message || "下载中";
  }
}

function progressOf(task: DownloadTask): number {
  return Math.max(0, Math.min(100, task.percent || 0));
}

function qualityLabel(task: DownloadTask): string {
  if (task.kind === "cover") return "封面";
  if (task.kind === "audio") return task.quality || "音频";
  return task.mode === "dash" ? task.quality : "MP4 单文件";
}

function partLabel(task: DownloadTask): string {
  return [task.isMulti ? `P${task.page}` : "", task.part === task.title ? "" : task.part]
    .filter(Boolean)
    .join(" · ");
}

function StatusLabel({ status, count }: { status: TaskStatus; count?: number }) {
  const { label, icon: Icon, tone } = statuses[status];
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1.5 text-xs font-medium", tone)}>
      <Icon
        aria-hidden="true"
        className={cn("size-3.5", (status === "downloading" || status === "merging") && "animate-spin")}
      />
      {label}{count === undefined ? "" : ` ${count}`}
    </span>
  );
}

/** Cancel / reveal / remove are shared by single tasks, groups and batch actions. */
export function useTaskActions(tasks: DownloadTask[]) {
  const removeTask = useDownloadStore((state) => state.remove);

  const cancel = async () => {
    const targets = tasks.filter((task) => isActive(task.status));
    if (targets.length === 0) return;

    // The backend emits the terminal state after it has stopped and cleaned up.
    let failed = 0;
    await Promise.all(
      targets.map(async (task) => {
        try {
          await api.cancelDownload(task.id);
        } catch {
          failed += 1;
        }
      }),
    );

    if (failed > 0) {
      toast.error(targets.length === 1 ? "取消任务失败" : "部分任务取消失败", {
        description: `${failed} 个下载进程未能取消，请稍后重试`,
      });
    }
  };

  const reveal = async () => {
    const target = tasks.find((task) => task.status === "done" && task.file);
    if (!target?.file) {
      toast("文件路径尚未就绪");
      return;
    }
    try {
      const { revealItemInDir } = await import("@tauri-apps/plugin-opener");
      await revealItemInDir(target.file);
    } catch (error) {
      toast.error("无法打开文件夹", { description: errorText(error) });
    }
  };

  return {
    cancel,
    reveal,
    remove: () => tasks.forEach((task) => removeTask(task.id)),
  };
}

function TaskActions({ tasks }: { tasks: DownloadTask[] }) {
  const { cancel, reveal, remove } = useTaskActions(tasks);
  const group = tasks.length > 1;

  if (tasks.some((task) => isActive(task.status))) {
    const label = group ? "取消组内任务" : tasks[0].status === "queued" ? "取消排队" : "取消下载";
    return (
      <Button variant="ghost" size="icon-sm" aria-label={label} title={label} onClick={() => void cancel()}>
        <X />
      </Button>
    );
  }

  const removeLabel = group ? "移除组内记录" : "移除任务";
  return (
    <div className="flex shrink-0 items-center gap-0.5">
      {tasks.some((task) => task.status === "done") ? (
        <Button variant="ghost" size="icon-sm" aria-label="打开所在文件夹" title="打开所在文件夹" onClick={() => void reveal()}>
          <FolderOpen />
        </Button>
      ) : null}
      <Button variant="ghost" size="icon-sm" aria-label={removeLabel} title={removeLabel} onClick={remove}>
        <Trash2 />
      </Button>
    </div>
  );
}

function TaskCover({ task, nested }: { task: DownloadTask; nested: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative grid aspect-[16/10] shrink-0 place-items-center overflow-hidden rounded-lg bg-muted text-muted-foreground/60 ring-1 ring-border/70",
        nested ? "w-16 sm:w-20" : "w-[72px] sm:w-28",
        task.status === "canceled" && "opacity-60 grayscale",
      )}
    >
      <Video className="size-5" strokeWidth={1.6} />
      {task.cover ? (
        <img
          key={task.cover}
          src={task.cover}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={(event) => { event.currentTarget.hidden = true; }}
          className="absolute inset-0 size-full object-cover"
        />
      ) : null}
    </div>
  );
}

function TransferProgress({ percent, label }: { percent: number; label: string }) {
  return (
    <div className="flex items-center gap-3">
      <progress className="download-progress min-w-0 flex-1" max={100} value={percent} aria-label={label} />
      <span aria-hidden="true" className="w-10 text-end text-xs font-medium tabular-nums">
        {percent.toFixed(0)}%
      </span>
    </div>
  );
}

function TaskDetails({ task }: { task: DownloadTask }) {
  if (task.status === "error") {
    return <p className="mt-1.5 text-xs leading-relaxed [overflow-wrap:anywhere] text-destructive">{phaseLabel(task)}</p>;
  }
  if (task.status !== "downloading" && task.status !== "merging") return null;

  const percent = progressOf(task);
  const transfer = task.status === "downloading" && task.phase !== "prepare";
  const bytes = task.total > 0
    ? `${formatBytes(task.received)} / ${formatBytes(task.total)}`
    : task.received > 0 ? formatBytes(task.received) : "";
  const part = partLabel(task);
  const meta = [
    phaseLabel(task),
    transfer && bytes,
    transfer && formatSpeed(task.speed),
    transfer && etaText(task.received, task.total, task.speed),
  ].filter(Boolean);

  return (
    <div className="mt-2 space-y-1">
      {percent > 0 || (transfer && task.total > 0) ? (
        <TransferProgress
          percent={percent}
          label={`${task.title}${part ? ` · ${part}` : ""}的下载进度`}
        />
      ) : null}
      <p className="text-xs leading-relaxed [overflow-wrap:anywhere] text-muted-foreground tabular-nums">{meta.join(" · ")}</p>
    </div>
  );
}

export function TaskRow({ task, nested = false, compact = false }: {
  task: DownloadTask;
  nested?: boolean;
  compact?: boolean;
}) {
  const part = partLabel(task);
  const quality = qualityLabel(task);
  const title = nested && part ? part : task.title;
  const meta = [!nested && part, quality].filter(Boolean).join(" · ");

  return (
    <div className={cn(
      "flex items-start gap-3 transition-colors sm:gap-4",
      nested ? "p-2.5 sm:p-3" : "px-3 py-4 hover:bg-muted/35 sm:px-5",
    )}>
      {!compact ? <TaskCover task={task} nested={nested} /> : null}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
          <div className="min-w-0 flex-1 basis-32">
            <p title={title} className={cn("truncate font-semibold", nested ? "text-[13px]" : "text-sm")}>{title}</p>
            {meta ? <p title={meta} className="mt-0.5 truncate text-xs text-muted-foreground">{meta}</p> : null}
          </div>
          <div className="-my-0.5 flex shrink-0 items-center gap-2 sm:gap-3">
            <StatusLabel status={task.status} />
            <TaskActions tasks={[task]} />
          </div>
        </div>
        <TaskDetails task={task} />
      </div>
    </div>
  );
}

export function GroupSummary({ tasks, details }: { tasks: DownloadTask[]; details: React.ReactNode }) {
  const [front] = tasks;
  const counts = new Map<TaskStatus, number>();
  for (const { status } of tasks) counts.set(status, (counts.get(status) ?? 0) + 1);
  const percent = tasks.reduce((sum, task) => sum + progressOf(task), 0) / tasks.length;
  const speed = tasks.reduce((sum, task) => sum + (task.speed || 0), 0);
  const hasTransfer = counts.has("downloading") || counts.has("merging");

  return (
    <div className="flex items-start gap-3 px-3 py-4 transition-colors hover:bg-muted/35 sm:gap-4 sm:px-5">
      <TaskCover task={front} nested={false} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
          <div className="min-w-0 flex-1 basis-32">
            <p title={front.title} className="truncate text-sm font-semibold">{front.title}</p>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
              {Array.from(counts, ([status, count]) => <StatusLabel key={status} status={status} count={count} />)}
            </div>
          </div>
          <div className="-my-0.5 flex shrink-0 items-center gap-2">
            {details}
            <TaskActions tasks={tasks} />
          </div>
        </div>
        {hasTransfer && percent > 0 ? (
          <div className="mt-2 space-y-1">
            <TransferProgress percent={percent} label={`${front.title}的组内平均下载进度`} />
            <p className="text-xs text-muted-foreground tabular-nums">
              平均进度{speed > 0 ? ` · ${formatSpeed(speed)}` : ""}
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
