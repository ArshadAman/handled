import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireClientPortalContext } from "@/lib/rbac";

export async function GET() {
  try {
    const ctx = await requireClientPortalContext();
    const invoices = await prisma.invoice.findMany({
      where: {
        agencyId: ctx.agencyId,
        clientId: ctx.clientId,
        status: { not: "DRAFT" },
      },
      select: {
        id: true,
        projectId: true,
        invoiceNumber: true,
        status: true,
        currency: true,
        amountMinor: true,
        taxMinor: true,
        totalMinor: true,
        issueDate: true,
        dueDate: true,
        paidAt: true,
        lineItems: true,
        notes: true,
        project: { select: { id: true, name: true } },
        payments: {
          select: {
            id: true,
            amountMinor: true,
            currency: true,
            paidAt: true,
            method: true,
            reference: true,
            notes: true,
          },
          orderBy: { paidAt: "desc" },
        },
      },
      orderBy: { issueDate: "desc" },
    });

    const enriched = invoices.map((inv) => {
      const paidAmountMinor = inv.payments.reduce((sum, p) => sum + p.amountMinor, 0);
      const outstandingMinor = Math.max(0, inv.totalMinor - paidAmountMinor);
      const paymentStatus =
        outstandingMinor === 0
          ? "PAID"
          : paidAmountMinor > 0
            ? "PARTIALLY_PAID"
            : "UNPAID";
      return {
        ...inv,
        projectName: inv.project?.name,
        paidAmountMinor,
        outstandingMinor,
        paymentStatus,
      };
    });

    return NextResponse.json({ invoices: enriched });
  } catch (error) {
    return handleApiError(error);
  }
}
