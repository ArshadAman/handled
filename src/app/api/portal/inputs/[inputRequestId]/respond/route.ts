import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireClientPortalContext } from "@/lib/rbac";
import { submitInputRequestResponse } from "@/services/input-request.service";

const respondSchema = z.object({
  response: z.string().min(1),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ inputRequestId: string }> }
) {
  try {
    const ctx = await requireClientPortalContext();
    const { inputRequestId } = await context.params;
    const body = respondSchema.parse(await req.json());

    const inputRequest = await submitInputRequestResponse({
      agencyId: ctx.agencyId,
      clientId: ctx.clientId,
      inputRequestId,
      contactId: ctx.contactId,
      actorUserId: ctx.userId,
      response: body.response,
    });

    return NextResponse.json({ inputRequest });
  } catch (error) {
    return handleApiError(error);
  }
}
