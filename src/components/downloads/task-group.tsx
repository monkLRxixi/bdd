import { useId, useState } from "react";
import { ChevronDown, LayoutGrid, LayoutList, Rows3 } from "lucide-react";

import { GroupSummary, TaskRow } from "@/components/downloads/task-card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { DownloadTask } from "@/stores/downloads";

export type DetailView = "full" | "compact" | "grid";

const DETAIL_VIEW_KEY = "bilidown-subp-view";
const detailViews = [
  { value: "full", label: "完整", icon: LayoutList },
  { value: "compact", label: "简洁", icon: Rows3 },
  { value: "grid", label: "栅格", icon: LayoutGrid },
] as const;

export function readDetailView(): DetailView {
  try {
    const stored = localStorage.getItem(DETAIL_VIEW_KEY);
    return stored === "compact" || stored === "grid" ? stored : "full";
  } catch {
    return "full";
  }
}

export function writeDetailView(view: DetailView) {
  try {
    localStorage.setItem(DETAIL_VIEW_KEY, view);
  } catch {
    /* storage unavailable */
  }
}

export function TaskGroup({ tasks, detailView, onDetailViewChange }: {
  tasks: DownloadTask[];
  detailView: DetailView;
  onDetailViewChange: (view: DetailView) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const detailsId = useId();

  if (tasks.length === 1) return <TaskRow task={tasks[0]} />;

  const label = tasks.every((task) => task.isMulti)
    ? `${tasks.length} 个分 P`
    : `${tasks.length} 个任务`;

  return (
    <div>
      <GroupSummary
        tasks={tasks}
        details={
          <Button
            variant="outline"
            size="xs"
            aria-expanded={expanded}
            aria-controls={detailsId}
            onClick={() => setExpanded(!expanded)}
          >
            {label}
            <ChevronDown aria-hidden="true" className={cn("transition-transform", expanded && "rotate-180")} />
          </Button>
        }
      />
      <div id={detailsId} hidden={!expanded} className="border-t border-border/70 bg-muted/30 px-3 pt-2 pb-3 sm:px-5">
        {expanded ? (
          <>
            <div role="group" aria-label="任务明细展示方式" className="mb-2 flex flex-wrap justify-end gap-1">
              {detailViews.map(({ value, label, icon: Icon }) => (
                <Button
                  key={value}
                  variant={detailView === value ? "secondary" : "ghost"}
                  size="xs"
                  aria-pressed={detailView === value}
                  onClick={() => onDetailViewChange(value)}
                >
                  <Icon aria-hidden="true" /> {label}
                </Button>
              ))}
            </div>
            <ul
              aria-label="组内任务"
              className={cn(
                detailView === "grid"
                  ? "grid gap-2 md:grid-cols-2"
                  : "divide-y divide-border/70 rounded-lg border border-border/80 bg-card",
              )}
            >
              {tasks.map((task) => (
                <li key={task.id} className={detailView === "grid" ? "min-w-0 rounded-lg border border-border/80 bg-card" : undefined}>
                  <TaskRow task={task} nested compact={detailView !== "full"} />
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </div>
    </div>
  );
}
