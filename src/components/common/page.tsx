import { motion } from "motion/react";

import { pageVariants } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * Standard page frame: handles the route transition and the shared content
 * width so every page lines up when navigating.
 */
export function PageShell({
  children,
  className,
  width = "default",
}: {
  children: React.ReactNode;
  className?: string;
  width?: "default" | "narrow" | "wide";
}) {
  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className={cn(
        "mx-auto w-full px-6 py-7 sm:px-8 sm:py-8",
        width === "narrow" && "max-w-[780px]",
        width === "default" && "max-w-[1080px]",
        width === "wide" && "max-w-[1240px]",
        className,
      )}
    >
      {children}
    </motion.div>
  );
}

export function PageHeader({
  title,
  description,
  badge,
  actions,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-[22px] leading-tight font-semibold tracking-tight">
            {title}
          </h1>
          {badge}
        </div>
        {description ? (
          <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 items-center gap-2">{actions}</div>
      ) : null}
    </header>
  );
}

/** Small uppercase label that separates groups inside a page. */
export function SectionLabel({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <p
      className={cn(
        "text-[11px] font-medium tracking-[0.08em] text-muted-foreground/80 uppercase",
        className,
      )}
    >
      {children}
    </p>
  );
}
