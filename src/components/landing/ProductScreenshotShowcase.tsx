"use client";

import React, { useState } from "react";
import Image from "next/image";
import { LayoutDashboard, Users, Video } from "lucide-react";

const VIEWS = [
  {
    id: "dashboard",
    label: "Agency Dashboard",
    caption: "Live overview of active clients, projects, open scope requests, and INR receivables.",
    src: "/screenshots/dashboard.png",
    alt: "Handled by Cenvora Agency Dashboard showing active clients, projects, open requests, and INR receivables",
    icon: LayoutDashboard,
  },
  {
    id: "client",
    label: "Client 360° Workspace",
    caption: "Everything for one client—projects, portal invites, WhatsApp logs, voice recaps, and timeline.",
    src: "/screenshots/client-workspace.png",
    alt: "Handled by Cenvora Client 360 Workspace showing client contacts, portal invite, and workspace tabs",
    icon: Users,
  },
  {
    id: "meeting",
    label: "Agora Meetings + AI",
    caption: "Consent-gated recording with private Gemini AI summaries, decisions, and action items.",
    src: "/screenshots/meeting-room.png",
    alt: "Handled by Cenvora Agora Meeting Room with recording consent banner and AI summary review panel",
    icon: Video,
  },
] as const;

export function ProductScreenshotShowcase() {
  const [activeId, setActiveId] = useState<(typeof VIEWS)[number]["id"]>("dashboard");
  const active = VIEWS.find((v) => v.id === activeId) ?? VIEWS[0];

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label="Live product views"
        className="flex flex-wrap items-center justify-between gap-3"
      >
        <div className="inline-flex flex-wrap gap-1.5 rounded-xl border border-subtle bg-subtle/70 p-1">
          {VIEWS.map((view) => {
            const Icon = view.icon;
            const isActive = view.id === activeId;
            return (
              <button
                key={view.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveId(view.id)}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-3.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:shadow-focus sm:text-sm ${
                  isActive
                    ? "bg-surface text-ink shadow-xs"
                    : "text-muted hover:text-ink"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{view.label}</span>
              </button>
            );
          })}
        </div>
        <p className="text-xs text-muted">{active.caption}</p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-subtle bg-surface shadow-md">
        <div className="flex items-center gap-2 border-b border-subtle bg-subtle/50 px-4 py-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-border-strong" aria-hidden="true" />
          <span className="h-2.5 w-2.5 rounded-full bg-border-strong" aria-hidden="true" />
          <span className="h-2.5 w-2.5 rounded-full bg-border-strong" aria-hidden="true" />
          <span className="ml-2 font-mono text-[11px] text-muted">
            cenvora.co.in/app
          </span>
        </div>
        <div className="relative aspect-[16/10] w-full bg-canvas">
          <Image
            src={active.src}
            alt={active.alt}
            width={2880}
            height={1800}
            quality={100}
            unoptimized
            priority
            className="h-full w-full object-cover object-top"
          />
        </div>
      </div>
    </div>
  );
}
