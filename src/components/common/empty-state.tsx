import { motion } from "motion/react";

import { riseItem } from "@/lib/motion";
import { cn } from "@/lib/utils";

/** Friendly placeholder for empty lists and first-run states. */
export function EmptyState({
  icon,
  title,
  hint,
  action,
  className,
}: {
  icon: React.ReactNode;
  title: React.ReactNode;
  hint?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      variants={riseItem}
      initial="initial"
      animate="animate"
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/80 px-6 py-14 text-center",
        className,
      )}
    >
      <div className="grid size-12 place-items-center rounded-2xl bg-muted text-muted-foreground/70">
        {icon}
      </div>
      <p className="mt-4 text-[14px] font-medium">{title}</p>
      {hint ? (
        <p className="mt-1.5 max-w-[360px] text-[12px] leading-relaxed text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </motion.div>
  );
}
