"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, FileText, ReceiptIndianRupee, RefreshCw } from "lucide-react";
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
import { Modal } from "@/components/ui/Modal";
import { SkeletonCard } from "@/components/ui/Skeleton";
import {
  formatDate,
  formatMoney,
  getInvoiceStatusBadge,
  type PortalInvoice,
} from "../_lib/portal-types";

export default function PortalInvoicesPage() {
  const [invoices, setInvoices] = useState<PortalInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<PortalInvoice | null>(null);

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/portal/invoices");
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error ?? "Unable to load invoices.");
      }
      const json = await res.json();
      const list = Array.isArray(json.invoices) ? json.invoices : json;
      setInvoices(
        Array.isArray(list)
          ? list.filter((inv: PortalInvoice) => inv.status !== "DRAFT")
          : []
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load invoices."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  function getPaidAndOutstanding(inv: PortalInvoice) {
    const payments = Array.isArray(inv.payments) ? inv.payments : [];
    const paidAmountMinor =
      typeof inv.paidAmountMinor === "number"
        ? inv.paidAmountMinor
        : payments.reduce((sum, p) => sum + p.amountMinor, 0);
    const outstandingMinor =
      typeof inv.outstandingMinor === "number"
        ? inv.outstandingMinor
        : Math.max(0, inv.totalMinor - paidAmountMinor);
    const isPartiallyPaid =
      inv.paymentStatus === "PARTIALLY_PAID" ||
      (paidAmountMinor > 0 && outstandingMinor > 0);
    return { payments, paidAmountMinor, outstandingMinor, isPartiallyPaid };
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          Invoices
        </h1>
        <p className="mt-1 text-sm text-muted">
          View issued invoices, line-item breakdowns, paid amounts, outstanding balances, and partial payment history.
        </p>
      </div>

      {loading ? (
        <div className="space-y-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : error ? (
        <Card>
          <CardContent className="py-10 text-center">
            <p className="text-base font-semibold text-ink">
              Couldn&apos;t load invoices
            </p>
            <p className="mt-1 text-sm text-muted">{error}</p>
            <div className="mt-5">
              <Button
                onClick={loadInvoices}
                leftIcon={<RefreshCw className="h-4 w-4" />}
              >
                Retry
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : invoices.length === 0 ? (
        <EmptyState
          icon={<ReceiptIndianRupee className="h-6 w-6" />}
          title="No invoices issued yet"
          description="Invoices sent by your agency will appear here with full line-item and payment details."
        />
      ) : (
        <div className="space-y-3">
          {invoices.map((inv) => {
            const badge = getInvoiceStatusBadge(inv.status);
            const { paidAmountMinor, outstandingMinor, isPartiallyPaid, payments } =
              getPaidAndOutstanding(inv);
            const projectName = inv.project?.name ?? inv.projectName;

            return (
              <Card key={inv.id}>
                <CardHeader className="pb-4">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <CardTitle className="font-mono text-base">
                          {inv.invoiceNumber}
                        </CardTitle>
                        <Badge variant={badge.variant} dot>
                          {badge.label}
                        </Badge>
                        {isPartiallyPaid ? (
                          <Badge variant="brand">Partially Paid</Badge>
                        ) : null}
                      </div>
                      <CardDescription>
                        {projectName ? `${projectName} · ` : ""}
                        Issued {formatDate(inv.issueDate)} · Due{" "}
                        {formatDate(inv.dueDate)}
                      </CardDescription>
                      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 pt-1 text-xs">
                        <span className="text-muted">
                          Total:{" "}
                          <strong className="font-mono font-semibold tabular-nums text-ink">
                            {formatMoney(inv.totalMinor, inv.currency)}
                          </strong>
                        </span>
                        <span className="text-emerald-text">
                          Paid:{" "}
                          <strong className="font-mono font-semibold tabular-nums">
                            {formatMoney(paidAmountMinor, inv.currency)}
                          </strong>
                        </span>
                        <span
                          className={
                            outstandingMinor > 0 ? "text-amber-text" : "text-muted"
                          }
                        >
                          Outstanding:{" "}
                          <strong className="font-mono font-semibold tabular-nums">
                            {formatMoney(outstandingMinor, inv.currency)}
                          </strong>
                        </span>
                        {payments.length > 0 ? (
                          <span className="text-muted">
                            {payments.length} payment
                            {payments.length === 1 ? "" : "s"} recorded
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <p className="text-[11px] uppercase tracking-wider text-muted">
                          Balance Due
                        </p>
                        <p className="font-mono text-lg font-semibold text-ink">
                          {formatMoney(outstandingMinor, inv.currency)}
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setSelected(inv)}
                        leftIcon={<FileText className="h-4 w-4" />}
                      >
                        View details
                      </Button>
                    </div>
                  </div>
                </CardHeader>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `Invoice ${selected.invoiceNumber}` : "Invoice"}
        description={
          selected
            ? `Issued ${formatDate(selected.issueDate)} · Due ${formatDate(
                selected.dueDate
              )}`
            : undefined
        }
        size="lg"
      >
        {selected
          ? (() => {
              const { payments, paidAmountMinor, outstandingMinor } =
                getPaidAndOutstanding(selected);
              return (
                <div className="space-y-5">
                  <div className="overflow-x-auto rounded-xl border border-subtle">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-subtle bg-subtle/60 text-xs uppercase text-muted">
                        <tr>
                          <th scope="col" className="px-4 py-2.5 font-medium">
                            Description
                          </th>
                          <th
                            scope="col"
                            className="px-4 py-2.5 font-medium text-right"
                          >
                            Amount
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-subtle">
                        {Array.isArray(selected.lineItems) &&
                        selected.lineItems.length > 0 ? (
                          selected.lineItems.map((item, idx) => (
                            <tr key={idx}>
                              <td className="px-4 py-3 text-ink">
                                {item.description}
                              </td>
                              <td className="px-4 py-3 text-right font-mono text-ink">
                                {formatMoney(item.amountMinor, selected.currency)}
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td className="px-4 py-3 text-muted">
                              Project invoice
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-ink">
                              {formatMoney(
                                selected.amountMinor,
                                selected.currency
                              )}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div className="space-y-1.5 rounded-xl border border-subtle bg-canvas p-4 text-sm">
                    <div className="flex justify-between text-muted">
                      <span>Subtotal</span>
                      <span className="font-mono">
                        {formatMoney(selected.amountMinor, selected.currency)}
                      </span>
                    </div>
                    <div className="flex justify-between text-muted">
                      <span>Tax</span>
                      <span className="font-mono">
                        {formatMoney(selected.taxMinor, selected.currency)}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-subtle pt-2 font-semibold text-ink">
                      <span>Invoice Total</span>
                      <span className="font-mono">
                        {formatMoney(selected.totalMinor, selected.currency)}
                      </span>
                    </div>
                    <div className="flex justify-between text-emerald-text">
                      <span>Paid Amount</span>
                      <span className="font-mono font-semibold">
                        {formatMoney(paidAmountMinor, selected.currency)}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-subtle pt-2 font-semibold text-ink">
                      <span>Outstanding Balance</span>
                      <span className="font-mono">
                        {formatMoney(outstandingMinor, selected.currency)}
                      </span>
                    </div>
                  </div>

                  {/* Recorded Partial Payment History */}
                  <div className="space-y-2.5">
                    <h3 className="text-sm font-semibold text-ink">
                      Payment History
                    </h3>
                    {payments.length === 0 ? (
                      <p className="rounded-lg border border-subtle bg-canvas px-3.5 py-3 text-xs text-muted">
                        No payments have been recorded for this invoice yet.
                      </p>
                    ) : (
                      <ul className="divide-y divide-subtle rounded-xl border border-subtle">
                        {payments.map((payment) => (
                          <li
                            key={payment.id}
                            className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="flex items-start gap-2.5">
                              <CheckCircle2
                                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-solid"
                                aria-hidden="true"
                              />
                              <div>
                                <p className="text-sm font-medium text-ink">
                                  {formatDate(payment.paidAt)}
                                  {payment.method ? ` · ${payment.method}` : ""}
                                </p>
                                {payment.reference || payment.notes ? (
                                  <p className="text-xs text-muted">
                                    {payment.reference
                                      ? `Ref: ${payment.reference}`
                                      : ""}
                                    {payment.reference && payment.notes
                                      ? " · "
                                      : ""}
                                    {payment.notes ?? ""}
                                  </p>
                                ) : null}
                              </div>
                            </div>
                            <span className="font-mono text-sm font-semibold text-emerald-text pl-6 sm:pl-0">
                              +{formatMoney(payment.amountMinor, payment.currency)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {selected.notes ? (
                    <p className="text-xs text-muted">{selected.notes}</p>
                  ) : null}
                </div>
              );
            })()
          : null}
      </Modal>
    </div>
  );
}
