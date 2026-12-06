"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Loader2,
  Plus,
  Send,
  ArrowRightCircle,
  ShieldAlert,
  ClipboardCheck,
  FileSignature,
  AlertTriangle,
} from "lucide-react";
import { StatusBadge } from "./StatusBadge";
import {
  apiFetch,
  formatCurrencyMinor,
  formatDate,
  formatEnumLabel,
  unwrapEntity,
} from "./agency-utils";

export interface ClientContactOption {
  id: string;
  name: string;
  email: string;
  isPrimary?: boolean;
}

export interface ChangeOrderItem {
  id: string;
  title: string;
  description: string;
  reason: string;
  additionalDeliverables: string;
  proposedPriceMinor: number;
  currency: string;
  deliveryImpact: string;
  additionalDurationDays?: number | null;
  revisionAllowance?: number | null;
  status: string;
  clientRequestId?: string | null;
  createdAt: string;
}

export interface InputRequestItem {
  id: string;
  title: string;
  description: string;
  requiredInfo: string;
  status: string;
  waitingOnClientReason?: string;
  dueAt?: string | null;
  assignedContactId?: string | null;
  assignedContact?: { id: string; name: string; email: string } | null;
  submittedResponse?: string | null;
}

export interface DecisionRecordItem {
  id: string;
  title: string;
  description: string;
  confirmationStatus: string;
  decisionDate: string;
  supportingEvidence?: string | null;
  confirmedAt?: string | null;
}

export interface OnboardingItemData {
  id: string;
  category: string;
  title: string;
  description?: string | null;
  status: "PENDING" | "COMPLETED" | "NOT_APPLICABLE";
  notes?: string | null;
}

export interface ProjectOnboardingData {
  id: string;
  agreedScope?: string | null;
  deliverablesSummary?: string | null;
  pricingSummary?: string | null;
  paymentTerms?: string | null;
  assumptions?: string | null;
  exclusions?: string | null;
  primaryContactId?: string | null;
  authorizedApproverId?: string | null;
  communicationPrefs?: string | null;
  approvalProcess?: string | null;
  items: OnboardingItemData[];
  progress: {
    totalItems: number;
    completedItems: number;
    notApplicableItems: number;
    pendingItems: number;
    applicableItems: number;
    progressPercent: number;
  };
}

export interface DeliverableGovernanceItem {
  id: string;
  title: string;
  status: string;
  currentVersionNumber: number;
  approverContactId?: string | null;
  slaHours?: number | null;
  approvalDueAt?: string | null;
  revisionAllowance?: number | null;
  revisionCount?: number;
  revisionExceptionNote?: string | null;
  waitingOnClientReason?: string;
}

/* ==========================================================================
   1. Change Orders Panel
   ========================================================================== */
