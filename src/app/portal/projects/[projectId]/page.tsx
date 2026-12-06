"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Circle,
  Clock,
  FileCheck,
  MessageSquare,
  RefreshCw,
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
  getDeliverableStatusBadge,
  getProjectStatusBadge,
  getRequestClassificationBadge,
  getWaitingOnClientLabel,
  type PortalCommunicationLog,
  type PortalDecisionRecord,
  type PortalDeliverable,
  type PortalMilestone,
  type PortalProject,
  type PortalRequest,
} from "../../_lib/portal-types";

interface ProjectDetailResponse {
  project: PortalProject;
  milestones: PortalMilestone[];
  deliverables: PortalDeliverable[];
  requests: PortalRequest[];
  decisionRecords: PortalDecisionRecord[];
  communicationLogs: PortalCommunicationLog[];
}

export default function PortalProjectDetailPage() {
  const params = useParams<{ projectId: string }>();
  const projectId = params?.projectId ?? "";

  const [detail, setDetail] = useState<ProjectDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadProject = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/portal/projects/${encodeURIComponent(projectId)}`
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error ?? "Unable to load project details.");
      }
      const json = await res.json();
      const proj = json.project ?? {};
      setDetail({
        project: proj,
        milestones: Array.isArray(proj.milestones)
          ? proj.milestones
          : Array.isArray(json.milestones)
            ? json.milestones
            : [],
        deliverables: Array.isArray(proj.deliverables)
          ? proj.deliverables
          : Array.isArray(json.deliverables)
            ? json.deliverables
            : [],
        requests: Array.isArray(proj.clientRequests)
          ? proj.clientRequests
          : Array.isArray(json.requests)
            ? json.requests
            : [],
        decisionRecords: Array.isArray(proj.decisionRecords)
          ? proj.decisionRecords
          : [],
        communicationLogs: Array.isArray(proj.communicationLogs)
          ? proj.communicationLogs
          : [],
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load project details."
      );
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    loadProject();
  }, [loadProject]);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-6 w-32" />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (error || !detail?.project) {
    return (
      <div className="space-y-4">
        <Link
          href="/portal"
          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-muted hover:text-ink focus-visible:outline-none focus-visible:shadow-focus"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to overview
        </Link>
        <Card>
          <CardContent className="py-10 text-center">
            <p className="text-base font-semibold text-ink">
              Project unavailable
            </p>
            <p className="mt-1 text-sm text-muted">
              {error ?? "This project could not be found."}
            </p>
            <div className="mt-5">
              <Button
                onClick={loadProject}
                leftIcon={<RefreshCw className="h-4 w-4" />}
              >
                Retry
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const {
    project,
    milestones,
    deliverables,
    requests,
    decisionRecords,
    communicationLogs,
  } = detail;
  const statusBadge = getProjectStatusBadge(project.clientVisibleStatus);
  const completedCount = milestones.filter(
    (m) => m.status === "COMPLETED"
  ).length;
  const waitingLabel = getWaitingOnClientLabel(project.waitingOnClientReason);

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/portal"
          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-muted hover:text-ink focus-visible:outline-none focus-visible:shadow-focus"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to overview
        </Link>

        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                {project.name}
              </h1>
              <Badge variant={statusBadge.variant} dot>
                {statusBadge.label}
              </Badge>
            </div>
            {project.clientStatusSummary ? (
              <p className="mt-2 max-w-2xl text-sm text-muted">
                {project.clientStatusSummary}
              </p>
            ) : null}
          </div>
          <div className="text-sm text-muted">
            Target date:{" "}
            <span className="font-medium text-ink">
              {formatDate(project.targetDate)}
            </span>
          </div>
        </div>
      </div>

      {/* Waiting-on-client Banner */}
      {waitingLabel ? (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-xl border border-amber-border bg-amber-bg p-4 text-amber-text sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertCircle
              className="mt-0.5 h-5 w-5 shrink-0"
              aria-hidden="true"
            />
            <div>
              <p className="text-sm font-semibold">{waitingLabel}</p>
              <p className="mt-0.5 text-xs">
                {project.waitingSince
                  ? `Waiting since ${formatDate(project.waitingSince)}. `
                  : ""}
                Please review pending items so your agency can keep delivery on schedule.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {project.waitingOnClientReason === "WAITING_APPROVAL" ||
            project.waitingOnClientReason === "WAITING_FEEDBACK" ? (
              <Link
                href="/portal/deliverables"
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-amber-border bg-surface px-3.5 text-xs font-semibold text-ink hover:bg-subtle focus-visible:outline-none focus-visible:shadow-focus"
              >
                Review deliverables
              </Link>
            ) : (
              <Link
                href="/portal/requests#required-inputs"
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-amber-border bg-surface px-3.5 text-xs font-semibold text-ink hover:bg-subtle focus-visible:outline-none focus-visible:shadow-focus"
              >
                Provide required input
              </Link>
            )}
          </div>
        </div>
      ) : null}

      {/* Milestones */}
      <Card>
        <CardHeader>
          <CardTitle>Milestones</CardTitle>
          <CardDescription>
            Key delivery phases and target completion dates.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {milestones.length > 0 ? (
            <>
              <ProgressBar
                label={`${completedCount} of ${milestones.length} milestones completed`}
                value={completedCount}
                max={milestones.length}
                variant={
                  completedCount === milestones.length ? "emerald" : "brand"
                }
              />
              <ul className="divide-y divide-subtle rounded-xl border border-subtle">
                {milestones.map((m) => (
                  <li
                    key={m.id}
                    className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-start gap-3">
                      {m.status === "COMPLETED" ? (
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-emerald-solid"
                          aria-hidden="true"
                        />
                      ) : m.status === "IN_PROGRESS" ? (
                        <Clock
                          className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary"
                          aria-hidden="true"
                        />
                      ) : (
                        <Circle
                          className="mt-0.5 h-4 w-4 shrink-0 text-muted"
                          aria-hidden="true"
                        />
                      )}
                      <div>
                        <p className="text-sm font-medium text-ink">{m.title}</p>
                        {m.description ? (
                          <p className="mt-0.5 text-xs text-muted">
                            {m.description}
                          </p>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 pl-7 sm:pl-0">
                      <span className="text-xs text-muted">
                        Due {formatDate(m.dueDate)}
                      </span>
                      <Badge
                        variant={
                          m.status === "COMPLETED"
                            ? "emerald"
                            : m.status === "IN_PROGRESS"
                              ? "brand"
                              : "neutral"
                        }
                      >
                        {m.status.replace("_", " ")}
                      </Badge>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <EmptyState
              title="No milestones published yet"
              description="Your agency will publish project milestones here as the schedule is finalized."
            />
          )}
        </CardContent>
      </Card>

      {/* Project Deliverables & Requests */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Deliverables</CardTitle>
              <Link
                href="/portal/deliverables"
                className="inline-flex min-h-[44px] items-center rounded-md px-2 text-xs font-medium text-brand-primary hover:underline focus-visible:outline-none focus-visible:shadow-focus"
              >
                Review all
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {deliverables.length === 0 ? (
              <p className="text-sm text-muted">
                No deliverables shared for this project yet.
              </p>
            ) : (
              <ul className="space-y-3">
                {deliverables.map((del) => {
                  const badge = getDeliverableStatusBadge(del.status);
                  return (
                    <li
                      key={del.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-subtle bg-canvas px-3.5 py-3"
                    >
                      <div>
                        <p className="text-sm font-medium text-ink">
                          {del.title}
                        </p>
                        <p className="text-xs text-muted">
                          Version v{del.currentVersionNumber}
                          {del.approverContact?.name
                            ? ` · Approver: ${del.approverContact.name}`
                            : ""}
                        </p>
                      </div>
                      <Badge variant={badge.variant}>{badge.label}</Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Requests</CardTitle>
              <Link
                href="/portal/requests"
                className="inline-flex min-h-[44px] items-center rounded-md px-2 text-xs font-medium text-brand-primary hover:underline focus-visible:outline-none focus-visible:shadow-focus"
              >
                Submit request
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {requests.length === 0 ? (
              <p className="text-sm text-muted">
                No requests submitted for this project yet.
              </p>
            ) : (
              <ul className="space-y-3">
                {requests.map((req) => {
                  const badge = getRequestClassificationBadge(
                    req.classification
                  );
                  return (
                    <li
                      key={req.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-subtle bg-canvas px-3.5 py-3"
                    >
                      <div>
                        <p className="text-sm font-medium text-ink">
                          {req.title}
                        </p>
                        <p className="text-xs text-muted">
                          {req.status.replace("_", " ")}
                        </p>
                      </div>
                      <Badge variant={badge.variant}>{badge.label}</Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Confirmed Decisions & Client-Visible Communication Log */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <FileCheck
                className="h-4 w-4 text-emerald-solid"
                aria-hidden="true"
              />
              <CardTitle>Confirmed Decisions</CardTitle>
            </div>
            <CardDescription>
              Agreed project decisions and supporting context.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {decisionRecords.length === 0 ? (
              <p className="text-sm text-muted">
                No confirmed decisions recorded for this project yet.
              </p>
            ) : (
              <ul className="space-y-3">
                {decisionRecords.map((dec) => (
                  <li
                    key={dec.id}
                    className="rounded-lg border border-subtle bg-canvas p-3.5 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-ink">
                        {dec.title}
                      </p>
                      <Badge variant="emerald">Confirmed</Badge>
                    </div>
                    <p className="text-xs text-muted whitespace-pre-line">
                      {dec.description}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted pt-1">
                      <span>Decided {formatDate(dec.decisionDate)}</span>
                      {dec.supportingEvidence ? (
                        <span>Evidence: {dec.supportingEvidence}</span>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <MessageSquare
                className="h-4 w-4 text-brand-primary"
                aria-hidden="true"
              />
              <CardTitle>Communication Log</CardTitle>
            </div>
            <CardDescription>
              Client-visible updates and recaps shared by your agency.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {communicationLogs.length === 0 ? (
              <p className="text-sm text-muted">
                No communication logs shared for this project yet.
              </p>
            ) : (
              <ul className="space-y-3">
                {communicationLogs.map((log) => (
                  <li
                    key={log.id}
                    className="rounded-lg border border-subtle bg-canvas p-3.5 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="neutral">{log.channel}</Badge>
                        <span className="text-xs text-muted">
                          {formatDate(log.occurredAt || log.createdAt)}
                        </span>
                      </div>
                      {log.participants ? (
                        <span className="text-xs text-muted">
                          {log.participants}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-sm text-ink whitespace-pre-line">
                      {log.summary}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
