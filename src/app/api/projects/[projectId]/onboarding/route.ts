import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import {
  getProjectOnboarding,
  updateProjectOnboarding,
} from "@/services/onboarding.service";

const updateOnboardingSchema = z.object({
  agreedScope: z.string().nullable().optional(),
  deliverablesSummary: z.string().nullable().optional(),
  pricingSummary: z.string().nullable().optional(),
  paymentTerms: z.string().nullable().optional(),
  assumptions: z.string().nullable().optional(),
  exclusions: z.string().nullable().optional(),
  primaryContactId: z.string().nullable().optional(),
  authorizedApproverId: z.string().nullable().optional(),
  communicationPrefs: z.string().nullable().optional(),
  approvalProcess: z.string().nullable().optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "project:read" });
    const { projectId } = await context.params;
    const onboarding = await getProjectOnboarding(ctx.agencyId, projectId);
    return NextResponse.json({ onboarding });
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
    const body = updateOnboardingSchema.parse(await req.json());
    const onboarding = await updateProjectOnboarding({
      agencyId: ctx.agencyId,
      projectId,
      actorId: ctx.userId,
      ...body,
    });
    return NextResponse.json({ onboarding });
  } catch (error) {
    return handleApiError(error);
  }
}
