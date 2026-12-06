import { NextResponse } from "next/server";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { getCommunicationLogById } from "@/services/communication.service";

export async function GET(
  _req: Request,
  context: { params: Promise<{ logId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "communication:read" });
    const { logId } = await context.params;
    const log = await getCommunicationLogById(ctx.agencyId, logId);
    return NextResponse.json({ log });
  } catch (error) {
    return handleApiError(error);
  }
}
