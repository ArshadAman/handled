import { NextResponse } from "next/server";
import { TaskPriority } from "@prisma/client";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { convertRequestToTask } from "@/services/request.service";

const convertSchema = z.object({
  assigneeId: z.string().nullable().optional(),
  milestoneId: z.string().nullable().optional(),
  priority: z.nativeEnum(TaskPriority).optional(),
  dueDate: z.string().datetime().nullable().optional(),
  isClientVisible: z.boolean().optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ requestId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "request:convert" });
    const { requestId } = await context.params;
    const body = convertSchema.parse(await req.json().catch(() => ({})));
    const result = await convertRequestToTask({
      agencyId: ctx.agencyId,
      requestId,
      actorId: ctx.userId,
      assigneeId: body.assigneeId,
      milestoneId: body.milestoneId,
      priority: body.priority,
      dueDate: body.dueDate ? new Date(body.dueDate) : null,
      isClientVisible: body.isClientVisible,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
