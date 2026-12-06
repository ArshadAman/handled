import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export interface RecordBusinessEventInput {
  agencyId: string;
  projectId?: string | null;
  entityType: string;
  entityId: string;
  eventType: string;
  actorId?: string | null;
  metadata?: Prisma.InputJsonValue;
  isClientVisible?: boolean;
}

/**
 * Append-only business event recorder.
 * ActivityEvent is an immutable audit and timeline log; updates and deletes are intentionally omitted.
 */
export async function recordBusinessEvent(input: RecordBusinessEventInput) {
  return prisma.activityEvent.create({
    data: {
      agencyId: input.agencyId,
      projectId: input.projectId ?? null,
      entityType: input.entityType,
      entityId: input.entityId,
      eventType: input.eventType,
      actorId: input.actorId ?? null,
      metadata: input.metadata ?? {},
      isClientVisible: input.isClientVisible ?? false,
    },
    include: {
      actor: {
        select: { id: true, name: true, email: true, image: true },
      },
    },
  });
}

export async function listProjectTimeline(params: {
  agencyId: string;
  projectId: string;
  clientVisibleOnly?: boolean;
  limit?: number;
}) {
  return prisma.activityEvent.findMany({
    where: {
      agencyId: params.agencyId,
      projectId: params.projectId,
      ...(params.clientVisibleOnly ? { isClientVisible: true } : {}),
    },
    include: {
      actor: {
        select: { id: true, name: true, email: true, image: true },
      },
    },
    orderBy: { createdAt: "desc" },
    take: params.limit ?? 50,
  });
}

export async function listAgencyTimeline(params: {
  agencyId: string;
  limit?: number;
}) {
  return prisma.activityEvent.findMany({
    where: { agencyId: params.agencyId },
    include: {
      actor: {
        select: { id: true, name: true, email: true, image: true },
      },
      project: {
        select: { id: true, name: true },
      },
    },
    orderBy: { createdAt: "desc" },
    take: params.limit ?? 50,
  });
}
