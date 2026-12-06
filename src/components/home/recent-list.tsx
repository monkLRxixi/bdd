import { motion } from "motion/react";
import { ArrowRight, History } from "lucide-react";

import { riseItem } from "@/lib/motion";
import { formatAgo, formatDuration } from "@/lib/format";
import { useHistoryStore } from "@/stores/history";

/** Recently parsed videos — one click re-runs the parse. */
export function RecentList({ onPick }: { onPick: (bvid: string) => void }) {
  const items = useHistoryStore((state) => state.items);
  const clear = useHistoryStore((state) => state.clear);

  if (items.length === 0) return null;

  return (
    <motion.section
      variants={riseItem}
      initial="initial"
      animate="animate"
      className="mx-auto mt-7 w-full max-w-[680px]"
    >
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium tracking-[0.08em] text-muted-foreground/80 uppercase">
          <History className="size-3.5" />
          最近解析
        </span>
        <button
          type="button"
          onClick={clear}
          className="rounded-lg px-2 py-1 text-[11px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          清空
        </button>
      </div>

      <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
        {items.map((item) => (
          <button
            key={item.bvid}
            type="button"
            onClick={() => onPick(item.bvid)}
            className="group flex items-center gap-2.5 rounded-xl border border-border/70 bg-card/70 p-2 text-left transition-all hover:border-border hover:bg-card hover:shadow-sm"
          >
            <div className="relative h-11 w-20 shrink-0 overflow-hidden rounded-lg bg-muted">
              <img
                src={item.cover}
                alt={item.title}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              <span className="absolute right-1 bottom-1 rounded bg-black/70 px-1 text-[9px] text-white tabular-nums">
                {formatDuration(item.duration)}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12.5px] font-medium">{item.title}</p>
              <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                {item.ownerName} · {formatAgo(item.at)}
              </p>
            </div>
            <ArrowRight className="size-3.5 shrink-0 text-muted-foreground opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" />
          </button>
        ))}
      </div>
    </motion.section>
  );
}
