"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ListTodo,
  Send,
  Loader2,
  ArrowRightCircle,
  Plus,
  Trash2,
  Flag,
  Pencil,
} from "lucide-react";
import { StatusBadge } from "../agency/StatusBadge";
import { apiFetch, formatDate } from "../agency/agency-utils";

export interface MeetingSummaryData {
  id: string;
  executiveSummary: string;
  keyDecisions: string[];
  risks: string[];
  followUpDraft?: string | null;
  clientVisibleSummary?: string | null;
  isPublishedToClient: boolean;
}

export interface MeetingActionItemData {
  id: string;
  title: string;
  assigneeName?: string | null;
  assigneeId?: string | null;
  dueDate?: string | null;
  status: "OPEN" | "IN_PROGRESS" | "DONE";
  convertedTaskId?: string | null;
}

export interface MeetingReviewPanelProps {
  meetingId: string;
  summary: MeetingSummaryData | null;
  actionItems: MeetingActionItemData[];
  onSaveReview: (payload: {
    executiveSummary: string;
    keyDecisions?: string[];
    followUpDraft?: string | null;
    clientVisibleSummary: string;
    isPublishedToClient: boolean;
  }) => Promise<void>;
  onConvertActionItem: (actionItemId: string) => Promise<void>;
  onRefresh?: () => Promise<void>;
}

