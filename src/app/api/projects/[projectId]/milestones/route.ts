import { NextResponse } from "next/server";
import { MilestoneStatus, WaitingOnClientReason } from "@prisma/client";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { createMilestone } from "@/services/project.service";

const milestoneSchema = z.object({
  title: z.string().min(2),
  description: z.string().nullable().optional(),
  status: z.nativeEnum(MilestoneStatus).optional(),
  dueDate: z.string().datetime().nullable().optional(),
  orderIndex: z.number().int().optional(),
  waitingOnClientReason: z.nativeEnum(WaitingOnClientReason).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "milestone:write" });
    const { projectId } = await context.params;
    const body = milestoneSchema.parse(await req.json());
    const milestone = await createMilestone({
      agencyId: ctx.agencyId,
      projectId,
      actorId: ctx.userId,
      title: body.title,
      description: body.description,
      status: body.status,
      dueDate: body.dueDate ? new Date(body.dueDate) : null,
      orderIndex: body.orderIndex,
      waitingOnClientReason: body.waitingOnClientReason,
    });
    return NextResponse.json({ milestone }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
