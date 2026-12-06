import { NextResponse } from "next/server";
import { TaskPriority, TaskStatus } from "@prisma/client";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { updateTask } from "@/services/project.service";

const updateTaskSchema = z.object({
  title: z.string().min(2).optional(),
  description: z.string().nullable().optional(),
  status: z.nativeEnum(TaskStatus).optional(),
  priority: z.nativeEnum(TaskPriority).optional(),
  assigneeId: z.string().nullable().optional(),
  milestoneId: z.string().nullable().optional(),
  dueDate: z.string().datetime().nullable().optional(),
  isClientVisible: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ taskId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "task:write" });
    const { taskId } = await context.params;
    const { dueDate, ...rest } = updateTaskSchema.parse(await req.json());
    const task = await updateTask(ctx.agencyId, taskId, ctx.userId, {
      ...rest,
      ...(dueDate !== undefined
        ? { dueDate: dueDate ? new Date(dueDate) : null }
        : {}),
    });
    return NextResponse.json({ task });
  } catch (error) {
    return handleApiError(error);
  }
}
