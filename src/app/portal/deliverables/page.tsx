"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  MessageSquareWarning,
  RefreshCw,
  Repeat,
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
import { Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { SkeletonCard } from "@/components/ui/Skeleton";
import {
  formatDate,
  getDeliverableStatusBadge,
  isDateOverdue,
  type PortalDeliverable,
} from "../_lib/portal-types";

export default function PortalDeliverablesPage() {
  const [deliverables, setDeliverables] = useState<PortalDeliverable[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selected, setSelected] = useState<PortalDeliverable | null>(null);
  const [decision, setDecision] = useState<"APPROVED" | "CHANGES_REQUESTED">(
    "APPROVED"
  );
  const [feedback, setFeedback] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const loadDeliverables = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/portal/deliverables");
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error ?? "Unable to load deliverables.");
      }
      const json = await res.json();
      const list = Array.isArray(json.deliverables) ? json.deliverables : json;
      setDeliverables(
        Array.isArray(list)
          ? list.filter((d: PortalDeliverable) => d.status !== "DRAFT")
          : []
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load deliverables."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDeliverables();
  }, [loadDeliverables]);

  function openDecisionModal(
    item: PortalDeliverable,
    mode: "APPROVED" | "CHANGES_REQUESTED"
  ) {
    setSelected(item);
    setDecision(mode);
    setFeedback("");
    setSubmitError(null);
  }

  async function handleDownload(item: PortalDeliverable, versionId: string) {
    setDownloadingId(versionId);
    try {
      const res = await fetch(
        `/api/portal/deliverables?deliverableId=${encodeURIComponent(
          item.id
        )}&downloadVersionId=${encodeURIComponent(versionId)}`
      );
      if (!res.ok) {
        throw new Error("Could not fetch download link.");
      }
      const json = await res.json();
      const url =
        typeof json.download === "string"
          ? json.download
          : json.download?.downloadUrl ?? json.download?.url;
      if (url) {
        window.open(url, "_blank", "noopener,noreferrer");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to download deliverable."
      );
    } finally {
      setDownloadingId(null);
    }
  }

  async function handleSubmitDecision(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selected || submitting) return;

    if (decision === "CHANGES_REQUESTED" && !feedback.trim()) {
      setSubmitError("Please describe the changes you'd like to request.");
      return;
    }

    const latestVersion =
      selected.latestVersion ?? selected.versions?.[0] ?? null;

    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch("/api/portal/deliverables", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deliverableId: selected.id,
          decision,
          feedback: feedback.trim() || null,
          versionId: latestVersion?.id,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error ?? "Could not record your decision.");
      }

      const decidedTitle = selected.title;
      const decidedVersion = selected.currentVersionNumber;
      const decidedMode = decision;
      setSelected(null);
      setStatusNotice(
        decidedMode === "APPROVED"
          ? `Approved "${decidedTitle}" (v${decidedVersion}). Your sign-off is recorded.`
          : `Requested changes for "${decidedTitle}" (v${decidedVersion}). Your agency has been notified.`
      );
      await loadDeliverables();
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Failed to submit decision."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          Deliverables
        </h1>
        <p className="mt-1 text-sm text-muted">
          Review shared deliverable versions, check approval SLAs and revision rounds, and record your sign-off or change requests.
        </p>
      </div>

      {statusNotice ? (
        <div
          role="status"
          className="rounded-xl border border-emerald-border bg-emerald-bg px-4 py-3 text-sm font-medium text-emerald-text"
        >
          {statusNotice}
        </div>
      ) : null}

      {loading ? (
        <div className="space-y-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : error ? (
        <Card>
          <CardContent className="py-10 text-center">
            <p className="text-base font-semibold text-ink">
              Couldn&apos;t load deliverables
            </p>
            <p className="mt-1 text-sm text-muted">{error}</p>
            <div className="mt-5">
              <Button
                onClick={loadDeliverables}
                leftIcon={<RefreshCw className="h-4 w-4" />}
              >
                Retry
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : deliverables.length === 0 ? (
        <EmptyState
          icon={<FileCheck2 className="h-6 w-6" />}
          title="No deliverables shared yet"
          description="When your agency shares a deliverable version for review, it will appear here."
        />
      ) : (
        <div className="space-y-4">
          {deliverables.map((item) => {
            const badge = getDeliverableStatusBadge(item.status);
            const canDecide = item.status === "IN_REVIEW";
            const latestVersion =
              item.latestVersion ?? item.versions?.[0] ?? null;
            const projectName = item.project?.name ?? item.projectName;
            const overdue =
              canDecide && isDateOverdue(item.approvalDueAt);
            const revisionCount = item.revisionCount ?? 0;
            const revisionAllowance = item.revisionAllowance;
            const currentRound = revisionCount + 1;

            return (
              <Card key={item.id}>
                <CardHeader>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle>{item.title}</CardTitle>
                        <Badge variant="neutral">
                          v{item.currentVersionNumber}
                        </Badge>
                        <Badge variant={badge.variant} dot>
                          {badge.label}
                        </Badge>
                        {overdue ? (
                          <Badge variant="rose">SLA Overdue</Badge>
                        ) : null}
                      </div>
                      <CardDescription className="mt-1">
                        {projectName ? `${projectName} · ` : ""}
                        Updated {formatDate(item.updatedAt)}
                      </CardDescription>
                    </div>

                    {latestVersion?.downloadUrl ? (
                      <a
                        href={latestVersion.downloadUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-subtle bg-subtle/60 px-3.5 text-sm font-medium text-ink transition-colors hover:bg-subtle focus-visible:outline-none focus-visible:shadow-focus"
                      >
                        <Download className="h-4 w-4" aria-hidden="true" />
                        <span>Download v{item.currentVersionNumber}</span>
                      </a>
                    ) : latestVersion ? (
                      <Button
                        variant="outline"
                        size="sm"
                        isLoading={downloadingId === latestVersion.id}
                        loadingText="Preparing..."
                        onClick={() => handleDownload(item, latestVersion.id)}
                        leftIcon={<Download className="h-4 w-4" />}
                      >
                        Download v{item.currentVersionNumber}
                      </Button>
                    ) : null}
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  {item.description ? (
                    <p className="text-sm text-muted">{item.description}</p>
                  ) : null}

                  {/* Governance Metadata: Named Approver, SLA Due Date, Revision Round */}
                  <div className="grid gap-3 rounded-xl border border-subtle bg-canvas p-3.5 sm:grid-cols-3">
                    <div className="flex items-start gap-2.5">
                      <UserCheck
                        className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="text-xs font-medium text-muted">
                          Designated Approver
                        </p>
                        <p className="text-sm font-semibold text-ink">
                          {item.approverContact?.name ?? "Any authorized contact"}
                        </p>
                        {item.approverContact?.roleTitle ? (
                          <p className="text-xs text-muted">
                            {item.approverContact.roleTitle}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5">
                      <Clock
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          overdue ? "text-rose-solid" : "text-amber-solid"
                        }`}
                        aria-hidden="true"
                      />
                      <div>
                        <p className="text-xs font-medium text-muted">
                          Approval SLA Due
                        </p>
                        <p
                          className={`text-sm font-semibold ${
                            overdue ? "text-rose-text" : "text-ink"
                          }`}
                        >
                          {item.approvalDueAt
                            ? formatDate(item.approvalDueAt)
                            : "No deadline set"}
                        </p>
                        {typeof item.slaHours === "number" ? (
                          <p className="text-xs text-muted">
                            {item.slaHours}h review window
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5">
                      <Repeat
                        className="mt-0.5 h-4 w-4 shrink-0 text-muted"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="text-xs font-medium text-muted">
                          Revision Round
                        </p>
                        <p className="text-sm font-semibold text-ink">
                          {typeof revisionAllowance === "number" &&
                          revisionAllowance > 0
                            ? `Round ${currentRound} of ${revisionAllowance}`
                            : `Round ${currentRound} (${revisionCount} used)`}
                        </p>
                        {typeof revisionAllowance === "number" &&
                        revisionCount >= revisionAllowance ? (
                          <p className="text-xs text-amber-text">
                            Included allowance reached
                          </p>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  {item.revisionExceptionNote ? (
                    <div className="flex items-start gap-2.5 rounded-lg border border-amber-border bg-amber-bg p-3 text-sm text-amber-text">
                      <AlertTriangle
                        className="mt-0.5 h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      <div>
                        <span className="font-semibold">
                          Revision exception note:{" "}
                        </span>
                        <span>{item.revisionExceptionNote}</span>
                      </div>
                    </div>
                  ) : null}

                  {latestVersion?.notes ? (
                    <div className="rounded-lg border border-subtle bg-canvas p-3 text-sm text-ink">
                      <span className="font-medium">Version notes: </span>
                      <span className="text-muted">{latestVersion.notes}</span>
                    </div>
                  ) : null}

                  {canDecide ? (
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <Button
                        variant="primary"
                        onClick={() => openDecisionModal(item, "APPROVED")}
                        leftIcon={<CheckCircle2 className="h-4 w-4" />}
                      >
                        Approve v{item.currentVersionNumber}
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() =>
                          openDecisionModal(item, "CHANGES_REQUESTED")
                        }
                        leftIcon={<MessageSquareWarning className="h-4 w-4" />}
                      >
                        Request changes
                      </Button>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => {
          if (!submitting) setSelected(null);
        }}
        title={
          decision === "APPROVED"
            ? `Approve ${selected?.title ?? "Deliverable"}`
            : `Request changes on ${selected?.title ?? "Deliverable"}`
        }
        description={
          decision === "APPROVED"
            ? `Confirm sign-off for version v${
                selected?.currentVersionNumber ?? 1
              }. This is recorded in the project audit log.`
            : "Share clear feedback so the agency team can prepare the next version."
        }
      >
        <form onSubmit={handleSubmitDecision} className="space-y-4">
          {submitError ? (
            <div
              role="alert"
              className="rounded-lg border border-rose-border bg-rose-bg px-3.5 py-2.5 text-sm text-rose-text"
            >
              {submitError}
            </div>
          ) : null}

          <Textarea
            label={
              decision === "APPROVED"
                ? "Optional approval note"
                : "Requested changes"
            }
            placeholder={
              decision === "APPROVED"
                ? "Looks great—ready to ship."
                : "Please adjust the hero spacing and update the footer copy..."
            }
            value={feedback}
            onChange={(e) => {
              setFeedback(e.target.value);
              if (submitError) setSubmitError(null);
            }}
            required={decision === "CHANGES_REQUESTED"}
          />

          <div className="flex flex-wrap justify-end gap-3 pt-2">
            <Button
              variant="ghost"
              onClick={() => setSelected(null)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant={decision === "APPROVED" ? "primary" : "danger"}
              isLoading={submitting}
              loadingText="Submitting..."
            >
              {decision === "APPROVED"
                ? "Confirm approval"
                : "Submit change request"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
