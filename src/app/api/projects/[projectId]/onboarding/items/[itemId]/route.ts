import { NextResponse } from "next/server";
import { OnboardingItemStatus } from "@prisma/client";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { updateOnboardingItem } from "@/services/onboarding.service";

const updateItemSchema = z.object({
  status: z.nativeEnum(OnboardingItemStatus).optional(),
  title: z.string().min(2).optional(),
  description: z.string().nullable().optional(),
  assignedToId: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  sortOrder: z.number().int().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ projectId: string; itemId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "project:write" });
    const { projectId, itemId } = await context.params;
    const body = updateItemSchema.parse(await req.json());
    const result = await updateOnboardingItem({
      agencyId: ctx.agencyId,
      projectId,
      itemId,
      actorId: ctx.userId,
      ...body,
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
