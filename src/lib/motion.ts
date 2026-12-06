import type { Transition, Variants } from "motion/react";

/** Decelerating curve used for entrances. */
export const easeOut: [number, number, number, number] = [0.22, 1, 0.36, 1];
/** Snappier curve used for exits and small state changes. */
export const easeInOut: [number, number, number, number] = [0.65, 0, 0.35, 1];

/** Gentle spring for layout changes (tabs, indicators, expand/collapse). */
export const springSoft: Transition = {
  type: "spring",
  stiffness: 320,
  damping: 30,
  mass: 0.8,
};

/** Tight spring for micro-interactions (presses, hover lifts). */
export const springSnappy: Transition = {
  type: "spring",
  stiffness: 520,
  damping: 38,
  mass: 0.6,
};

/** Page-level transition: content rises in, fades out quickly. */
export const pageVariants: Variants = {
  initial: { opacity: 0, y: 10 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.3, ease: easeOut },
  },
  exit: {
    opacity: 0,
    y: -6,
    transition: { duration: 0.16, ease: easeInOut },
  },
};

/** Staggered container for lists and card grids. */
export const staggerContainer = (stagger = 0.045, delay = 0): Variants => ({
  initial: {},
  animate: {
    transition: { staggerChildren: stagger, delayChildren: delay },
  },
  exit: {},
});

/** Item paired with `staggerContainer`. */
export const riseItem: Variants = {
  initial: { opacity: 0, y: 12 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.32, ease: easeOut },
  },
  exit: {
    opacity: 0,
    scale: 0.97,
    transition: { duration: 0.16, ease: easeInOut },
  },
};

/** List row entering / leaving (task lists, history chips). */
export const listItem: Variants = {
  initial: { opacity: 0, y: 10, scale: 0.985 },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.28, ease: easeOut },
  },
  exit: {
    opacity: 0,
    scale: 0.97,
    transition: { duration: 0.18, ease: easeInOut },
  },
};

/** Expand / collapse a block without a hard height jump. */
export const collapse: Variants = {
  initial: { opacity: 0, height: 0 },
  animate: {
    opacity: 1,
    height: "auto",
    transition: { duration: 0.26, ease: easeOut },
  },
  exit: {
    opacity: 0,
    height: 0,
    transition: { duration: 0.18, ease: easeInOut },
  },
};

/** Fade only — for overlays and inline swaps. */
export const fade: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.2 } },
  exit: { opacity: 0, transition: { duration: 0.14 } },
};

/** Hover / press feedback for interactive cards. */
export const pressable = {
  whileHover: { y: -1 },
  whileTap: { scale: 0.985 },
  transition: springSnappy,
};
