import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { getPresignedUploadUrl } from "@/lib/storage";
import { createVoiceRecapLog } from "@/services/communication.service";

const presignSchema = z.object({
  action: z.literal("presign"),
  projectId: z.string().min(1),
  fileName: z.string().min(1),
  contentType: z.string().min(1),
});

const createRecapSchema = z.object({
  projectId: z.string().min(1),
  clientId: z.string().nullable().optional(),
  audioFileKey: z.string().min(1),
  rawText: z.string().optional(),
  participants: z.string().nullable().optional(),
  attachments: z.union([z.array(z.unknown()), z.record(z.unknown())]).nullable().optional(),
});

export async function POST(req: Request) {
  try {
    const ctx = await requireAgencyContext({ permission: "communication:write" });
    const raw = await req.json();

    if (raw?.action === "presign") {
      const body = presignSchema.parse(raw);
      const safeFile = body.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
      const key = `voice-recaps/${ctx.agencyId}/${body.projectId}/${Date.now()}-${safeFile}`;
      const upload = await getPresignedUploadUrl({
        key,
        contentType: body.contentType,
      });
      return NextResponse.json({ upload });
    }

    const body = createRecapSchema.parse(raw);
    const log = await createVoiceRecapLog({
      agencyId: ctx.agencyId,
      projectId: body.projectId,
      clientId: body.clientId,
      loggedById: ctx.userId,
      audioFileKey: body.audioFileKey,
      rawText: body.rawText,
      participants: body.participants,
      attachments: body.attachments as Prisma.InputJsonValue | null | undefined,
    });
    return NextResponse.json({ log }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
