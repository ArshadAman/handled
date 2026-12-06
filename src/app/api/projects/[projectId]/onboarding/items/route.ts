import { NextResponse } from "next/server";
import { OnboardingItemCategory } from "@prisma/client";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { createOnboardingItem } from "@/services/onboarding.service";

const createItemSchema = z.object({
  category: z.nativeEnum(OnboardingItemCategory),
  title: z.string().min(2),
  description: z.string().nullable().optional(),
  assignedToId: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  sortOrder: z.number().int().optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "project:write" });
    const { projectId } = await context.params;
    const body = createItemSchema.parse(await req.json());
    const result = await createOnboardingItem({
      agencyId: ctx.agencyId,
      projectId,
      actorId: ctx.userId,
      ...body,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
