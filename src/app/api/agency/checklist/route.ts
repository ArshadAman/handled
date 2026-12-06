import { NextResponse } from "next/server";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { getAgencySetupChecklist } from "@/services/agency.service";

export async function GET() {
  try {
    const ctx = await requireAgencyContext({ permission: "agency:read" });
    const checklist = await getAgencySetupChecklist(ctx.agencyId);
    return NextResponse.json(checklist);
  } catch (error) {
    return handleApiError(error);
  }
}
