import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { createMeeting, listMeetings } from "@/services/meeting.service";

const createMeetingSchema = z.object({
  projectId: z.string().min(1),
  title: z.string().min(2),
  description: z.string().nullable().optional(),
  scheduledAt: z.string().datetime().optional(),
  isInstant: z.boolean().optional(),
});

export async function GET(req: Request) {
  try {
    const ctx = await requireAgencyContext({ permission: "meeting:read" });
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId") || undefined;
    const clientId = searchParams.get("clientId") || undefined;
    const meetings = await listMeetings({
      agencyId: ctx.agencyId,
      projectId,
      clientId,
    });
    return NextResponse.json({ meetings });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireAgencyContext({ permission: "meeting:write" });
    const body = createMeetingSchema.parse(await req.json());
    const meeting = await createMeeting({
      agencyId: ctx.agencyId,
      projectId: body.projectId,
      createdById: ctx.userId,
      title: body.title,
      description: body.description,
      scheduledAt: body.scheduledAt ? new Date(body.scheduledAt) : undefined,
      isInstant: body.isInstant,
    });
    return NextResponse.json({ meeting }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
