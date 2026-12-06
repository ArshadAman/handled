import type { Transition, Variants } from "framer-motion";

/**
 * Centralized motion tokens for Handled by Cenvora.
 * Durations in seconds for Framer Motion, plus millisecond constants for CSS/JS timers.
 */
export const MOTION_DURATION_MS = {
  instant: 80,
  fast: 120,
  normal: 150,
  moderate: 250,
} as const;

export const MOTION_DURATION = {
  instant: MOTION_DURATION_MS.instant / 1000,
  fast: MOTION_DURATION_MS.fast / 1000,
  normal: MOTION_DURATION_MS.normal / 1000,
  moderate: MOTION_DURATION_MS.moderate / 1000,
} as const;

export const MOTION_EASING = {
  standard: [0.2, 0, 0, 1] as const,
  enter: [0, 0, 0.2, 1] as const,
  exit: [0.4, 0, 1, 1] as const,
} as const;

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function getMotionTransition(
  speed: keyof typeof MOTION_DURATION = "normal",
  curve: keyof typeof MOTION_EASING = "standard"
): Transition {
  if (prefersReducedMotion()) {
    return { duration: 0.001 };
  }
  return {
    duration: MOTION_DURATION[speed],
    ease: MOTION_EASING[curve],
  };
}

export const fadeSlideVariants: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: MOTION_DURATION.normal,
      ease: MOTION_EASING.enter,
    },
  },
  exit: {
    opacity: 0,
    y: -4,
    transition: {
      duration: MOTION_DURATION.fast,
      ease: MOTION_EASING.exit,
    },
  },
};

export const modalScaleVariants: Variants = {
  hidden: { opacity: 0, scale: 0.97 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: {
      duration: MOTION_DURATION.fast,
      ease: MOTION_EASING.enter,
    },
  },
  exit: {
    opacity: 0,
    scale: 0.97,
    transition: {
      duration: MOTION_DURATION.instant,
      ease: MOTION_EASING.exit,
    },
  },
};
