import { NextResponse } from "next/server";
import { ApprovalDecision } from "@prisma/client";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { recordDeliverableDecision } from "@/services/deliverable.service";

const approveSchema = z.object({
  decision: z.nativeEnum(ApprovalDecision),
  feedback: z.string().nullable().optional(),
  versionId: z.string().optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ deliverableId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "deliverable:write" });
    const { deliverableId } = await context.params;
    const body = approveSchema.parse(await req.json());
    const result = await recordDeliverableDecision({
      agencyId: ctx.agencyId,
      deliverableId,
      decidedById: ctx.userId,
      decision: body.decision,
      feedback: body.feedback,
      versionId: body.versionId,
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
