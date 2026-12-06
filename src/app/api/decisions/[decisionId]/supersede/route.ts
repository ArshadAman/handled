import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { supersedeDecisionRecord } from "@/services/decision.service";

const supersedeSchema = z.object({
  supersededByDecisionId: z.string().nullable().optional(),
  reason: z.string().nullable().optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ decisionId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "project:write" });
    const { decisionId } = await context.params;
    const body = supersedeSchema.parse(await req.json().catch(() => ({})));
    const decision = await supersedeDecisionRecord({
      agencyId: ctx.agencyId,
      decisionId,
      actorId: ctx.userId,
      supersededByDecisionId: body.supersededByDecisionId,
      reason: body.reason,
    });
    return NextResponse.json({ decision });
  } catch (error) {
    return handleApiError(error);
  }
}
