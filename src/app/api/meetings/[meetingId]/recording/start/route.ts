import { NextResponse } from "next/server";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { startMeetingRecording } from "@/services/meeting.service";

export async function POST(
  _req: Request,
  context: { params: Promise<{ meetingId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "meeting:write" });
    const { meetingId } = await context.params;
    const result = await startMeetingRecording({
      agencyId: ctx.agencyId,
      meetingId,
      actorId: ctx.userId,
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
