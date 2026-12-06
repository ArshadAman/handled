import { NextResponse } from "next/server";
import { AgencyRole } from "@prisma/client";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { updateMembershipRoles } from "@/services/agency.service";

const patchMemberSchema = z.object({
  membershipId: z.string().min(1),
  roles: z.array(z.nativeEnum(AgencyRole)).min(1).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(req: Request) {
  try {
    const ctx = await requireAgencyContext({ permission: "team:manage" });
    const body = patchMemberSchema.parse(await req.json());
    const membership = await updateMembershipRoles({
      agencyId: ctx.agencyId,
      actorId: ctx.userId,
      membershipId: body.membershipId,
      roles: body.roles,
      isActive: body.isActive,
    });
    return NextResponse.json({ membership });
  } catch (error) {
    return handleApiError(error);
  }
}
