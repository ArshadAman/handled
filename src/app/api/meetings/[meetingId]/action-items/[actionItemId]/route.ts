import { NextResponse } from "next/server";
import { ActionItemStatus } from "@prisma/client";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { updateMeetingActionItem } from "@/services/meeting.service";

const updateActionItemSchema = z.object({
  title: z.string().min(1).optional(),
  assigneeName: z.string().nullable().optional(),
  assigneeId: z.string().nullable().optional(),
  dueDate: z.string().datetime().nullable().optional(),
  status: z.nativeEnum(ActionItemStatus).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ meetingId: string; actionItemId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "meeting:review" });
    const { meetingId, actionItemId } = await context.params;
    const { dueDate, ...rest } = updateActionItemSchema.parse(await req.json());
    const actionItem = await updateMeetingActionItem({
      agencyId: ctx.agencyId,
      meetingId,
      actionItemId,
      actorId: ctx.userId,
      ...rest,
      ...(dueDate !== undefined
        ? { dueDate: dueDate ? new Date(dueDate) : null }
        : {}),
    });
    return NextResponse.json({ actionItem });
  } catch (error) {
    return handleApiError(error);
  }
}
