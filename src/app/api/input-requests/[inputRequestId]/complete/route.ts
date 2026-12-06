import { NextResponse } from "next/server";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { completeInputRequest } from "@/services/input-request.service";

export async function POST(
  _req: Request,
  context: { params: Promise<{ inputRequestId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "project:write" });
    const { inputRequestId } = await context.params;
    const inputRequest = await completeInputRequest({
      agencyId: ctx.agencyId,
      inputRequestId,
      actorId: ctx.userId,
    });
    return NextResponse.json({ inputRequest });
  } catch (error) {
    return handleApiError(error);
  }
}
