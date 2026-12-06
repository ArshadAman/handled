import { NextResponse } from "next/server";
import { WaitingOnClientReason } from "@prisma/client";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import {
  getDeliverableById,
  getDeliverableVersionDownloadUrl,
  updateDeliverable,
} from "@/services/deliverable.service";

const updateDeliverableSchema = z.object({
  title: z.string().min(2).optional(),
  description: z.string().nullable().optional(),
  milestoneId: z.string().nullable().optional(),
  approverContactId: z.string().min(1).nullable().optional(),
  slaHours: z.number().int().positive().nullable().optional(),
  approvalDueAt: z.string().datetime().nullable().optional(),
  revisionAllowance: z.number().int().nonnegative().nullable().optional(),
  revisionExceptionNote: z.string().nullable().optional(),
  waitingOnClientReason: z.nativeEnum(WaitingOnClientReason).optional(),
});

export async function GET(
  req: Request,
  context: { params: Promise<{ deliverableId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "deliverable:read" });
    const { deliverableId } = await context.params;
    const { searchParams } = new URL(req.url);
    const downloadVersionId = searchParams.get("downloadVersionId");

    if (downloadVersionId) {
      const download = await getDeliverableVersionDownloadUrl(
        ctx.agencyId,
        deliverableId,
        downloadVersionId
      );
      return NextResponse.json({ download });
    }

    const deliverable = await getDeliverableById(ctx.agencyId, deliverableId);
    return NextResponse.json({ deliverable });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ deliverableId: string }> }
) {
  try {
    const ctx = await requireAgencyContext({ permission: "deliverable:write" });
    const { deliverableId } = await context.params;
    const body = updateDeliverableSchema.parse(await req.json());
    const deliverable = await updateDeliverable({
      agencyId: ctx.agencyId,
      deliverableId,
      actorId: ctx.userId,
      title: body.title,
      description: body.description,
      milestoneId: body.milestoneId,
      approverContactId: body.approverContactId,
      slaHours: body.slaHours,
      approvalDueAt:
        body.approvalDueAt !== undefined
          ? body.approvalDueAt
            ? new Date(body.approvalDueAt)
            : null
          : undefined,
      revisionAllowance: body.revisionAllowance,
      revisionExceptionNote: body.revisionExceptionNote,
      waitingOnClientReason: body.waitingOnClientReason,
    });
    return NextResponse.json({ deliverable });
  } catch (error) {
    return handleApiError(error);
  }
}
