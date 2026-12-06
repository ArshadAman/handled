"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Users,
  FolderKanban,
  AlertCircle,
  FileText,
  Plus,
  Video,
  ArrowRight,
  BellRing,
  ExternalLink,
  Loader2,
  CheckCircle2,
  Filter,
} from "lucide-react";
import { SetupChecklist, type SetupChecklistStep } from "@/components/agency/SetupChecklist";
import { TimelineFeed, type TimelineEventItem } from "@/components/agency/TimelineFeed";
import { StatusBadge } from "@/components/agency/StatusBadge";
import {
  apiFetch,
  formatCurrencyMinor,
  formatDate,
  formatEnumLabel,
} from "@/components/agency/agency-utils";
import { fadeSlideVariants, prefersReducedMotion } from "@/lib/motion";

interface DashboardClient {
  id: string;
  name: string;
  companyName: string;
  status: string;
}

interface DashboardProject {
  id: string;
  name: string;
  internalStatus: string;
  clientVisibleStatus: string;
  client?: { companyName?: string; name?: string };
}

interface DashboardInvoice {
  id: string;
  status: string;
  totalMinor: number;
  outstandingMinor?: number;
  currency: string;
}

interface DashboardRequest {
  id: string;
  status: string;
}

interface AgencyMember {
  id: string;
  userId?: string;
  name?: string | null;
  email?: string | null;
  user?: { id: string; name?: string | null; email?: string | null };
}

interface OwnerExceptionItem {
  id: string;
  category: "CLIENT_BLOCKER" | "INTERNAL_BLOCKER" | "REVENUE_EXCEPTION";
  severity: "HIGH" | "MEDIUM" | "LOW";
  entityType: string;
  entityId: string;
  title: string;
  reason: string;
  status: string;
  clientId: string | null;
  clientName: string | null;
  projectId: string | null;
  projectName: string | null;
  assigneeId: string | null;
  assigneeName: string | null;
  dueAt: string | null;
  waitingSince: string | null;
  sourceUrl: string;
}

interface ExceptionSummary {
  total: number;
  clientBlockers: number;
  internalBlockers: number;
  revenueExceptions: number;
}

function resolveExceptionHref(sourceUrl: string): string {
  if (!sourceUrl) return "/app";
  if (sourceUrl.startsWith("/app")) return sourceUrl;
  if (sourceUrl.startsWith("/invoices/")) return "/app/invoices";
  return `/app${sourceUrl.startsWith("/") ? sourceUrl : `/${sourceUrl}`}`;
}

