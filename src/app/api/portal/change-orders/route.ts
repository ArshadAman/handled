import { NextResponse } from "next/server";
import { handleApiError, requireClientPortalContext } from "@/lib/rbac";
import { listChangeOrders } from "@/services/change-order.service";

export async function GET(req: Request) {
  try {
    const ctx = await requireClientPortalContext();
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId") || undefined;

    const changeOrders = await listChangeOrders({
      agencyId: ctx.agencyId,
      clientId: ctx.clientId,
      projectId,
      clientVisibleOnly: true,
    });
    return NextResponse.json({ changeOrders });
  } catch (error) {
    return handleApiError(error);
  }
}
