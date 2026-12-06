import { NextResponse } from "next/server";
import { ChangeOrderStatus } from "@prisma/client";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import {
  createChangeOrder,
  listChangeOrders,
} from "@/services/change-order.service";
import { convertRequestToChangeOrder } from "@/services/request.service";

const createChangeOrderSchema = z.object({
  projectId: z.string().min(1).optional(),
  clientRequestId: z.string().min(1).nullable().optional(),
  convertFromRequest: z.boolean().optional(),
  title: z.string().min(2).optional(),
  description: z.string().min(2).optional(),
  reason: z.string().min(2),
  additionalDeliverables: z.string().min(2),
  proposedPriceMinor: z.number().int().nonnegative(),
  currency: z.string().min(3).max(6).optional(),
  deliveryImpact: z.string().min(2),
  additionalDurationDays: z.number().int().nonnegative().nullable().optional(),
  revisionAllowance: z.number().int().nonnegative().nullable().optional(),
  submitImmediately: z.boolean().optional(),
});

export async function GET(req: Request) {
  try {
    const ctx = await requireAgencyContext({ permission: "request:read" });
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId") || undefined;
    const clientId = searchParams.get("clientId") || undefined;
    const statusParam = searchParams.get("status");
    const status =
      statusParam && Object.values(ChangeOrderStatus).includes(statusParam as ChangeOrderStatus)
        ? (statusParam as ChangeOrderStatus)
        : undefined;

    const changeOrders = await listChangeOrders({
      agencyId: ctx.agencyId,
      projectId,
      clientId,
      status,
    });
    return NextResponse.json({ changeOrders });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireAgencyContext({ permission: "request:convert" });
    const body = createChangeOrderSchema.parse(await req.json());

    if (body.convertFromRequest && body.clientRequestId) {
      const result = await convertRequestToChangeOrder({
        agencyId: ctx.agencyId,
        requestId: body.clientRequestId,
        actorId: ctx.userId,
        title: body.title,
        description: body.description,
        reason: body.reason,
        additionalDeliverables: body.additionalDeliverables,
        proposedPriceMinor: body.proposedPriceMinor,
        currency: body.currency,
        deliveryImpact: body.deliveryImpact,
        additionalDurationDays: body.additionalDurationDays,
        revisionAllowance: body.revisionAllowance,
        submitImmediately: body.submitImmediately,
      });
      return NextResponse.json(result, { status: 201 });
    }

    if (!body.projectId || !body.title || !body.description) {
      return NextResponse.json(
        {
          error: "projectId, title, and description are required",
          code: "VALIDATION_ERROR",
        },
        { status: 400 }
      );
    }

    const changeOrder = await createChangeOrder({
      agencyId: ctx.agencyId,
      projectId: body.projectId,
      actorId: ctx.userId,
      clientRequestId: body.clientRequestId,
      title: body.title,
      description: body.description,
      reason: body.reason,
      additionalDeliverables: body.additionalDeliverables,
      proposedPriceMinor: body.proposedPriceMinor,
      currency: body.currency,
      deliveryImpact: body.deliveryImpact,
      additionalDurationDays: body.additionalDurationDays,
      revisionAllowance: body.revisionAllowance,
    });

    return NextResponse.json({ changeOrder }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
