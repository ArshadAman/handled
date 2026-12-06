"use client";

import React from "react";
import { Loader2 } from "lucide-react";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger";

export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  loadingText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-brand-primary text-on-brand hover:bg-brand-hover border border-transparent shadow-xs",
  secondary:
    "bg-subtle text-ink hover:bg-border-subtle border border-subtle",
  outline:
    "bg-surface text-ink hover:bg-subtle border border-strong shadow-xs",
  ghost:
    "bg-transparent text-muted hover:text-ink hover:bg-subtle border border-transparent",
  danger:
    "bg-rose-solid text-on-brand hover:opacity-90 border border-transparent shadow-xs",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "min-h-[44px] px-3.5 py-2 text-sm gap-1.5",
  md: "min-h-[44px] px-4 py-2.5 text-sm gap-2",
  lg: "min-h-[48px] px-6 py-3 text-base gap-2.5",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className = "",
      variant = "primary",
      size = "md",
      isLoading = false,
      loadingText,
      leftIcon,
      rightIcon,
      disabled,
      type = "button",
      children,
      ...props
    },
    ref
  ) => {
    const isDisabled = disabled || isLoading;

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={isLoading || undefined}
        className={[
          "inline-flex items-center justify-center rounded-lg font-medium transition-colors duration-100 motion-reduce:transition-none",
          "focus-visible:outline-none focus-visible:shadow-focus focus-visible:ring-2 focus-visible:ring-brand-primary/30",
          "disabled:cursor-not-allowed disabled:opacity-50",
          "active:scale-[0.98] motion-reduce:active:scale-100",
          variantClasses[variant],
          sizeClasses[size],
          className,
        ]
          .filter(Boolean)
          .join(" ")}
        {...props}
      >
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
            <span>{loadingText ?? children}</span>
          </>
        ) : (
          <>
            {leftIcon ? (
              <span className="inline-flex shrink-0" aria-hidden="true">
                {leftIcon}
              </span>
            ) : null}
            <span>{children}</span>
            {rightIcon ? (
              <span className="inline-flex shrink-0" aria-hidden="true">
                {rightIcon}
              </span>
            ) : null}
          </>
        )}
      </button>
    );
  }
);

Button.displayName = "Button";
