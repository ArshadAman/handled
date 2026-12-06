import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { addClientContact } from "@/services/client.service";

const contactSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  phone: z.string().nullable().optional(),
  roleTitle: z.string().nullable().optional(),
  isPrimary: z.boolean().optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ clientId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "client:write" });
    const { clientId } = await context.params;
    const body = contactSchema.parse(await req.json());
    const contact = await addClientContact({
      agencyId: ctx.agencyId,
      clientId,
      actorId: ctx.userId,
      ...body,
    });
    return NextResponse.json({ contact }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
