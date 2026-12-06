"use client";

import React, { useEffect, useState } from "react";
import { SidebarShell } from "@/components/agency/SidebarShell";
import { apiFetch } from "@/components/agency/agency-utils";

interface AgencySummary {
  name?: string;
}

interface SessionPayload {
  user?: {
    name?: string | null;
    email?: string | null;
  } | null;
}

export default function AgencyAppLayout({ children }: { children: React.ReactNode }) {
  const [agencyName, setAgencyName] = useState<string>("Handled by Cenvora");
  const [userName, setUserName] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState<number>(0);

  useEffect(() => {
    let active = true;

    apiFetch<AgencySummary | { agency?: AgencySummary }>("/api/agency")
      .then((data) => {
        const agency =
          data && typeof data === "object" && "agency" in data && data.agency
            ? data.agency
            : (data as AgencySummary);
        if (active && agency?.name) {
          setAgencyName(agency.name);
        }
      })
      .catch(() => {});

    fetch("/api/auth/session")
      .then((r) => (r.ok ? r.json() : null))
      .then((session: SessionPayload | null) => {
        if (active && session?.user) {
          setUserName(session.user.name ?? null);
          setUserEmail(session.user.email ?? null);
        }
      })
      .catch(() => {});

    apiFetch<{ unreadCount?: number; notifications?: Array<{ isRead?: boolean }> }>(
      "/api/notifications"
    )
      .then((res) => {
        if (!active) return;
        if (typeof res?.unreadCount === "number") {
          setUnreadCount(res.unreadCount);
        } else if (Array.isArray(res?.notifications)) {
          setUnreadCount(res.notifications.filter((n) => !n.isRead).length);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  return (
    <SidebarShell
      agencyName={agencyName}
      userName={userName}
      userEmail={userEmail}
      unreadNotifications={unreadCount}
    >
      {children}
    </SidebarShell>
  );
}