export function MeetingReviewPanel({
  meetingId,
  summary,
  actionItems,
  onSaveReview,
  onConvertActionItem,
  onRefresh,
}: MeetingReviewPanelProps) {
  const [execSummary, setExecSummary] = useState(summary?.executiveSummary ?? "");
  const [clientSummary, setClientSummary] = useState(
    summary?.clientVisibleSummary ?? summary?.executiveSummary ?? ""
  );
  const [followUpDraft, setFollowUpDraft] = useState(summary?.followUpDraft ?? "");
  const [decisions, setDecisions] = useState<string[]>(summary?.keyDecisions ?? []);
  const [newDecision, setNewDecision] = useState("");

  const [savingMode, setSavingMode] = useState<"draft" | "publish" | null>(null);
  const [convertingId, setConvertingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Action item editing
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editAssignee, setEditAssignee] = useState("");
  const [editDueDate, setEditDueDate] = useState("");
  const [savingItem, setSavingItem] = useState(false);

  // Flag Scope Change state
  const [showScopeForm, setShowScopeForm] = useState(false);
  const [scopeTargetType, setScopeTargetType] = useState<"CLIENT_REQUEST" | "CHANGE_ORDER">(
    "CLIENT_REQUEST"
  );
  const [scopeTitle, setScopeTitle] = useState("");
  const [scopeDescription, setScopeDescription] = useState("");
  const [scopePriceMajor, setScopePriceMajor] = useState("");
  const [scopeReason, setScopeReason] = useState("");
  const [scopeDeliverables, setScopeDeliverables] = useState("");
  const [scopeImpact, setScopeImpact] = useState("");
  const [flaggingScope, setFlaggingScope] = useState(false);
  const [scopeNotice, setScopeNotice] = useState<string | null>(null);
  const [scopeError, setScopeError] = useState<string | null>(null);

  const doneCount = actionItems.filter(
    (item) => item.status === "DONE" || Boolean(item.convertedTaskId)
  ).length;
  const totalCount = actionItems.length;
  const progressPercent = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  async function handleSave(publishToClient: boolean) {
    if (savingMode) return;
    setError(null);
    setNotice(null);
    setSavingMode(publishToClient ? "publish" : "draft");
    try {
      await onSaveReview({
        executiveSummary: execSummary.trim(),
        keyDecisions: decisions.map((d) => d.trim()).filter(Boolean),
        followUpDraft: followUpDraft.trim() || null,
        clientVisibleSummary: clientSummary.trim(),
        isPublishedToClient: publishToClient,
      });
      setNotice(
        publishToClient
          ? "Meeting summary published to the Client Portal."
          : "Meeting summary draft saved."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save meeting review.");
    } finally {
      setSavingMode(null);
    }
  }

  function handleAddDecision() {
    if (!newDecision.trim()) return;
    setDecisions((prev) => [...prev, newDecision.trim()]);
    setNewDecision("");
  }

  function startEditingActionItem(item: MeetingActionItemData) {
    setEditingItemId(item.id);
    setEditTitle(item.title);
    setEditAssignee(item.assigneeName ?? "");
    setEditDueDate(item.dueDate ? item.dueDate.slice(0, 10) : "");
  }

  async function handleSaveActionItem(e: React.FormEvent, actionItemId: string) {
    e.preventDefault();
    if (savingItem) return;
    setSavingItem(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/api/meetings/${meetingId}/action-items/${actionItemId}`, {
        method: "PATCH",
        body: JSON.stringify({
          title: editTitle.trim(),
          assigneeName: editAssignee.trim() || null,
          dueDate: editDueDate ? new Date(editDueDate).toISOString() : null,
        }),
      });
      setEditingItemId(null);
      setNotice("Action item updated.");
      await onRefresh?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update action item.");
    } finally {
      setSavingItem(false);
    }
  }

  async function handleConvert(id: string) {
    if (convertingId) return;
    setError(null);
    setNotice(null);
    setConvertingId(id);
    try {
      await onConvertActionItem(id);
      setNotice("Action item converted to a project task.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to convert action item.");
    } finally {
      setConvertingId(null);
    }
  }

  async function handleFlagScopeChange(e: React.FormEvent) {
    e.preventDefault();
    if (flaggingScope) return;
    setFlaggingScope(true);
    setScopeError(null);
    setScopeNotice(null);
    const priceMinor = scopePriceMajor ? Math.round(Number(scopePriceMajor) * 100) : undefined;
    try {
      await apiFetch(`/api/meetings/${meetingId}/scope-change`, {
        method: "POST",
        body: JSON.stringify({
          targetType: scopeTargetType,
          title: scopeTitle.trim(),
          description: scopeDescription.trim(),
          ...(scopeTargetType === "CLIENT_REQUEST"
            ? { estimatedMinor: priceMinor ?? null }
            : {
                proposedPriceMinor: priceMinor ?? 0,
                reason: scopeReason.trim() || "Scope change identified in meeting",
                additionalDeliverables: scopeDeliverables.trim() || scopeTitle.trim(),
                deliveryImpact: scopeImpact.trim() || "Scope expansion from meeting review",
              }),
        }),
      });
      setScopeTitle("");
      setScopeDescription("");
      setScopePriceMajor("");
      setScopeReason("");
      setScopeDeliverables("");
      setScopeImpact("");
      setShowScopeForm(false);
      setScopeNotice(
        scopeTargetType === "CHANGE_ORDER"
          ? "Draft Change Order created from meeting scope change."
          : "Client Scope Request created from meeting."
      );
      await onRefresh?.();
    } catch (err) {
      setScopeError(err instanceof Error ? err.message : "Failed to flag scope change.");
    } finally {
      setFlaggingScope(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* AI Summary Review */}
      <section
        aria-labelledby="ai-summary-review-heading"
        className="rounded-xl border border-subtle bg-surface p-5 shadow-xs space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="ai-summary-review-heading" className="text-base font-semibold text-ink">
            AI Meeting Summary
          </h3>
          {summary?.isPublishedToClient ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-border bg-emerald-bg px-3 py-1 text-xs font-semibold text-emerald-text">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden={true} />
              Published to Client Portal
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-border bg-amber-bg px-3 py-1 text-xs font-semibold text-amber-text">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden={true} />
              Draft — awaiting your review
            </span>
          )}
        </div>

        {!summary ? (
          <p className="text-sm text-muted">
            AI summary will appear here once the meeting recording or transcript is processed.
          </p>
        ) : (
          <div className="space-y-4">
            <div>
              <label htmlFor="exec-summary" className="block text-xs font-medium text-muted mb-1">
                Internal Executive Summary
              </label>
              <textarea
                id="exec-summary"
                rows={4}
                value={execSummary}
                onChange={(e) => setExecSummary(e.target.value)}
                className="w-full rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              />
            </div>

            <div>
              <label htmlFor="client-summary" className="block text-xs font-medium text-muted mb-1">
                Client-Visible Summary (shared on Client Portal when published)
              </label>
              <textarea
                id="client-summary"
                rows={3}
                value={clientSummary}
                onChange={(e) => setClientSummary(e.target.value)}
                className="w-full rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              />
            </div>

            <div>
              <label htmlFor="followup-draft" className="block text-xs font-medium text-muted mb-1">
                Follow-Up Email / Message Draft
              </label>
              <textarea
                id="followup-draft"
                rows={3}
                value={followUpDraft}
                onChange={(e) => setFollowUpDraft(e.target.value)}
                placeholder="Draft follow-up message for the client..."
                className="w-full rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              />
            </div>

            {/* Editable Extracted Key Decisions */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">
                Extracted Key Decisions
              </h4>
              {decisions.length > 0 ? (
                <ul className="space-y-2">
                  {decisions.map((d, idx) => (
                    <li key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        aria-label={`Decision ${idx + 1}`}
                        value={d}
                        onChange={(e) =>
                          setDecisions((prev) =>
                            prev.map((item, i) => (i === idx ? e.target.value : item))
                          )
                        }
                        className="flex-1 min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                      />
                      <button
                        type="button"
                        aria-label={`Remove decision ${idx + 1}`}
                        onClick={() =>
                          setDecisions((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-subtle bg-surface text-muted hover:text-rose-text hover:bg-rose-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden={true} />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  aria-label="Add extracted decision"
                  value={newDecision}
                  onChange={(e) => setNewDecision(e.target.value)}
                  placeholder="Add a key decision..."
                  className="flex-1 min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                />
                <button
                  type="button"
                  onClick={handleAddDecision}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-subtle bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden={true} />
                  <span>Add</span>
                </button>
              </div>
            </div>

            {summary.risks.length > 0 ? (
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wide text-muted mb-2">
                  Identified Risks
                </h4>
                <ul className="list-disc pl-5 space-y-1 text-sm text-rose-text">
                  {summary.risks.map((r, idx) => (
                    <li key={idx}>{r}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {error ? (
              <p role="alert" className="rounded-lg border border-rose-border bg-rose-bg px-3 py-2 text-xs font-medium text-rose-text">
                {error}
              </p>
            ) : null}

            {notice ? (
              <p role="status" className="flex items-center gap-1.5 rounded-lg border border-emerald-border bg-emerald-bg px-3 py-2 text-xs font-medium text-emerald-text">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden={true} />
                <span>{notice}</span>
              </p>
            ) : null}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={savingMode !== null}
                onClick={() => handleSave(false)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-subtle bg-surface px-4 py-2 text-sm font-semibold text-ink hover:bg-subtle disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                {savingMode === "draft" ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden={true} />
                ) : null}
                <span>{savingMode === "draft" ? "Saving..." : "Save Draft"}</span>
              </button>

              <button
                type="button"
                disabled={savingMode !== null}
                onClick={() => handleSave(true)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                {savingMode === "publish" ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden={true} />
                ) : (
                  <Send className="h-4 w-4" aria-hidden={true} />
                )}
                <span>{savingMode === "publish" ? "Publishing..." : "Publish to Client Portal"}</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Flag Scope Change */}
      <section
        aria-labelledby="flag-scope-heading"
        className="rounded-xl border border-subtle bg-surface p-5 shadow-xs space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Flag className="h-4 w-4 text-amber-text" aria-hidden={true} />
            <div>
              <h3 id="flag-scope-heading" className="text-base font-semibold text-ink">
                Scope Change Detection
              </h3>
              <p className="text-xs text-muted">
                Convert out-of-scope discussion into a tracked Client Request or Change Order.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowScopeForm((v) => !v)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-amber-border bg-amber-bg px-3.5 py-2 text-xs font-semibold text-amber-text hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <Flag className="h-3.5 w-3.5" aria-hidden={true} />
            <span>{showScopeForm ? "Cancel" : "Flag Scope Change"}</span>
          </button>
        </div>

        {scopeError ? (
          <p role="alert" className="rounded-lg border border-rose-border bg-rose-bg px-3 py-2 text-xs font-medium text-rose-text">
            {scopeError}
          </p>
        ) : null}

        {scopeNotice ? (
          <p role="status" className="flex items-center gap-1.5 rounded-lg border border-emerald-border bg-emerald-bg px-3 py-2 text-xs font-medium text-emerald-text">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden={true} />
            <span>{scopeNotice}</span>
          </p>
        ) : null}

        {showScopeForm ? (
          <form onSubmit={handleFlagScopeChange} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="scope-target" className="block text-xs font-medium text-muted mb-1">
                Create As
              </label>
              <select
                id="scope-target"
                value={scopeTargetType}
                onChange={(e) =>
                  setScopeTargetType(e.target.value as "CLIENT_REQUEST" | "CHANGE_ORDER")
                }
                className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                <option value="CLIENT_REQUEST">Client Scope Request</option>
                <option value="CHANGE_ORDER">Draft Change Order</option>
              </select>
            </div>

            <div>
              <label htmlFor="scope-price" className="block text-xs font-medium text-muted mb-1">
                {scopeTargetType === "CHANGE_ORDER" ? "Proposed Price" : "Estimated Price"}
              </label>
              <input
                id="scope-price"
                type="number"
                step="0.01"
                min="0"
                value={scopePriceMajor}
                onChange={(e) => setScopePriceMajor(e.target.value)}
                placeholder="10000"
                className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-xs font-mono text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="scope-title" className="block text-xs font-medium text-muted mb-1">
                Title <span className="text-rose-text">*</span>
              </label>
              <input
                id="scope-title"
                type="text"
                required
                value={scopeTitle}
                onChange={(e) => setScopeTitle(e.target.value)}
                placeholder="e.g. Add custom CRM webhook integration"
                className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="scope-desc" className="block text-xs font-medium text-muted mb-1">
                Description <span className="text-rose-text">*</span>
              </label>
              <textarea
                id="scope-desc"
                rows={2}
                required
                value={scopeDescription}
                onChange={(e) => setScopeDescription(e.target.value)}
                className="w-full rounded-lg border border-subtle bg-canvas px-3 py-2 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              />
            </div>

            {scopeTargetType === "CHANGE_ORDER" ? (
              <>
                <div>
                  <label htmlFor="scope-deliv" className="block text-xs font-medium text-muted mb-1">
                    Additional Deliverables
                  </label>
                  <input
                    id="scope-deliv"
                    type="text"
                    value={scopeDeliverables}
                    onChange={(e) => setScopeDeliverables(e.target.value)}
                    placeholder="Webhook endpoint + retry queue"
                    className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                  />
                </div>
                <div>
                  <label htmlFor="scope-impact" className="block text-xs font-medium text-muted mb-1">
                    Delivery Impact
                  </label>
                  <input
                    id="scope-impact"
                    type="text"
                    value={scopeImpact}
                    onChange={(e) => setScopeImpact(e.target.value)}
                    placeholder="Adds 3 days to delivery"
                    className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                  />
                </div>
              </>
            ) : null}

            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={flaggingScope}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-brand-primary px-4 py-2 text-xs font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                {flaggingScope ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden={true} /> : null}
                <span>
                  {scopeTargetType === "CHANGE_ORDER"
                    ? "Create Change Order"
                    : "Create Scope Request"}
                </span>
              </button>
            </div>
          </form>
        ) : null}
      </section>

      {/* Action Items & Resolution Progress */}
      <section
        aria-labelledby="action-items-heading"
        className="rounded-xl border border-subtle bg-surface p-5 shadow-xs space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ListTodo className="h-4 w-4 text-brand-primary" aria-hidden={true} />
            <h3 id="action-items-heading" className="text-base font-semibold text-ink">
              Action Items
            </h3>
          </div>
          <span className="text-xs font-mono text-muted">
            {doneCount}/{totalCount} resolved ({progressPercent}%)
          </span>
        </div>

        <div
          role="progressbar"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Action item resolution progress"
          className="h-2 w-full overflow-hidden rounded-full bg-subtle"
        >
          <div
            className="h-full rounded-full bg-emerald-solid transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {actionItems.length === 0 ? (
          <p className="text-sm text-muted">No action items extracted from this meeting yet.</p>
        ) : (
          <ul className="divide-y divide-subtle">
            {actionItems.map((item) => {
              const isConverted = Boolean(item.convertedTaskId);
              const isEditing = editingItemId === item.id;
              return (
                <li key={item.id} className="py-3 first:pt-1 last:pb-1 space-y-3">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-medium text-ink">{item.title}</p>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={item.status} />
                        {item.assigneeName ? (
                          <span className="text-xs text-muted">Assignee: {item.assigneeName}</span>
                        ) : null}
                        {item.dueDate ? (
                          <span className="text-xs text-muted">Due: {formatDate(item.dueDate)}</span>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {!isConverted ? (
                        <button
                          type="button"
                          onClick={() =>
                            isEditing ? setEditingItemId(null) : startEditingActionItem(item)
                          }
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-subtle bg-canvas px-3 py-2 text-xs font-semibold text-ink hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden={true} />
                          <span>{isEditing ? "Cancel" : "Edit"}</span>
                        </button>
                      ) : null}

                      {isConverted ? (
                        <span className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-emerald-border bg-emerald-bg px-3 py-2 text-xs font-semibold text-emerald-text">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden={true} />
                          Converted to Task
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={convertingId !== null}
                          onClick={() => handleConvert(item.id)}
                          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg border border-subtle bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:bg-subtle disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                        >
                          {convertingId === item.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden={true} />
                          ) : (
                            <ArrowRightCircle className="h-3.5 w-3.5 text-brand-primary" aria-hidden={true} />
                          )}
                          <span>Convert to Task</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {isEditing ? (
                    <form
                      onSubmit={(e) => handleSaveActionItem(e, item.id)}
                      className="grid grid-cols-1 gap-2.5 rounded-lg border border-subtle bg-canvas p-3 sm:grid-cols-3"
                    >
                      <input
                        type="text"
                        required
                        aria-label="Action item title"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="min-h-[44px] rounded-lg border border-subtle bg-surface px-3 py-2 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                      />
                      <input
                        type="text"
                        aria-label="Assignee name"
                        value={editAssignee}
                        onChange={(e) => setEditAssignee(e.target.value)}
                        placeholder="Assignee name"
                        className="min-h-[44px] rounded-lg border border-subtle bg-surface px-3 py-2 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                      />
                      <div className="flex items-center gap-2">
                        <input
                          type="date"
                          aria-label="Due date"
                          value={editDueDate}
                          onChange={(e) => setEditDueDate(e.target.value)}
                          className="flex-1 min-h-[44px] rounded-lg border border-subtle bg-surface px-3 py-2 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                        />
                        <button
                          type="submit"
                          disabled={savingItem}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-brand-primary px-3 py-2 text-xs font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                        >
                          {savingItem ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden={true} /> : null}
                          <span>Save</span>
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
    </div>
  );
}
