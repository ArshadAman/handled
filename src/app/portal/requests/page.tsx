"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  FileDiff,
  MessageSquarePlus,
  Plus,
  RefreshCw,
  Send,
  XCircle,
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
import { Input, Select, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { SkeletonCard } from "@/components/ui/Skeleton";
import {
  formatDate,
  formatMoney,
  getChangeOrderStatusBadge,
  getInputRequestStatusBadge,
  getRequestClassificationBadge,
  isDateOverdue,
  type PortalChangeOrder,
  type PortalInputRequest,
  type PortalProject,
  type PortalRequest,
} from "../_lib/portal-types";

export default function PortalRequestsPage() {
  const [requests, setRequests] = useState<PortalRequest[]>([]);
  const [changeOrders, setChangeOrders] = useState<PortalChangeOrder[]>([]);
  const [inputRequests, setInputRequests] = useState<PortalInputRequest[]>([]);
  const [projects, setProjects] = useState<PortalProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // New Request Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [projectId, setProjectId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Change Order Decision Modal
  const [selectedCO, setSelectedCO] = useState<PortalChangeOrder | null>(null);
  const [coDecision, setCoDecision] = useState<"APPROVED" | "REJECTED">(
    "APPROVED"
  );
  const [coFeedback, setCoFeedback] = useState("");
  const [coSubmitting, setCoSubmitting] = useState(false);
  const [coError, setCoError] = useState<string | null>(null);

  // Required Input Submission State
  const [inputDrafts, setInputDrafts] = useState<Record<string, string>>({});
  const [submittingInputId, setSubmittingInputId] = useState<string | null>(
    null
  );
  const [inputErrorMap, setInputErrorMap] = useState<Record<string, string>>(
    {}
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [reqRes, coRes, inputsRes, portalRes] = await Promise.all([
        fetch("/api/portal/requests"),
        fetch("/api/portal/change-orders"),
        fetch("/api/portal/inputs"),
        fetch("/api/portal"),
      ]);

      if (!reqRes.ok) {
        const err = await reqRes.json().catch(() => ({}));
        throw new Error(err?.error ?? "Unable to load requests.");
      }

      const reqJson = await reqRes.json();
      const list = Array.isArray(reqJson.requests) ? reqJson.requests : reqJson;
      setRequests(Array.isArray(list) ? list : []);

      if (coRes.ok) {
        const coJson = await coRes.json();
        setChangeOrders(
          Array.isArray(coJson.changeOrders) ? coJson.changeOrders : []
        );
      }

      if (inputsRes.ok) {
        const inJson = await inputsRes.json();
        setInputRequests(
          Array.isArray(inJson.inputRequests) ? inJson.inputRequests : []
        );
      }

      if (portalRes.ok) {
        const ovJson = await portalRes.json();
        const projList: PortalProject[] = Array.isArray(ovJson.projects)
          ? ovJson.projects
          : [];
        setProjects(projList);
        if (projList.length > 0) {
          setProjectId((prev) => prev || projList[0].id);
        }
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load requests."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCreateRequest(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;

    setSubmitError(null);
    if (!projectId) {
      setSubmitError("Please select a project.");
      return;
    }
    if (!title.trim() || !description.trim()) {
      setSubmitError("Please provide both a title and description.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/portal/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          title: title.trim(),
          description: description.trim(),
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error ?? "Could not submit request.");
      }

      const submittedTitle = title.trim();
      setModalOpen(false);
      setTitle("");
      setDescription("");
      setStatusNotice(
        `Request "${submittedTitle}" submitted. Your agency will review and classify its scope.`
      );
      await loadData();
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Failed to submit request."
      );
    } finally {
      setSubmitting(false);
    }
  }

  function openChangeOrderModal(
    co: PortalChangeOrder,
    mode: "APPROVED" | "REJECTED"
  ) {
    setSelectedCO(co);
    setCoDecision(mode);
    setCoFeedback("");
    setCoError(null);
  }

  async function handleChangeOrderDecision(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedCO || coSubmitting) return;

    if (coDecision === "REJECTED" && !coFeedback.trim()) {
      setCoError("Please share feedback explaining why you are rejecting this change order.");
      return;
    }

    setCoSubmitting(true);
    setCoError(null);
    try {
      const res = await fetch(
        `/api/portal/change-orders/${encodeURIComponent(selectedCO.id)}/decide`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            decision: coDecision,
            clientFeedback: coFeedback.trim() || null,
          }),
        }
      );

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error ?? "Could not record change order decision.");
      }

      const decidedTitle = selectedCO.title;
      const mode = coDecision;
      setSelectedCO(null);
      setStatusNotice(
        mode === "APPROVED"
          ? `Change order "${decidedTitle}" approved.`
          : `Change order "${decidedTitle}" rejected with your feedback.`
      );
      await loadData();
    } catch (err) {
      setCoError(
        err instanceof Error ? err.message : "Failed to submit decision."
      );
    } finally {
      setCoSubmitting(false);
    }
  }

  async function handleSubmitInput(inputItem: PortalInputRequest) {
    const responseText = (inputDrafts[inputItem.id] ?? "").trim();
    if (!responseText) {
      setInputErrorMap((prev) => ({
        ...prev,
        [inputItem.id]: "Please enter the requested information before submitting.",
      }));
      return;
    }

    setSubmittingInputId(inputItem.id);
    setInputErrorMap((prev) => ({ ...prev, [inputItem.id]: "" }));
    try {
      const res = await fetch(
        `/api/portal/inputs/${encodeURIComponent(inputItem.id)}/respond`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ response: responseText }),
        }
      );

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error ?? "Could not submit your response.");
      }

      setInputDrafts((prev) => ({ ...prev, [inputItem.id]: "" }));
      setStatusNotice(`Submitted input for "${inputItem.title}".`);
      await loadData();
    } catch (err) {
      setInputErrorMap((prev) => ({
        ...prev,
        [inputItem.id]:
          err instanceof Error ? err.message : "Failed to submit input.",
      }));
    } finally {
      setSubmittingInputId(null);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            Requests, Change Orders &amp; Inputs
          </h1>
          <p className="mt-1 text-sm text-muted">
            Review formal change orders, submit required project inputs, and track scope requests.
          </p>
        </div>

        <Button
          onClick={() => {
            setSubmitError(null);
            setModalOpen(true);
          }}
          leftIcon={<Plus className="h-4 w-4" />}
          disabled={projects.length === 0}
        >
          New request
        </Button>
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
              Couldn&apos;t load requests
            </p>
            <p className="mt-1 text-sm text-muted">{error}</p>
            <div className="mt-5">
              <Button
                onClick={loadData}
                leftIcon={<RefreshCw className="h-4 w-4" />}
              >
                Retry
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Change Orders Section */}
          <section
            id="change-orders"
            aria-labelledby="change-orders-heading"
            className="space-y-4"
          >
            <div className="flex items-center gap-2">
              <FileDiff className="h-5 w-5 text-brand-primary" aria-hidden="true" />
              <h2
                id="change-orders-heading"
                className="text-lg font-semibold tracking-tight text-ink"
              >
                Change Orders
              </h2>
            </div>

            {changeOrders.length === 0 ? (
              <Card>
                <CardContent className="py-6 text-sm text-muted">
                  No change orders have been issued for your projects.
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {changeOrders.map((co) => {
                  const badge = getChangeOrderStatusBadge(co.status);
                  const canDecide = co.status === "PENDING_CLIENT_APPROVAL";
                  return (
                    <Card key={co.id}>
                      <CardHeader>
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <CardTitle>{co.title}</CardTitle>
                              <Badge variant={badge.variant} dot>
                                {badge.label}
                              </Badge>
                            </div>
                            <CardDescription className="mt-1">
                              {co.project?.name ? `${co.project.name} · ` : ""}
                              {co.submittedAt
                                ? `Submitted ${formatDate(co.submittedAt)}`
                                : `Created ${formatDate(co.createdAt)}`}
                            </CardDescription>
                          </div>
                          <div className="rounded-lg border border-subtle bg-canvas px-3.5 py-2 text-right">
                            <p className="text-xs text-muted">Proposed Price</p>
                            <p className="font-mono text-base font-bold text-ink">
                              {formatMoney(co.proposedPriceMinor, co.currency)}
                            </p>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-2">
                          <div>
                            <p className="text-xs font-medium uppercase tracking-wider text-muted">
                              Description
                            </p>
                            <p className="mt-1 text-sm text-ink whitespace-pre-line">
                              {co.description}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs font-medium uppercase tracking-wider text-muted">
                              Reason
                            </p>
                            <p className="mt-1 text-sm text-ink whitespace-pre-line">
                              {co.reason}
                            </p>
                          </div>
                        </div>

                        <div className="rounded-xl border border-subtle bg-canvas p-3.5 space-y-2.5">
                          <div>
                            <p className="text-xs font-medium uppercase tracking-wider text-muted">
                              Additional Deliverables
                            </p>
                            <p className="mt-0.5 text-sm text-ink whitespace-pre-line">
                              {co.additionalDeliverables}
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-subtle pt-2.5 text-xs">
                            <div>
                              <span className="text-muted">Delivery impact: </span>
                              <span className="font-medium text-ink">
                                {co.deliveryImpact}
                              </span>
                            </div>
                            <div>
                              <span className="text-muted">Additional duration: </span>
                              <span className="font-mono font-medium text-ink">
                                {typeof co.additionalDurationDays === "number"
                                  ? `${co.additionalDurationDays} day${
                                      co.additionalDurationDays === 1 ? "" : "s"
                                    }`
                                  : "No schedule change"}
                              </span>
                            </div>
                          </div>
                        </div>

                        {co.clientFeedback ? (
                          <div className="rounded-lg border border-subtle bg-subtle/50 px-3.5 py-2.5 text-sm">
                            <span className="font-medium text-ink">
                              Your feedback:{" "}
                            </span>
                            <span className="text-muted">{co.clientFeedback}</span>
                          </div>
                        ) : null}

                        {canDecide ? (
                          <div className="flex flex-wrap items-center gap-3 pt-1">
                            <Button
                              variant="primary"
                              onClick={() => openChangeOrderModal(co, "APPROVED")}
                              leftIcon={<CheckCircle2 className="h-4 w-4" />}
                            >
                              Approve change order
                            </Button>
                            <Button
                              variant="outline"
                              onClick={() => openChangeOrderModal(co, "REJECTED")}
                              leftIcon={<XCircle className="h-4 w-4" />}
                            >
                              Reject
                            </Button>
                          </div>
                        ) : null}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </section>

          {/* Required Inputs Section */}
          <section
            id="required-inputs"
            aria-labelledby="required-inputs-heading"
            className="space-y-4"
          >
            <div className="flex items-center gap-2">
              <ClipboardList
                className="h-5 w-5 text-brand-primary"
                aria-hidden="true"
              />
              <h2
                id="required-inputs-heading"
                className="text-lg font-semibold tracking-tight text-ink"
              >
                Required Inputs
              </h2>
            </div>

            {inputRequests.length === 0 ? (
              <Card>
                <CardContent className="py-6 text-sm text-muted">
                  No pending or past input requests from your agency.
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {inputRequests.map((item) => {
                  const badge = getInputRequestStatusBadge(item.status);
                  const isPending = item.status === "PENDING";
                  const overdue = isPending && isDateOverdue(item.dueAt);
                  const itemError = inputErrorMap[item.id];

                  return (
                    <Card key={item.id}>
                      <CardHeader>
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <CardTitle>{item.title}</CardTitle>
                              <Badge variant={badge.variant} dot>
                                {badge.label}
                              </Badge>
                              {overdue ? (
                                <Badge variant="rose">Overdue</Badge>
                              ) : null}
                            </div>
                            <CardDescription className="mt-1">
                              {item.project?.name ? `${item.project.name} · ` : ""}
                              {item.dueAt ? (
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                                  Due {formatDate(item.dueAt)}
                                </span>
                              ) : (
                                `Requested ${formatDate(item.createdAt)}`
                              )}
                              {item.assignedContact?.name
                                ? ` · Assigned to ${item.assignedContact.name}`
                                : ""}
                            </CardDescription>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <p className="text-sm text-muted whitespace-pre-line">
                          {item.description}
                        </p>

                        <div className="rounded-lg border border-subtle bg-canvas p-3 text-sm">
                          <span className="font-medium text-ink">
                            What is needed:{" "}
                          </span>
                          <span className="text-muted">{item.requiredInfo}</span>
                        </div>

                        {isPending ? (
                          <div className="space-y-3 border-t border-subtle pt-3">
                            {itemError ? (
                              <div
                                role="alert"
                                className="rounded-lg border border-rose-border bg-rose-bg px-3.5 py-2.5 text-sm text-rose-text"
                              >
                                {itemError}
                              </div>
                            ) : null}

                            <Textarea
                              label="Your response"
                              placeholder="Provide the requested details, links, or confirmation..."
                              value={inputDrafts[item.id] ?? ""}
                              onChange={(e) => {
                                setInputDrafts((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.value,
                                }));
                                if (itemError) {
                                  setInputErrorMap((prev) => ({
                                    ...prev,
                                    [inputItemIdSafe(item.id)]: "",
                                  }));
                                }
                              }}
                            />
                            <div className="flex justify-end">
                              <Button
                                variant="primary"
                                isLoading={submittingInputId === item.id}
                                loadingText="Submitting..."
                                onClick={() => handleSubmitInput(item)}
                                leftIcon={<Send className="h-4 w-4" />}
                              >
                                Submit input
                              </Button>
                            </div>
                          </div>
                        ) : item.response ? (
                          <div className="rounded-lg border border-emerald-border bg-emerald-bg p-3 text-sm text-emerald-text">
                            <p className="font-semibold">
                              Submitted response
                              {item.submittedAt
                                ? ` (${formatDate(item.submittedAt)})`
                                : ""}
                            </p>
                            <p className="mt-1 whitespace-pre-line">
                              {item.response}
                            </p>
                          </div>
                        ) : null}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </section>

          {/* Scope Requests Section */}
          <section
            aria-labelledby="scope-requests-heading"
            className="space-y-4"
          >
            <div className="flex items-center gap-2">
              <MessageSquarePlus
                className="h-5 w-5 text-brand-primary"
                aria-hidden="true"
              />
              <h2
                id="scope-requests-heading"
                className="text-lg font-semibold tracking-tight text-ink"
              >
                Scope Requests
              </h2>
            </div>

            {requests.length === 0 ? (
              <EmptyState
                icon={<MessageSquarePlus className="h-6 w-6" />}
                title="No requests yet"
                description="Need a change, new feature, or support item? Submit a request and your agency will triage it cleanly."
                action={
                  projects.length > 0 ? (
                    <Button
                      onClick={() => setModalOpen(true)}
                      leftIcon={<Plus className="h-4 w-4" />}
                    >
                      Submit your first request
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <div className="space-y-4">
                {requests.map((req) => {
                  const classBadge = getRequestClassificationBadge(
                    req.classification
                  );
                  const projectName = req.project?.name ?? req.projectName;
                  return (
                    <Card key={req.id}>
                      <CardHeader>
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                          <div>
                            <CardTitle>{req.title}</CardTitle>
                            <CardDescription className="mt-1">
                              {projectName ? `${projectName} · ` : ""}
                              Submitted {formatDate(req.createdAt)}
                            </CardDescription>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant={classBadge.variant} dot>
                              {classBadge.label}
                            </Badge>
                            <Badge variant="neutral">
                              {req.status.replace("_", " ")}
                            </Badge>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <p className="text-sm text-muted whitespace-pre-line">
                          {req.description}
                        </p>
                        {typeof req.estimatedMinor === "number" &&
                        req.estimatedMinor > 0 ? (
                          <div className="inline-flex items-center gap-2 rounded-lg border border-amber-border bg-amber-bg px-3 py-1.5 text-xs font-medium text-amber-text">
                            <span>Estimated additional cost:</span>
                            <span className="font-mono font-semibold">
                              {formatMoney(req.estimatedMinor, req.currency)}
                            </span>
                          </div>
                        ) : null}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      {/* New Request Modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          if (!submitting) setModalOpen(false);
        }}
        title="Submit a request"
        description="Your agency will review whether this is in-scope or requires an estimate."
      >
        <form onSubmit={handleCreateRequest} className="space-y-4">
          {submitError ? (
            <div
              role="alert"
              className="rounded-lg border border-rose-border bg-rose-bg px-3.5 py-2.5 text-sm text-rose-text"
            >
              {submitError}
            </div>
          ) : null}

          <Select
            label="Project"
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            required
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>

          <Input
            label="Request title"
            placeholder="e.g. Add Razorpay UPI option on checkout"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (submitError) setSubmitError(null);
            }}
            required
          />

          <Textarea
            label="Details"
            placeholder="Describe what you need and any target deadline..."
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              if (submitError) setSubmitError(null);
            }}
            required
          />

          <div className="flex flex-wrap justify-end gap-3 pt-2">
            <Button
              variant="ghost"
              onClick={() => setModalOpen(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={submitting}
              loadingText="Submitting..."
            >
              Submit request
            </Button>
          </div>
        </form>
      </Modal>

      {/* Change Order Decision Modal */}
      <Modal
        open={Boolean(selectedCO)}
        onClose={() => {
          if (!coSubmitting) setSelectedCO(null);
        }}
        title={
          coDecision === "APPROVED"
            ? `Approve ${selectedCO?.title ?? "Change Order"}`
            : `Reject ${selectedCO?.title ?? "Change Order"}`
        }
        description={
          coDecision === "APPROVED"
            ? `Confirm approval for ${
                selectedCO
                  ? formatMoney(
                      selectedCO.proposedPriceMinor,
                      selectedCO.currency
                    )
                  : ""
              }. Your agency will proceed with these deliverables.`
            : "Please share your reason so your agency can revise or close this change order."
        }
      >
        <form onSubmit={handleChangeOrderDecision} className="space-y-4">
          {coError ? (
            <div
              role="alert"
              className="rounded-lg border border-rose-border bg-rose-bg px-3.5 py-2.5 text-sm text-rose-text"
            >
              {coError}
            </div>
          ) : null}

          <Textarea
            label={
              coDecision === "APPROVED"
                ? "Optional approval note"
                : "Reason for rejection"
            }
            placeholder={
              coDecision === "APPROVED"
                ? "Approved—please proceed."
                : "Let us know what needs to change..."
            }
            value={coFeedback}
            onChange={(e) => {
              setCoFeedback(e.target.value);
              if (coError) setCoError(null);
            }}
            required={coDecision === "REJECTED"}
          />

          <div className="flex flex-wrap justify-end gap-3 pt-2">
            <Button
              variant="ghost"
              onClick={() => setSelectedCO(null)}
              disabled={coSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant={coDecision === "APPROVED" ? "primary" : "danger"}
              isLoading={coSubmitting}
              loadingText="Submitting..."
            >
              {coDecision === "APPROVED"
                ? "Confirm approval"
                : "Confirm rejection"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function inputItemIdSafe(id: string): string {
  return id;
}
