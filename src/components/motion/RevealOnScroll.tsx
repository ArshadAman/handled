"use client";

import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { MOTION_DURATION, MOTION_EASING } from "@/lib/motion";

interface RevealOnScrollProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  yOffset?: number;
}

/**
 * Purposeful scroll-reveal wrapper for landing page editorial sections.
 * Animates only opacity and transform (translateY) and honors prefers-reduced-motion.
 */
export function RevealOnScroll({
  children,
  className,
  delay = 0,
  yOffset = 14,
}: RevealOnScrollProps) {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: yOffset }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.18 }}
      transition={{
        duration: MOTION_DURATION.moderate,
        delay,
        ease: MOTION_EASING.enter,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