export default function AgencyDashboardPage() {
  const [clients, setClients] = useState<DashboardClient[]>([]);
  const [projects, setProjects] = useState<DashboardProject[]>([]);
  const [invoices, setInvoices] = useState<DashboardInvoice[]>([]);
  const [requests, setRequests] = useState<DashboardRequest[]>([]);
  const [members, setMembers] = useState<Array<{ id: string; label: string }>>([]);
  const [events, setEvents] = useState<TimelineEventItem[]>([]);
  const [agencyConfigured, setAgencyConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Exception dashboard state
  const [exceptions, setExceptions] = useState<OwnerExceptionItem[]>([]);
  const [exceptionSummary, setExceptionSummary] = useState<ExceptionSummary>({
    total: 0,
    clientBlockers: 0,
    internalBlockers: 0,
    revenueExceptions: 0,
  });
  const [exceptionsLoading, setExceptionsLoading] = useState(true);
  const [exceptionsError, setExceptionsError] = useState<string | null>(null);

  const [filterClientId, setFilterClientId] = useState("");
  const [filterProjectId, setFilterProjectId] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterAssigneeId, setFilterAssigneeId] = useState("");

  const [sendingReminders, setSendingReminders] = useState(false);
  const [reminderNotice, setReminderNotice] = useState<string | null>(null);
  const [reminderError, setReminderError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      setLoading(true);
      setError(null);
      try {
        const [agencyRes, clientsRes, projectsRes, invoicesRes, requestsRes, membersRes] =
          await Promise.allSettled([
            apiFetch<
              | { name?: string; website?: string; timeline?: TimelineEventItem[] }
              | { agency?: { name?: string; website?: string; timeline?: TimelineEventItem[] } }
            >("/api/agency"),
            apiFetch<DashboardClient[] | { clients: DashboardClient[] }>("/api/clients"),
            apiFetch<DashboardProject[] | { projects: DashboardProject[] }>("/api/projects"),
            apiFetch<DashboardInvoice[] | { invoices: DashboardInvoice[] }>("/api/invoices"),
            apiFetch<DashboardRequest[] | { requests: DashboardRequest[] }>("/api/requests"),
            apiFetch<AgencyMember[] | { members: AgencyMember[] }>("/api/agency/members"),
          ]);

        if (!active) return;

        if (agencyRes.status === "fulfilled" && agencyRes.value) {
          const agency =
            "agency" in agencyRes.value && agencyRes.value.agency
              ? agencyRes.value.agency
              : (agencyRes.value as {
                  name?: string;
                  website?: string;
                  timeline?: TimelineEventItem[];
                });
          setAgencyConfigured(Boolean(agency?.name));
          if (Array.isArray(agency?.timeline)) {
            setEvents(agency.timeline);
          }
        }

        if (clientsRes.status === "fulfilled") {
          const list = Array.isArray(clientsRes.value)
            ? clientsRes.value
            : clientsRes.value?.clients ?? [];
          setClients(list);
        }

        if (projectsRes.status === "fulfilled") {
          const list = Array.isArray(projectsRes.value)
            ? projectsRes.value
            : projectsRes.value?.projects ?? [];
          setProjects(list);
        }

        if (invoicesRes.status === "fulfilled") {
          const list = Array.isArray(invoicesRes.value)
            ? invoicesRes.value
            : invoicesRes.value?.invoices ?? [];
          setInvoices(list);
        }

        if (requestsRes.status === "fulfilled") {
          const list = Array.isArray(requestsRes.value)
            ? requestsRes.value
            : requestsRes.value?.requests ?? [];
          setRequests(list);
        }

        if (membersRes.status === "fulfilled") {
          const rawMembers = Array.isArray(membersRes.value)
            ? membersRes.value
            : membersRes.value?.members ?? [];
          setMembers(
            rawMembers.map((m) => ({
              id: m.userId ?? m.user?.id ?? m.id,
              label: m.user?.name || m.name || m.user?.email || m.email || "Team Member",
            }))
          );
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load dashboard.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDashboard();
    return () => {
      active = false;
    };
  }, []);

  const loadExceptions = useCallback(async () => {
    setExceptionsLoading(true);
    setExceptionsError(null);
    try {
      const qs = new URLSearchParams();
      if (filterClientId) qs.set("clientId", filterClientId);
      if (filterProjectId) qs.set("projectId", filterProjectId);
      if (filterCategory) qs.set("category", filterCategory);
      if (filterStatus) qs.set("status", filterStatus);
      if (filterAssigneeId) qs.set("assigneeId", filterAssigneeId);
      const query = qs.toString();
      const res = await apiFetch<{
        exceptions: OwnerExceptionItem[];
        summary: ExceptionSummary;
      }>(`/api/exceptions${query ? `?${query}` : ""}`);
      setExceptions(res.exceptions ?? []);
      setExceptionSummary(
        res.summary ?? {
          total: 0,
          clientBlockers: 0,
          internalBlockers: 0,
          revenueExceptions: 0,
        }
      );
    } catch (err) {
      setExceptionsError(
        err instanceof Error ? err.message : "Failed to load exception dashboard."
      );
    } finally {
      setExceptionsLoading(false);
    }
  }, [filterClientId, filterProjectId, filterCategory, filterStatus, filterAssigneeId]);

  useEffect(() => {
    loadExceptions();
  }, [loadExceptions]);

  async function handleSendOverdueReminders() {
    if (sendingReminders) return;
    setSendingReminders(true);
    setReminderNotice(null);
    setReminderError(null);
    try {
      const res = await apiFetch<{
        remindersSent?: number;
        totalOverdue?: number;
        skipped?: number;
      }>("/api/agency/reminders", {
        method: "POST",
        body: JSON.stringify({}),
      });
      const sentCount = res.remindersSent ?? 0;
      const totalOverdue = res.totalOverdue ?? sentCount;
      setReminderNotice(
        sentCount > 0
          ? `Sent ${sentCount} overdue reminder${sentCount === 1 ? "" : "s"} (${totalOverdue} overdue item${totalOverdue === 1 ? "" : "s"} checked).`
          : `Checked ${totalOverdue} overdue item${totalOverdue === 1 ? "" : "s"} — no new reminders due right now.`
      );
    } catch (err) {
      setReminderError(
        err instanceof Error ? err.message : "Failed to send overdue reminders."
      );
    } finally {
      setSendingReminders(false);
    }
  }

  const availableStatuses = useMemo(() => {
    const set = new Set<string>();
    exceptions.forEach((e) => set.add(e.status));
    if (filterStatus) set.add(filterStatus);
    return Array.from(set).sort();
  }, [exceptions, filterStatus]);

  const activeClients = clients.filter((c) => c.status === "ACTIVE").length;
  const activeProjects = projects.filter((p) => p.internalStatus !== "COMPLETED").length;
  const openRequests = requests.filter(
    (r) => r.status === "OPEN" || r.status === "UNDER_REVIEW"
  ).length;
  const pendingInvoiceMinor = invoices
    .filter((i) => i.status === "SENT" || i.status === "OVERDUE")
    .reduce((acc, inv) => acc + (inv.outstandingMinor ?? inv.totalMinor ?? 0), 0);
  const defaultCurrency = invoices[0]?.currency || "INR";

  const setupSteps: SetupChecklistStep[] = [
    {
      id: "agency-profile",
      label: "Configure agency profile & currency",
      description: "Set your agency name, website, and default billing currency.",
      completed: agencyConfigured,
      href: "/app/settings",
      ctaLabel: "Open Settings",
    },
    {
      id: "first-client",
      label: "Add your first client",
      description: "Create a client workspace to track projects, requests, and invoices.",
      completed: clients.length > 0,
      href: "/app/clients",
      ctaLabel: "Add Client",
    },
    {
      id: "first-project",
      label: "Launch a client project",
      description: "Track milestones, deliverables, and dual internal/client status.",
      completed: projects.length > 0,
      href: "/app/clients",
      ctaLabel: "Create Project",
    },
    {
      id: "first-invoice",
      label: "Issue or draft an invoice",
      description: "Keep project billing transparent in your client portal.",
      completed: invoices.length > 0,
      href: "/app/invoices",
      ctaLabel: "Go to Invoices",
    },
  ];

  const reduced = prefersReducedMotion();

  return (
    <motion.div
      initial={reduced ? false : "hidden"}
      animate="visible"
      variants={fadeSlideVariants}
      className="space-y-6"
    >
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Agency Overview</h1>
          <p className="text-sm text-muted">
            Monitor blockers, client approvals, overdue receivables, and active delivery.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={sendingReminders}
            onClick={handleSendOverdueReminders}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-amber-border bg-amber-bg px-4 py-2 text-sm font-semibold text-amber-text hover:opacity-90 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            {sendingReminders ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden={true} />
            ) : (
              <BellRing className="h-4 w-4" aria-hidden={true} />
            )}
            <span>{sendingReminders ? "Sending..." : "Send Overdue Reminders"}</span>
          </button>
          <Link
            href="/app/clients"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-subtle bg-surface px-4 py-2 text-sm font-semibold text-ink hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <Plus className="h-4 w-4" aria-hidden={true} />
            <span>New Client</span>
          </Link>
          <Link
            href="/app/meetings"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-on-brand hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <Video className="h-4 w-4" aria-hidden={true} />
            <span>Meetings</span>
          </Link>
        </div>
      </header>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-border bg-rose-bg p-4 text-sm text-rose-text"
        >
          {error}
        </div>
      ) : null}

      {reminderError ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-border bg-rose-bg p-4 text-sm text-rose-text"
        >
          {reminderError}
        </div>
      ) : null}

      {reminderNotice ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-border bg-emerald-bg p-4 text-sm text-emerald-text"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden={true} />
          <span>{reminderNotice}</span>
        </div>
      ) : null}

      {/* KPI Grid */}
      <section
        aria-label="Key agency metrics"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="rounded-xl border border-subtle bg-surface p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted">Active Clients</span>
            <Users className="h-4 w-4 text-brand-primary" aria-hidden={true} />
          </div>
          <p className="mt-2 text-2xl font-bold text-ink">
            {loading ? "—" : activeClients}
          </p>
          <p className="mt-1 text-xs text-muted">{clients.length} total clients</p>
        </div>

        <div className="rounded-xl border border-subtle bg-surface p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted">Active Projects</span>
            <FolderKanban className="h-4 w-4 text-emerald-text" aria-hidden={true} />
          </div>
          <p className="mt-2 text-2xl font-bold text-ink">
            {loading ? "—" : activeProjects}
          </p>
          <p className="mt-1 text-xs text-muted">{projects.length} total projects</p>
        </div>

        <div className="rounded-xl border border-subtle bg-surface p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted">Open Requests</span>
            <AlertCircle className="h-4 w-4 text-amber-text" aria-hidden={true} />
          </div>
          <p className="mt-2 text-2xl font-bold text-ink">
            {loading ? "—" : openRequests}
          </p>
          <p className="mt-1 text-xs text-muted">Awaiting scope triage</p>
        </div>

        <div className="rounded-xl border border-subtle bg-surface p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted">Pending Receivables</span>
            <FileText className="h-4 w-4 text-brand-primary" aria-hidden={true} />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono text-ink">
            {loading ? "—" : formatCurrencyMinor(pendingInvoiceMinor, defaultCurrency)}
          </p>
          <p className="mt-1 text-xs text-muted">Outstanding sent &amp; overdue</p>
        </div>
      </section>

      {/* Owner Exception Dashboard */}
      <section
        aria-labelledby="owner-exceptions-heading"
        className="rounded-xl border border-subtle bg-surface p-5 shadow-xs space-y-4"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="owner-exceptions-heading" className="text-base font-semibold text-ink">
              Owner Exception Dashboard
            </h2>
            <p className="text-xs text-muted">
              Client blockers, internal overdue items, and revenue exceptions across your agency.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="rounded-full border border-subtle bg-subtle px-2.5 py-1 text-ink">
              Total: {exceptionSummary.total}
            </span>
            <span className="rounded-full border border-amber-border bg-amber-bg px-2.5 py-1 text-amber-text">
              Client: {exceptionSummary.clientBlockers}
            </span>
            <span className="rounded-full border border-rose-border bg-rose-bg px-2.5 py-1 text-rose-text">
              Internal: {exceptionSummary.internalBlockers}
            </span>
            <span className="rounded-full border border-brand-border bg-brand-subtle px-2.5 py-1 text-brand-primary">
              Revenue: {exceptionSummary.revenueExceptions}
            </span>
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label htmlFor="exc-filter-client" className="block text-xs font-medium text-muted mb-1">
              Client
            </label>
            <select
              id="exc-filter-client"
              value={filterClientId}
              onChange={(e) => setFilterClientId(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              <option value="">All Clients</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.companyName || c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="exc-filter-project" className="block text-xs font-medium text-muted mb-1">
              Project
            </label>
            <select
              id="exc-filter-project"
              value={filterProjectId}
              onChange={(e) => setFilterProjectId(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              <option value="">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="exc-filter-category" className="block text-xs font-medium text-muted mb-1">
              Category
            </label>
            <select
              id="exc-filter-category"
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              <option value="">All Categories</option>
              <option value="CLIENT_BLOCKER">Client Blocker</option>
              <option value="INTERNAL_BLOCKER">Internal Blocker</option>
              <option value="REVENUE_EXCEPTION">Revenue Exception</option>
            </select>
          </div>

          <div>
            <label htmlFor="exc-filter-status" className="block text-xs font-medium text-muted mb-1">
              Status
            </label>
            <select
              id="exc-filter-status"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              <option value="">All Statuses</option>
              {availableStatuses.map((st) => (
                <option key={st} value={st}>
                  {formatEnumLabel(st)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="exc-filter-assignee" className="block text-xs font-medium text-muted mb-1">
              Assignee
            </label>
            <select
              id="exc-filter-assignee"
              value={filterAssigneeId}
              onChange={(e) => setFilterAssigneeId(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              <option value="">All Assignees</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {exceptionsError ? (
          <div role="alert" className="rounded-lg border border-rose-border bg-rose-bg p-3 text-xs text-rose-text">
            {exceptionsError}
          </div>
        ) : exceptionsLoading ? (
          <div className="space-y-2">
            <div className="h-16 animate-pulse rounded-lg bg-subtle" />
            <div className="h-16 animate-pulse rounded-lg bg-subtle" />
          </div>
        ) : exceptions.length === 0 ? (
          <div className="rounded-lg border border-subtle bg-canvas p-6 text-center">
            <Filter className="mx-auto h-6 w-6 text-ink-subtle" aria-hidden={true} />
            <p className="mt-2 text-sm font-medium text-ink">No active exceptions match these filters</p>
            <p className="text-xs text-muted">All deliverables, approvals, and receivables are clear.</p>
          </div>
        ) : (
          <ul className="divide-y divide-subtle">
            {exceptions.map((item) => (
              <li
                key={item.id}
                className="flex flex-col gap-3 py-3 first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge
                      status={item.category}
                      label={formatEnumLabel(item.category)}
                      toneOverride={
                        item.category === "INTERNAL_BLOCKER"
                          ? "rose"
                          : item.category === "CLIENT_BLOCKER"
                            ? "amber"
                            : "brand"
                      }
                    />
                    <StatusBadge
                      status={item.severity}
                      toneOverride={
                        item.severity === "HIGH"
                          ? "rose"
                          : item.severity === "MEDIUM"
                            ? "amber"
                            : "neutral"
                      }
                    />
                    <StatusBadge status={item.status} />
                  </div>
                  <p className="text-sm font-semibold text-ink">{item.title}</p>
                  <p className="text-xs text-muted">
                    {item.clientName ? `${item.clientName} · ` : ""}
                    {item.projectName ? `${item.projectName} · ` : ""}
                    Reason: {formatEnumLabel(item.reason)}
                    {item.assigneeName ? ` · Assignee: ${item.assigneeName}` : ""}
                    {item.dueAt ? ` · Due: ${formatDate(item.dueAt)}` : ""}
                  </p>
                </div>

                <Link
                  href={resolveExceptionHref(item.sourceUrl)}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 self-start rounded-lg border border-subtle bg-canvas px-3.5 py-2 text-xs font-semibold text-ink hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary sm:self-center"
                >
                  <span>Open</span>
                  <ExternalLink className="h-3.5 w-3.5 text-brand-primary" aria-hidden={true} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <SetupChecklist steps={setupSteps} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recent Projects */}
        <section
          aria-labelledby="recent-projects-heading"
          className="rounded-xl border border-subtle bg-surface p-5 shadow-xs space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 id="recent-projects-heading" className="text-base font-semibold text-ink">
              Active Projects
            </h2>
            <Link
              href="/app/clients"
              className="inline-flex min-h-[44px] items-center gap-1 rounded-md px-2 text-xs font-semibold text-brand-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              <span>View all</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden={true} />
            </Link>
          </div>

          {loading ? (
            <div className="space-y-2">
              <div className="h-14 animate-pulse rounded-lg bg-subtle" />
              <div className="h-14 animate-pulse rounded-lg bg-subtle" />
            </div>
          ) : projects.length === 0 ? (
            <p className="text-sm text-muted py-4 text-center">
              No projects created yet. Open a client to start your first project.
            </p>
          ) : (
            <ul className="divide-y divide-subtle">
              {projects.slice(0, 5).map((project) => (
                <li key={project.id} className="py-2.5 first:pt-0 last:pb-0">
                  <Link
                    href={`/app/projects/${project.id}`}
                    className="flex min-h-[44px] items-center justify-between gap-3 rounded-lg px-2 py-1.5 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">{project.name}</p>
                      <p className="truncate text-xs text-muted">
                        {project.client?.companyName || project.client?.name || "Client Project"}
                      </p>
                    </div>
                    <StatusBadge status={project.internalStatus} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Recent Activity */}
        <section aria-labelledby="recent-activity-heading" className="space-y-3">
          <h2 id="recent-activity-heading" className="text-base font-semibold text-ink">
            Recent Activity
          </h2>
          <TimelineFeed
            events={events.slice(0, 6)}
            emptyMessage="Activity events will appear here as your team and clients collaborate."
          />
        </section>
      </div>
    </motion.div>
  );
}
