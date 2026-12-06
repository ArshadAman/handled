import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { confirmDecisionRecord } from "@/services/decision.service";

const confirmSchema = z.object({
  supportingEvidence: z.string().nullable().optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ decisionId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "project:write" });
    const { decisionId } = await context.params;
    const body = confirmSchema.parse(await req.json().catch(() => ({})));
    const decision = await confirmDecisionRecord({
      agencyId: ctx.agencyId,
      decisionId,
      actorId: ctx.userId,
      supportingEvidence: body.supportingEvidence,
    });
    return NextResponse.json({ decision });
  } catch (error) {
    return handleApiError(error);
  }
}
