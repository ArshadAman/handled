import { NextResponse } from "next/server";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { listProjectTimeline } from "@/services/timeline.service";

export async function GET(
  req: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "timeline:read" });
    const { projectId } = await context.params;
    const { searchParams } = new URL(req.url);
    const limitParam = Number(searchParams.get("limit") || "50");
    const events = await listProjectTimeline({
      agencyId: ctx.agencyId,
      projectId,
      limit: Number.isFinite(limitParam) ? limitParam : 50,
    });
    return NextResponse.json({ events });
  } catch (error) {
    return handleApiError(error);
  }
}