export function ProjectChangeOrdersPanel({
  projectId,
  currency,
  changeOrders,
  convertibleRequests,
  onRefresh,
}: {
  projectId: string;
  currency: string;
  changeOrders: ChangeOrderItem[];
  convertibleRequests: Array<{
    id: string;
    title: string;
    description: string;
    classification: string;
    status: string;
  }>;
  onRefresh: () => Promise<void>;
}) {
  const [showForm, setShowForm] = useState(false);
  const [selectedRequestId, setSelectedRequestId] = useState<string>("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [reason, setReason] = useState("");
  const [additionalDeliverables, setAdditionalDeliverables] = useState("");
  const [priceMajor, setPriceMajor] = useState("");
  const [deliveryImpact, setDeliveryImpact] = useState("");
  const [durationDays, setDurationDays] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function startFromRequest(req: { id: string; title: string; description: string }) {
    setSelectedRequestId(req.id);
    setTitle(`Change Order: ${req.title}`);
    setDescription(req.description);
    setReason("Additional scope requested by client");
    setAdditionalDeliverables(req.title);
    setDeliveryImpact("Adds scope outside original statement of work");
    setShowForm(true);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const proposedPriceMinor = Math.round(Number(priceMajor || 0) * 100);
    if (!Number.isFinite(proposedPriceMinor) || proposedPriceMinor < 0) {
      setError("Please enter a valid proposed price.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch("/api/change-orders", {
        method: "POST",
        body: JSON.stringify({
          projectId,
          clientRequestId: selectedRequestId || undefined,
          convertFromRequest: Boolean(selectedRequestId),
          title: title.trim(),
          description: description.trim(),
          reason: reason.trim(),
          additionalDeliverables: additionalDeliverables.trim(),
          proposedPriceMinor,
          currency,
          deliveryImpact: deliveryImpact.trim(),
          additionalDurationDays: durationDays ? Number(durationDays) : null,
        }),
      });
      setTitle("");
      setDescription("");
      setReason("");
      setAdditionalDeliverables("");
      setPriceMajor("");
      setDeliveryImpact("");
      setDurationDays("");
      setSelectedRequestId("");
      setShowForm(false);
      setNotice("Change order created.");
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create change order.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmitToClient(id: string) {
    if (busyId) return;
    setBusyId(id);
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/api/change-orders/${id}/submit`, { method: "POST" });
      setNotice("Change order submitted to client for approval.");
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit change order.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleConvertToTasks(id: string) {
    if (busyId) return;
    setBusyId(id);
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/api/change-orders/${id}/convert`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      setNotice("Approved change order converted to project tasks.");
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to convert change order to tasks.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-ink">Change Orders</h3>
          <p className="text-xs text-muted">
            Convert out-of-scope requests into priced change orders and track client approval.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setSelectedRequestId("");
            setShowForm((v) => !v);
          }}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-on-brand hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
        >
          <Plus className="h-4 w-4" aria-hidden={true} />
          <span>{showForm ? "Cancel" : "New Change Order"}</span>
        </button>
      </div>

      {error ? (
        <div role="alert" className="rounded-xl border border-rose-border bg-rose-bg p-3 text-xs text-rose-text">
          {error}
        </div>
      ) : null}

      {notice ? (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-border bg-emerald-bg p-3 text-xs text-emerald-text">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden={true} />
          <span>{notice}</span>
        </div>
      ) : null}

      {convertibleRequests.length > 0 && !showForm ? (
        <div className="rounded-xl border border-amber-border bg-amber-bg p-4 space-y-2">
          <p className="text-xs font-semibold text-amber-text">
            Requests flagged as Additional Work / Pricing Required
          </p>
          <ul className="space-y-2">
            {convertibleRequests.map((req) => (
              <li
                key={req.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-border bg-surface px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink">{req.title}</p>
                  <p className="text-xs text-muted truncate">{req.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => startFromRequest(req)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-subtle bg-canvas px-3 py-1.5 text-xs font-semibold text-ink hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                >
                  <FileSignature className="h-3.5 w-3.5 text-brand-primary" aria-hidden={true} />
                  <span>Convert to Change Order</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {showForm ? (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-subtle bg-surface p-5 shadow-xs grid grid-cols-1 gap-4 sm:grid-cols-2"
        >
          <div className="sm:col-span-2">
            <label htmlFor="co-title" className="block text-xs font-medium text-muted mb-1">
              Change Order Title <span className="text-rose-text">*</span>
            </label>
            <input
              id="co-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Phase 2 Multi-language Landing Pages"
              className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="co-desc" className="block text-xs font-medium text-muted mb-1">
              Description <span className="text-rose-text">*</span>
            </label>
            <textarea
              id="co-desc"
              rows={2}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            />
          </div>

          <div>
            <label htmlFor="co-reason" className="block text-xs font-medium text-muted mb-1">
              Reason <span className="text-rose-text">*</span>
            </label>
            <input
              id="co-reason"
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Client requested additional scope"
              className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            />
          </div>

          <div>
            <label htmlFor="co-deliverables" className="block text-xs font-medium text-muted mb-1">
              Additional Deliverables <span className="text-rose-text">*</span>
            </label>
            <input
              id="co-deliverables"
              type="text"
              required
              value={additionalDeliverables}
              onChange={(e) => setAdditionalDeliverables(e.target.value)}
              placeholder="2 localized landing pages + QA"
              className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            />
          </div>

          <div>
            <label htmlFor="co-price" className="block text-xs font-medium text-muted mb-1">
              Proposed Price ({currency}) <span className="text-rose-text">*</span>
            </label>
            <input
              id="co-price"
              type="number"
              step="0.01"
              min="0"
              required
              value={priceMajor}
              onChange={(e) => setPriceMajor(e.target.value)}
              placeholder="15000"
              className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm font-mono text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            />
          </div>

          <div>
            <label htmlFor="co-duration" className="block text-xs font-medium text-muted mb-1">
              Additional Duration (Days)
            </label>
            <input
              id="co-duration"
              type="number"
              min="0"
              value={durationDays}
              onChange={(e) => setDurationDays(e.target.value)}
              placeholder="5"
              className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm font-mono text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="co-impact" className="block text-xs font-medium text-muted mb-1">
              Delivery Impact <span className="text-rose-text">*</span>
            </label>
            <input
              id="co-impact"
              type="text"
              required
              value={deliveryImpact}
              onChange={(e) => setDeliveryImpact(e.target.value)}
              placeholder="Extends launch target by 5 business days"
              className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            />
          </div>

          <div className="sm:col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-brand-primary px-5 py-2 text-sm font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden={true} /> : null}
              <span>Save Change Order</span>
            </button>
          </div>
        </form>
      ) : null}

      {changeOrders.length === 0 ? (
        <div className="rounded-xl border border-subtle bg-surface p-6 text-center text-sm text-muted">
          No change orders recorded for this project yet.
        </div>
      ) : (
        <ul className="space-y-3">
          {changeOrders.map((co) => {
            const isBusy = busyId === co.id;
            return (
              <li
                key={co.id}
                className="rounded-xl border border-subtle bg-surface p-4 shadow-xs space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold text-ink">{co.title}</h4>
                    <p className="mt-1 text-xs text-muted">{co.description}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-ink">
                      {formatCurrencyMinor(co.proposedPriceMinor, co.currency)}
                    </span>
                    <StatusBadge status={co.status} />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 text-xs text-muted sm:grid-cols-3">
                  <div>
                    <span className="font-semibold text-ink">Deliverables:</span>{" "}
                    {co.additionalDeliverables}
                  </div>
                  <div>
                    <span className="font-semibold text-ink">Impact:</span> {co.deliveryImpact}
                  </div>
                  <div>
                    <span className="font-semibold text-ink">Timeline:</span>{" "}
                    {co.additionalDurationDays != null
                      ? `+${co.additionalDurationDays} days`
                      : "No change"}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-subtle pt-3">
                  {co.status === "DRAFT" ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleSubmitToClient(co.id)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-brand-primary px-3.5 py-2 text-xs font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                    >
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden={true} />
                      ) : (
                        <Send className="h-3.5 w-3.5" aria-hidden={true} />
                      )}
                      <span>Submit to Client</span>
                    </button>
                  ) : null}
                  {co.status === "APPROVED" ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleConvertToTasks(co.id)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-emerald-border bg-emerald-bg px-3.5 py-2 text-xs font-semibold text-emerald-text hover:opacity-90 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                    >
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden={true} />
                      ) : (
                        <ArrowRightCircle className="h-3.5 w-3.5" aria-hidden={true} />
                      )}
                      <span>Convert to Tasks</span>
                    </button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* ==========================================================================
   2. Approvals, Revisions & Inputs Panel
   ========================================================================== */
export function ProjectApprovalsInputsPanel({
  projectId,
  clientId,
  waitingOnClientReason,
  contacts,
  deliverables,
  inputRequests,
  onRefresh,
}: {
  projectId: string;
  clientId: string;
  waitingOnClientReason: string;
  contacts: ClientContactOption[];
  deliverables: DeliverableGovernanceItem[];
  inputRequests: InputRequestItem[];
  onRefresh: () => Promise<void>;
}) {
  const [projectWaiting, setProjectWaiting] = useState(waitingOnClientReason);
  const [savingWaiting, setSavingWaiting] = useState(false);

  // Deliverable governance inline state
  const [editingDelId, setEditingDelId] = useState<string | null>(null);
  const [approverContactId, setApproverContactId] = useState("");
  const [slaHours, setSlaHours] = useState("48");
  const [revAllowance, setRevAllowance] = useState("2");
  const [revExceptionNote, setRevExceptionNote] = useState("");
  const [savingDel, setSavingDel] = useState(false);

  // New ClientInputRequest form
  const [showInputForm, setShowInputForm] = useState(false);
  const [reqTitle, setReqTitle] = useState("");
  const [reqDesc, setReqDesc] = useState("");
  const [reqInfo, setReqInfo] = useState("");
  const [reqContactId, setReqContactId] = useState("");
  const [reqDueAt, setReqDueAt] = useState("");
  const [creatingInput, setCreatingInput] = useState(false);
  const [completingInputId, setCompletingInputId] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleSaveProjectWaiting(nextReason: string) {
    setSavingWaiting(true);
    setError(null);
    setNotice(null);
    setProjectWaiting(nextReason);
    try {
      await apiFetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        body: JSON.stringify({ waitingOnClientReason: nextReason }),
      });
      setNotice(`Waiting-on-client status updated to ${formatEnumLabel(nextReason)}.`);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update waiting reason.");
    } finally {
      setSavingWaiting(false);
    }
  }

  function openDeliverableGovernance(d: DeliverableGovernanceItem) {
    setEditingDelId(d.id);
    setApproverContactId(d.approverContactId ?? contacts[0]?.id ?? "");
    setSlaHours(d.slaHours != null ? String(d.slaHours) : "48");
    setRevAllowance(d.revisionAllowance != null ? String(d.revisionAllowance) : "2");
    setRevExceptionNote(d.revisionExceptionNote ?? "");
  }

  async function handleSaveDeliverableGovernance(e: React.FormEvent) {
    e.preventDefault();
    if (!editingDelId || savingDel) return;
    setSavingDel(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/api/deliverables/${editingDelId}`, {
        method: "PATCH",
        body: JSON.stringify({
          approverContactId: approverContactId || null,
          slaHours: slaHours ? Number(slaHours) : null,
          revisionAllowance: revAllowance ? Number(revAllowance) : null,
          revisionExceptionNote: revExceptionNote.trim() || null,
        }),
      });
      setEditingDelId(null);
      setNotice("Deliverable approver, SLA, and revision settings saved.");
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update deliverable governance.");
    } finally {
      setSavingDel(false);
    }
  }

  async function handleCreateInputRequest(e: React.FormEvent) {
    e.preventDefault();
    if (creatingInput) return;
    setCreatingInput(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch("/api/input-requests", {
        method: "POST",
        body: JSON.stringify({
          clientId,
          projectId,
          title: reqTitle.trim(),
          description: reqDesc.trim(),
          requiredInfo: reqInfo.trim(),
          assignedContactId: reqContactId || null,
          dueAt: reqDueAt ? new Date(reqDueAt).toISOString() : null,
          waitingOnClientReason: "WAITING_INFO",
        }),
      });
      setReqTitle("");
      setReqDesc("");
      setReqInfo("");
      setReqDueAt("");
      setShowInputForm(false);
      setNotice("Client input request created.");
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create input request.");
    } finally {
      setCreatingInput(false);
    }
  }

  async function handleCompleteInputRequest(id: string) {
    if (completingInputId) return;
    setCompletingInputId(id);
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/api/input-requests/${id}/complete`, { method: "POST" });
      setNotice("Input request marked as completed.");
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to complete input request.");
    } finally {
      setCompletingInputId(null);
    }
  }

  return (
    <div className="space-y-6">
      {error ? (
        <div role="alert" className="rounded-xl border border-rose-border bg-rose-bg p-3 text-xs text-rose-text">
          {error}
        </div>
      ) : null}

      {notice ? (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-border bg-emerald-bg p-3 text-xs text-emerald-text">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden={true} />
          <span>{notice}</span>
        </div>
      ) : null}

      {/* Project Waiting-on-Client Reason */}
      <section className="rounded-xl border border-subtle bg-surface p-5 shadow-xs space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-ink">Waiting-on-Client Status</h3>
            <p className="text-xs text-muted">
              Flag when delivery is paused waiting for client approval, content, or credentials.
            </p>
          </div>
          <select
            aria-label="Waiting on client reason"
            disabled={savingWaiting}
            value={projectWaiting}
            onChange={(e) => handleSaveProjectWaiting(e.target.value)}
            className="min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-xs font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <option value="NONE">None (Not Blocked)</option>
            <option value="WAITING_APPROVAL">Waiting Approval</option>
            <option value="WAITING_CONTENT">Waiting Content</option>
            <option value="WAITING_CREDENTIALS">Waiting Credentials</option>
            <option value="WAITING_FEEDBACK">Waiting Feedback</option>
            <option value="WAITING_INFO">Waiting Info</option>
          </select>
        </div>
      </section>

      {/* Deliverable Approver, SLA & Revision Exceptions */}
      <section className="rounded-xl border border-subtle bg-surface p-5 shadow-xs space-y-4">
        <h3 className="text-sm font-semibold text-ink">
          Deliverable Approvers, SLAs &amp; Revision Limits
        </h3>
        {deliverables.length === 0 ? (
          <p className="text-xs text-muted">No deliverables yet.</p>
        ) : (
          <ul className="space-y-3">
            {deliverables.map((d) => {
              const approver = contacts.find((c) => c.id === d.approverContactId);
              const isEditing = editingDelId === d.id;
              return (
                <li key={d.id} className="rounded-lg border border-subtle bg-canvas p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-ink">{d.title}</p>
                      <p className="text-xs text-muted">
                        Approver: {approver ? approver.name : "Unassigned"} · SLA:{" "}
                        {d.slaHours ? `${d.slaHours}h` : "None"} · Revisions:{" "}
                        {d.revisionCount ?? 0}
                        {d.revisionAllowance != null ? ` / ${d.revisionAllowance}` : ""}
                      </p>
                      {d.revisionExceptionNote ? (
                        <p className="mt-1 text-xs font-medium text-amber-text">
                          Exception: {d.revisionExceptionNote}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={d.status} />
                      <button
                        type="button"
                        onClick={() =>
                          isEditing ? setEditingDelId(null) : openDeliverableGovernance(d)
                        }
                        className="min-h-[44px] rounded-lg border border-subtle bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                      >
                        {isEditing ? "Close" : "Configure"}
                      </button>
                    </div>
                  </div>

                  {isEditing ? (
                    <form
                      onSubmit={handleSaveDeliverableGovernance}
                      className="grid grid-cols-1 gap-3 border-t border-subtle pt-3 sm:grid-cols-2"
                    >
                      <div>
                        <label htmlFor={`del-app-${d.id}`} className="block text-xs font-medium text-muted mb-1">
                          Named Approver
                        </label>
                        <select
                          id={`del-app-${d.id}`}
                          value={approverContactId}
                          onChange={(e) => setApproverContactId(e.target.value)}
                          className="w-full min-h-[44px] rounded-lg border border-subtle bg-surface px-3 py-2 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                        >
                          <option value="">Unassigned</option>
                          {contacts.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} ({c.email})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label htmlFor={`del-sla-${d.id}`} className="block text-xs font-medium text-muted mb-1">
                          Approval SLA (Hours)
                        </label>
                        <input
                          id={`del-sla-${d.id}`}
                          type="number"
                          min="1"
                          value={slaHours}
                          onChange={(e) => setSlaHours(e.target.value)}
                          className="w-full min-h-[44px] rounded-lg border border-subtle bg-surface px-3 py-2 text-xs font-mono text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                        />
                      </div>

                      <div>
                        <label htmlFor={`del-rev-${d.id}`} className="block text-xs font-medium text-muted mb-1">
                          Revision Allowance
                        </label>
                        <input
                          id={`del-rev-${d.id}`}
                          type="number"
                          min="0"
                          value={revAllowance}
                          onChange={(e) => setRevAllowance(e.target.value)}
                          className="w-full min-h-[44px] rounded-lg border border-subtle bg-surface px-3 py-2 text-xs font-mono text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                        />
                      </div>

                      <div>
                        <label htmlFor={`del-exc-${d.id}`} className="block text-xs font-medium text-muted mb-1">
                          Revision Exception Note
                        </label>
                        <input
                          id={`del-exc-${d.id}`}
                          type="text"
                          value={revExceptionNote}
                          onChange={(e) => setRevExceptionNote(e.target.value)}
                          placeholder="e.g. Granted 1 extra courtesy round"
                          className="w-full min-h-[44px] rounded-lg border border-subtle bg-surface px-3 py-2 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                        />
                      </div>

                      <div className="sm:col-span-2 flex justify-end">
                        <button
                          type="submit"
                          disabled={savingDel}
                          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-brand-primary px-4 py-2 text-xs font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                        >
                          {savingDel ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden={true} /> : null}
                          <span>Save Settings</span>
                        </button>
                      </div>
                    </form>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Client Input Requests */}
      <section className="rounded-xl border border-subtle bg-surface p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-ink">Client Input Requests</h3>
            <p className="text-xs text-muted">
              Track copy, brand assets, or access needed from the client.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowInputForm((v) => !v)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-brand-primary px-3.5 py-2 text-xs font-semibold text-on-brand hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden={true} />
            <span>{showInputForm ? "Cancel" : "Request Client Input"}</span>
          </button>
        </div>

        {showInputForm ? (
          <form onSubmit={handleCreateInputRequest} className="grid grid-cols-1 gap-3 rounded-lg border border-subtle bg-canvas p-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="inp-title" className="block text-xs font-medium text-muted mb-1">
                Title <span className="text-rose-text">*</span>
              </label>
              <input
                id="inp-title"
                type="text"
                required
                value={reqTitle}
                onChange={(e) => setReqTitle(e.target.value)}
                placeholder="e.g. Brand Logo SVG & Font License"
                className="w-full min-h-[44px] rounded-lg border border-subtle bg-surface px-3 py-2 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="inp-desc" className="block text-xs font-medium text-muted mb-1">
                Description <span className="text-rose-text">*</span>
              </label>
              <input
                id="inp-desc"
                type="text"
                required
                value={reqDesc}
                onChange={(e) => setReqDesc(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-subtle bg-surface px-3 py-2 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="inp-req" className="block text-xs font-medium text-muted mb-1">
                Required Info / Deliverable <span className="text-rose-text">*</span>
              </label>
              <input
                id="inp-req"
                type="text"
                required
                value={reqInfo}
                onChange={(e) => setReqInfo(e.target.value)}
                placeholder="Share Google Drive link or upload via portal"
                className="w-full min-h-[44px] rounded-lg border border-subtle bg-surface px-3 py-2 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              />
            </div>
            <div>
              <label htmlFor="inp-contact" className="block text-xs font-medium text-muted mb-1">
                Assigned Contact
              </label>
              <select
                id="inp-contact"
                value={reqContactId}
                onChange={(e) => setReqContactId(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-subtle bg-surface px-3 py-2 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                <option value="">Any Contact</option>
                {contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="inp-due" className="block text-xs font-medium text-muted mb-1">
                Due Date
              </label>
              <input
                id="inp-due"
                type="date"
                value={reqDueAt}
                onChange={(e) => setReqDueAt(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-subtle bg-surface px-3 py-2 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              />
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={creatingInput}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-brand-primary px-4 py-2 text-xs font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                {creatingInput ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden={true} /> : null}
                <span>Send Input Request</span>
              </button>
            </div>
          </form>
        ) : null}

        {inputRequests.length === 0 ? (
          <p className="text-xs text-muted">No client input requests yet.</p>
        ) : (
          <ul className="space-y-2.5">
            {inputRequests.map((ir) => (
              <li
                key={ir.id}
                className="flex flex-col gap-2 rounded-lg border border-subtle bg-canvas p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-ink">{ir.title}</p>
                    <StatusBadge status={ir.status} />
                  </div>
                  <p className="text-xs text-muted">{ir.requiredInfo}</p>
                  {ir.submittedResponse ? (
                    <p className="rounded bg-surface px-2.5 py-1.5 text-xs text-ink border border-subtle">
                      Client response: {ir.submittedResponse}
                    </p>
                  ) : null}
                </div>
                {ir.status !== "COMPLETED" ? (
                  <button
                    type="button"
                    disabled={completingInputId !== null}
                    onClick={() => handleCompleteInputRequest(ir.id)}
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg border border-emerald-border bg-emerald-bg px-3 py-1.5 text-xs font-semibold text-emerald-text hover:opacity-90 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                  >
                    {completingInputId === ir.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden={true} />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden={true} />
                    )}
                    <span>Mark Completed</span>
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/* ==========================================================================
   3. Sales-to-Delivery Onboarding Panel
   ========================================================================== */
export function ProjectOnboardingPanel({
  projectId,
  onboarding,
  contacts,
  onRefresh,
}: {
  projectId: string;
  onboarding: ProjectOnboardingData | null;
  contacts: ClientContactOption[];
  onRefresh: () => Promise<void>;
}) {
  const [agreedScope, setAgreedScope] = useState(onboarding?.agreedScope ?? "");
  const [assumptions, setAssumptions] = useState(onboarding?.assumptions ?? "");
  const [exclusions, setExclusions] = useState(onboarding?.exclusions ?? "");
  const [primaryContactId, setPrimaryContactId] = useState(onboarding?.primaryContactId ?? "");
  const [authorizedApproverId, setAuthorizedApproverId] = useState(
    onboarding?.authorizedApproverId ?? ""
  );
  const [savingMeta, setSavingMeta] = useState(false);
  const [togglingItemId, setTogglingItemId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!onboarding) {
    return (
      <div className="rounded-xl border border-subtle bg-surface p-6 text-center text-sm text-muted">
        Loading onboarding handoff...
      </div>
    );
  }

  async function handleSaveMeta(e: React.FormEvent) {
    e.preventDefault();
    if (savingMeta) return;
    setSavingMeta(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/api/projects/${projectId}/onboarding`, {
        method: "PATCH",
        body: JSON.stringify({
          agreedScope: agreedScope.trim() || null,
          assumptions: assumptions.trim() || null,
          exclusions: exclusions.trim() || null,
          primaryContactId: primaryContactId || null,
          authorizedApproverId: authorizedApproverId || null,
        }),
      });
      setNotice("Commercial scope and stakeholders saved.");
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update onboarding.");
    } finally {
      setSavingMeta(false);
    }
  }

  async function handleItemStatus(
    itemId: string,
    status: "PENDING" | "COMPLETED" | "NOT_APPLICABLE"
  ) {
    if (togglingItemId) return;
    setTogglingItemId(itemId);
    setError(null);
    try {
      await apiFetch(`/api/projects/${projectId}/onboarding/items/${itemId}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update checklist item.");
    } finally {
      setTogglingItemId(null);
    }
  }

  const pct = onboarding.progress.progressPercent;

  return (
    <div className="space-y-6">
      {/* Progress Bar */}
      <section className="rounded-xl border border-subtle bg-surface p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4 text-brand-primary" aria-hidden={true} />
            <h3 className="text-sm font-semibold text-ink">Sales-to-Delivery Onboarding</h3>
          </div>
          <span className="text-xs font-mono text-muted">
            {onboarding.progress.completedItems}/{onboarding.progress.applicableItems} ({pct}%)
          </span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Onboarding completion progress"
          className="h-2.5 w-full overflow-hidden rounded-full bg-subtle"
        >
          <div
            className="h-full rounded-full bg-emerald-solid transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </section>

      {error ? (
        <div role="alert" className="rounded-xl border border-rose-border bg-rose-bg p-3 text-xs text-rose-text">
          {error}
        </div>
      ) : null}

      {notice ? (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-border bg-emerald-bg p-3 text-xs text-emerald-text">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden={true} />
          <span>{notice}</span>
        </div>
      ) : null}

      {/* Commercial Scope & Stakeholders */}
      <form
        onSubmit={handleSaveMeta}
        className="rounded-xl border border-subtle bg-surface p-5 shadow-xs space-y-4"
      >
        <h4 className="text-sm font-semibold text-ink">
          Commercial Scope, Assumptions &amp; Stakeholders
        </h4>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="onb-scope" className="block text-xs font-medium text-muted mb-1">
              Agreed Scope
            </label>
            <textarea
              id="onb-scope"
              rows={2}
              value={agreedScope}
              onChange={(e) => setAgreedScope(e.target.value)}
              placeholder="Summarize signed deliverables & commercial boundaries..."
              className="w-full rounded-lg border border-subtle bg-canvas px-3 py-2 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            />
          </div>
          <div>
            <label htmlFor="onb-assump" className="block text-xs font-medium text-muted mb-1">
              Assumptions
            </label>
            <textarea
              id="onb-assump"
              rows={2}
              value={assumptions}
              onChange={(e) => setAssumptions(e.target.value)}
              className="w-full rounded-lg border border-subtle bg-canvas px-3 py-2 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            />
          </div>
          <div>
            <label htmlFor="onb-excl" className="block text-xs font-medium text-muted mb-1">
              Exclusions
            </label>
            <textarea
              id="onb-excl"
              rows={2}
              value={exclusions}
              onChange={(e) => setExclusions(e.target.value)}
              className="w-full rounded-lg border border-subtle bg-canvas px-3 py-2 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            />
          </div>
          <div>
            <label htmlFor="onb-primary" className="block text-xs font-medium text-muted mb-1">
              Primary Contact
            </label>
            <select
              id="onb-primary"
              value={primaryContactId}
              onChange={(e) => setPrimaryContactId(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              <option value="">Select primary contact</option>
              {contacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.email})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="onb-approver" className="block text-xs font-medium text-muted mb-1">
              Authorized Approver
            </label>
            <select
              id="onb-approver"
              value={authorizedApproverId}
              onChange={(e) => setAuthorizedApproverId(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              <option value="">Select authorized approver</option>
              {contacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.email})
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingMeta}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-brand-primary px-4 py-2 text-xs font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            {savingMeta ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden={true} /> : null}
            <span>Save Handoff Details</span>
          </button>
        </div>
      </form>

      {/* Onboarding Checklist */}
      <section className="rounded-xl border border-subtle bg-surface p-5 shadow-xs space-y-3">
        <h4 className="text-sm font-semibold text-ink">Onboarding Checklist</h4>
        <ul className="divide-y divide-subtle">
          {onboarding.items.map((item) => (
            <li
              key={item.id}
              className="flex flex-col gap-3 py-3 first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                    {formatEnumLabel(item.category)}
                  </span>
                  <StatusBadge status={item.status} />
                </div>
                <p className="text-sm font-medium text-ink">{item.title}</p>
                {item.description ? (
                  <p className="text-xs text-muted">{item.description}</p>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {(["PENDING", "COMPLETED", "NOT_APPLICABLE"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={togglingItemId !== null}
                    onClick={() => handleItemStatus(item.id, st)}
                    className={`min-h-[44px] rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
                      item.status === st
                        ? "border-brand-border bg-brand-subtle text-brand-primary"
                        : "border-subtle bg-canvas text-muted hover:bg-subtle hover:text-ink"
                    }`}
                  >
                    {st === "NOT_APPLICABLE" ? "N/A" : formatEnumLabel(st)}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/* ==========================================================================
   4. Confirmed Decisions Panel
   ========================================================================== */
export function ProjectDecisionsPanel({
  projectId,
  clientId,
  decisions,
  onRefresh,
}: {
  projectId: string;
  clientId: string;
  decisions: DecisionRecordItem[];
  onRefresh: () => Promise<void>;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [evidence, setEvidence] = useState("");
  const [confirmImmediately, setConfirmImmediately] = useState(true);
  const [creating, setCreating] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (creating) return;
    setCreating(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch("/api/decisions", {
        method: "POST",
        body: JSON.stringify({
          clientId,
          projectId,
          title: title.trim(),
          description: description.trim(),
          supportingEvidence: evidence.trim() || null,
          confirmationStatus: confirmImmediately ? "CONFIRMED" : "UNCONFIRMED",
        }),
      });
      setTitle("");
      setDescription("");
      setEvidence("");
      setNotice("Decision record saved.");
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create decision.");
    } finally {
      setCreating(false);
    }
  }

  async function handleConfirm(id: string) {
    if (confirmingId) return;
    setConfirmingId(id);
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/api/decisions/${id}/confirm`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      setNotice("Decision confirmed.");
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to confirm decision.");
    } finally {
      setConfirmingId(null);
    }
  }

  return (
    <div className="space-y-5">
      <form
        onSubmit={handleCreate}
        className="rounded-xl border border-subtle bg-surface p-5 shadow-xs space-y-3"
      >
        <h3 className="text-sm font-semibold text-ink">Record Project Decision</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="dec-title" className="block text-xs font-medium text-muted mb-1">
              Decision Title <span className="text-rose-text">*</span>
            </label>
            <input
              id="dec-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Approved Stripe Checkout instead of Razorpay"
              className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="dec-desc" className="block text-xs font-medium text-muted mb-1">
              Decision Details <span className="text-rose-text">*</span>
            </label>
            <textarea
              id="dec-desc"
              rows={2}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-subtle bg-canvas px-3 py-2 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="dec-evid" className="block text-xs font-medium text-muted mb-1">
              Supporting Evidence / Meeting Ref (optional)
            </label>
            <input
              id="dec-evid"
              type="text"
              value={evidence}
              onChange={(e) => setEvidence(e.target.value)}
              placeholder="e.g. Kickoff Call #2 or WhatsApp confirmation"
              className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-medium text-ink">
            <input
              type="checkbox"
              checked={confirmImmediately}
              onChange={(e) => setConfirmImmediately(e.target.checked)}
              className="h-4 w-4 rounded border-subtle text-brand-primary focus:ring-brand-primary"
            />
            <span>Mark as Confirmed immediately</span>
          </label>
          <button
            type="submit"
            disabled={creating}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-brand-primary px-4 py-2 text-xs font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden={true} /> : null}
            <span>Save Decision</span>
          </button>
        </div>
      </form>

      {error ? (
        <div role="alert" className="rounded-xl border border-rose-border bg-rose-bg p-3 text-xs text-rose-text">
          {error}
        </div>
      ) : null}

      {notice ? (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-border bg-emerald-bg p-3 text-xs text-emerald-text">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden={true} />
          <span>{notice}</span>
        </div>
      ) : null}

      {decisions.length === 0 ? (
        <div className="rounded-xl border border-subtle bg-surface p-6 text-center text-sm text-muted">
          No decision records logged yet.
        </div>
      ) : (
        <ul className="space-y-3">
          {decisions.map((dec) => (
            <li
              key={dec.id}
              className="rounded-xl border border-subtle bg-surface p-4 shadow-xs space-y-2"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold text-ink">{dec.title}</h4>
                  <p className="mt-1 text-xs text-muted">{dec.description}</p>
                </div>
                <StatusBadge status={dec.confirmationStatus} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                <span>
                  Date: {formatDate(dec.decisionDate)}
                  {dec.supportingEvidence ? ` · Evidence: ${dec.supportingEvidence}` : ""}
                </span>
                {dec.confirmationStatus === "UNCONFIRMED" ? (
                  <button
                    type="button"
                    disabled={confirmingId !== null}
                    onClick={() => handleConfirm(dec.id)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-emerald-border bg-emerald-bg px-3 py-1.5 text-xs font-semibold text-emerald-text hover:opacity-90 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                  >
                    {confirmingId === dec.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden={true} />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden={true} />
                    )}
                    <span>Confirm Decision</span>
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ==========================================================================
   5. Payment-Linked Delivery Controls Panel
   ========================================================================== */
export function ProjectDeliveryControlsPanel({
  projectId,
  paymentGatePolicy,
  deliveryHoldStatus,
  deliveryHoldReason,
  onRefresh,
}: {
  projectId: string;
  paymentGatePolicy: string;
  deliveryHoldStatus: string;
  deliveryHoldReason?: string | null;
  onRefresh: () => Promise<void>;
}) {
  const [policy, setPolicy] = useState(paymentGatePolicy);
  const [holdStatus, setHoldStatus] = useState(deliveryHoldStatus);
  const [reason, setReason] = useState(deliveryHoldReason ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/api/projects/${projectId}/delivery-hold`, {
        method: "PATCH",
        body: JSON.stringify({
          paymentGatePolicy: policy,
          deliveryHoldStatus: holdStatus,
          deliveryHoldReason: reason.trim() || null,
        }),
      });
      setNotice("Payment gate & delivery hold settings updated.");
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to update delivery hold (requires Owner, Admin, or Finance role)."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-xl border border-subtle bg-surface p-5 shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-brand-primary" aria-hidden={true} />
          <div>
            <h3 className="text-sm font-semibold text-ink">Payment-Linked Delivery Controls</h3>
            <p className="text-xs text-muted">
              Enforce payment gates or place delivery on hold when invoices are overdue (Owner/Admin/Finance only).
            </p>
          </div>
        </div>
        <StatusBadge status={deliveryHoldStatus} />
      </div>

      {deliveryHoldStatus === "PAUSED_FOR_PAYMENT" ? (
        <div className="flex items-center gap-2 rounded-lg border border-rose-border bg-rose-bg p-3 text-xs font-medium text-rose-text">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden={true} />
          <span>
            Delivery is currently paused for payment
            {deliveryHoldReason ? `: ${deliveryHoldReason}` : "."}
          </span>
        </div>
      ) : null}

      <form onSubmit={handleSave} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="gate-policy" className="block text-xs font-medium text-muted mb-1">
            Payment Gate Policy
          </label>
          <select
            id="gate-policy"
            value={policy}
            onChange={(e) => setPolicy(e.target.value)}
            className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <option value="NONE">None</option>
            <option value="BEFORE_START">Before Start</option>
            <option value="BEFORE_MILESTONE">Before Milestone</option>
            <option value="REVIEW_IF_OVERDUE">Review If Overdue</option>
          </select>
        </div>

        <div>
          <label htmlFor="hold-status" className="block text-xs font-medium text-muted mb-1">
            Delivery Hold Status
          </label>
          <select
            id="hold-status"
            value={holdStatus}
            onChange={(e) => setHoldStatus(e.target.value)}
            className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <option value="ACTIVE">Active (Normal Delivery)</option>
            <option value="PAYMENT_HOLD_REVIEW">Payment Hold Review</option>
            <option value="PAUSED_FOR_PAYMENT">Paused For Payment</option>
            <option value="OVERRIDE_CONTINUE">Override Continue</option>
          </select>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="hold-reason" className="block text-xs font-medium text-muted mb-1">
            Hold / Override Reason
          </label>
          <input
            id="hold-reason"
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Deposit invoice #INV-104 overdue by 7 days"
            className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          />
        </div>

        {error ? (
          <div role="alert" className="sm:col-span-2 rounded-lg border border-rose-border bg-rose-bg p-3 text-xs text-rose-text">
            {error}
          </div>
        ) : null}

        {notice ? (
          <div role="status" className="sm:col-span-2 flex items-center gap-2 rounded-lg border border-emerald-border bg-emerald-bg p-3 text-xs text-emerald-text">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden={true} />
            <span>{notice}</span>
          </div>
        ) : null}

        <div className="sm:col-span-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-brand-primary px-4 py-2 text-xs font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden={true} /> : null}
            <span>Update Delivery Controls</span>
          </button>
        </div>
      </form>
    </section>
  );
}
