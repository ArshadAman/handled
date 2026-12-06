import { NextResponse } from "next/server";
import { ConsentStatus } from "@prisma/client";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { recordMeetingConsent } from "@/services/meeting.service";

const consentSchema = z.object({
  consentStatus: z.nativeEnum(ConsentStatus),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ meetingId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "meeting:read" });
    const { meetingId } = await context.params;
    const body = consentSchema.parse(await req.json());
    const participant = await recordMeetingConsent({
      agencyId: ctx.agencyId,
      meetingId,
      userId: ctx.userId,
      displayName: ctx.name || ctx.email,
      email: ctx.email,
      consentStatus: body.consentStatus,
    });
    return NextResponse.json({ participant });
  } catch (error) {
    return handleApiError(error);
  }
}
