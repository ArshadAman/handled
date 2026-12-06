import { NextResponse } from "next/server";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { issueMeetingJoinToken } from "@/services/meeting.service";

export async function POST(
  _req: Request,
  context: { params: Promise<{ meetingId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "meeting:read" });
    const { meetingId } = await context.params;
    const tokenPayload = await issueMeetingJoinToken({
      agencyId: ctx.agencyId,
      meetingId,
      userId: ctx.userId,
      displayName: ctx.name || ctx.email,
      email: ctx.email,
      role: "HOST",
    });
    return NextResponse.json(tokenPayload);
  } catch (error) {
    return handleApiError(error);
  }
}
