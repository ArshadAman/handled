import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { flagMeetingScopeChange } from "@/services/meeting.service";

const scopeChangeSchema = z.object({
  targetType: z.enum(["CLIENT_REQUEST", "CHANGE_ORDER"]).default("CLIENT_REQUEST"),
  title: z.string().min(2),
  description: z.string().min(2),
  estimatedMinor: z.number().int().nonnegative().nullable().optional(),
  proposedPriceMinor: z.number().int().nonnegative().optional(),
  reason: z.string().optional(),
  additionalDeliverables: z.string().optional(),
  deliveryImpact: z.string().optional(),
  additionalDurationDays: z.number().int().nonnegative().nullable().optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ meetingId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "meeting:review" });
    const { meetingId } = await context.params;
    const body = scopeChangeSchema.parse(await req.json());
    const result = await flagMeetingScopeChange({
      agencyId: ctx.agencyId,
      meetingId,
      actorId: ctx.userId,
      ...body,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
