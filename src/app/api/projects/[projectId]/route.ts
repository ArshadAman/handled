import { NextResponse } from "next/server";
import {
  ProjectClientStatus,
  ProjectInternalStatus,
  WaitingOnClientReason,
} from "@prisma/client";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { getProjectById, updateProject } from "@/services/project.service";

const updateProjectSchema = z.object({
  name: z.string().min(2).optional(),
  description: z.string().nullable().optional(),
  internalStatus: z.nativeEnum(ProjectInternalStatus).optional(),
  clientVisibleStatus: z.nativeEnum(ProjectClientStatus).optional(),
  clientStatusSummary: z.string().nullable().optional(),
  startDate: z.string().datetime().nullable().optional(),
  targetDate: z.string().datetime().nullable().optional(),
  budgetMinor: z.number().int().nonnegative().nullable().optional(),
  waitingOnClientReason: z.nativeEnum(WaitingOnClientReason).optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "project:read" });
    const { projectId } = await context.params;
    const project = await getProjectById(ctx.agencyId, projectId);
    return NextResponse.json({ project });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "project:write" });
    const { projectId } = await context.params;
    const { startDate, targetDate, ...rest } = updateProjectSchema.parse(await req.json());
    const project = await updateProject(ctx.agencyId, projectId, ctx.userId, {
      ...rest,
      ...(startDate !== undefined
        ? { startDate: startDate ? new Date(startDate) : null }
        : {}),
      ...(targetDate !== undefined
        ? { targetDate: targetDate ? new Date(targetDate) : null }
        : {}),
    });
    return NextResponse.json({ project });
  } catch (error) {
    return handleApiError(error);
  }
}
