import { NextResponse } from "next/server";
import { DeliveryHoldStatus, PaymentGatePolicy } from "@prisma/client";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { updateProjectDeliveryHold } from "@/services/invoice.service";

const deliveryHoldSchema = z.object({
  deliveryHoldStatus: z.nativeEnum(DeliveryHoldStatus),
  deliveryHoldReason: z.string().max(2000).nullable().optional(),
  paymentGatePolicy: z.nativeEnum(PaymentGatePolicy).optional(),
});

async function handleUpdate(
  req: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({
      roles: ["OWNER", "ADMIN", "FINANCE"],
    });
    const { projectId } = await context.params;
    const body = deliveryHoldSchema.parse(await req.json());
    const project = await updateProjectDeliveryHold({
      agencyId: ctx.agencyId,
      projectId,
      actorId: ctx.userId,
      actorRoles: ctx.roles,
      deliveryHoldStatus: body.deliveryHoldStatus,
      deliveryHoldReason: body.deliveryHoldReason,
      paymentGatePolicy: body.paymentGatePolicy,
    });
    return NextResponse.json({ project });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  return handleUpdate(req, context);
}

export async function POST(
  req: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  return handleUpdate(req, context);
}
