import React from "react";

export type ProgressVariant = "brand" | "emerald" | "amber" | "rose";

export interface ProgressBarProps {
  value: number;
  max?: number;
  label?: string;
  showPercentage?: boolean;
  variant?: ProgressVariant;
  className?: string;
}

const fillClasses: Record<ProgressVariant, string> = {
  brand: "bg-brand-primary",
  emerald: "bg-emerald-solid",
  amber: "bg-amber-solid",
  rose: "bg-rose-solid",
};

export function ProgressBar({
  value,
  max = 100,
  label,
  showPercentage = true,
  variant = "brand",
  className = "",
}: ProgressBarProps) {
  const safeMax = max > 0 ? max : 100;
  const percentage = Math.min(100, Math.max(0, Math.round((value / safeMax) * 100)));

  return (
    <div className={["flex flex-col gap-1.5", className].filter(Boolean).join(" ")}>
      {label || showPercentage ? (
        <div className="flex items-center justify-between gap-2 text-xs">
          {label ? <span className="font-medium text-ink">{label}</span> : <span />}
          {showPercentage ? (
            <span className="font-mono text-muted">{percentage}%</span>
          ) : null}
        </div>
      ) : null}
      <div
        role="progressbar"
        aria-valuenow={percentage}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label ?? "Progress"}
        className="h-2 w-full overflow-hidden rounded-full bg-subtle"
      >
        <div
          className={`h-full rounded-full transition-all duration-300 motion-reduce:transition-none ${fillClasses[variant]}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
