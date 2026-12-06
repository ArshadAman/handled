import { NextResponse } from "next/server";
import { TaskPriority } from "@prisma/client";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { convertChangeOrderToTasks } from "@/services/change-order.service";

const convertSchema = z.object({
  tasks: z
    .array(
      z.object({
        title: z.string().min(2),
        description: z.string().nullable().optional(),
        milestoneId: z.string().nullable().optional(),
        assigneeId: z.string().nullable().optional(),
        priority: z.nativeEnum(TaskPriority).optional(),
        dueDate: z.string().datetime().nullable().optional(),
        isClientVisible: z.boolean().optional(),
      })
    )
    .optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ changeOrderId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "request:convert" });
    const { changeOrderId } = await context.params;
    const body = convertSchema.parse(await req.json().catch(() => ({})));

    const result = await convertChangeOrderToTasks({
      agencyId: ctx.agencyId,
      changeOrderId,
      actorId: ctx.userId,
      tasks: body.tasks?.map((t) => ({
        ...t,
        dueDate: t.dueDate ? new Date(t.dueDate) : null,
      })),
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
