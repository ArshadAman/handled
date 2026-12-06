import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { stopMeetingRecording } from "@/services/meeting.service";

const stopSchema = z.object({
  recordingId: z.string().optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ meetingId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "meeting:write" });
    const { meetingId } = await context.params;
    const body = stopSchema.parse(await req.json().catch(() => ({})));
    const result = await stopMeetingRecording({
      agencyId: ctx.agencyId,
      meetingId,
      actorId: ctx.userId,
      recordingId: body.recordingId,
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
