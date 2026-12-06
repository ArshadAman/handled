import type { CommunicationChannel, CommunicationDirection, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/rbac";
import { getVoiceRecapQueue } from "@/lib/queue";
import { analyzeVoiceRecap } from "@/lib/ai";
import { recordBusinessEvent } from "@/services/timeline.service";

export function buildWhatsAppLink(params: {
  phone: string;
  message?: string;
}): { phoneDigits: string; url: string } {
  const digits = params.phone.replace(/[^\d]/g, "");
  if (digits.length < 7) {
    throw new ApiError(400, "Valid phone number is required for WhatsApp link", "INVALID_PHONE");
  }
  const encoded = params.message ? `?text=${encodeURIComponent(params.message)}` : "";
  return {
    phoneDigits: digits,
    url: `https://wa.me/${digits}${encoded}`,
  };
}

export async function listCommunicationLogs(params: {
  agencyId: string;
  projectId?: string;
  clientId?: string;
  channel?: CommunicationChannel;
  isReviewed?: boolean;
  isClientVisible?: boolean;
}) {
  const logs = await prisma.communicationLog.findMany({
    where: {
      agencyId: params.agencyId,
      ...(params.projectId ? { projectId: params.projectId } : {}),
      ...(params.clientId ? { clientId: params.clientId } : {}),
      ...(params.channel ? { channel: params.channel } : {}),
      ...(params.isReviewed !== undefined ? { isReviewed: params.isReviewed } : {}),
      ...(params.isClientVisible !== undefined
        ? { isClientVisible: params.isClientVisible }
        : {}),
    },
    include: {
      project: { select: { id: true, name: true } },
      client: { select: { id: true, name: true, companyName: true } },
      loggedBy: { select: { id: true, name: true, email: true } },
      reviewedBy: { select: { id: true, name: true, email: true } },
    },
    orderBy: { occurredAt: "desc" },
  });

  return logs.map((log) => ({
    ...log,
    isDraft: !log.isReviewed,
  }));
}

export async function getCommunicationLogById(agencyId: string, logId: string) {
  const log = await prisma.communicationLog.findFirst({
    where: { id: logId, agencyId },
    include: {
      project: { select: { id: true, name: true } },
      client: { select: { id: true, name: true, companyName: true } },
      loggedBy: { select: { id: true, name: true, email: true } },
      reviewedBy: { select: { id: true, name: true, email: true } },
    },
  });

  if (!log) {
    throw new ApiError(404, "Communication log not found", "LOG_NOT_FOUND");
  }

  return {
    ...log,
    isDraft: !log.isReviewed,
  };
}

export async function createManualCommunicationLog(input: {
  agencyId: string;
  projectId: string;
  clientId?: string | null;
  loggedById: string;
  channel: CommunicationChannel;
  direction?: CommunicationDirection;
  summary: string;
  rawText?: string | null;
  participants?: string | null;
  attachments?: Prisma.InputJsonValue | null;
  isClientVisible?: boolean;
  occurredAt?: Date;
}) {
  const project = await prisma.project.findFirst({
    where: { id: input.projectId, agencyId: input.agencyId },
  });
  if (!project) {
    throw new ApiError(404, "Project not found", "PROJECT_NOT_FOUND");
  }

  const log = await prisma.communicationLog.create({
    data: {
      agencyId: input.agencyId,
      projectId: input.projectId,
      clientId: input.clientId ?? project.clientId,
      channel: input.channel,
      direction: input.direction ?? "OUTBOUND",
      summary: input.summary.trim(),
      rawText: input.rawText ?? null,
      participants: input.participants ?? null,
      ...(input.attachments !== undefined && input.attachments !== null
        ? { attachments: input.attachments }
        : {}),
      isClientVisible: input.isClientVisible ?? false,
      isReviewed: true,
      reviewedById: input.loggedById,
      reviewedAt: new Date(),
      loggedById: input.loggedById,
      occurredAt: input.occurredAt ?? new Date(),
    },
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: input.projectId,
    entityType: "CommunicationLog",
    entityId: log.id,
    eventType: "COMMUNICATION_LOGGED",
    actorId: input.loggedById,
    metadata: {
      channel: log.channel,
      direction: log.direction,
      isClientVisible: log.isClientVisible,
    },
    isClientVisible: log.isClientVisible,
  });

  return { ...log, isDraft: false };
}

export async function createVoiceRecapLog(input: {
  agencyId: string;
  projectId: string;
  clientId?: string | null;
  loggedById: string;
  audioFileKey: string;
  rawText?: string;
  participants?: string | null;
  attachments?: Prisma.InputJsonValue | null;
}) {
  const project = await prisma.project.findFirst({
    where: { id: input.projectId, agencyId: input.agencyId },
  });
  if (!project) {
    throw new ApiError(404, "Project not found", "PROJECT_NOT_FOUND");
  }

  // Generate immediate AI/simulation draft so UI can show "Draft — awaiting your review"
  // even before background worker completes. Unreviewed voice recaps are never client-visible.
  const draft = await analyzeVoiceRecap({ rawText: input.rawText });

  const log = await prisma.communicationLog.create({
    data: {
      agencyId: input.agencyId,
      projectId: input.projectId,
      clientId: input.clientId ?? project.clientId,
      channel: "VOICE_RECAP",
      direction: "INBOUND",
      summary: draft.summary,
      rawText: input.rawText ?? null,
      participants: input.participants ?? null,
      ...(input.attachments !== undefined && input.attachments !== null
        ? { attachments: input.attachments }
        : {}),
      isClientVisible: false,
      audioFileKey: input.audioFileKey,
      transcriptText: draft.transcriptText,
      structuredRecap: {
        decisions: draft.decisions,
        followUps: draft.followUps,
        mode: draft.mode,
        draftStatus: "DRAFT_AWAITING_REVIEW",
      } as Prisma.InputJsonValue,
      isReviewed: false,
      loggedById: input.loggedById,
    },
  });

  try {
    const queue = getVoiceRecapQueue();
    await queue.add("process-voice-recap", {
      agencyId: input.agencyId,
      communicationLogId: log.id,
      audioFileKey: input.audioFileKey,
    });
  } catch (err) {
    console.warn("[voice-recap:queue-fallback] Could not enqueue voice recap:", err);
  }

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: input.projectId,
    entityType: "CommunicationLog",
    entityId: log.id,
    eventType: "VOICE_RECAP_UPLOADED",
    actorId: input.loggedById,
    metadata: { audioFileKey: input.audioFileKey, isDraft: true },
  });

  return { ...log, isDraft: true };
}

