"use client";

import React from "react";

export interface WorkspaceTabItem {
  id: string;
  label: string;
  count?: number;
}

export interface ClientWorkspaceTabsProps {
  tabs: WorkspaceTabItem[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
  children: React.ReactNode;
}

export function ClientWorkspaceTabs({
  tabs,
  activeTab,
  onTabChange,
  children,
}: ClientWorkspaceTabsProps) {
  function handleKeyDown(e: React.KeyboardEvent, index: number) {
    if (tabs.length === 0) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      onTabChange(tabs[(index + 1) % tabs.length].id);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      onTabChange(tabs[(index - 1 + tabs.length) % tabs.length].id);
    }
  }

  return (
    <div className="space-y-5">
      <div
        role="tablist"
        aria-label="Client workspace sections"
        className="flex items-center gap-1.5 overflow-x-auto border-b border-subtle pb-1"
      >
        {tabs.map((tab, index) => {
          const selected = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`tabpanel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onTabChange(tab.id)}
              onKeyDown={(e) => handleKeyDown(e, index)}
              className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
                selected
                  ? "bg-brand-subtle text-brand-primary border border-brand-border"
                  : "text-muted hover:bg-subtle hover:text-ink border border-transparent"
              }`}
            >
              <span>{tab.label}</span>
              {typeof tab.count === "number" ? (
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-mono ${
                    selected
                      ? "bg-surface text-brand-primary"
                      : "bg-subtle text-muted"
                  }`}
                >
                  {tab.count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={`tabpanel-${activeTab}`}
        aria-labelledby={`tab-${activeTab}`}
        className="min-w-0"
      >
        {children}
      </div>
    </div>
  );
}
