import React from "react";

export type BadgeVariant =
  | "neutral"
  | "brand"
  | "emerald"
  | "amber"
  | "rose";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  dot?: boolean;
}

const variantClasses: Record<BadgeVariant, string> = {
  neutral: "bg-subtle text-muted border-subtle",
  brand: "bg-brand-subtle text-brand-primary border-brand-border",
  emerald: "bg-emerald-bg text-emerald-text border-emerald-border",
  amber: "bg-amber-bg text-amber-text border-amber-border",
  rose: "bg-rose-bg text-rose-text border-rose-border",
};

const dotClasses: Record<BadgeVariant, string> = {
  neutral: "bg-muted",
  brand: "bg-brand-primary",
  emerald: "bg-emerald-solid",
  amber: "bg-amber-solid",
  rose: "bg-rose-solid",
};

export function Badge({
  variant = "neutral",
  dot = false,
  className = "",
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={[
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        variantClasses[variant],
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      {dot ? (
        <span
          className={`h-1.5 w-1.5 rounded-full ${dotClasses[variant]}`}
          aria-hidden="true"
        />
      ) : null}
      {children}
    </span>
  );
}
