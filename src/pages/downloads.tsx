import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDownToLine, Clock, Gauge, History, Plus, Trash2, X } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { PageShell } from "@/components/common/page";
import { useTaskActions } from "@/components/downloads/task-card";
import { TaskGroup, readDetailView, writeDetailView, type DetailView } from "@/components/downloads/task-group";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatSpeed } from "@/lib/format";
import { useDownloadStore, type DownloadTask } from "@/stores/downloads";

type Tab = "active" | "queued" | "history";

const views = [
  { id: "active", label: "进行中", icon: ArrowDownToLine, empty: "没有正在下载的任务" },
  { id: "queued", label: "排队中", icon: Clock, empty: "队列为空" },
  { id: "history", label: "历史记录", icon: History, empty: "还没有下载记录" },
] as const;

function splitTasks(tasks: Record<string, DownloadTask>) {
  const byTab: Record<Tab, DownloadTask[]> = { active: [], queued: [], history: [] };
  const list = Object.values(tasks).sort((a, b) => b.createdAt - a.createdAt);

  for (const task of list) {
    if (task.status === "queued") byTab.queued.push(task);
    else if (task.status === "downloading" || task.status === "merging") byTab.active.push(task);
    else byTab.history.push(task);
  }

  return byTab;
}

function groupTasks(list: DownloadTask[]) {
  const groups = new Map<string, DownloadTask[]>();
  for (const task of list) {
    const key = task.bvid || task.id;
    const group = groups.get(key);
    if (group) group.push(task);
    else groups.set(key, [task]);
  }

  for (const group of groups.values()) {
    group.sort((a, b) => a.page - b.page || b.createdAt - a.createdAt);
  }
  return groups;
}

export function DownloadsPage() {
  const tasks = useDownloadStore((state) => state.tasks);
  const clearFinished = useDownloadStore((state) => state.clearFinished);
  const [selectedTab, setSelectedTab] = useState<Tab>();
  const [detailView, setDetailView] = useState<DetailView>(readDetailView);

  const byTab = useMemo(() => splitTasks(tasks), [tasks]);
  const { active, queued, history } = byTab;
  const running = active.length + queued.length;
  const { cancel } = useTaskActions([...active, ...queued]);
  const totalSpeed = active.reduce((sum, task) => sum + (task.speed || 0), 0);

  const tab = selectedTab ?? (active.length ? "active" : queued.length ? "queued" : "history");
  const items = byTab[tab];
  const groups = useMemo(() => groupTasks(items), [items]);

  function updateDetailView(next: DetailView) {
    setDetailView(next);
    writeDetailView(next);
  }

  return (
    <PageShell>
      <Tabs
        value={tab}
        onValueChange={setSelectedTab}
        className="gap-0 rounded-2xl border border-border/80 bg-card"
      >
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border px-3 py-2 sm:px-4">
          <TabsList activateOnFocus aria-label="任务状态" className="min-w-0 group-data-horizontal/tabs:h-10">
            {views.map(({ id, label, icon: Icon }) => (
              <TabsTrigger
                key={id}
                value={id}
                className="gap-1.5 px-2 text-[13px] sm:gap-2 sm:px-3"
              >
                <Icon aria-hidden="true" className="hidden size-3.5 sm:block" />
                {label}
                <span className="rounded bg-muted px-1.5 text-[11px] leading-5 text-muted-foreground tabular-nums">
                  {byTab[id].length}
                </span>
              </TabsTrigger>
            ))}
          </TabsList>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {totalSpeed > 0 ? (
              <span className="flex items-center gap-1.5 px-2 text-xs font-medium text-muted-foreground tabular-nums">
                <Gauge aria-hidden="true" className="size-4 text-primary" />
                <span className="sr-only">总下载速度</span>
                {formatSpeed(totalSpeed)}
              </span>
            ) : null}
            {tab === "history" ? (
              history.length > 0 ? (
                <Button variant="ghost" size="sm" onClick={clearFinished}>
                  <Trash2 /> 清空记录
                </Button>
              ) : null
            ) : running > 0 ? (
              <Button variant="ghost" size="sm" onClick={() => void cancel()}>
                <X /> 全部取消
              </Button>
            ) : null}
            {items.length > 0 ? (
              <Button variant="outline" size="sm" nativeButton={false} render={<Link to="/" />}>
                <Plus /> 添加下载
              </Button>
            ) : null}
          </div>
        </div>

        {views.map(({ id, icon: Icon, empty }) => (
          <TabsContent key={id} value={id} className="overflow-clip rounded-b-2xl focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
            {id !== tab ? null : items.length > 0 ? (
              <ul className="divide-y divide-border/70" aria-label="视频任务列表">
                {Array.from(groups, ([key, group]) => (
                  <li key={key}>
                    <TaskGroup tasks={group} detailView={detailView} onDetailViewChange={updateDetailView} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                className="min-h-72 border-0"
                icon={<Icon aria-hidden="true" className="size-5" />}
                title={empty}
                action={id !== "queued" ? (
                  <Button size="sm" nativeButton={false} render={<Link to="/" />}>
                    <Plus /> 解析视频
                  </Button>
                ) : null}
              />
            )}
          </TabsContent>
        ))}
      </Tabs>
    </PageShell>
  );
}
