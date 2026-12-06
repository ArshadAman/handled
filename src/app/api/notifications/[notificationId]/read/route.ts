import { NextResponse } from "next/server";
import {
  ApiError,
  handleApiError,
  requireAgencyContext,
  requireClientPortalContext,
} from "@/lib/rbac";
import { markNotificationRead } from "@/services/notification.service";

async function resolveNotificationContext() {
  try {
    return await requireAgencyContext({ permission: "agency:read" });
  } catch {
    return await requireClientPortalContext();
  }
}

export async function PATCH(
  _req: Request,
  context: { params: Promise<{ notificationId: string }> }
) {
  try {
    const ctx = await resolveNotificationContext();
    const { notificationId } = await context.params;
    const notification = await markNotificationRead({
      agencyId: ctx.agencyId,
      userId: ctx.userId,
      notificationId,
    });
    if (!notification) {
      throw new ApiError(404, "Notification not found", "NOTIFICATION_NOT_FOUND");
    }
    return NextResponse.json({ notification });
  } catch (error) {
    return handleApiError(error);
  }
}
