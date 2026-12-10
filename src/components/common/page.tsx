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
