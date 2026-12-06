import type {
  AgencyRole,
  DeliveryHoldStatus,
  InvoiceStatus,
  PaymentGatePolicy,
  Prisma,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/rbac";
import { notifyUser } from "@/services/notification.service";
import { recordBusinessEvent } from "@/services/timeline.service";

export interface InvoiceLineItem {
  description: string;
  quantity: number;
  unitAmountMinor: number;
}

export type ComputedPaymentStatus = "UNPAID" | "PARTIALLY_PAID" | "PAID";

const DELIVERY_HOLD_ALLOWED_ROLES: readonly AgencyRole[] = [
  "OWNER",
  "ADMIN",
  "FINANCE",
];

function enrichInvoiceWithPaymentSummary<
  T extends {
    totalMinor: number;
    status: InvoiceStatus;
    payments: Array<{ amountMinor: number }>;
  }
>(invoice: T) {
  const paidAmountMinor = invoice.payments.reduce(
    (sum, p) => sum + p.amountMinor,
    0
  );
  const outstandingMinor = Math.max(0, invoice.totalMinor - paidAmountMinor);
  const paymentStatus: ComputedPaymentStatus =
    invoice.status === "PAID" || outstandingMinor === 0
      ? "PAID"
      : paidAmountMinor > 0
        ? "PARTIALLY_PAID"
        : "UNPAID";

  return {
    ...invoice,
    paidAmountMinor,
    outstandingMinor,
    paymentStatus,
  };
}

export async function listInvoices(params: {
  agencyId: string;
  projectId?: string;
  clientId?: string;
  status?: InvoiceStatus;
}) {
  const invoices = await prisma.invoice.findMany({
    where: {
      agencyId: params.agencyId,
      ...(params.projectId ? { projectId: params.projectId } : {}),
      ...(params.clientId ? { clientId: params.clientId } : {}),
      ...(params.status ? { status: params.status } : {}),
    },
    include: {
      project: { select: { id: true, name: true, deliveryHoldStatus: true } },
      client: { select: { id: true, name: true, companyName: true, email: true } },
      payments: {
        orderBy: { paidAt: "desc" },
        include: {
          recordedBy: { select: { id: true, name: true, email: true } },
        },
      },
    },
    orderBy: { issueDate: "desc" },
  });

  return invoices.map(enrichInvoiceWithPaymentSummary);
}

export async function getInvoiceById(agencyId: string, invoiceId: string) {
  const invoice = await prisma.invoice.findFirst({
    where: { id: invoiceId, agencyId },
    include: {
      project: {
        select: {
          id: true,
          name: true,
          paymentGatePolicy: true,
          deliveryHoldStatus: true,
        },
      },
      client: { select: { id: true, name: true, companyName: true, email: true } },
      payments: {
        orderBy: { paidAt: "desc" },
        include: {
          recordedBy: { select: { id: true, name: true, email: true } },
        },
      },
    },
  });

  if (!invoice) {
    throw new ApiError(404, "Invoice not found", "INVOICE_NOT_FOUND");
  }

  return enrichInvoiceWithPaymentSummary(invoice);
}

export async function createInvoice(input: {
  agencyId: string;
  actorId: string;
  projectId: string;
  clientId: string;
  invoiceNumber?: string;
  currency?: string;
  taxMinor?: number;
  dueDate: Date;
  lineItems: InvoiceLineItem[];
  notes?: string | null;
}) {
  const project = await prisma.project.findFirst({
    where: {
      id: input.projectId,
      agencyId: input.agencyId,
      clientId: input.clientId,
    },
  });
  if (!project) {
    throw new ApiError(404, "Project not found for this client", "PROJECT_NOT_FOUND");
  }

  const amountMinor = input.lineItems.reduce(
    (sum, item) => sum + Math.round(item.quantity * item.unitAmountMinor),
    0
  );
  const taxMinor = input.taxMinor ?? 0;
  const totalMinor = amountMinor + taxMinor;

  const count = await prisma.invoice.count({ where: { agencyId: input.agencyId } });
  const invoiceNumber =
    input.invoiceNumber?.trim() ||
    `INV-${new Date().getFullYear()}-${String(count + 1).padStart(4, "0")}`;

  const invoice = await prisma.invoice.create({
    data: {
      agencyId: input.agencyId,
      projectId: input.projectId,
      clientId: input.clientId,
      invoiceNumber,
      status: "DRAFT",
      currency: input.currency ?? project.currency,
      amountMinor,
      taxMinor,
      totalMinor,
      dueDate: input.dueDate,
      lineItems: input.lineItems as unknown as Prisma.InputJsonValue,
      notes: input.notes ?? null,
    },
    include: {
      project: { select: { id: true, name: true } },
      client: { select: { id: true, name: true, companyName: true } },
      payments: true,
    },
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: input.projectId,
    entityType: "Invoice",
    entityId: invoice.id,
    eventType: "INVOICE_CREATED",
    actorId: input.actorId,
    metadata: {
      invoiceNumber: invoice.invoiceNumber,
      totalMinor: invoice.totalMinor,
      currency: invoice.currency,
    },
  });

  return enrichInvoiceWithPaymentSummary(invoice);
}

export async function updateInvoiceStatus(input: {
  agencyId: string;
  invoiceId: string;
  actorId: string;
  status: InvoiceStatus;
}) {
  const existing = await prisma.invoice.findFirst({
    where: { id: input.invoiceId, agencyId: input.agencyId },
  });
  if (!existing) {
    throw new ApiError(404, "Invoice not found", "INVOICE_NOT_FOUND");
  }

  const updated = await prisma.invoice.update({
    where: { id: existing.id },
    data: {
      status: input.status,
      ...(input.status === "PAID" ? { paidAt: existing.paidAt ?? new Date() } : {}),
    },
    include: {
      project: { select: { id: true, name: true } },
      client: { select: { id: true, name: true, companyName: true } },
      payments: { orderBy: { paidAt: "desc" } },
    },
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: updated.projectId,
    entityType: "Invoice",
    entityId: updated.id,
    eventType: `INVOICE_${input.status}`,
    actorId: input.actorId,
    metadata: { invoiceNumber: updated.invoiceNumber, status: updated.status },
    isClientVisible: input.status === "SENT" || input.status === "PAID",
  });

  return enrichInvoiceWithPaymentSummary(updated);
}

export async function recordInvoicePayment(input: {
  agencyId: string;
  invoiceId: string;
  actorId: string;
  amountMinor: number;
  paidAt?: Date;
  method?: string | null;
  reference?: string | null;
  notes?: string | null;
}) {
  if (!Number.isInteger(input.amountMinor) || input.amountMinor <= 0) {
    throw new ApiError(
      400,
      "Payment amount must be a positive integer in minor units",
      "INVALID_PAYMENT_AMOUNT"
    );
  }

  const paidAt = input.paidAt ?? new Date();

  const { payment, updatedInvoice, paidAmountMinor, outstandingMinor, paymentStatus } =
    await prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findFirst({
        where: { id: input.invoiceId, agencyId: input.agencyId },
        include: {
          payments: { orderBy: { paidAt: "desc" } },
        },
      });

      if (!invoice) {
        throw new ApiError(404, "Invoice not found", "INVOICE_NOT_FOUND");
      }
      if (invoice.status === "VOID") {
        throw new ApiError(
          400,
          "Cannot record payment for a voided invoice",
          "INVOICE_VOID"
        );
      }
      if (invoice.status === "PAID") {
        throw new ApiError(
          400,
          "Invoice is already fully paid",
          "INVOICE_ALREADY_PAID"
        );
      }

      const existingPaidMinor = invoice.payments.reduce(
        (sum, p) => sum + p.amountMinor,
        0
      );
      const currentOutstandingMinor = Math.max(
        0,
        invoice.totalMinor - existingPaidMinor
      );

      if (input.amountMinor > currentOutstandingMinor) {
        throw new ApiError(
          400,
          `Payment amount (${input.amountMinor}) exceeds outstanding balance (${currentOutstandingMinor})`,
          "OVERPAYMENT_NOT_ALLOWED"
        );
      }

      const createdPayment = await tx.invoicePayment.create({
        data: {
          agencyId: input.agencyId,
          invoiceId: invoice.id,
          amountMinor: input.amountMinor,
          currency: invoice.currency,
          paidAt,
          method: input.method ?? null,
          reference: input.reference ?? null,
          notes: input.notes ?? null,
          recordedById: input.actorId,
        },
        include: {
          recordedBy: { select: { id: true, name: true, email: true } },
        },
      });

      const newPaidMinor = existingPaidMinor + input.amountMinor;
      const newOutstandingMinor = Math.max(0, invoice.totalMinor - newPaidMinor);
      const nextPaymentStatus: ComputedPaymentStatus =
        newOutstandingMinor === 0 ? "PAID" : "PARTIALLY_PAID";

      const nextDbStatus: InvoiceStatus =
        newOutstandingMinor === 0
          ? "PAID"
          : invoice.status === "DRAFT"
            ? "SENT"
            : invoice.status;

      const savedInvoice = await tx.invoice.update({
        where: { id: invoice.id },
        data: {
          status: nextDbStatus,
          ...(newOutstandingMinor === 0 ? { paidAt } : {}),
        },
        include: {
          project: { select: { id: true, name: true, deliveryHoldStatus: true } },
          client: { select: { id: true, name: true, companyName: true, email: true } },
          payments: {
            orderBy: { paidAt: "desc" },
            include: {
              recordedBy: { select: { id: true, name: true, email: true } },
            },
          },
        },
      });

      return {
        payment: createdPayment,
        updatedInvoice: savedInvoice,
        paidAmountMinor: newPaidMinor,
        outstandingMinor: newOutstandingMinor,
        paymentStatus: nextPaymentStatus,
      };
    });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: updatedInvoice.projectId,
    entityType: "Invoice",
    entityId: updatedInvoice.id,
    eventType:
      paymentStatus === "PAID" ? "INVOICE_PAID" : "INVOICE_PARTIAL_PAYMENT_RECORDED",
    actorId: input.actorId,
    metadata: {
      invoiceNumber: updatedInvoice.invoiceNumber,
      paymentId: payment.id,
      amountMinor: payment.amountMinor,
      paidAmountMinor,
      outstandingMinor,
      paymentStatus,
      method: payment.method,
      reference: payment.reference,
    },
    isClientVisible: true,
  });

  return {
    payment,
    invoice: {
      ...updatedInvoice,
      paidAmountMinor,
      outstandingMinor,
      paymentStatus,
    },
  };
}

