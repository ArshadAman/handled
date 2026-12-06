import { NextResponse } from "next/server";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { submitChangeOrder } from "@/services/change-order.service";

export async function POST(
  _req: Request,
  context: { params: Promise<{ changeOrderId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "request:triage" });
    const { changeOrderId } = await context.params;
    const changeOrder = await submitChangeOrder({
      agencyId: ctx.agencyId,
      changeOrderId,
      actorId: ctx.userId,
    });
    return NextResponse.json({ changeOrder });
  } catch (error) {
    return handleApiError(error);
  }
}
