import { motion } from "motion/react";
import {
  CheckCircle2,
  Clock,
  FolderOpen,
  Loader2,
  Trash2,
  Video,
  X,
  XCircle,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { easeOut, listItem, springSnappy } from "@/lib/motion";
import { formatBytes, formatSpeed, etaText } from "@/lib/format";
import { api, errorText } from "@/lib/api";
import { isActive, useDownloadStore, type DownloadTask } from "@/stores/downloads";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export function phaseLabel(task: DownloadTask): string {
  if (task.status === "queued") return "排队中，等待空闲下载槽位";
  if (task.status === "merging") return task.message || "正在合并…";
  if (task.status === "done") return "已完成";
  if (task.status === "canceled") return "已取消";
  if (task.status === "error") return task.message || "下载失败";
  switch (task.phase) {
    case "prepare":
      return "正在获取播放地址…";
    case "video":
      return "下载视频流";
    case "audio":
      return task.kind === "audio" ? "下载音频" : "下载音频流";
    case "mp4":
      return "下载 MP4";
    case "cover":
      return "保存封面";
    case "merge":
      return "正在合并…";
    default:
      return task.message || "下载中";
  }
}

export function progressOf(task: DownloadTask): number {
  return task.status === "done"
    ? 100
    : Math.max(0, Math.min(100, task.percent));
}

function hasProgress(task: DownloadTask) {
  return (
    task.status === "downloading" ||
    task.status === "merging" ||
    task.status === "done"
  );
}

export function qualityLabel(task: DownloadTask): string {
  if (task.kind === "cover") return "封面";
  if (task.kind === "audio") return task.quality;
  return task.mode === "dash" ? task.quality : "MP4 单文件";
}

/** Progress bar with a travelling highlight while the task is running. */
function ProgressBar({
  percent,
  active,
  className,
}: {
  percent: number;
  active: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative h-1.5 w-full overflow-hidden rounded-full bg-muted",
        className,
      )}
    >
      <motion.div
        initial={false}
        animate={{ scaleX: percent / 100 }}
        transition={{ duration: 0.4, ease: easeOut }}
        style={{ transformOrigin: "left center" }}
        className="h-full w-full rounded-full bg-primary"
      />
      {active ? (
        <span className="animate-shimmer pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/45 to-transparent" />
      ) : null}
    </div>
  );
}

export function StatusPill({ task }: { task: DownloadTask }) {
  const styles: Record<string, string> = {
    downloading: "bg-primary/10 text-primary",
    merging: "bg-primary/10 text-primary",
    queued: "bg-muted text-muted-foreground",
    done: "bg-success/12 text-success",
    error: "bg-destructive/10 text-destructive",
    canceled: "bg-muted text-muted-foreground",
  };
  const labels: Record<string, string> = {
    downloading: "下载中",
    merging: "合并中",
    queued: "排队中",
    done: "已完成",
    error: "失败",
    canceled: "已取消",
  };

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-medium",
        styles[task.status] ?? styles.queued,
      )}
    >
      {isActive(task.status) ? (
        task.status === "queued" ? (
          <Clock className="size-3" />
        ) : (
          <Loader2 className="size-3 animate-spin" />
        )
      ) : task.status === "done" ? (
        <CheckCircle2 className="size-3" />
      ) : task.status === "error" ? (
        <XCircle className="size-3" />
      ) : (
        <span className="size-1.5 rounded-full bg-current" />
      )}
      {labels[task.status] ?? labels.queued}
    </span>
  );
}

