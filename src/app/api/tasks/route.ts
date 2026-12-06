import { NextResponse } from "next/server";
import { TaskPriority, TaskStatus } from "@prisma/client";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { createTask, listTasks } from "@/services/project.service";

const createTaskSchema = z.object({
  projectId: z.string().min(1),
  milestoneId: z.string().nullable().optional(),
  title: z.string().min(2),
  description: z.string().nullable().optional(),
  status: z.nativeEnum(TaskStatus).optional(),
  priority: z.nativeEnum(TaskPriority).optional(),
  assigneeId: z.string().nullable().optional(),
  dueDate: z.string().datetime().nullable().optional(),
  isClientVisible: z.boolean().optional(),
});

export async function GET(req: Request) {
  try {
    const ctx = await requireAgencyContext({ permission: "task:read" });
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId") || undefined;
    const assigneeId = searchParams.get("assigneeId") || undefined;
    const tasks = await listTasks({ agencyId: ctx.agencyId, projectId, assigneeId });
    return NextResponse.json({ tasks });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireAgencyContext({ permission: "task:write" });
    const body = createTaskSchema.parse(await req.json());
    const task = await createTask({
      agencyId: ctx.agencyId,
      projectId: body.projectId,
      actorId: ctx.userId,
      milestoneId: body.milestoneId,
      title: body.title,
      description: body.description,
      status: body.status,
      priority: body.priority,
      assigneeId: body.assigneeId,
      dueDate: body.dueDate ? new Date(body.dueDate) : null,
      isClientVisible: body.isClientVisible,
    });
    return NextResponse.json({ task }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
