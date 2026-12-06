import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import {
  getInvoiceById,
  recordInvoicePayment,
} from "@/services/invoice.service";

const recordPaymentSchema = z.object({
  amountMinor: z.number().int().positive(),
  paidAt: z.string().datetime().optional(),
  method: z.string().max(100).nullable().optional(),
  reference: z.string().max(200).nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ invoiceId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "invoice:read" });
    const { invoiceId } = await context.params;
    const invoice = await getInvoiceById(ctx.agencyId, invoiceId);
    return NextResponse.json({
      payments: invoice.payments,
      paidAmountMinor: invoice.paidAmountMinor,
      outstandingMinor: invoice.outstandingMinor,
      paymentStatus: invoice.paymentStatus,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ invoiceId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "invoice:write" });
    const { invoiceId } = await context.params;
    const body = recordPaymentSchema.parse(await req.json());
    const result = await recordInvoicePayment({
      agencyId: ctx.agencyId,
      invoiceId,
      actorId: ctx.userId,
      amountMinor: body.amountMinor,
      paidAt: body.paidAt ? new Date(body.paidAt) : undefined,
      method: body.method,
      reference: body.reference,
      notes: body.notes,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
