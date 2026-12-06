import type { DecisionConfirmationStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/rbac";
import { recordBusinessEvent } from "@/services/timeline.service";

export async function listDecisionRecords(params: {
  agencyId: string;
  clientId?: string;
  projectId?: string;
  confirmationStatus?: DecisionConfirmationStatus;
}) {
  return prisma.decisionRecord.findMany({
    where: {
      agencyId: params.agencyId,
      ...(params.clientId ? { clientId: params.clientId } : {}),
      ...(params.projectId ? { projectId: params.projectId } : {}),
      ...(params.confirmationStatus
        ? { confirmationStatus: params.confirmationStatus }
        : {}),
    },
    include: {
      client: { select: { id: true, name: true, companyName: true } },
      project: { select: { id: true, name: true } },
      recordedBy: { select: { id: true, name: true, email: true } },
    },
    orderBy: [{ decisionDate: "desc" }, { createdAt: "desc" }],
  });
}

export async function getDecisionRecordById(agencyId: string, decisionId: string) {
  const decision = await prisma.decisionRecord.findFirst({
    where: { id: decisionId, agencyId },
    include: {
      client: { select: { id: true, name: true, companyName: true } },
      project: { select: { id: true, name: true } },
      recordedBy: { select: { id: true, name: true, email: true } },
    },
  });

  if (!decision) {
    throw new ApiError(404, "Decision record not found", "DECISION_NOT_FOUND");
  }

  return decision;
}

export async function createDecisionRecord(input: {
  agencyId: string;
  clientId: string;
  projectId?: string | null;
  recordedById: string;
  title: string;
  description: string;
  relatedEntityType?: string | null;
  relatedEntityId?: string | null;
  decisionDate?: Date;
  confirmationStatus?: DecisionConfirmationStatus;
  supportingEvidence?: string | null;
}) {
  const client = await prisma.client.findFirst({
    where: { id: input.clientId, agencyId: input.agencyId },
  });
  if (!client) {
    throw new ApiError(404, "Client not found in this agency", "CLIENT_NOT_FOUND");
  }

  if (input.projectId) {
    const project = await prisma.project.findFirst({
      where: {
        id: input.projectId,
        agencyId: input.agencyId,
        clientId: input.clientId,
      },
    });
    if (!project) {
      throw new ApiError(404, "Project not found for this client", "PROJECT_NOT_FOUND");
    }
  }

  const decision = await prisma.decisionRecord.create({
    data: {
      agencyId: input.agencyId,
      clientId: input.clientId,
      projectId: input.projectId ?? null,
      recordedById: input.recordedById,
      title: input.title.trim(),
      description: input.description.trim(),
      relatedEntityType: input.relatedEntityType ?? null,
      relatedEntityId: input.relatedEntityId ?? null,
      decisionDate: input.decisionDate ?? new Date(),
      confirmationStatus: input.confirmationStatus ?? "PROPOSED",
      supportingEvidence: input.supportingEvidence ?? null,
    },
    include: {
      client: { select: { id: true, name: true, companyName: true } },
      project: { select: { id: true, name: true } },
      recordedBy: { select: { id: true, name: true, email: true } },
    },
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: decision.projectId,
    entityType: "DecisionRecord",
    entityId: decision.id,
    eventType: "DECISION_RECORDED",
    actorId: input.recordedById,
    metadata: {
      title: decision.title,
      confirmationStatus: decision.confirmationStatus,
      relatedEntityType: decision.relatedEntityType,
      relatedEntityId: decision.relatedEntityId,
    },
    isClientVisible: decision.confirmationStatus === "CONFIRMED",
  });

  return decision;
}

export async function updateDecisionRecord(input: {
  agencyId: string;
  decisionId: string;
  actorId: string;
  title?: string;
  description?: string;
  relatedEntityType?: string | null;
  relatedEntityId?: string | null;
  decisionDate?: Date;
  supportingEvidence?: string | null;
}) {
  const existing = await prisma.decisionRecord.findFirst({
    where: { id: input.decisionId, agencyId: input.agencyId },
  });
  if (!existing) {
    throw new ApiError(404, "Decision record not found", "DECISION_NOT_FOUND");
  }

  if (existing.confirmationStatus === "SUPERSEDED") {
    throw new ApiError(
      400,
      "Cannot edit a superseded decision record",
      "DECISION_SUPERSEDED"
    );
  }

  const updated = await prisma.decisionRecord.update({
    where: { id: existing.id },
    data: {
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.description !== undefined ? { description: input.description.trim() } : {}),
      ...(input.relatedEntityType !== undefined
        ? { relatedEntityType: input.relatedEntityType }
        : {}),
      ...(input.relatedEntityId !== undefined
        ? { relatedEntityId: input.relatedEntityId }
        : {}),
      ...(input.decisionDate !== undefined ? { decisionDate: input.decisionDate } : {}),
      ...(input.supportingEvidence !== undefined
        ? { supportingEvidence: input.supportingEvidence }
        : {}),
    },
    include: {
      client: { select: { id: true, name: true, companyName: true } },
      project: { select: { id: true, name: true } },
      recordedBy: { select: { id: true, name: true, email: true } },
    },
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: updated.projectId,
    entityType: "DecisionRecord",
    entityId: updated.id,
    eventType: "DECISION_UPDATED",
    actorId: input.actorId,
    metadata: { title: updated.title, confirmationStatus: updated.confirmationStatus },
    isClientVisible: updated.confirmationStatus === "CONFIRMED",
  });

  return updated;
}

