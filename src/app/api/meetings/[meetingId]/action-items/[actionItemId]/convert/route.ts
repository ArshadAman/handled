import { NextResponse } from "next/server";
import { TaskPriority } from "@prisma/client";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { convertActionItemToTask } from "@/services/meeting.service";

const convertSchema = z.object({
  assigneeId: z.string().nullable().optional(),
  priority: z.nativeEnum(TaskPriority).optional(),
  isClientVisible: z.boolean().optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ meetingId: string; actionItemId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "task:write" });
    const { meetingId, actionItemId } = await context.params;
    const body = convertSchema.parse(await req.json().catch(() => ({})));
    const result = await convertActionItemToTask({
      agencyId: ctx.agencyId,
      meetingId,
      actionItemId,
      actorId: ctx.userId,
      ...body,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
