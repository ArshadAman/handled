"use client";

import React, { useEffect, useState } from "react";
import { FileText, Plus, Send, CheckCircle2, Loader2, CreditCard, BellRing, ChevronDown, ChevronUp } from "lucide-react";
import {
  apiFetch,
  formatCurrencyMinor,
  formatDate,
  formatDateTime,
  formatEnumLabel,
  unwrapEntity,
} from "@/components/agency/agency-utils";
import { StatusBadge } from "@/components/agency/StatusBadge";

interface InvoicePaymentItem {
  id: string;
  amountMinor: number;
  paidAt: string;
  method?: string | null;
  reference?: string | null;
  notes?: string | null;
  recordedBy?: { id: string; name?: string | null; email?: string | null } | null;
}

interface InvoiceItem {
  id: string;
  invoiceNumber: string;
  status: string;
  currency: string;
  amountMinor: number;
  taxMinor: number;
  totalMinor: number;
  paidAmountMinor?: number;
  outstandingMinor?: number;
  paymentStatus?: string;
  dueDate: string;
  client?: { id: string; companyName: string };
  project?: { id: string; name: string };
  payments?: InvoicePaymentItem[];
}

interface ProjectOption {
  id: string;
  name: string;
  clientId: string;
  client?: { companyName?: string };
}

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [showForm, setShowForm] = useState(false);
  const [projectId, setProjectId] = useState("");
  const [amountMajor, setAmountMajor] = useState("");
  const [taxMajor, setTaxMajor] = useState("0");
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [expandedInvoiceId, setExpandedInvoiceId] = useState<string | null>(null);
  const [payAmountMajor, setPayAmountMajor] = useState("");
  const [payMethod, setPayMethod] = useState("Bank Transfer");
  const [payReference, setPayReference] = useState("");
  const [payNotes, setPayNotes] = useState("");
  const [recordingPayment, setRecordingPayment] = useState(false);
  const [remindingId, setRemindingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      apiFetch<InvoiceItem[] | { invoices: InvoiceItem[] }>("/api/invoices"),
      apiFetch<ProjectOption[] | { projects: ProjectOption[] }>("/api/projects"),
    ])
      .then(([invRes, projRes]) => {
        if (!active) return;
        if (invRes.status === "fulfilled") {
          setInvoices(
            Array.isArray(invRes.value) ? invRes.value : invRes.value?.invoices ?? []
          );
        }
        if (projRes.status === "fulfilled") {
          const list = Array.isArray(projRes.value)
            ? projRes.value
            : projRes.value?.projects ?? [];
          setProjects(list);
          if (list[0]) setProjectId(list[0].id);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load invoices.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleCreateInvoice(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting || !projectId) return;
    const selectedProject = projects.find((p) => p.id === projectId);
    if (!selectedProject) return;

    const amountMinor = Math.round(Number(amountMajor) * 100);
    const taxMinor = Math.round(Number(taxMajor || 0) * 100);
    if (!Number.isFinite(amountMinor) || amountMinor <= 0) {
      setError("Please enter a valid invoice amount.");
      return;
    }

    setError(null);
    setNotice(null);
    setIsSubmitting(true);
    try {
      const res = await apiFetch<InvoiceItem | { invoice: InvoiceItem }>("/api/invoices", {
        method: "POST",
        body: JSON.stringify({
          projectId,
          clientId: selectedProject.clientId,
          amountMinor,
          taxMinor,
          dueDate: dueDate
            ? new Date(dueDate).toISOString()
            : new Date(Date.now() + 14 * 86400000).toISOString(),
          notes: notes.trim() || undefined,
          lineItems: [
            {
              description: `${selectedProject.name} Milestone Billing`,
              quantity: 1,
              unitAmountMinor: amountMinor,
            },
          ],
        }),
      });
      const created = unwrapEntity(res, "invoice");
      setInvoices((prev) => [created, ...prev]);
      setAmountMajor("");
      setNotes("");
      setShowForm(false);
      setNotice(`Draft invoice ${created.invoiceNumber} created.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create invoice.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleStatusTransition(invoiceId: string, status: string) {
    if (updatingId) return;
    setError(null);
    setNotice(null);
    setUpdatingId(invoiceId);
    try {
      const res = await apiFetch<InvoiceItem | { invoice: InvoiceItem }>(
        `/api/invoices/${invoiceId}`,
        {
          method: "PATCH",
          body: JSON.stringify({ status }),
        }
      );
      const updated = unwrapEntity(res, "invoice");
      setInvoices((prev) => prev.map((inv) => (inv.id === invoiceId ? updated : inv)));
      setNotice(`Invoice ${updated.invoiceNumber} marked as ${formatEnumLabel(status)}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update invoice.");
    } finally {
      setUpdatingId(null);
    }
  }

  async function refreshInvoices() {
    const res = await apiFetch<InvoiceItem[] | { invoices: InvoiceItem[] }>("/api/invoices");
    setInvoices(Array.isArray(res) ? res : res?.invoices ?? []);
  }

  async function handleRecordPayment(e: React.FormEvent, inv: InvoiceItem) {
    e.preventDefault();
    if (recordingPayment) return;
    const amountMinor = Math.round(Number(payAmountMajor) * 100);
    if (!Number.isFinite(amountMinor) || amountMinor <= 0) {
      setError("Please enter a valid payment amount.");
      return;
    }

    setError(null);
    setNotice(null);
    setRecordingPayment(true);
    try {
      await apiFetch(`/api/invoices/${inv.id}/payments`, {
        method: "POST",
        body: JSON.stringify({
          amountMinor,
          method: payMethod.trim() || null,
          reference: payReference.trim() || null,
          notes: payNotes.trim() || null,
        }),
      });
      setPayAmountMajor("");
      setPayReference("");
      setPayNotes("");
      await refreshInvoices();
      setNotice(`Payment recorded for ${inv.invoiceNumber}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record payment.");
    } finally {
      setRecordingPayment(false);
    }
  }

  async function handleSendReminder(inv: InvoiceItem) {
    if (remindingId) return;
    setError(null);
    setNotice(null);
    setRemindingId(inv.id);
    try {
      await apiFetch(`/api/invoices/${inv.id}/remind`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      setNotice(`Payment reminder sent for ${inv.invoiceNumber}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send payment reminder.");
    } finally {
      setRemindingId(null);
    }
  }

  const filtered =
    statusFilter === "ALL" ? invoices : invoices.filter((i) => i.status === statusFilter);

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Invoices</h1>
          <p className="text-sm text-muted">
            Create project invoices, track payment status, and share with clients.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className={`inline-flex min-h-[44px] items-center gap-2 self-start rounded-lg px-4 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary sm:self-auto ${
            showForm
              ? "border border-subtle bg-surface text-ink hover:bg-subtle"
              : "bg-brand-primary text-on-brand hover:bg-brand-hover"
          }`}
        >
          <Plus className={`h-4 w-4 transition-transform ${showForm ? "rotate-45" : ""}`} aria-hidden={true} />
          <span>{showForm ? "Cancel" : "New Invoice"}</span>
        </button>
      </header>

      {showForm ? (
        <section className="rounded-xl border border-subtle bg-surface p-5 shadow-xs space-y-4">
          <h2 className="text-base font-semibold text-ink">Draft Invoice</h2>
          <form onSubmit={handleCreateInvoice} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="inv-project" className="block text-xs font-medium text-muted mb-1">
                Project <span className="text-rose-text">*</span>
              </label>
              <select
                id="inv-project"
                required
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="inv-amount" className="block text-xs font-medium text-muted mb-1">
                Subtotal Amount <span className="text-rose-text">*</span>
              </label>
              <input
                id="inv-amount"
                type="number"
                step="0.01"
                min="1"
                required
                value={amountMajor}
                onChange={(e) => setAmountMajor(e.target.value)}
                placeholder="45000"
                className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm font-mono text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              />
            </div>

            <div>
              <label htmlFor="inv-tax" className="block text-xs font-medium text-muted mb-1">
                Tax Amount
              </label>
              <input
                id="inv-tax"
                type="number"
                step="0.01"
                min="0"
                value={taxMajor}
                onChange={(e) => setTaxMajor(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm font-mono text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              />
            </div>

            <div>
              <label htmlFor="inv-due" className="block text-xs font-medium text-muted mb-1">
                Due Date
              </label>
              <input
                id="inv-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              />
            </div>

            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-brand-primary px-5 py-2 text-sm font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden={true} /> : null}
                <span>Create Draft Invoice</span>
              </button>
            </div>
          </form>
        </section>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {["ALL", "DRAFT", "SENT", "PAID", "OVERDUE", "VOID"].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`min-h-[44px] rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
              statusFilter === st
                ? "border-brand-border bg-brand-subtle text-brand-primary"
                : "border-subtle bg-surface text-muted hover:bg-subtle hover:text-ink"
            }`}
          >
            {st === "ALL" ? "All" : formatEnumLabel(st)}
          </button>
        ))}
      </div>

      {error ? (
        <div role="alert" className="rounded-xl border border-rose-border bg-rose-bg p-4 text-sm text-rose-text">
          {error}
        </div>
      ) : null}

      {notice ? (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-border bg-emerald-bg p-4 text-sm text-emerald-text">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden={true} />
          <span>{notice}</span>
        </div>
      ) : null}

      {loading ? (
        <div className="h-48 animate-pulse rounded-xl border border-subtle bg-surface" />
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-subtle bg-surface p-8 text-center">
          <FileText className="mx-auto h-8 w-8 text-ink-subtle" aria-hidden={true} />
          <p className="mt-2 text-sm font-medium text-ink">No invoices found</p>
        </div>
      ) : (
        <div className="rounded-xl border border-subtle bg-surface overflow-x-auto shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-subtle bg-subtle text-xs font-semibold text-muted">
              <tr>
                <th className="px-4 py-3">Invoice</th>
                <th className="px-4 py-3">Client / Project</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Total / Paid / Outstanding</th>
                <th className="px-4 py-3">Due</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-subtle">
              {filtered.map((inv) => {
                const isBusy = updatingId === inv.id;
                const isExpanded = expandedInvoiceId === inv.id;
                const paidMinor = inv.paidAmountMinor ?? 0;
                const outstandingMinor =
                  inv.outstandingMinor ?? Math.max(0, inv.totalMinor - paidMinor);
                const payments = inv.payments ?? [];
                return (
                  <React.Fragment key={inv.id}>
                    <tr>
                      <td className="px-4 py-3 font-mono font-semibold text-ink">
                        {inv.invoiceNumber}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink">
                          {inv.client?.companyName || "Client"}
                        </p>
                        <p className="text-xs text-muted">{inv.project?.name || "Project"}</p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StatusBadge status={inv.status} />
                          {inv.paymentStatus && inv.paymentStatus !== inv.status ? (
                            <StatusBadge status={inv.paymentStatus} />
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                        <p className="font-semibold text-ink">
                          {formatCurrencyMinor(inv.totalMinor, inv.currency)}
                        </p>
                        <p className="text-emerald-text">
                          Paid: {formatCurrencyMinor(paidMinor, inv.currency)}
                        </p>
                        <p className="text-muted">
                          Due: {formatCurrencyMinor(outstandingMinor, inv.currency)}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-muted">{formatDate(inv.dueDate)}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-2">
                          {inv.status === "DRAFT" ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleStatusTransition(inv.id, "SENT")}
                              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-subtle bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:bg-subtle disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                            >
                              {isBusy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-primary" aria-hidden={true} />
                              ) : (
                                <Send className="h-3.5 w-3.5 text-brand-primary" aria-hidden={true} />
                              )}
                              <span>{isBusy ? "Sending..." : "Send"}</span>
                            </button>
                          ) : null}
                          {inv.status === "SENT" || inv.status === "OVERDUE" ? (
                            <>
                              <button
                                type="button"
                                disabled={remindingId === inv.id}
                                onClick={() => handleSendReminder(inv)}
                                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-amber-border bg-amber-bg px-3 py-1.5 text-xs font-semibold text-amber-text hover:opacity-90 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                              >
                                {remindingId === inv.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden={true} />
                                ) : (
                                  <BellRing className="h-3.5 w-3.5" aria-hidden={true} />
                                )}
                                <span>Remind</span>
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleStatusTransition(inv.id, "PAID")}
                                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-emerald-border bg-emerald-bg px-3 py-1.5 text-xs font-semibold text-emerald-text hover:opacity-90 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                              >
                                {isBusy ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden={true} />
                                ) : (
                                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden={true} />
                                )}
                                <span>{isBusy ? "Saving..." : "Mark Paid"}</span>
                              </button>
                            </>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => {
                              if (isExpanded) {
                                setExpandedInvoiceId(null);
                              } else {
                                setExpandedInvoiceId(inv.id);
                                setPayAmountMajor(
                                  outstandingMinor > 0 ? String(outstandingMinor / 100) : ""
                                );
                              }
                            }}
                            className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-subtle bg-canvas px-3 py-1.5 text-xs font-semibold text-ink hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                          >
                            <CreditCard className="h-3.5 w-3.5 text-brand-primary" aria-hidden={true} />
                            <span>Payments ({payments.length})</span>
                            {isExpanded ? (
                              <ChevronUp className="h-3.5 w-3.5" aria-hidden={true} />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5" aria-hidden={true} />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                    {isExpanded ? (
                      <tr className="bg-canvas">
                        <td colSpan={6} className="px-4 py-4">
                          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                            <div className="space-y-3">
                              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
                                Payment History
                              </h3>
                              {payments.length === 0 ? (
                                <p className="text-xs text-muted">No partial or full payments recorded yet.</p>
                              ) : (
                                <ul className="space-y-2">
                                  {payments.map((p) => (
                                    <li
                                      key={p.id}
                                      className="rounded-lg border border-subtle bg-surface px-3 py-2 text-xs flex items-center justify-between gap-2"
                                    >
                                      <div>
                                        <p className="font-semibold font-mono text-ink">
                                          {formatCurrencyMinor(p.amountMinor, inv.currency)}
                                        </p>
                                        <p className="text-muted">
                                          {p.method || "Payment"}
                                          {p.reference ? ` · Ref: ${p.reference}` : ""}
                                          {p.notes ? ` · ${p.notes}` : ""}
                                        </p>
                                      </div>
                                      <span className="font-mono text-muted">
                                        {formatDateTime(p.paidAt)}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>

                            {outstandingMinor > 0 && inv.status !== "VOID" ? (
                              <form
                                onSubmit={(e) => handleRecordPayment(e, inv)}
                                className="rounded-lg border border-subtle bg-surface p-4 space-y-3"
                              >
                                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
                                  Record Partial / Full Payment
                                </h3>
                                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                  <div>
                                    <label htmlFor={`pay-amt-${inv.id}`} className="block text-xs font-medium text-muted mb-1">
                                      Amount ({inv.currency}) <span className="text-rose-text">*</span>
                                    </label>
                                    <input
                                      id={`pay-amt-${inv.id}`}
                                      type="number"
                                      step="0.01"
                                      min="0.01"
                                      required
                                      value={payAmountMajor}
                                      onChange={(e) => setPayAmountMajor(e.target.value)}
                                      className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-xs font-mono text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                                    />
                                  </div>
                                  <div>
                                    <label htmlFor={`pay-method-${inv.id}`} className="block text-xs font-medium text-muted mb-1">
                                      Method
                                    </label>
                                    <input
                                      id={`pay-method-${inv.id}`}
                                      type="text"
                                      value={payMethod}
                                      onChange={(e) => setPayMethod(e.target.value)}
                                      placeholder="Bank Transfer / UPI / Card"
                                      className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                                    />
                                  </div>
                                  <div>
                                    <label htmlFor={`pay-ref-${inv.id}`} className="block text-xs font-medium text-muted mb-1">
                                      Reference
                                    </label>
                                    <input
                                      id={`pay-ref-${inv.id}`}
                                      type="text"
                                      value={payReference}
                                      onChange={(e) => setPayReference(e.target.value)}
                                      placeholder="UTR / Txn ID"
                                      className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                                    />
                                  </div>
                                  <div>
                                    <label htmlFor={`pay-notes-${inv.id}`} className="block text-xs font-medium text-muted mb-1">
                                      Notes
                                    </label>
                                    <input
                                      id={`pay-notes-${inv.id}`}
                                      type="text"
                                      value={payNotes}
                                      onChange={(e) => setPayNotes(e.target.value)}
                                      placeholder="Milestone 1 deposit"
                                      className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-xs text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                                    />
                                  </div>
                                </div>
                                <div className="flex justify-end">
                                  <button
                                    type="submit"
                                    disabled={recordingPayment}
                                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-brand-primary px-4 py-2 text-xs font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                                  >
                                    {recordingPayment ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden={true} />
                                    ) : null}
                                    <span>Record Payment</span>
                                  </button>
                                </div>
                              </form>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    ) : null}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
