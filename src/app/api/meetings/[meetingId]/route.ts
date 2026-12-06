import { NextResponse } from "next/server";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { getMeetingById } from "@/services/meeting.service";

export async function GET(
  _req: Request,
  context: { params: Promise<{ meetingId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "meeting:read" });
    const { meetingId } = await context.params;
    const meeting = await getMeetingById(ctx.agencyId, meetingId);
    return NextResponse.json({ meeting });
  } catch (error) {
    return handleApiError(error);
  }
}
