import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { Check, ListChecks, Search, X } from "lucide-react";

import { riseItem, springSnappy } from "@/lib/motion";
import { formatDuration } from "@/lib/format";
import type { PageInfo } from "@/lib/types";
import { cn } from "@/lib/utils";

interface PartsCardProps {
  pages: PageInfo[];
  selected: Set<number>;
  onToggle: (index: number, shift: boolean) => void;
  onSelectAll: () => void;
  onInvert: () => void;
  onClear: () => void;
}

/** Multi-part picker with filtering, select-all and shift-click ranges. */
export function PartsCard({
  pages,
  selected,
  onToggle,
  onSelectAll,
  onInvert,
  onClear,
}: PartsCardProps) {
  const [keyword, setKeyword] = useState("");
  const showFilter = pages.length > 6;

  const visible = useMemo(() => {
    const query = keyword.trim().toLowerCase();
    const indexed = pages.map((page, index) => ({ page, index }));
    if (!query) return indexed;
    return indexed.filter(
      ({ page }) =>
        page.part.toLowerCase().includes(query) ||
        `p${page.page}`.includes(query) ||
        String(page.page) === query,
    );
  }, [pages, keyword]);

  const selectedDuration = useMemo(
    () =>
      pages.reduce(
        (total, page, index) =>
          selected.has(index) ? total + page.duration : total,
        0,
      ),
    [pages, selected],
  );

  const allSelected = selected.size === pages.length;

  return (
    <motion.section
      variants={riseItem}
      className="surface-card overflow-hidden p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ListChecks className="size-4 text-muted-foreground" />
          <h3 className="text-[14px] font-semibold">分 P 列表</h3>
          <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground tabular-nums">
            已选 {selected.size} / {pages.length}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onSelectAll}
            className="rounded-lg px-2 py-1 text-[12px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            {allSelected ? "取消全选" : "全选"}
          </button>
          <button
            type="button"
            onClick={onInvert}
            className="rounded-lg px-2 py-1 text-[12px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            反选
          </button>
          <button
            type="button"
            onClick={onClear}
            disabled={selected.size === 0}
            className="rounded-lg px-2 py-1 text-[12px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
          >
            清空
          </button>
        </div>
      </div>

      {showFilter ? (
        <div className="mt-3 flex h-8 items-center gap-2 rounded-lg border border-border/70 bg-background/60 px-2.5 transition-colors focus-within:border-primary/50">
          <Search className="size-3.5 shrink-0 text-muted-foreground" />
          <input
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            placeholder={`筛选分 P（共 ${pages.length} 个）`}
            className="min-w-0 flex-1 bg-transparent text-[12.5px] outline-none placeholder:text-muted-foreground/70"
          />
          {keyword ? (
            <button
              type="button"
              aria-label="清除筛选"
              onClick={() => setKeyword("")}
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="mt-3 max-h-[340px] space-y-0.5 overflow-y-auto pr-1">
        {visible.length === 0 ? (
          <p className="py-8 text-center text-[12.5px] text-muted-foreground">
            没有匹配的分 P
          </p>
        ) : (
          visible.map(({ page, index }) => {
            const checked = selected.has(index);
            return (
              <div
                key={page.cid}
                role="checkbox"
                aria-checked={checked}
                tabIndex={0}
                onClick={(event) => onToggle(index, event.shiftKey)}
                onKeyDown={(event) => {
                  if (event.key === " " || event.key === "Enter") {
                    event.preventDefault();
                    onToggle(index, event.shiftKey);
                  }
                }}
                className={cn(
                  "flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 transition-colors",
                  "focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none",
                  checked
                    ? "bg-accent/70 text-accent-foreground"
                    : "hover:bg-muted/60",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "grid size-4 shrink-0 place-items-center rounded-[5px] border transition-colors",
                    checked
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-input bg-background",
                  )}
                >
                  {checked ? (
                    <motion.span
                      initial={{ scale: 0.4, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={springSnappy}
                    >
                      <Check className="size-3" strokeWidth={3} />
                    </motion.span>
                  ) : null}
                </span>
                <span className="w-9 shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">
                  P{page.page}
                </span>
                <span className="min-w-0 flex-1 truncate text-[13px]">
                  {page.part || "未命名分 P"}
                </span>
                <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                  {formatDuration(page.duration)}
                </span>
              </div>
            );
          })
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3 text-[11px] text-muted-foreground">
        <span>
          已选时长 <span className="tabular-nums">{formatDuration(selectedDuration)}</span>
        </span>
        <span>按 A 全选 · Shift 点击连选</span>
      </div>
    </motion.section>
  );
}
