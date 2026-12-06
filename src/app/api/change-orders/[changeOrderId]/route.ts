import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import {
  getChangeOrderById,
  updateChangeOrder,
} from "@/services/change-order.service";

const updateSchema = z.object({
  title: z.string().min(2).optional(),
  description: z.string().min(2).optional(),
  reason: z.string().min(2).optional(),
  additionalDeliverables: z.string().min(2).optional(),
  proposedPriceMinor: z.number().int().nonnegative().optional(),
  currency: z.string().min(3).max(6).optional(),
  deliveryImpact: z.string().min(2).optional(),
  additionalDurationDays: z.number().int().nonnegative().nullable().optional(),
  revisionAllowance: z.number().int().nonnegative().nullable().optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ changeOrderId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "request:read" });
    const { changeOrderId } = await context.params;
    const changeOrder = await getChangeOrderById(ctx.agencyId, changeOrderId);
    return NextResponse.json({ changeOrder });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ changeOrderId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "request:triage" });
    const { changeOrderId } = await context.params;
    const body = updateSchema.parse(await req.json());
    const changeOrder = await updateChangeOrder({
      agencyId: ctx.agencyId,
      changeOrderId,
      actorId: ctx.userId,
      ...body,
    });
    return NextResponse.json({ changeOrder });
  } catch (error) {
    return handleApiError(error);
  }
}