export async function reviewVoiceRecap(input: {
  agencyId: string;
  logId: string;
  reviewerId: string;
  summary: string;
  structuredRecap?: Prisma.InputJsonValue;
  participants?: string | null;
  attachments?: Prisma.InputJsonValue | null;
  isClientVisible?: boolean;
}) {
  const existing = await prisma.communicationLog.findFirst({
    where: { id: input.logId, agencyId: input.agencyId },
  });
  if (!existing) {
    throw new ApiError(404, "Communication log not found", "LOG_NOT_FOUND");
  }

  const updated = await prisma.communicationLog.update({
    where: { id: existing.id },
    data: {
      summary: input.summary.trim(),
      ...(input.structuredRecap !== undefined
        ? { structuredRecap: input.structuredRecap }
        : {}),
      ...(input.participants !== undefined ? { participants: input.participants } : {}),
      ...(input.attachments !== undefined && input.attachments !== null
        ? { attachments: input.attachments }
        : {}),
      ...(input.isClientVisible !== undefined
        ? { isClientVisible: input.isClientVisible }
        : {}),
      isReviewed: true,
      reviewedById: input.reviewerId,
      reviewedAt: new Date(),
    },
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: updated.projectId,
    entityType: "CommunicationLog",
    entityId: updated.id,
    eventType: "VOICE_RECAP_REVIEWED",
    actorId: input.reviewerId,
    metadata: { channel: updated.channel, isClientVisible: updated.isClientVisible },
    isClientVisible: updated.isClientVisible,
  });

  return { ...updated, isDraft: false };
}
