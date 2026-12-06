import * as React from "react";

export interface BrandLogoProps {
  variant?: "full" | "mark" | "compact";
  className?: string;
}

function BrandMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Architectural C-bracket (Cenvora frame) */}
      <path
        d="M6 2H24L18 8H8V24H18L24 30H6L2 26V6L6 2Z"
        fill="var(--brand-primary)"
      />
      {/* Precision crossbar & delivery pillar (Handled H-fold) */}
      <path
        d="M24 8L30 2V30L24 24V20H12V12H24V8Z"
        fill="var(--brand-hover)"
      />
    </svg>
  );
}

export function BrandLogo({
  variant = "full",
  className = "",
}: BrandLogoProps) {
  if (variant === "mark") {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center ${className}`.trim()}
        aria-label="Handled by Cenvora"
      >
        <BrandMark className="h-8 w-8" />
      </span>
    );
  }

  if (variant === "compact") {
    return (
      <span
        className={`inline-flex shrink-0 items-center gap-2.5 ${className}`.trim()}
      >
        <BrandMark className="h-7 w-7 shrink-0" />
        <span className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
          <span className="text-[15px] font-bold leading-none tracking-[-0.03em] text-ink">
            Handled
          </span>
          <span className="text-xs font-medium leading-none text-muted">
            by Cenvora
          </span>
        </span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-2.5 ${className}`.trim()}
    >
      <BrandMark className="h-8 w-8 shrink-0" />
      <span className="flex flex-col whitespace-nowrap">
        <span className="text-[15px] font-bold leading-tight tracking-[-0.03em] text-ink">
          Handled
        </span>
        <span className="text-[11px] font-medium leading-tight tracking-[0.01em] text-muted">
          by Cenvora
        </span>
      </span>
    </span>
  );
}

export default BrandLogo;
