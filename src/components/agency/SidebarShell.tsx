"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Video,
  FileText,
  Settings,
  Menu,
  X,
  ExternalLink,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { CommandPalette } from "@/components/agency/CommandPalette";
import { NotificationPopover } from "@/components/agency/NotificationPopover";

export interface SidebarShellProps {
  agencyName?: string;
  userName?: string | null;
  userEmail?: string | null;
  unreadNotifications?: number;
  children: React.ReactNode;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  matchExact?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/app", icon: LayoutDashboard, matchExact: true },
  { label: "Clients", href: "/app/clients", icon: Users },
  { label: "Meetings", href: "/app/meetings", icon: Video },
  { label: "Invoices", href: "/app/invoices", icon: FileText },
  { label: "Settings", href: "/app/settings", icon: Settings },
];

export function SidebarShell({
  agencyName = "Handled by Cenvora",
  userName,
  userEmail,
  unreadNotifications = 0,
  children,
}: SidebarShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  const isActive = (item: NavItem) => {
    if (item.matchExact) {
      return pathname === item.href;
    }
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  const renderNavLinks = () => (
    <nav aria-label="Agency Workspace Navigation" className="flex-1 space-y-1 px-3 py-4">
      {NAV_ITEMS.map((item) => {
        const active = isActive(item);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-[44px] items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 ${
              active
                ? "bg-brand-subtle text-brand-primary border border-brand-border"
                : "text-muted hover:bg-subtle hover:text-ink border border-transparent"
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden={true} />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  const renderFooter = () => (
    <div className="border-t border-subtle p-3 space-y-2">
      <Link
        href="/app/clients"
        className="flex min-h-[44px] items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-muted hover:bg-subtle hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
      >
        <span className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-brand-primary" aria-hidden={true} />
          Client Portals &amp; Invites
        </span>
        <ExternalLink className="h-3.5 w-3.5" aria-hidden={true} />
      </Link>

      <div className="flex items-center justify-between gap-2 rounded-lg bg-subtle px-3 py-2.5">
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-ink">
            {userName || "Agency Member"}
          </p>
          {userEmail ? (
            <p className="truncate text-xs text-muted">{userEmail}</p>
          ) : null}
        </div>
        <Link
          href="/api/auth/signout"
          aria-label="Sign out"
          title="Sign out"
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-muted hover:bg-surface hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
        >
          <LogOut className="h-4 w-4" aria-hidden={true} />
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col lg:flex-row overflow-x-hidden">
      <a
        href="#agency-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-brand-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-on-brand focus:shadow-md"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-subtle lg:bg-surface">
        <div className="flex h-16 items-center justify-between gap-2 border-b border-subtle px-4">
          <Link
            href="/app"
            className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2.5 font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary rounded-md px-1"
          >
            <BrandLogo variant="mark" />
            <div className="min-w-0">
              <span className="block truncate text-sm font-semibold">{agencyName}</span>
              <span className="block text-[11px] font-medium text-muted">Agency Workspace</span>
            </div>
          </Link>
          <NotificationPopover initialUnreadCount={unreadNotifications} align="left" />
        </div>
        <div className="px-3 pt-3">
          <CommandPalette />
        </div>
        {renderNavLinks()}
        {renderFooter()}
      </aside>

      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-subtle bg-surface px-4 lg:hidden">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={mobileOpen}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-subtle bg-surface text-ink hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <Menu className="h-5 w-5" aria-hidden={true} />
          </button>
          <Link
            href="/app"
            className="inline-flex min-h-[44px] items-center rounded-md px-1 text-sm font-semibold text-ink truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            {agencyName}
          </Link>
        </div>

        <NotificationPopover initialUnreadCount={unreadNotifications} align="right" />
      </header>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
        >
          <div
            className="fixed inset-0 bg-ink/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden={true}
          />
          <div className="relative z-50 flex w-72 max-w-[85vw] flex-col bg-surface border-r border-subtle shadow-lg">
            <div className="flex h-16 items-center justify-between border-b border-subtle px-4">
              <span className="text-sm font-semibold text-ink truncate">{agencyName}</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-muted hover:bg-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                <X className="h-5 w-5" aria-hidden={true} />
              </button>
            </div>
            {renderNavLinks()}
            {renderFooter()}
          </div>
        </div>
      ) : null}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <main
          id="agency-main-content"
          className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-7xl w-full mx-auto"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
