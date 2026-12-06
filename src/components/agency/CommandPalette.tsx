"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  LayoutDashboard,
  Users,
  Video,
  FileText,
  Settings,
  ShieldCheck,
  Plus,
  FolderKanban,
  ArrowRight,
  X,
} from "lucide-react";
import { apiFetch } from "@/components/agency/agency-utils";

interface PaletteItem {
  id: string;
  label: string;
  hint?: string;
  group: "Navigate" | "Quick Actions" | "Clients" | "Projects" | "Meetings";
  href: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}

const STATIC_ITEMS: PaletteItem[] = [
  {
    id: "nav-dashboard",
    label: "Agency Overview & Exceptions",
    hint: "/app",
    group: "Navigate",
    href: "/app",
    icon: LayoutDashboard,
  },
  {
    id: "nav-clients",
    label: "Clients",
    hint: "/app/clients",
    group: "Navigate",
    href: "/app/clients",
    icon: Users,
  },
  {
    id: "nav-meetings",
    label: "Meetings",
    hint: "/app/meetings",
    group: "Navigate",
    href: "/app/meetings",
    icon: Video,
  },
  {
    id: "nav-invoices",
    label: "Invoices & Collections",
    hint: "/app/invoices",
    group: "Navigate",
    href: "/app/invoices",
    icon: FileText,
  },
  {
    id: "nav-settings",
    label: "Agency Settings & Team",
    hint: "/app/settings",
    group: "Navigate",
    href: "/app/settings",
    icon: Settings,
  },
  {
    id: "nav-portal",
    label: "Client Portal View",
    hint: "/portal",
    group: "Navigate",
    href: "/portal",
    icon: ShieldCheck,
  },
  {
    id: "act-new-client",
    label: "Create New Client",
    hint: "Clients",
    group: "Quick Actions",
    href: "/app/clients?new=1",
    icon: Plus,
  },
  {
    id: "act-new-invoice",
    label: "Create Draft Invoice",
    hint: "Invoices",
    group: "Quick Actions",
    href: "/app/invoices?new=1",
    icon: Plus,
  },
  {
    id: "act-new-meeting",
    label: "Schedule or Start Meeting",
    hint: "Meetings",
    group: "Quick Actions",
    href: "/app/meetings?new=1",
    icon: Plus,
  },
];

export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [dynamicItems, setDynamicItems] = useState<PaletteItem[]>([]);
  const [loadedOnce, setLoadedOnce] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setActiveIndex(0);
      return;
    }
    requestAnimationFrame(() => inputRef.current?.focus());

    if (loadedOnce) return;
    let active = true;
    Promise.allSettled([
      apiFetch<{ clients?: Array<{ id: string; companyName: string }> } | Array<{ id: string; companyName: string }>>("/api/clients"),
      apiFetch<{ projects?: Array<{ id: string; name: string }> } | Array<{ id: string; name: string }>>("/api/projects"),
      apiFetch<{ meetings?: Array<{ id: string; title: string }> } | Array<{ id: string; title: string }>>("/api/meetings"),
    ])
      .then(([cRes, pRes, mRes]) => {
        if (!active) return;
        const items: PaletteItem[] = [];
        if (cRes.status === "fulfilled") {
          const clients = Array.isArray(cRes.value) ? cRes.value : (cRes.value.clients ?? []);
          for (const c of clients.slice(0, 8)) {
            items.push({
              id: `client-${c.id}`,
              label: c.companyName,
              hint: "Client Workspace",
              group: "Clients",
              href: `/app/clients/${c.id}`,
              icon: Users,
            });
          }
        }
        if (pRes.status === "fulfilled") {
          const projects = Array.isArray(pRes.value) ? pRes.value : (pRes.value.projects ?? []);
          for (const p of projects.slice(0, 8)) {
            items.push({
              id: `project-${p.id}`,
              label: p.name,
              hint: "Project",
              group: "Projects",
              href: `/app/projects/${p.id}`,
              icon: FolderKanban,
            });
          }
        }
        if (mRes.status === "fulfilled") {
          const meetings = Array.isArray(mRes.value) ? mRes.value : (mRes.value.meetings ?? []);
          for (const m of meetings.slice(0, 6)) {
            items.push({
              id: `meeting-${m.id}`,
              label: m.title,
              hint: "Meeting Room",
              group: "Meetings",
              href: `/app/meetings/${m.id}`,
              icon: Video,
            });
          }
        }
        setDynamicItems(items);
        setLoadedOnce(true);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [open, loadedOnce]);

  const filtered = useMemo(() => {
    const all = [...STATIC_ITEMS, ...dynamicItems];
    const q = query.trim().toLowerCase();
    if (!q) return all.slice(0, 12);
    return all
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          (item.hint ?? "").toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [query, dynamicItems]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  function handleSelect(item: PaletteItem) {
    setOpen(false);
    router.push(item.href);
  }

  function handleInputKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0
      );
    } else if (e.key === "Enter" && filtered[activeIndex]) {
      e.preventDefault();
      handleSelect(filtered[activeIndex]);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open command palette (Cmd+K)"
        className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border border-subtle bg-canvas px-3 py-2 text-xs font-medium text-muted transition-colors duration-100 hover:border-strong hover:text-ink active:scale-[0.98] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
      >
        <span className="inline-flex items-center gap-2">
          <Search className="h-3.5 w-3.5 shrink-0" aria-hidden={true} />
          <span>Quick jump...</span>
        </span>
        <kbd className="rounded border border-subtle bg-surface px-1.5 py-0.5 font-mono text-[10px] text-muted">
          ⌘K
        </kbd>
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-ink/40 px-4 pt-[12vh] backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Command Palette"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-subtle bg-surface shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 border-b border-subtle px-4 py-3">
              <Search className="h-4 w-4 shrink-0 text-muted" aria-hidden={true} />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleInputKeyDown}
                placeholder="Jump to client, project, meeting, or action..."
                aria-label="Search workspace commands"
                className="w-full bg-transparent text-sm text-ink placeholder:text-muted/75 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close command palette"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-muted hover:bg-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                <X className="h-4 w-4" aria-hidden={true} />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <p className="px-3 py-8 text-center text-sm text-muted">
                  No matching workspace routes or records.
                </p>
              ) : (
                <ul role="listbox" aria-label="Command results" className="space-y-0.5">
                  {filtered.map((item, idx) => {
                    const Icon = item.icon;
                    const selected = idx === activeIndex;
                    return (
                      <li key={item.id} role="option" aria-selected={selected}>
                        <button
                          type="button"
                          onClick={() => handleSelect(item)}
                          onMouseEnter={() => setActiveIndex(idx)}
                          className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
                            selected
                              ? "bg-brand-subtle text-brand-primary"
                              : "text-ink hover:bg-subtle"
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <Icon className="h-4 w-4 shrink-0" aria-hidden={true} />
                            <span className="truncate font-medium">{item.label}</span>
                          </span>
                          <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted">
                            <span>{item.hint ?? item.group}</span>
                            <ArrowRight className="h-3 w-3" aria-hidden={true} />
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-subtle bg-subtle/50 px-4 py-2 text-[11px] text-muted">
              <span>↑↓ Navigate · ↵ Open · Esc Close</span>
              <span className="font-mono">Handled by Cenvora</span>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
