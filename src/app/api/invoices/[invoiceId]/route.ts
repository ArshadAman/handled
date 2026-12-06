import { NextResponse } from "next/server";
import { InvoiceStatus } from "@prisma/client";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { getInvoiceById, updateInvoiceStatus } from "@/services/invoice.service";

const updateInvoiceSchema = z.object({
  status: z.nativeEnum(InvoiceStatus),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ invoiceId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "invoice:read" });
    const { invoiceId } = await context.params;
    const invoice = await getInvoiceById(ctx.agencyId, invoiceId);
    return NextResponse.json({ invoice });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ invoiceId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "invoice:write" });
    const { invoiceId } = await context.params;
    const body = updateInvoiceSchema.parse(await req.json());
    const invoice = await updateInvoiceStatus({
      agencyId: ctx.agencyId,
      invoiceId,
      actorId: ctx.userId,
      status: body.status,
    });
    return NextResponse.json({ invoice });
  } catch (error) {
    return handleApiError(error);
  }
}
