"use client";

import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { MOTION_DURATION, MOTION_EASING } from "@/lib/motion";

interface MotionPressProps {
  children: React.ReactNode;
  className?: string;
  disabled?: boolean;
}

/**
 * Subtle tactile press feedback using scale transform only.
 * Honors prefers-reduced-motion and disables animation when disabled.
 */
export function MotionPress({
  children,
  className,
  disabled = false,
}: MotionPressProps) {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion || disabled) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      whileTap={{ scale: 0.98 }}
      transition={{
        duration: MOTION_DURATION.instant,
        ease: MOTION_EASING.standard,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
