"use client";

import React from "react";
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  Sparkles,
  CircleDot,
} from "lucide-react";
import {
  TONE_BADGE_CLASSES,
  getStatusTone,
  formatEnumLabel,
  type SemanticTone,
} from "./agency-utils";

export interface StatusBadgeProps {
  status: string;
  label?: string;
  toneOverride?: SemanticTone;
  className?: string;
}

function getToneIcon(status: string, tone: SemanticTone) {
  if (tone === "emerald") return CheckCircle2;
  if (tone === "rose") return XCircle;
  if (tone === "amber") {
    if (
      status === "CHANGES_REQUESTED" ||
      status === "ADDITIONAL_WORK" ||
      status === "AT_RISK"
    ) {
      return AlertTriangle;
    }
    return Clock;
  }
  if (tone === "brand") return Sparkles;
  return CircleDot;
}

/**
 * Semantic status pill that always pairs an icon with a human-readable label
 * so status is never conveyed by color alone.
 */
export function StatusBadge({
  status,
  label,
  toneOverride,
  className = "",
}: StatusBadgeProps) {
  const tone = toneOverride ?? getStatusTone(status);
  const Icon = getToneIcon(status, tone);
  const displayLabel = label ?? formatEnumLabel(status);

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${TONE_BADGE_CLASSES[tone]} ${className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden={true} />
      <span>{displayLabel}</span>
    </span>
  );
}
