import { NextResponse } from "next/server";
import {
  handleApiError,
  requireAgencyContext,
  requireClientPortalContext,
} from "@/lib/rbac";
import {
  listNotifications,
  markAllNotificationsRead,
} from "@/services/notification.service";

async function resolveNotificationContext() {
  try {
    return await requireAgencyContext({ permission: "agency:read" });
  } catch {
    return await requireClientPortalContext();
  }
}

export async function GET(req: Request) {
  try {
    const ctx = await resolveNotificationContext();
    const { searchParams } = new URL(req.url);
    const unreadOnly = searchParams.get("unreadOnly") === "true";
    const result = await listNotifications({
      agencyId: ctx.agencyId,
      userId: ctx.userId,
      unreadOnly,
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH() {
  try {
    const ctx = await resolveNotificationContext();
    await markAllNotificationsRead({
      agencyId: ctx.agencyId,
      userId: ctx.userId,
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