export async function confirmDecisionRecord(input: {
  agencyId: string;
  decisionId: string;
  actorId: string;
  supportingEvidence?: string | null;
}) {
  const existing = await prisma.decisionRecord.findFirst({
    where: { id: input.decisionId, agencyId: input.agencyId },
  });
  if (!existing) {
    throw new ApiError(404, "Decision record not found", "DECISION_NOT_FOUND");
  }

  if (existing.confirmationStatus === "SUPERSEDED") {
    throw new ApiError(
      400,
      "Cannot confirm a superseded decision record",
      "DECISION_SUPERSEDED"
    );
  }

  const updated = await prisma.decisionRecord.update({
    where: { id: existing.id },
    data: {
      confirmationStatus: "CONFIRMED",
      ...(input.supportingEvidence !== undefined
        ? { supportingEvidence: input.supportingEvidence }
        : {}),
    },
    include: {
      client: { select: { id: true, name: true, companyName: true } },
      project: { select: { id: true, name: true } },
      recordedBy: { select: { id: true, name: true, email: true } },
    },
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: updated.projectId,
    entityType: "DecisionRecord",
    entityId: updated.id,
    eventType: "DECISION_CONFIRMED",
    actorId: input.actorId,
    metadata: { title: updated.title },
    isClientVisible: true,
  });

  return updated;
}

export async function supersedeDecisionRecord(input: {
  agencyId: string;
  decisionId: string;
  actorId: string;
  supersededByDecisionId?: string | null;
  reason?: string | null;
}) {
  const existing = await prisma.decisionRecord.findFirst({
    where: { id: input.decisionId, agencyId: input.agencyId },
  });
  if (!existing) {
    throw new ApiError(404, "Decision record not found", "DECISION_NOT_FOUND");
  }

  if (input.supersededByDecisionId) {
    const replacement = await prisma.decisionRecord.findFirst({
      where: { id: input.supersededByDecisionId, agencyId: input.agencyId },
    });
    if (!replacement) {
      throw new ApiError(
        404,
        "Replacement decision record not found",
        "DECISION_NOT_FOUND"
      );
    }
  }

  const evidenceParts = [existing.supportingEvidence, input.reason ? `Superseded: ${input.reason}` : null]
    .filter(Boolean)
    .join("\n\n");

  const updated = await prisma.decisionRecord.update({
    where: { id: existing.id },
    data: {
      confirmationStatus: "SUPERSEDED",
      ...(evidenceParts ? { supportingEvidence: evidenceParts } : {}),
    },
    include: {
      client: { select: { id: true, name: true, companyName: true } },
      project: { select: { id: true, name: true } },
      recordedBy: { select: { id: true, name: true, email: true } },
    },
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: updated.projectId,
    entityType: "DecisionRecord",
    entityId: updated.id,
    eventType: "DECISION_SUPERSEDED",
    actorId: input.actorId,
    metadata: {
      title: updated.title,
      supersededByDecisionId: input.supersededByDecisionId ?? null,
      reason: input.reason ?? null,
    },
  });

  return updated;
}
