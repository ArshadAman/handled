import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { sendInvoicePaymentReminder } from "@/services/invoice.service";

const remindSchema = z.object({
  message: z.string().max(2000).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ invoiceId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "invoice:send" });
    const { invoiceId } = await context.params;
    const body = remindSchema.parse(await req.json().catch(() => ({})));
    const reminder = await sendInvoicePaymentReminder({
      agencyId: ctx.agencyId,
      invoiceId,
      actorId: ctx.userId,
      message: body.message,
    });
    return NextResponse.json({ reminder });
  } catch (error) {
    return handleApiError(error);
  }
}
