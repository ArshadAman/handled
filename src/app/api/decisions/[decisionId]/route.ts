import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import {
  getDecisionRecordById,
  updateDecisionRecord,
} from "@/services/decision.service";

const updateDecisionSchema = z.object({
  title: z.string().min(2).optional(),
  description: z.string().min(2).optional(),
  relatedEntityType: z.string().nullable().optional(),
  relatedEntityId: z.string().nullable().optional(),
  decisionDate: z.string().datetime().optional(),
  supportingEvidence: z.string().nullable().optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ decisionId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "project:read" });
    const { decisionId } = await context.params;
    const decision = await getDecisionRecordById(ctx.agencyId, decisionId);
    return NextResponse.json({ decision });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ decisionId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "project:write" });
    const { decisionId } = await context.params;
    const body = updateDecisionSchema.parse(await req.json());
    const decision = await updateDecisionRecord({
      agencyId: ctx.agencyId,
      decisionId,
      actorId: ctx.userId,
      title: body.title,
      description: body.description,
      relatedEntityType: body.relatedEntityType,
      relatedEntityId: body.relatedEntityId,
      decisionDate: body.decisionDate ? new Date(body.decisionDate) : undefined,
      supportingEvidence: body.supportingEvidence,
    });
    return NextResponse.json({ decision });
  } catch (error) {
    return handleApiError(error);
  }
}