export async function sendInvoicePaymentReminder(input: {
  agencyId: string;
  invoiceId: string;
  actorId?: string | null;
  message?: string;
}) {
  const invoice = await prisma.invoice.findFirst({
    where: { id: input.invoiceId, agencyId: input.agencyId },
    include: {
      client: {
        include: {
          contacts: { where: { userId: { not: null } } },
        },
      },
      payments: true,
    },
  });

  if (!invoice) {
    throw new ApiError(404, "Invoice not found", "INVOICE_NOT_FOUND");
  }
  if (invoice.status === "PAID" || invoice.status === "VOID") {
    throw new ApiError(
      400,
      "Cannot send payment reminder for a paid or void invoice",
      "INVALID_INVOICE_STATUS"
    );
  }

  const enriched = enrichInvoiceWithPaymentSummary(invoice);
  const now = new Date();
  const isOverdue = invoice.dueDate < now && invoice.status === "SENT";

  const updated = await prisma.invoice.update({
    where: { id: invoice.id },
    data: {
      lastReminderAt: now,
      ...(isOverdue ? { status: "OVERDUE" } : {}),
    },
  });

  const reminderBody =
    input.message?.trim() ||
    `Payment reminder for invoice ${invoice.invoiceNumber}: outstanding balance ${enriched.outstandingMinor} ${invoice.currency}, due ${invoice.dueDate.toISOString().slice(0, 10)}.`;

  for (const contact of invoice.client.contacts) {
    if (contact.userId) {
      await notifyUser({
        agencyId: input.agencyId,
        userId: contact.userId,
        title: `Payment Reminder: ${invoice.invoiceNumber}`,
        body: reminderBody,
        linkUrl: `/portal/invoices/${invoice.id}`,
        sendEmail: true,
        emailTo: contact.email,
      });
    }
  }

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: invoice.projectId,
    entityType: "Invoice",
    entityId: invoice.id,
    eventType: "INVOICE_REMINDER_SENT",
    actorId: input.actorId ?? null,
    metadata: {
      invoiceNumber: invoice.invoiceNumber,
      outstandingMinor: enriched.outstandingMinor,
      status: updated.status,
    },
    isClientVisible: true,
  });

  return {
    invoiceId: updated.id,
    invoiceNumber: updated.invoiceNumber,
    status: updated.status,
    lastReminderAt: updated.lastReminderAt,
    outstandingMinor: enriched.outstandingMinor,
  };
}

