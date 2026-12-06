import { NextResponse } from "next/server";
import { ApprovalDecision } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ApiError, handleApiError, requireClientPortalContext } from "@/lib/rbac";
import {
  getDeliverableVersionDownloadUrl,
  recordDeliverableDecision,
} from "@/services/deliverable.service";

const decisionSchema = z.object({
  deliverableId: z.string().min(1),
  decision: z.nativeEnum(ApprovalDecision),
  feedback: z.string().nullable().optional(),
  versionId: z.string().optional(),
});

export async function GET(req: Request) {
  try {
    const ctx = await requireClientPortalContext();
    const { searchParams } = new URL(req.url);
    const deliverableId = searchParams.get("deliverableId");
    const downloadVersionId = searchParams.get("downloadVersionId");

    if (deliverableId && downloadVersionId) {
      const ownsDeliverable = await prisma.deliverable.findFirst({
        where: {
          id: deliverableId,
          agencyId: ctx.agencyId,
          project: { clientId: ctx.clientId },
          status: { not: "DRAFT" },
        },
      });
      if (!ownsDeliverable) {
        throw new ApiError(404, "Deliverable not found", "DELIVERABLE_NOT_FOUND");
      }
      const download = await getDeliverableVersionDownloadUrl(
        ctx.agencyId,
        deliverableId,
        downloadVersionId
      );
      return NextResponse.json({ download });
    }

    const deliverables = await prisma.deliverable.findMany({
      where: {
        agencyId: ctx.agencyId,
        project: { clientId: ctx.clientId },
        status: { not: "DRAFT" },
      },
      include: {
        project: { select: { id: true, name: true } },
        approverContact: { select: { id: true, name: true, email: true, roleTitle: true } },
        versions: { orderBy: { versionNumber: "desc" } },
        approvals: { orderBy: { decidedAt: "desc" } },
      },
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json({ deliverables });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireClientPortalContext();
    const body = decisionSchema.parse(await req.json());

    const deliverable = await prisma.deliverable.findFirst({
      where: {
        id: body.deliverableId,
        agencyId: ctx.agencyId,
        project: { clientId: ctx.clientId },
        status: { not: "DRAFT" },
      },
    });
    if (!deliverable) {
      throw new ApiError(404, "Deliverable not found", "DELIVERABLE_NOT_FOUND");
    }

    const result = await recordDeliverableDecision({
      agencyId: ctx.agencyId,
      deliverableId: body.deliverableId,
      decidedById: ctx.userId,
      contactId: ctx.contactId,
      decision: body.decision,
      feedback: body.feedback,
      versionId: body.versionId,
    });

    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
