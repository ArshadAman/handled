"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, Loader2 } from "lucide-react";
import { apiFetch, formatDateTime } from "@/components/agency/agency-utils";

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  linkUrl?: string | null;
  isRead: boolean;
  createdAt: string;
}

interface NotificationsResponse {
  items?: NotificationItem[];
  notifications?: NotificationItem[];
  unreadCount?: number;
}

export interface NotificationPopoverProps {
  initialUnreadCount?: number;
  align?: "left" | "right";
}

export function NotificationPopover({
  initialUnreadCount = 0,
  align = "right",
}: NotificationPopoverProps) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(initialUnreadCount);
  const [loading, setLoading] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [markingId, setMarkingId] = useState<string | null>(null);

  useEffect(() => {
    setUnreadCount(initialUnreadCount);
  }, [initialUnreadCount]);

  const fetchNotifications = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const res = await apiFetch<NotificationsResponse>("/api/notifications");
      const list = Array.isArray(res?.items)
        ? res.items
        : Array.isArray(res?.notifications)
          ? res.notifications
          : [];
      setItems(list);
      if (typeof res?.unreadCount === "number") {
        setUnreadCount(res.unreadCount);
      } else {
        setUnreadCount(list.filter((n) => !n.isRead).length);
      }
    } catch {
      // Gracefully degrade if user lacks permission or endpoint is unavailable
    } finally {
      if (showSpinner) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications(false);
  }, [fetchNotifications]);

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [open]);

  function handleToggle() {
    const next = !open;
    setOpen(next);
    if (next) {
      fetchNotifications(items.length === 0);
    }
  }

  async function handleNotificationClick(item: NotificationItem) {
    if (!item.isRead) {
      setMarkingId(item.id);
      try {
        await apiFetch(`/api/notifications/${item.id}/read`, {
          method: "PATCH",
        });
        setItems((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      } catch {
        // Still allow navigation even if marking read fails
      } finally {
        setMarkingId(null);
      }
    }

    setOpen(false);
    if (item.linkUrl) {
      router.push(item.linkUrl);
    }
  }

  async function handleMarkAllRead() {
    if (markingAll || unreadCount === 0) return;
    setMarkingAll(true);
    try {
      await apiFetch("/api/notifications", {
        method: "PATCH",
      });
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // Ignore transient errors
    } finally {
      setMarkingAll(false);
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggle}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Notifications (${unreadCount} unread)`}
        className="relative inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-muted transition-colors hover:bg-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
      >
        <Bell className="h-5 w-5" aria-hidden={true} />
        {unreadCount > 0 ? (
          <span className="absolute right-1.5 top-1.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand-primary px-1 text-[10px] font-bold text-on-brand">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Notifications"
          className={`absolute top-full z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-subtle bg-surface shadow-lg ${
            align === "left" ? "left-0" : "right-0"
          }`}
        >
          <div className="flex items-center justify-between border-b border-subtle px-4 py-2.5">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-ink">Notifications</h2>
              {unreadCount > 0 ? (
                <span className="rounded-full bg-brand-subtle px-2 py-0.5 text-[11px] font-semibold text-brand-primary">
                  {unreadCount} new
                </span>
              ) : null}
            </div>
            <button
              type="button"
              onClick={handleMarkAllRead}
              disabled={markingAll || unreadCount === 0}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-brand-primary hover:bg-brand-subtle disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              {markingAll ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden={true} />
              ) : (
                <CheckCheck className="h-3.5 w-3.5" aria-hidden={true} />
              )}
              <span>Mark all read</span>
            </button>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-subtle">
            {loading ? (
              <div className="flex items-center justify-center py-8 text-xs text-muted">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden={true} />
                Loading notifications...
              </div>
            ) : items.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-muted">
                You&apos;re all caught up. No notifications yet.
              </div>
            ) : (
              items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNotificationClick(item)}
                  disabled={markingId === item.id}
                  className={`flex min-h-[44px] w-full flex-col gap-1 px-4 py-3 text-left transition-colors hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-primary ${
                    item.isRead ? "bg-surface" : "bg-brand-subtle/40"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-ink">
                      {item.title}
                    </span>
                    {!item.isRead ? (
                      <span
                        aria-label="Unread"
                        className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand-primary"
                      />
                    ) : null}
                  </div>
                  <p className="text-xs text-muted line-clamp-2">{item.body}</p>
                  <span className="text-[11px] text-muted">
                    {formatDateTime(item.createdAt)}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
