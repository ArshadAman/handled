import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { withdrawChangeOrder } from "@/services/change-order.service";

const withdrawSchema = z.object({
  reason: z.string().nullable().optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ changeOrderId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "request:triage" });
    const { changeOrderId } = await context.params;
    const body = withdrawSchema.parse(await req.json().catch(() => ({})));
    const changeOrder = await withdrawChangeOrder({
      agencyId: ctx.agencyId,
      changeOrderId,
      actorId: ctx.userId,
      reason: body.reason,
    });
    return NextResponse.json({ changeOrder });
  } catch (error) {
    return handleApiError(error);
  }
}
