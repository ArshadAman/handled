import { NextResponse } from "next/server";
import { DeliverableStatus, WaitingOnClientReason } from "@prisma/client";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import { createDeliverable, listDeliverables } from "@/services/deliverable.service";

const createDeliverableSchema = z.object({
  projectId: z.string().min(1),
  milestoneId: z.string().nullable().optional(),
  title: z.string().min(2),
  description: z.string().nullable().optional(),
  approverContactId: z.string().min(1).nullable().optional(),
  slaHours: z.number().int().positive().nullable().optional(),
  approvalDueAt: z.string().datetime().nullable().optional(),
  revisionAllowance: z.number().int().nonnegative().nullable().optional(),
  waitingOnClientReason: z.nativeEnum(WaitingOnClientReason).optional(),
  initialVersion: z
    .object({
      fileKey: z.string().min(1),
      fileName: z.string().min(1),
      fileSize: z.number().int().nonnegative(),
      mimeType: z.string().min(1),
      notes: z.string().nullable().optional(),
    })
    .optional(),
});

export async function GET(req: Request) {
  try {
    const ctx = await requireAgencyContext({ permission: "deliverable:read" });
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId") || undefined;
    const clientId = searchParams.get("clientId") || undefined;
    const statusParam = searchParams.get("status") as DeliverableStatus | null;
    const deliverables = await listDeliverables({
      agencyId: ctx.agencyId,
      projectId,
      clientId,
      status: statusParam ?? undefined,
    });
    return NextResponse.json({ deliverables });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireAgencyContext({ permission: "deliverable:write" });
    const body = createDeliverableSchema.parse(await req.json());
    const deliverable = await createDeliverable({
      agencyId: ctx.agencyId,
      projectId: body.projectId,
      actorId: ctx.userId,
      milestoneId: body.milestoneId,
      title: body.title,
      description: body.description,
      approverContactId: body.approverContactId,
      slaHours: body.slaHours,
      approvalDueAt: body.approvalDueAt ? new Date(body.approvalDueAt) : null,
      revisionAllowance: body.revisionAllowance,
      waitingOnClientReason: body.waitingOnClientReason,
      initialVersion: body.initialVersion,
    });
    return NextResponse.json({ deliverable }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
