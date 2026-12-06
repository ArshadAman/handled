"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Circle, ArrowRight, ChevronDown, ChevronUp } from "lucide-react";

export interface SetupChecklistStep {
  id: string;
  label: string;
  description: string;
  completed: boolean;
  href: string;
  ctaLabel: string;
}

export interface SetupChecklistProps {
  steps: SetupChecklistStep[];
  title?: string;
}

export function SetupChecklist({
  steps,
  title = "Agency Setup Checklist",
}: SetupChecklistProps) {
  const completedCount = steps.filter((s) => s.completed).length;
  const totalCount = steps.length;
  const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const allComplete = totalCount > 0 && completedCount === totalCount;
  const [expanded, setExpanded] = useState(!allComplete);

  if (totalCount === 0) return null;

  return (
    <section
      aria-labelledby="setup-checklist-heading"
      className="rounded-xl border border-subtle bg-surface p-5 shadow-xs"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="setup-checklist-heading" className="text-base font-semibold text-ink">
            {title}
          </h2>
          <p className="text-sm text-muted">
            {completedCount} of {totalCount} workspace essentials ready
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
              allComplete
                ? "border-emerald-border bg-emerald-bg text-emerald-text"
                : "border-brand-border bg-brand-subtle text-brand-primary"
            }`}
          >
            {allComplete ? (
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden={true} />
            ) : null}
            <span>{percent}% complete</span>
          </span>
          {allComplete ? (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              aria-expanded={expanded}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-subtle bg-surface px-3 py-2 text-xs font-medium text-muted hover:bg-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              <span>{expanded ? "Hide" : "Show"}</span>
              {expanded ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden={true} />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden={true} />
              )}
            </button>
          ) : null}
        </div>
      </div>

      {expanded ? (
        <>
          <div
            role="progressbar"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Agency setup completion"
            className="mt-4 h-2 w-full overflow-hidden rounded-full bg-subtle"
          >
            <div
              className="h-full rounded-full bg-brand-primary transition-all duration-300"
              style={{ width: `${percent}%` }}
            />
          </div>

          <ul className="mt-4 divide-y divide-subtle">
            {steps.map((step) => (
              <li
                key={step.id}
                className="flex flex-col gap-2 py-3 first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3 min-w-0">
                  {step.completed ? (
                    <CheckCircle2
                      className="mt-0.5 h-5 w-5 shrink-0 text-emerald-solid"
                      aria-hidden={true}
                    />
                  ) : (
                    <Circle
                      className="mt-0.5 h-5 w-5 shrink-0 text-ink-subtle"
                      aria-hidden={true}
                    />
                  )}
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-medium ${
                        step.completed ? "text-muted line-through" : "text-ink"
                      }`}
                    >
                      {step.label}
                    </p>
                    <p className="text-xs text-muted">{step.description}</p>
                  </div>
                </div>

                {!step.completed ? (
                  <Link
                    href={step.href}
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 self-start rounded-lg border border-subtle bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary sm:self-center"
                  >
                    <span>{step.ctaLabel}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden={true} />
                  </Link>
                ) : (
                  <span className="inline-flex items-center gap-1 self-start rounded-full border border-emerald-border bg-emerald-bg px-2.5 py-0.5 text-xs font-medium text-emerald-text sm:self-center">
                    <CheckCircle2 className="h-3 w-3" aria-hidden={true} />
                    <span>Done</span>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}