export async function processOverdueInvoiceReminders(agencyId?: string) {
  const now = new Date();
  const reminderCooldown = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const overdueInvoices = await prisma.invoice.findMany({
    where: {
      ...(agencyId ? { agencyId } : {}),
      status: { in: ["SENT", "OVERDUE"] },
      dueDate: { lt: now },
      OR: [{ lastReminderAt: null }, { lastReminderAt: { lt: reminderCooldown } }],
    },
    include: {
      payments: true,
    },
  });

  const results = [];
  for (const inv of overdueInvoices) {
    const enriched = enrichInvoiceWithPaymentSummary(inv);
    if (enriched.outstandingMinor <= 0) continue;

    const sent = await sendInvoicePaymentReminder({
      agencyId: inv.agencyId,
      invoiceId: inv.id,
      actorId: null,
    });
    results.push(sent);
  }

  return {
    processedCount: results.length,
    reminders: results,
  };
}

export async function updateProjectDeliveryHold(input: {
  agencyId: string;
  projectId: string;
  actorId: string;
  actorRoles: AgencyRole[];
  deliveryHoldStatus: DeliveryHoldStatus;
  deliveryHoldReason?: string | null;
  paymentGatePolicy?: PaymentGatePolicy;
}) {
  const canManageHold = input.actorRoles.some((role) =>
    DELIVERY_HOLD_ALLOWED_ROLES.includes(role)
  );
  if (!canManageHold) {
    throw new ApiError(
      403,
      "Only OWNER, ADMIN, or FINANCE can manage payment-linked delivery hold",
      "INSUFFICIENT_ROLE"
    );
  }

  const project = await prisma.project.findFirst({
    where: { id: input.projectId, agencyId: input.agencyId },
  });
  if (!project) {
    throw new ApiError(404, "Project not found", "PROJECT_NOT_FOUND");
  }

  const updated = await prisma.project.update({
    where: { id: project.id },
    data: {
      deliveryHoldStatus: input.deliveryHoldStatus,
      deliveryHoldReason:
        input.deliveryHoldReason !== undefined
          ? input.deliveryHoldReason
          : project.deliveryHoldReason,
      deliveryHoldDecidedById: input.actorId,
      deliveryHoldDecidedAt: new Date(),
      ...(input.paymentGatePolicy !== undefined
        ? { paymentGatePolicy: input.paymentGatePolicy }
        : {}),
    },
    include: {
      deliveryHoldDecidedBy: { select: { id: true, name: true, email: true } },
    },
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: updated.id,
    entityType: "Project",
    entityId: updated.id,
    eventType: "PROJECT_DELIVERY_HOLD_UPDATED",
    actorId: input.actorId,
    metadata: {
      previousStatus: project.deliveryHoldStatus,
      deliveryHoldStatus: updated.deliveryHoldStatus,
      deliveryHoldReason: updated.deliveryHoldReason,
      paymentGatePolicy: updated.paymentGatePolicy,
    },
  });

  return updated;
}
