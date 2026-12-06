import { NextResponse } from "next/server";
import { CommunicationChannel, CommunicationDirection, type Prisma } from "@prisma/client";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import {
  createManualCommunicationLog,
  listCommunicationLogs,
} from "@/services/communication.service";

const createLogSchema = z.object({
  projectId: z.string().min(1),
  clientId: z.string().nullable().optional(),
  channel: z.nativeEnum(CommunicationChannel),
  direction: z.nativeEnum(CommunicationDirection).optional(),
  summary: z.string().min(2),
  rawText: z.string().nullable().optional(),
  participants: z.string().nullable().optional(),
  attachments: z.union([z.array(z.unknown()), z.record(z.unknown())]).nullable().optional(),
  isClientVisible: z.boolean().optional(),
  occurredAt: z.string().datetime().optional(),
});

export async function GET(req: Request) {
  try {
    const ctx = await requireAgencyContext({ permission: "communication:read" });
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId") || undefined;
    const clientId = searchParams.get("clientId") || undefined;
    const channelParam = searchParams.get("channel") as CommunicationChannel | null;
    const isReviewedParam = searchParams.get("isReviewed");
    const isClientVisibleParam = searchParams.get("isClientVisible");

    const logs = await listCommunicationLogs({
      agencyId: ctx.agencyId,
      projectId,
      clientId,
      channel: channelParam ?? undefined,
      isReviewed:
        isReviewedParam === "true" ? true : isReviewedParam === "false" ? false : undefined,
      isClientVisible:
        isClientVisibleParam === "true"
          ? true
          : isClientVisibleParam === "false"
            ? false
            : undefined,
    });
    return NextResponse.json({ logs });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireAgencyContext({ permission: "communication:write" });
    const body = createLogSchema.parse(await req.json());
    const log = await createManualCommunicationLog({
      agencyId: ctx.agencyId,
      projectId: body.projectId,
      clientId: body.clientId,
      loggedById: ctx.userId,
      channel: body.channel,
      direction: body.direction,
      summary: body.summary,
      rawText: body.rawText,
      participants: body.participants,
      attachments: body.attachments as Prisma.InputJsonValue | null | undefined,
      isClientVisible: body.isClientVisible,
      occurredAt: body.occurredAt ? new Date(body.occurredAt) : undefined,
    });
    return NextResponse.json({ log }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
