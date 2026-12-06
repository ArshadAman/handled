import { NextResponse } from "next/server";
import { handleApiError, requireClientPortalContext } from "@/lib/rbac";
import { listInputRequests } from "@/services/input-request.service";

export async function GET(req: Request) {
  try {
    const ctx = await requireClientPortalContext();
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId") || undefined;

    const inputRequests = await listInputRequests({
      agencyId: ctx.agencyId,
      clientId: ctx.clientId,
      projectId,
    });

    return NextResponse.json({ inputRequests });
  } catch (error) {
    return handleApiError(error);
  }
}
