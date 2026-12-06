import { NextResponse } from "next/server";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import {
  listOwnerExceptions,
  type ExceptionCategory,
} from "@/services/exception.service";

const VALID_CATEGORIES: readonly ExceptionCategory[] = [
  "CLIENT_BLOCKER",
  "INTERNAL_BLOCKER",
  "REVENUE_EXCEPTION",
];

export async function GET(req: Request) {
  try {
    const ctx = await requireAgencyContext({ permission: "project:read" });
    const { searchParams } = new URL(req.url);
    const clientId = searchParams.get("clientId") || undefined;
    const projectId = searchParams.get("projectId") || undefined;
    const categoryParam = searchParams.get("category");
    const status = searchParams.get("status") || undefined;
    const assigneeId = searchParams.get("assigneeId") || undefined;

    const category =
      categoryParam && VALID_CATEGORIES.includes(categoryParam as ExceptionCategory)
        ? (categoryParam as ExceptionCategory)
        : undefined;

    const result = await listOwnerExceptions({
      agencyId: ctx.agencyId,
      clientId,
      projectId,
      category,
      status,
      assigneeId,
    });

    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
