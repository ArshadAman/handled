import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireClientPortalContext } from "@/lib/rbac";
import { decideChangeOrder } from "@/services/change-order.service";

const decideSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  clientFeedback: z.string().nullable().optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ changeOrderId: string }> }
) {
  try {
    const ctx = await requireClientPortalContext();
    const { changeOrderId } = await context.params;
    const body = decideSchema.parse(await req.json());

    const changeOrder = await decideChangeOrder({
      agencyId: ctx.agencyId,
      clientId: ctx.clientId,
      changeOrderId,
      contactId: ctx.contactId,
      actorUserId: ctx.userId,
      decision: body.decision,
      clientFeedback: body.clientFeedback,
    });

    return NextResponse.json({ changeOrder });
  } catch (error) {
    return handleApiError(error);
  }
}
