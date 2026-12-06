import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { reviewMeetingSummary } from "@/services/meeting.service";

const reviewSchema = z.object({
  executiveSummary: z.string().min(1).optional(),
  keyDecisions: z.union([z.array(z.unknown()), z.record(z.unknown())]).optional(),
  risks: z.union([z.array(z.unknown()), z.record(z.unknown())]).optional(),
  suggestedScopeChanges: z
    .union([z.array(z.unknown()), z.record(z.unknown())])
    .nullable()
    .optional(),
  followUpDraft: z.string().nullable().optional(),
  clientVisibleSummary: z.string().nullable().optional(),
  isPublishedToClient: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ meetingId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "meeting:review" });
    const { meetingId } = await context.params;
    const body = reviewSchema.parse(await req.json());
    const summary = await reviewMeetingSummary({
      agencyId: ctx.agencyId,
      meetingId,
      actorId: ctx.userId,
      executiveSummary: body.executiveSummary,
      keyDecisions: body.keyDecisions as Prisma.InputJsonValue | undefined,
      risks: body.risks as Prisma.InputJsonValue | undefined,
      suggestedScopeChanges: body.suggestedScopeChanges as
        | Prisma.InputJsonValue
        | null
        | undefined,
      followUpDraft: body.followUpDraft,
      clientVisibleSummary: body.clientVisibleSummary,
      isPublishedToClient: body.isPublishedToClient,
    });
    return NextResponse.json({ summary });
  } catch (error) {
    return handleApiError(error);
  }
}
