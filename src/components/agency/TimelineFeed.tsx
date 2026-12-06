"use client";

import React from "react";
import { Activity, Eye, Lock } from "lucide-react";
import { formatDateTime, formatEnumLabel } from "./agency-utils";

export interface TimelineEventItem {
  id: string;
  entityType: string;
  entityId: string;
  eventType: string;
  isClientVisible: boolean;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
  actor?: {
    id: string;
    name?: string | null;
    email?: string | null;
  } | null;
  project?: {
    id: string;
    name: string;
  } | null;
}

export interface TimelineFeedProps {
  events: TimelineEventItem[];
  emptyMessage?: string;
}

function summarizeMetadata(metadata: Record<string, unknown> | null | undefined): string | null {
  if (!metadata) return null;
  const candidateKeys = ["summary", "title", "name", "status", "classification", "invoiceNumber"];
  const parts: string[] = [];
  for (const key of candidateKeys) {
    const val = metadata[key];
    if (typeof val === "string" && val.trim()) {
      parts.push(val.trim());
    }
  }
  return parts.length > 0 ? parts.join(" · ") : null;
}

export function TimelineFeed({
  events,
  emptyMessage = "No activity recorded yet.",
}: TimelineFeedProps) {
  if (events.length === 0) {
    return (
      <div className="rounded-xl border border-subtle bg-surface p-6 text-center">
        <Activity className="mx-auto h-6 w-6 text-ink-subtle" aria-hidden={true} />
        <p className="mt-2 text-sm text-muted">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <ol className="relative space-y-4 border-l border-subtle pl-5 ml-2">
      {events.map((event) => {
        const actorName = event.actor?.name || event.actor?.email || "System";
        const metaSummary = summarizeMetadata(event.metadata);
        return (
          <li key={event.id} className="relative">
            <span
              className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-brand-primary"
              aria-hidden={true}
            />
            <div className="rounded-lg border border-subtle bg-surface p-3.5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-ink">
                    {formatEnumLabel(event.eventType)}
                  </span>
                  <span className="rounded-full border border-subtle bg-subtle px-2 py-0.5 text-[11px] font-medium text-muted">
                    {event.entityType}
                  </span>
                  {event.isClientVisible ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-border bg-emerald-bg px-2 py-0.5 text-[11px] font-medium text-emerald-text">
                      <Eye className="h-3 w-3" aria-hidden={true} />
                      Client Visible
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-subtle bg-subtle px-2 py-0.5 text-[11px] font-medium text-muted">
                      <Lock className="h-3 w-3" aria-hidden={true} />
                      Internal
                    </span>
                  )}
                </div>
                <time
                  dateTime={event.createdAt}
                  className="text-xs font-mono text-muted"
                >
                  {formatDateTime(event.createdAt)}
                </time>
              </div>

              {metaSummary ? (
                <p className="mt-1.5 text-sm text-ink break-words">{metaSummary}</p>
              ) : null}

              <p className="mt-1 text-xs text-muted">
                Recorded by <span className="font-medium text-ink">{actorName}</span>
                {event.project ? ` · ${event.project.name}` : ""}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
