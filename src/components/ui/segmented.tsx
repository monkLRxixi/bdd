import { useId } from "react";
import { motion } from "motion/react";

import { springSoft } from "@/lib/motion";
import { cn } from "@/lib/utils";

export interface SegmentedOption<T extends string> {
  value: T;
  label: React.ReactNode;
  icon?: React.ReactNode;
  disabled?: boolean;
  /** Small counter / hint rendered after the label. */
  hint?: React.ReactNode;
}

interface SegmentedProps<T extends string> {
  value: T;
  onValueChange: (value: T) => void;
  options: SegmentedOption<T>[];
  size?: "sm" | "md" | "lg";
  className?: string;
  ariaLabel?: string;
}

/**
 * Segmented control with a sliding indicator.
 *
 * Used instead of radio groups and dropdowns for short, mutually exclusive
 * choices (download kind, theme mode, task tabs) — every option stays visible,
 * one click switches, and the pill glides to the new selection.
 */
export function Segmented<T extends string>({
  value,
  onValueChange,
  options,
  size = "md",
  className,
  ariaLabel,
}: SegmentedProps<T>) {
  const layoutId = useId();

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn(
        "relative inline-flex w-full items-center gap-1 rounded-xl bg-muted p-1",
        className,
      )}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={option.disabled}
            onClick={() => {
              if (!option.disabled && option.value !== value) {
                onValueChange(option.value);
              }
            }}
            className={cn(
              "relative z-10 flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg font-medium whitespace-nowrap transition-colors",
              "focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none",
              size === "sm" && "h-7 px-2 text-xs",
              size === "md" && "h-8 px-3 text-[13px]",
              size === "lg" && "h-9 px-3.5 text-sm",
              active
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground",
              option.disabled && "cursor-not-allowed opacity-40",
            )}
          >
            {active ? (
              <motion.span
                layoutId={layoutId}
                transition={springSoft}
                className="absolute inset-0 -z-10 rounded-lg bg-card shadow-sm ring-1 ring-border/70"
              />
            ) : null}
            {option.icon}
            <span className="truncate">{option.label}</span>
            {option.hint != null ? (
              <span
                className={cn(
                  "text-[11px] tabular-nums",
                  active ? "text-muted-foreground" : "text-muted-foreground/60",
                )}
              >
                {option.hint}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
