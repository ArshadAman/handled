"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  ClipboardList,
  Clock,
  FileCheck2,
  FileDiff,
  FolderKanban,
  MessageSquarePlus,
  ReceiptIndianRupee,
  RefreshCw,
  UserCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Skeleton, SkeletonCard } from "@/components/ui/Skeleton";
import {
  formatDate,
  formatMoney,
  getChangeOrderStatusBadge,
  getDeliverableStatusBadge,
  getInputRequestStatusBadge,
  getProjectStatusBadge,
  getWaitingOnClientLabel,
  isDateOverdue,
  type PortalChangeOrder,
  type PortalDeliverable,
  type PortalInputRequest,
  type PortalInvoice,
  type PortalProject,
  type PortalRequest,
} from "./_lib/portal-types";

interface PortalOverviewData {
  clientName?: string;
  agencyName?: string;
  projects: PortalProject[];
  pendingDeliverables: PortalDeliverable[];
  pendingChangeOrders: PortalChangeOrder[];
  pendingInputRequests: PortalInputRequest[];
  openRequests: PortalRequest[];
  outstandingInvoices: PortalInvoice[];
}

export default function ClientPortalOverviewPage() {
  const [data, setData] = useState<PortalOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/portal");
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error ?? "Unable to load your portal overview.");
      }
      const json = await res.json();

      const rawProjects: PortalProject[] = Array.isArray(json.projects)
        ? json.projects.map((p: PortalProject) => {
            const milestones = Array.isArray(p.milestones) ? p.milestones : [];
            return {
              ...p,
              milestoneStats: p.milestoneStats ?? {
                total: milestones.length,
                completed: milestones.filter((m) => m.status === "COMPLETED").length,
              },
            };
          })
        : [];

      const rawRequests: PortalRequest[] = Array.isArray(json.recentRequests)
        ? json.recentRequests
        : [];
      const openRequests = rawRequests.filter(
        (r) => r.status === "OPEN" || r.status === "UNDER_REVIEW"
      );

      const rawInvoices: PortalInvoice[] = Array.isArray(json.invoices)
        ? json.invoices
        : [];
      const outstandingInvoices = rawInvoices.filter(
        (inv) => inv.status === "SENT" || inv.status === "OVERDUE"
      );

      setData({
        clientName: json.client?.name ?? json.clientName,
        agencyName: json.client?.agency?.name ?? json.agencyName,
        projects: rawProjects,
        pendingDeliverables: Array.isArray(json.pendingDeliverables)
          ? json.pendingDeliverables
          : [],
        pendingChangeOrders: Array.isArray(json.pendingChangeOrders)
          ? json.pendingChangeOrders
          : [],
        pendingInputRequests: Array.isArray(json.pendingInputRequests)
          ? json.pendingInputRequests
          : [],
        openRequests,
        outstandingInvoices,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load portal overview."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-80" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="py-10 text-center">
          <p className="text-base font-semibold text-ink">
            We couldn&apos;t load your portal right now
          </p>
          <p className="mt-1 text-sm text-muted">{error}</p>
          <div className="mt-5">
            <Button
              onClick={loadOverview}
              leftIcon={<RefreshCw className="h-4 w-4" />}
            >
              Try again
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  const projects = data?.projects ?? [];
  const pendingDeliverables = data?.pendingDeliverables ?? [];
  const pendingChangeOrders = data?.pendingChangeOrders ?? [];
  const pendingInputRequests = data?.pendingInputRequests ?? [];
  const outstandingInvoices = data?.outstandingInvoices ?? [];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-brand-primary">
            {data?.agencyName
              ? `${data.agencyName} · Client Workspace`
              : "Client Workspace"}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {data?.clientName ? `Welcome, ${data.clientName}` : "Project Overview"}
          </h1>
          <p className="mt-1 text-sm text-muted">
            Track project progress, review deliverables and change orders, submit required inputs, and view invoices.
          </p>
        </div>
        <Link
          href="/portal/requests"
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 text-sm font-medium text-on-brand shadow-xs transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:shadow-focus"
        >
          <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
          <span>New request</span>
        </Link>
      </div>

      {/* Summary Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-muted">
                Pending Change Orders
              </span>
              <FileDiff className="h-4 w-4 text-amber-solid" aria-hidden="true" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-ink">
              {pendingChangeOrders.length}
            </p>
            <Link
              href="/portal/requests#change-orders"
              className="mt-1 inline-flex min-h-[44px] items-center gap-1 rounded-md px-1 text-xs font-medium text-brand-primary hover:underline focus-visible:outline-none focus-visible:shadow-focus"
            >
              Review change orders
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-muted">
                Deliverable Approvals
              </span>
              <FileCheck2 className="h-4 w-4 text-amber-solid" aria-hidden="true" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-ink">
              {pendingDeliverables.length}
            </p>
            <Link
              href="/portal/deliverables"
              className="mt-1 inline-flex min-h-[44px] items-center gap-1 rounded-md px-1 text-xs font-medium text-brand-primary hover:underline focus-visible:outline-none focus-visible:shadow-focus"
            >
              Review deliverables
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-muted">
                Required Client Inputs
              </span>
              <ClipboardList className="h-4 w-4 text-brand-primary" aria-hidden="true" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-ink">
              {pendingInputRequests.length}
            </p>
            <Link
              href="/portal/requests#required-inputs"
              className="mt-1 inline-flex min-h-[44px] items-center gap-1 rounded-md px-1 text-xs font-medium text-brand-primary hover:underline focus-visible:outline-none focus-visible:shadow-focus"
            >
              Submit inputs
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-muted">
                Outstanding Invoices
              </span>
              <ReceiptIndianRupee className="h-4 w-4 text-emerald-solid" aria-hidden="true" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-ink">
              {outstandingInvoices.length}
            </p>
            <Link
              href="/portal/invoices"
              className="mt-1 inline-flex min-h-[44px] items-center gap-1 rounded-md px-1 text-xs font-medium text-brand-primary hover:underline focus-visible:outline-none focus-visible:shadow-focus"
            >
              View billing
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Pending Change Orders */}
      {pendingChangeOrders.length > 0 ? (
        <section aria-labelledby="portal-co-heading" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2
              id="portal-co-heading"
              className="text-lg font-semibold tracking-tight text-ink"
            >
              Pending Change Orders
            </h2>
            <Link
              href="/portal/requests#change-orders"
              className="inline-flex min-h-[44px] items-center rounded-md px-2 text-sm font-medium text-brand-primary hover:underline focus-visible:outline-none focus-visible:shadow-focus"
            >
              See all
            </Link>
          </div>
          <div className="grid gap-3">
            {pendingChangeOrders.slice(0, 3).map((co) => {
              const badge = getChangeOrderStatusBadge(co.status);
              return (
                <Card key={co.id}>
                  <CardContent className="flex flex-col gap-3 pt-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-ink">{co.title}</span>
                        <Badge variant={badge.variant} dot>
                          {badge.label}
                        </Badge>
                        <span className="font-mono text-xs font-semibold text-ink">
                          {formatMoney(co.proposedPriceMinor, co.currency)}
                        </span>
                      </div>
                      <p className="text-xs text-muted">
                        {co.project?.name ? `${co.project.name} · ` : ""}
                        Impact: {co.deliveryImpact}
                        {typeof co.additionalDurationDays === "number" &&
                        co.additionalDurationDays > 0
                          ? ` (+${co.additionalDurationDays} days)`
                          : ""}
                      </p>
                    </div>
                    <Link
                      href="/portal/requests#change-orders"
                      className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-lg border border-strong bg-surface px-4 text-sm font-medium text-ink hover:bg-subtle focus-visible:outline-none focus-visible:shadow-focus"
                    >
                      Review &amp; decide
                    </Link>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Pending Deliverable Approvals */}
      {pendingDeliverables.length > 0 ? (
        <section aria-labelledby="portal-pending-heading" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2
              id="portal-pending-heading"
              className="text-lg font-semibold tracking-tight text-ink"
            >
              Pending Deliverable Approvals
            </h2>
            <Link
              href="/portal/deliverables"
              className="inline-flex min-h-[44px] items-center rounded-md px-2 text-sm font-medium text-brand-primary hover:underline focus-visible:outline-none focus-visible:shadow-focus"
            >
              See all
            </Link>
          </div>
          <div className="grid gap-3">
            {pendingDeliverables.slice(0, 4).map((item) => {
              const badge = getDeliverableStatusBadge(item.status);
              const overdue = isDateOverdue(item.approvalDueAt);
              const projectName = item.project?.name ?? item.projectName;
              return (
                <Card key={item.id}>
                  <CardContent className="flex flex-col gap-3 pt-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-ink">{item.title}</span>
                        <Badge variant="neutral">v{item.currentVersionNumber}</Badge>
                        <Badge variant={badge.variant} dot>
                          {badge.label}
                        </Badge>
                        {overdue ? (
                          <Badge variant="rose">SLA Overdue</Badge>
                        ) : null}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                        {projectName ? <span>{projectName}</span> : null}
                        <span className="inline-flex items-center gap-1">
                          <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          Approver:{" "}
                          <strong className="font-medium text-ink">
                            {item.approverContact?.name ?? "Any authorized contact"}
                          </strong>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          SLA Due:{" "}
                          <strong
                            className={
                              overdue
                                ? "font-semibold text-rose-text"
                                : "font-medium text-ink"
                            }
                          >
                            {item.approvalDueAt
                              ? formatDate(item.approvalDueAt)
                              : "Standard review"}
                          </strong>
                        </span>
                      </div>
                    </div>
                    <Link
                      href="/portal/deliverables"
                      className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-lg border border-strong bg-surface px-4 text-sm font-medium text-ink hover:bg-subtle focus-visible:outline-none focus-visible:shadow-focus"
                    >
                      Review &amp; decide
                    </Link>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Required Client Inputs */}
      {pendingInputRequests.length > 0 ? (
        <section aria-labelledby="portal-inputs-heading" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2
              id="portal-inputs-heading"
              className="text-lg font-semibold tracking-tight text-ink"
            >
              Required Client Inputs
            </h2>
            <Link
              href="/portal/requests#required-inputs"
              className="inline-flex min-h-[44px] items-center rounded-md px-2 text-sm font-medium text-brand-primary hover:underline focus-visible:outline-none focus-visible:shadow-focus"
            >
              See all
            </Link>
          </div>
          <div className="grid gap-3">
            {pendingInputRequests.slice(0, 3).map((inputReq) => {
              const badge = getInputRequestStatusBadge(inputReq.status);
              const overdue = isDateOverdue(inputReq.dueAt);
              return (
                <Card key={inputReq.id}>
                  <CardContent className="flex flex-col gap-3 pt-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-ink">
                          {inputReq.title}
                        </span>
                        <Badge variant={badge.variant} dot>
                          {badge.label}
                        </Badge>
                        {overdue ? <Badge variant="rose">Overdue</Badge> : null}
                      </div>
                      <p className="text-xs text-muted">
                        {inputReq.project?.name ? `${inputReq.project.name} · ` : ""}
                        Needed: {inputReq.requiredInfo}
                        {inputReq.dueAt ? ` · Due ${formatDate(inputReq.dueAt)}` : ""}
                      </p>
                    </div>
                    <Link
                      href="/portal/requests#required-inputs"
                      className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-lg border border-strong bg-surface px-4 text-sm font-medium text-ink hover:bg-subtle focus-visible:outline-none focus-visible:shadow-focus"
                    >
                      Provide input
                    </Link>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Active Projects */}
      <section aria-labelledby="portal-projects-heading" className="space-y-4">
        <h2
          id="portal-projects-heading"
          className="text-lg font-semibold tracking-tight text-ink"
        >
          Your projects
        </h2>

        {projects.length === 0 ? (
          <EmptyState
            icon={<FolderKanban className="h-6 w-6" />}
            title="No active projects yet"
            description="Once your agency shares a project with you, its status, milestones, and deliverables will appear here."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {projects.map((project) => {
              const badge = getProjectStatusBadge(project.clientVisibleStatus);
              const totalMilestones = project.milestoneStats?.total ?? 0;
              const completedMilestones = project.milestoneStats?.completed ?? 0;
              const waitingLabel = getWaitingOnClientLabel(
                project.waitingOnClientReason
              );

              return (
                <Card key={project.id} interactive>
                  <CardHeader>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <CardTitle>{project.name}</CardTitle>
                        <CardDescription className="mt-1">
                          Target delivery: {formatDate(project.targetDate)}
                        </CardDescription>
                      </div>
                      <Badge variant={badge.variant} dot>
                        {badge.label}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {waitingLabel ? (
                      <div className="flex items-center gap-2 rounded-lg border border-amber-border bg-amber-bg px-3 py-2 text-xs font-medium text-amber-text">
                        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{waitingLabel}</span>
                      </div>
                    ) : null}

                    {project.clientStatusSummary ? (
                      <p className="text-sm text-muted">
                        {project.clientStatusSummary}
                      </p>
                    ) : null}

                    {totalMilestones > 0 ? (
                      <ProgressBar
                        label={`Milestones (${completedMilestones}/${totalMilestones})`}
                        value={completedMilestones}
                        max={totalMilestones}
                        variant={
                          completedMilestones === totalMilestones
                            ? "emerald"
                            : "brand"
                        }
                      />
                    ) : null}

                    <div className="pt-1">
                      <Link
                        href={`/portal/projects/${project.id}`}
                        className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-brand-primary hover:underline focus-visible:outline-none focus-visible:shadow-focus"
                      >
                        <span>Open project workspace</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Outstanding Invoices Quick Strip */}
      {outstandingInvoices.length > 0 ? (
        <section aria-labelledby="portal-invoices-heading" className="space-y-3">
          <h2
            id="portal-invoices-heading"
            className="text-lg font-semibold tracking-tight text-ink"
          >
            Recent invoices due
          </h2>
          <div className="grid gap-3">
            {outstandingInvoices.slice(0, 2).map((inv) => (
              <Card key={inv.id}>
                <CardContent className="flex flex-col gap-3 pt-5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-mono text-sm font-semibold text-ink">
                      {inv.invoiceNumber}
                    </p>
                    <p className="text-xs text-muted">
                      Due {formatDate(inv.dueDate)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-base font-semibold text-ink">
                      {formatMoney(inv.totalMinor, inv.currency)}
                    </span>
                    <Link
                      href="/portal/invoices"
                      className="inline-flex min-h-[44px] items-center rounded-lg border border-strong bg-surface px-3.5 text-sm font-medium text-ink hover:bg-subtle focus-visible:outline-none focus-visible:shadow-focus"
                    >
                      Details
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
