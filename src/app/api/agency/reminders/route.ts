import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import {
  findAndSendOverdueReminders,
  listOverdueItems,
} from "@/services/reminder.service";

const triggerSchema = z.object({
  minIntervalHours: z.number().int().nonnegative().optional(),
});

export async function GET() {
  try {
    const ctx = await requireAgencyContext({ permission: "agency:read" });
    const overdue = await listOverdueItems(ctx.agencyId);
    return NextResponse.json(overdue);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireAgencyContext({ permission: "project:write" });
    const body = triggerSchema.parse(await req.json().catch(() => ({})));
    const result = await findAndSendOverdueReminders({
      agencyId: ctx.agencyId,
      actorId: ctx.userId,
      minIntervalHours: body.minIntervalHours,
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
