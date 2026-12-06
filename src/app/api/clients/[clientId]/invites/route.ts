import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { inviteClientContact } from "@/services/client.service";

const inviteSchema = z.object({
  email: z.string().email(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ clientId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "client:write" });
    const { clientId } = await context.params;
    const body = inviteSchema.parse(await req.json());
    const invite = await inviteClientContact({
      agencyId: ctx.agencyId,
      clientId,
      invitedById: ctx.userId,
      email: body.email,
    });
    return NextResponse.json({ invite }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
