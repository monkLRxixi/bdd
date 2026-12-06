import type { ReactNode } from "react";
import { MotionConfig } from "motion/react";

import { useUiStore } from "@/stores/ui";

/**
 * Single source of truth for JS-driven animation.
 *
 * When the user turns animations off, `reducedMotion="always"` makes every
 * `motion.*` component skip transforms and layout animation, while the CSS
 * switch in `index.css` collapses transitions and keyframes. Together they
 * give an instant, non-animated UI without touching individual components.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  const motion = useUiStore((state) => state.motion);

  return (
    <MotionConfig reducedMotion={motion ? "never" : "always"}>
      {children}
    </MotionConfig>
  );
}
