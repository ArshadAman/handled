import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { reviewVoiceRecap } from "@/services/communication.service";

const reviewSchema = z.object({
  summary: z.string().min(2),
  structuredRecap: z.record(z.unknown()).optional(),
  participants: z.string().nullable().optional(),
  attachments: z.union([z.array(z.unknown()), z.record(z.unknown())]).nullable().optional(),
  isClientVisible: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ logId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "communication:review" });
    const { logId } = await context.params;
    const body = reviewSchema.parse(await req.json());
    const log = await reviewVoiceRecap({
      agencyId: ctx.agencyId,
      logId,
      reviewerId: ctx.userId,
      summary: body.summary,
      structuredRecap: body.structuredRecap as Prisma.InputJsonValue | undefined,
      participants: body.participants,
      attachments: body.attachments as Prisma.InputJsonValue | null | undefined,
      isClientVisible: body.isClientVisible,
    });
    return NextResponse.json({ log });
  } catch (error) {
    return handleApiError(error);
  }
}
