import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  CheckCircle2,
  Clock,
  DownloadCloud,
  Gauge,
  Loader2,
  RotateCcw,
  X,
} from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { PageHeader, PageShell } from "@/components/common/page";
import { useTaskActions } from "@/components/downloads/task-card";
import {
  TaskGroup,
  readDetailView,
  writeDetailView,
  type DetailView,
} from "@/components/downloads/task-group";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { listItem, riseItem, staggerContainer } from "@/lib/motion";
import { formatSpeed } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  isFinished,
  useDownloadStore,
  type DownloadTask,
} from "@/stores/downloads";

type TabKey = "queued" | "active" | "done";

function groupTasks(list: DownloadTask[]) {
  const groups = new Map<string, DownloadTask[]>();
  for (const task of list) {
    const key = task.bvid || task.id;
    const bucket = groups.get(key);
    if (bucket) bucket.push(task);
    else groups.set(key, [task]);
  }
  return [...groups.entries()].map(([key, tasks]) => ({
    key,
    tasks: tasks.sort((a, b) => a.page - b.page || a.createdAt - b.createdAt),
  }));
}

function StatTile({
  icon,
  label,
  value,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  tone?: string;
}) {
  return (
    <motion.div
      variants={riseItem}
      className="surface-card flex items-center gap-3 px-3.5 py-3"
    >
      <span
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground",
          tone,
        )}
      >
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-[11px] text-muted-foreground">{label}</p>
        <p className="truncate text-[16px] font-semibold tabular-nums">{value}</p>
      </div>
    </motion.div>
  );
}

export function DownloadsPage() {
  const tasks = useDownloadStore((state) => state.tasks);
  const clearFinished = useDownloadStore((state) => state.clearFinished);
  const [detailView, setDetailView] = useState<DetailView>(readDetailView);

  const list = useMemo(
    () => Object.values(tasks).sort((a, b) => b.createdAt - a.createdAt),
    [tasks],
  );

  const queued = useMemo(
    () => list.filter((task) => task.status === "queued"),
    [list],
  );
  const active = useMemo(
    () =>
      list.filter(
        (task) => task.status === "downloading" || task.status === "merging",
      ),
    [list],
  );
  const downloaded = useMemo(
    () => list.filter((task) => isFinished(task.status)),
    [list],
  );
  const running = useMemo(() => [...queued, ...active], [queued, active]);
  const { cancel } = useTaskActions(running);

  const totalSpeed = useMemo(
    () => active.reduce((sum, task) => sum + (task.speed || 0), 0),
    [active],
  );

  const [tab, setTab] = useState<TabKey>(() => {
    const all = Object.values(useDownloadStore.getState().tasks);
    if (
      all.some(
        (task) => task.status === "downloading" || task.status === "merging",
      )
    ) {
      return "active";
    }
    if (all.some((task) => task.status === "queued")) return "queued";
    return "done";
  });

  // Once the queue drains completely, show the finished tasks.
  useEffect(() => {
    if (tab !== "active") return;
    if (active.length > 0 || queued.length > 0) return;
    if (downloaded.length > 0) setTab("done");
  }, [tab, active.length, queued.length, downloaded.length]);

  const updateDetailView = (next: DetailView) => {
    setDetailView(next);
    writeDetailView(next);
  };

  const items = tab === "queued" ? queued : tab === "active" ? active : downloaded;
  const groups = useMemo(() => groupTasks(items), [items]);

  return (
    <PageShell>
      <PageHeader
        title="下载任务"
        description="实时进度、排队状态与下载历史，任务按视频自动分组。"
        actions={
          tab === "done" && downloaded.length > 0 ? (
            <Button variant="ghost" size="sm" onClick={clearFinished}>
              <RotateCcw />
              清空记录
            </Button>
          ) : running.length > 0 ? (
            <Button variant="ghost" size="sm" onClick={() => void cancel()}>
              <X />
              全部取消
            </Button>
          ) : null
        }
      />

      <motion.div
        variants={staggerContainer(0.05, 0.04)}
        initial="initial"
        animate="animate"
        className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4"
      >
        <StatTile
          icon={<Loader2 className="size-4" />}
          label="下载中"
          value={active.length}
          tone={active.length > 0 ? "bg-primary/10 text-primary" : undefined}
        />
        <StatTile
          icon={<Clock className="size-4" />}
          label="排队中"
          value={queued.length}
        />
        <StatTile
          icon={<CheckCircle2 className="size-4" />}
          label="已结束"
          value={downloaded.length}
        />
        <StatTile
          icon={<Gauge className="size-4" />}
          label="总速度"
          value={totalSpeed > 0 ? formatSpeed(totalSpeed) : "—"}
        />
      </motion.div>

      <div className="mt-5">
        <Segmented<TabKey>
          ariaLabel="任务状态"
          value={tab}
          onValueChange={setTab}
          options={[
            { value: "queued", label: "待下载", hint: queued.length },
            { value: "active", label: "下载中", hint: active.length },
            { value: "done", label: "已下载", hint: downloaded.length },
          ]}
        />
      </div>

      {/* Keyed by tab so switching re-runs the entrance animations. */}
      <motion.div
        key={tab}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        className="mt-4"
      >
        {groups.length > 0 ? (
          <div className="space-y-2.5">
            <AnimatePresence initial={false}>
              {groups.map((group) => (
                <motion.div
                  key={group.key}
                  variants={listItem}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                >
                  <TaskGroup
                    tasks={group.tasks}
                    detailView={detailView}
                    onDetailViewChange={updateDetailView}
                  />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        ) : tab === "queued" ? (
          <EmptyState
            icon={<Clock className="size-5" strokeWidth={1.7} />}
            title="没有待下载的任务"
            hint="超出并发数的任务会排在这里，下载槽位空闲后自动开始。"
          />
        ) : tab === "active" ? (
          <EmptyState
            icon={<DownloadCloud className="size-5" strokeWidth={1.7} />}
            title="没有正在下载的任务"
            hint="在首页解析视频并选择分 P 后，任务会出现在这里。"
            action={
              <Button
                variant="outline"
                size="sm"
                nativeButton={false}
                render={<Link to="/" />}
              >
                去解析视频
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={<CheckCircle2 className="size-5" strokeWidth={1.7} />}
            title="还没有下载记录"
            hint="完成的视频会保存在本地下载目录，可随时打开所在文件夹。"
            action={
              <Button
                variant="outline"
                size="sm"
                nativeButton={false}
                render={<Link to="/" />}
              >
                去解析视频
              </Button>
            }
          />
        )}
      </motion.div>
    </PageShell>
  );
}
