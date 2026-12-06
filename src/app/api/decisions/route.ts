import { NextResponse } from "next/server";
import { DecisionConfirmationStatus } from "@prisma/client";
import { z } from "zod";
import { handleApiError, requireAgencyContext } from "@/lib/rbac";
import {
  createDecisionRecord,
  listDecisionRecords,
} from "@/services/decision.service";

const createDecisionSchema = z.object({
  clientId: z.string().min(1),
  projectId: z.string().nullable().optional(),
  title: z.string().min(2),
  description: z.string().min(2),
  relatedEntityType: z.string().nullable().optional(),
  relatedEntityId: z.string().nullable().optional(),
  decisionDate: z.string().datetime().optional(),
  confirmationStatus: z.nativeEnum(DecisionConfirmationStatus).optional(),
  supportingEvidence: z.string().nullable().optional(),
});

export async function GET(req: Request) {
  try {
    const ctx = await requireAgencyContext({ permission: "project:read" });
    const { searchParams } = new URL(req.url);
    const clientId = searchParams.get("clientId") || undefined;
    const projectId = searchParams.get("projectId") || undefined;
    const statusParam = searchParams.get(
      "confirmationStatus"
    ) as DecisionConfirmationStatus | null;

    const decisions = await listDecisionRecords({
      agencyId: ctx.agencyId,
      clientId,
      projectId,
      confirmationStatus: statusParam ?? undefined,
    });
    return NextResponse.json({ decisions });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireAgencyContext({ permission: "project:write" });
    const body = createDecisionSchema.parse(await req.json());
    const decision = await createDecisionRecord({
      agencyId: ctx.agencyId,
      clientId: body.clientId,
      projectId: body.projectId,
      recordedById: ctx.userId,
      title: body.title,
      description: body.description,
      relatedEntityType: body.relatedEntityType,
      relatedEntityId: body.relatedEntityId,
      decisionDate: body.decisionDate ? new Date(body.decisionDate) : undefined,
      confirmationStatus: body.confirmationStatus,
      supportingEvidence: body.supportingEvidence,
    });
    return NextResponse.json({ decision }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
