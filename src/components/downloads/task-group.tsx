import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, LayoutGrid, LayoutList, Rows3 } from "lucide-react";

import { CompactRow, TaskRow } from "@/components/downloads/task-card";
import { collapse } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { DownloadTask } from "@/stores/downloads";

/** How the expanded sub-list (分 P) is rendered. */
export type DetailView = "full" | "compact" | "grid";

const DETAIL_VIEW_KEY = "bilidown-subp-view";

const detailViews: {
  value: DetailView;
  label: string;
  icon: React.ReactNode;
}[] = [
  { value: "full", label: "完整", icon: <LayoutList className="size-3" /> },
  { value: "compact", label: "简洁", icon: <Rows3 className="size-3" /> },
  { value: "grid", label: "栅格", icon: <LayoutGrid className="size-3" /> },
];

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

/** Groups tasks of the same video into one card with an expandable detail list. */
export function TaskGroup({
  tasks,
  detailView,
  onDetailViewChange,
}: {
  tasks: DownloadTask[];
  detailView: DetailView;
  onDetailViewChange: (view: DetailView) => void;
}) {
  const [expanded, setExpanded] = useState(false);

  if (tasks.length === 1) return <TaskRow task={tasks[0]} />;

  const [front, ...rest] = tasks;
  const label = tasks.every((task) => task.isMulti)
    ? `${tasks.length} 个分 P`
    : `${tasks.length} 个任务`;

  const toggle = () => setExpanded((value) => !value);

  const detail =
    detailView === "full" ? (
      <div className="space-y-2">
        {rest.map((task) => (
          <TaskRow key={task.id} task={task} nested />
        ))}
      </div>
    ) : detailView === "compact" ? (
      <div className="space-y-1.5">
        {rest.map((task) => (
          <CompactRow key={task.id} task={task} />
        ))}
      </div>
    ) : (
      <div className="grid grid-cols-2 gap-1.5 lg:grid-cols-3">
        {rest.map((task) => (
          <CompactRow key={task.id} task={task} />
        ))}
      </div>
    );

  return (
    <div className="overflow-hidden rounded-2xl border border-border/70 bg-card transition-colors hover:border-border">
      <TaskRow
        task={front}
        tasks={tasks}
        flat
        onClick={toggle}
        extra={
          <button
            type="button"
            aria-expanded={expanded}
            title={expanded ? "收起分 P 列表" : "展开分 P 列表"}
            onClick={(event) => {
              event.stopPropagation();
              toggle();
            }}
            className="inline-flex h-5 items-center gap-1 rounded-full bg-secondary px-2 text-[10.5px] font-medium text-secondary-foreground transition-colors hover:bg-secondary/80"
          >
            {label}
            <ChevronDown
              className={cn(
                "size-3 transition-transform duration-200",
                expanded && "rotate-180",
              )}
            />
          </button>
        }
      />

      <AnimatePresence initial={false}>
        {expanded ? (
          <motion.div
            key="detail"
            variants={collapse}
            initial="initial"
            animate="animate"
            exit="exit"
            className="overflow-hidden border-t border-border/60 bg-muted/30"
          >
            <div className="px-3 pt-2.5 pb-3">
              <div className="mb-2 flex items-center justify-between gap-3 px-0.5">
                <span className="text-[11px] text-muted-foreground">
                  共 {tasks.length} 个任务
                </span>
                <div
                  role="group"
                  aria-label="分 P 展示方式"
                  className="flex items-center gap-0.5"
                >
                  {detailViews.map((option) => {
                    const selected = detailView === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        title={`${option.label}展示`}
                        aria-pressed={selected}
                        onClick={(event) => {
                          event.stopPropagation();
                          onDetailViewChange(option.value);
                        }}
                        className={cn(
                          "inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-[10.5px] font-medium transition-colors",
                          selected
                            ? "bg-card text-foreground shadow-sm ring-1 ring-border"
                            : "text-muted-foreground hover:bg-card/60 hover:text-foreground",
                        )}
                      >
                        {option.icon}
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {detail}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
