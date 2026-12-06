import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { shareDeliverableForReview } from "@/services/deliverable.service";

const shareSchema = z.object({
  approverContactId: z.string().min(1).nullable().optional(),
  slaHours: z.number().int().positive().nullable().optional(),
  approvalDueAt: z.string().datetime().nullable().optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ deliverableId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "deliverable:share" });
    const { deliverableId } = await context.params;
    const body = shareSchema.parse(await req.json().catch(() => ({})));
    const deliverable = await shareDeliverableForReview({
      agencyId: ctx.agencyId,
      deliverableId,
      actorId: ctx.userId,
      approverContactId: body.approverContactId,
      slaHours: body.slaHours,
      approvalDueAt: body.approvalDueAt ? new Date(body.approvalDueAt) : undefined,
    });
    return NextResponse.json({ deliverable });
  } catch (error) {
    return handleApiError(error);
  }
}