/** Cancel / reveal / remove handlers shared by every task layout. */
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
      toast.error("部分任务取消失败", {
        description: `${failed} 个下载进程未能取消，请稍后重试`,
      });
    }
  };

  const reveal = async () => {
    const target = tasks.find((task) => task.file) ?? tasks[0];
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

function stopPropagation(action: () => void) {
  return (event: React.MouseEvent) => {
    event.stopPropagation();
    action();
  };
}

export function TaskActions({ tasks }: { tasks: DownloadTask[] }) {
  const task = tasks[0];
  const { cancel, reveal, remove } = useTaskActions(tasks);

  if (!task) return null;

  return (
    <div className="flex shrink-0 items-center gap-0.5 opacity-80 transition-opacity group-hover:opacity-100">
      {isActive(task.status) ? (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={task.status === "queued" ? "取消排队" : "取消下载"}
          title={task.status === "queued" ? "取消排队" : "取消下载"}
          onClick={stopPropagation(() => void cancel())}
        >
          <X className="size-3.5" />
        </Button>
      ) : (
        <>
          {task.status === "done" ? (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="打开所在文件夹"
              title="打开所在文件夹"
              onClick={stopPropagation(() => void reveal())}
            >
              <FolderOpen className="size-3.5" />
            </Button>
          ) : null}
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="移除任务"
            title="移除任务"
            onClick={stopPropagation(remove)}
          >
            <Trash2 className="size-3.5" />
          </Button>
        </>
      )}
    </div>
  );
}

export function TaskCover({
  task,
  className,
  iconClassName = "size-5",
}: {
  task: DownloadTask;
  className?: string;
  iconClassName?: string;
}) {
  return (
    <div
      className={cn(
        "relative shrink-0 overflow-hidden bg-muted",
        className,
      )}
    >
      <div className="absolute inset-0 grid place-items-center text-muted-foreground/50">
        <Video className={iconClassName} strokeWidth={1.6} />
      </div>

      {task.cover ? (
        <img
          src={task.cover}
          alt={task.title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={(event) => {
            event.currentTarget.style.display = "none";
          }}
          className={cn(
            "absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-[1.05]",
            task.status === "canceled" && "opacity-50 grayscale",
          )}
        />
      ) : null}

      {isActive(task.status) ? (
        <span className="absolute inset-0 grid place-items-center bg-black/30 text-white backdrop-blur-[1px]">
          {task.status === "queued" ? (
            <Clock className={iconClassName} />
          ) : (
            <Loader2 className={cn(iconClassName, "animate-spin")} />
          )}
        </span>
      ) : task.status === "done" ? (
        <span className="absolute right-1.5 bottom-1.5 grid size-4.5 place-items-center rounded-full bg-primary text-primary-foreground shadow-sm">
          <CheckCircle2 className="size-2.5" strokeWidth={3} />
        </span>
      ) : task.status === "error" ? (
        <span className="absolute inset-0 grid place-items-center bg-black/30 text-white">
          <XCircle className={iconClassName} />
        </span>
      ) : null}
    </div>
  );
}

function MetaLine({ task }: { task: DownloadTask }) {
  const percent = progressOf(task);

  if (isActive(task.status)) {
    return (
      <div className="mt-1.5 flex items-center justify-between gap-3 text-[11px] text-muted-foreground">
        <span className="truncate">{phaseLabel(task)}</span>
        <span className="shrink-0 tabular-nums">
          {task.received > 0
            ? `${formatBytes(task.received)}${
                task.total ? ` / ${formatBytes(task.total)}` : ""
              }`
            : ""}
          {task.speed > 0 ? ` · ${formatSpeed(task.speed)}` : ""}
          {task.total > 0 && task.received > 0 ? ` · ${percent.toFixed(0)}%` : ""}
          {etaText(task.received, task.total, task.speed)
            ? ` · ${etaText(task.received, task.total, task.speed)}`
            : ""}
        </span>
      </div>
    );
  }

  return (
    <p className={cn(
      "mt-1.5 text-[11px] text-muted-foreground",
      task.status === "error" ? "[overflow-wrap:anywhere]" : "line-clamp-1",
    )}>
      {task.status === "done" ? "文件已保存到本地" : phaseLabel(task)}
    </p>
  );
}

/** Full task card: cover, titles, status, progress and actions. */
export function TaskRow({
  task,
  tasks,
  extra,
  onClick,
  nested = false,
  flat = false,
}: {
  task: DownloadTask;
  tasks?: DownloadTask[];
  extra?: React.ReactNode;
  onClick?: () => void;
  nested?: boolean;
  flat?: boolean;
}) {
  const percent = progressOf(task);

  return (
    <motion.div
      variants={listItem}
      initial="initial"
      animate="animate"
      exit="exit"
      whileHover={{ y: onClick ? 0 : -1 }}
      transition={springSnappy}
      onClick={onClick}
      className={cn(
        "group flex bg-card transition-colors",
        nested ? "min-h-[78px]" : "min-h-[96px]",
        flat
          ? "rounded-none"
          : "overflow-hidden rounded-2xl border border-border/70 hover:border-border",
        onClick && "cursor-pointer",
      )}
    >
      <TaskCover
        task={task}
        className={nested ? "w-[104px] self-stretch" : "w-[136px] self-stretch"}
        iconClassName={nested ? "size-4" : "size-5"}
      />

      <div
        className={cn(
          "flex min-w-0 flex-1 flex-col justify-center",
          nested ? "p-3" : "p-3.5 sm:p-4",
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p
              className={cn(
                "truncate font-medium",
                nested ? "text-[12.5px]" : "text-[13.5px]",
              )}
            >
              {task.title}
            </p>
            <p className="mt-0.5 truncate text-[11.5px] text-muted-foreground">
              {task.isMulti ? `P${task.page} · ` : ""}
              {task.part || "视频"}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {extra}
            <Badge
              variant="secondary"
              className="hidden text-[10px] sm:inline-flex"
            >
              {qualityLabel(task)}
            </Badge>
            <StatusPill task={task} />
            <TaskActions tasks={tasks ?? [task]} />
          </div>
        </div>

        {hasProgress(task) ? (
          <div className={cn(nested ? "mt-2" : "mt-2.5")}>
            <ProgressBar
              percent={percent}
              active={task.status === "downloading"}
              className={nested ? "h-1" : "h-1.5"}
            />
            <MetaLine task={task} />
          </div>
        ) : (
          <MetaLine task={task} />
        )}
      </div>
    </motion.div>
  );
}

/** Text-only sub-task row used by the compact and grid detail views. */
export function CompactRow({ task }: { task: DownloadTask }) {
  const percent = progressOf(task);

  return (
    <motion.div
      variants={listItem}
      initial="initial"
      animate="animate"
      exit="exit"
      className="group flex items-center gap-3 rounded-xl border border-border/70 bg-card px-3 py-2.5 transition-colors hover:border-border"
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-[12.5px] font-medium">
            {task.isMulti ? `P${task.page} · ` : ""}
            {task.part || "视频"}
          </span>
          <StatusPill task={task} />
        </div>

        {hasProgress(task) ? (
          <div className="mt-1.5 flex items-center gap-2.5">
            <ProgressBar
              percent={percent}
              active={task.status === "downloading"}
              className="h-1 min-w-0 flex-1"
            />
            <span className="shrink-0 text-[10.5px] text-muted-foreground tabular-nums">
              {isActive(task.status)
                ? `${percent.toFixed(0)}%${
                    task.speed > 0 ? ` · ${formatSpeed(task.speed)}` : ""
                  }`
                : "已保存"}
            </span>
          </div>
        ) : (
          <p className={cn(
            "mt-1 text-[10.5px] text-muted-foreground",
            task.status === "error" ? "[overflow-wrap:anywhere]" : "truncate",
          )}>
            {phaseLabel(task)}
          </p>
        )}
      </div>

      <TaskActions tasks={[task]} />
    </motion.div>
  );
}
