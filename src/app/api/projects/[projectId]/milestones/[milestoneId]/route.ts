import { NextResponse } from "next/server";
import { MilestoneStatus, WaitingOnClientReason } from "@prisma/client";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { updateMilestone } from "@/services/project.service";

const updateMilestoneSchema = z.object({
  title: z.string().min(2).optional(),
  description: z.string().nullable().optional(),
  status: z.nativeEnum(MilestoneStatus).optional(),
  dueDate: z.string().datetime().nullable().optional(),
  orderIndex: z.number().int().optional(),
  waitingOnClientReason: z.nativeEnum(WaitingOnClientReason).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ projectId: string; milestoneId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "milestone:write" });
    const { milestoneId } = await context.params;
    const { dueDate, ...rest } = updateMilestoneSchema.parse(await req.json());
    const milestone = await updateMilestone(ctx.agencyId, milestoneId, ctx.userId, {
      ...rest,
      ...(dueDate !== undefined
        ? { dueDate: dueDate ? new Date(dueDate) : null }
        : {}),
    });
    return NextResponse.json({ milestone });
  } catch (error) {
    return handleApiError(error);
  }
}
