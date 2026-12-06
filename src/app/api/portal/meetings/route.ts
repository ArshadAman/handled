import { NextResponse } from "next/server";
import { ConsentStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ApiError, handleApiError, requireClientPortalContext } from "@/lib/rbac";
import {
  issueMeetingJoinToken,
  recordMeetingConsent,
} from "@/services/meeting.service";

const portalMeetingActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("token"),
    meetingId: z.string().min(1),
  }),
  z.object({
    action: z.literal("consent"),
    meetingId: z.string().min(1),
    consentStatus: z.nativeEnum(ConsentStatus),
  }),
]);

export async function GET() {
  try {
    const ctx = await requireClientPortalContext();
    const meetings = await prisma.meeting.findMany({
      where: {
        agencyId: ctx.agencyId,
        project: { clientId: ctx.clientId },
      },
      select: {
        id: true,
        projectId: true,
        title: true,
        description: true,
        status: true,
        scheduledAt: true,
        startedAt: true,
        endedAt: true,
        project: { select: { id: true, name: true } },
        summary: {
          where: { isPublishedToClient: true },
          select: {
            clientVisibleSummary: true,
            keyDecisions: true,
          },
        },
      },
      orderBy: { scheduledAt: "desc" },
    });

    return NextResponse.json({ meetings });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireClientPortalContext();
    const body = portalMeetingActionSchema.parse(await req.json());

    const meeting = await prisma.meeting.findFirst({
      where: {
        id: body.meetingId,
        agencyId: ctx.agencyId,
        project: { clientId: ctx.clientId },
      },
    });
    if (!meeting) {
      throw new ApiError(404, "Meeting not found", "MEETING_NOT_FOUND");
    }

    if (body.action === "token") {
      const payload = await issueMeetingJoinToken({
        agencyId: ctx.agencyId,
        meetingId: meeting.id,
        userId: ctx.userId,
        clientContactId: ctx.contactId,
        displayName: ctx.contactName,
        email: ctx.email,
        role: "CLIENT",
      });
      return NextResponse.json(payload);
    }

    const participant = await recordMeetingConsent({
      agencyId: ctx.agencyId,
      meetingId: meeting.id,
      userId: ctx.userId,
      clientContactId: ctx.contactId,
      displayName: ctx.contactName,
      email: ctx.email,
      consentStatus: body.consentStatus,
    });
    return NextResponse.json({ participant });
  } catch (error) {
    return handleApiError(error);
  }
}
