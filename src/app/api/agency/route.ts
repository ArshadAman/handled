import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { getAgencyDetails, updateAgencyProfile } from "@/services/agency.service";

const updateSchema = z.object({
  name: z.string().min(2).optional(),
  defaultCurrency: z.string().min(3).max(5).optional(),
  logoUrl: z.string().url().nullable().optional(),
  website: z.string().url().nullable().optional(),
});

export async function GET() {
  try {
    const ctx = await requireAgencyContext({ permission: "agency:read" });
    const agency = await getAgencyDetails(ctx.agencyId);
    return NextResponse.json({ agency, currentMembership: { roles: ctx.roles } });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: Request) {
  try {
    const ctx = await requireAgencyContext({ permission: "agency:write" });
    const body = updateSchema.parse(await req.json());
    const agency = await updateAgencyProfile(ctx.agencyId, ctx.userId, body);
    return NextResponse.json({ agency });
  } catch (error) {
    return handleApiError(error);
  }
}
