import { NextResponse } from "next/server";
import { AgencyRole } from "@prisma/client";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { inviteAgencyMember } from "@/services/agency.service";

const inviteSchema = z.object({
  email: z.string().email(),
  roles: z.array(z.nativeEnum(AgencyRole)).min(1),
});

export async function POST(req: Request) {
  try {
    const ctx = await requireAgencyContext({ permission: "team:manage" });
    const body = inviteSchema.parse(await req.json());
    const invite = await inviteAgencyMember({
      agencyId: ctx.agencyId,
      invitedById: ctx.userId,
      email: body.email,
      roles: body.roles,
    });
    return NextResponse.json({ invite }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
