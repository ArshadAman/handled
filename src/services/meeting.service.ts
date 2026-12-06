import crypto from "crypto";
import type {
  ActionItemStatus,
  ConsentStatus,
  MeetingStatus,
  Prisma,
  TaskPriority,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/rbac";
import {
  generateRtcToken,
  startCloudRecording,
  stopCloudRecording,
} from "@/lib/agora";
import { getMeetingProcessingQueue } from "@/lib/queue";
import { recordBusinessEvent } from "@/services/timeline.service";

export async function listMeetings(params: {
  agencyId: string;
  projectId?: string;
  clientId?: string;
}) {
  return prisma.meeting.findMany({
    where: {
      agencyId: params.agencyId,
      ...(params.projectId ? { projectId: params.projectId } : {}),
      ...(params.clientId ? { project: { clientId: params.clientId } } : {}),
    },
    include: {
      project: {
        select: {
          id: true,
          name: true,
          client: { select: { id: true, name: true, companyName: true } },
        },
      },
      participants: true,
      recordings: { orderBy: { createdAt: "desc" }, take: 1 },
      summary: true,
      _count: { select: { actionItems: true } },
    },
    orderBy: { scheduledAt: "desc" },
  });
}

export async function getMeetingById(agencyId: string, meetingId: string) {
  const meeting = await prisma.meeting.findFirst({
    where: { id: meetingId, agencyId },
    include: {
      project: {
        select: {
          id: true,
          name: true,
          clientId: true,
          client: { select: { id: true, name: true, companyName: true } },
        },
      },
      createdBy: { select: { id: true, name: true, email: true } },
      participants: { orderBy: { displayName: "asc" } },
      recordings: { orderBy: { createdAt: "desc" } },
      transcript: true,
      summary: true,
      actionItems: {
        include: {
          assignee: { select: { id: true, name: true, email: true } },
          convertedTask: { select: { id: true, title: true, status: true } },
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!meeting) {
    throw new ApiError(404, "Meeting not found", "MEETING_NOT_FOUND");
  }

  return meeting;
}

export async function createMeeting(input: {
  agencyId: string;
  projectId: string;
  createdById: string;
  title: string;
  description?: string | null;
  scheduledAt?: Date;
  isInstant?: boolean;
}) {
  const project = await prisma.project.findFirst({
    where: { id: input.projectId, agencyId: input.agencyId },
  });
  if (!project) {
    throw new ApiError(404, "Project not found", "PROJECT_NOT_FOUND");
  }

  const channelName = `cenvora-${input.projectId.slice(-6)}-${crypto.randomBytes(4).toString("hex")}`;
  const status: MeetingStatus = input.isInstant ? "LIVE" : "SCHEDULED";
  const now = new Date();

  const meeting = await prisma.meeting.create({
    data: {
      agencyId: input.agencyId,
      projectId: input.projectId,
      title: input.title.trim(),
      description: input.description ?? null,
      channelName,
      status,
      scheduledAt: input.scheduledAt ?? now,
      startedAt: input.isInstant ? now : null,
      createdById: input.createdById,
    },
    include: {
      project: { select: { id: true, name: true } },
    },
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: input.projectId,
    entityType: "Meeting",
    entityId: meeting.id,
    eventType: input.isInstant ? "INSTANT_MEETING_STARTED" : "MEETING_SCHEDULED",
    actorId: input.createdById,
    metadata: { title: meeting.title, channelName: meeting.channelName },
    isClientVisible: true,
  });

  return meeting;
}

export async function issueMeetingJoinToken(input: {
  agencyId: string;
  meetingId: string;
  userId?: string;
  clientContactId?: string;
  displayName: string;
  email?: string;
  role?: string;
}) {
  const meeting = await prisma.meeting.findFirst({
    where: { id: input.meetingId, agencyId: input.agencyId },
  });
  if (!meeting) {
    throw new ApiError(404, "Meeting not found", "MEETING_NOT_FOUND");
  }

  let participant = await prisma.meetingParticipant.findFirst({
    where: {
      agencyId: input.agencyId,
      meetingId: meeting.id,
      ...(input.userId ? { userId: input.userId } : { email: input.email }),
    },
  });

  if (!participant) {
    participant = await prisma.meetingParticipant.create({
      data: {
        agencyId: input.agencyId,
        meetingId: meeting.id,
        userId: input.userId ?? null,
        clientContactId: input.clientContactId ?? null,
        displayName: input.displayName,
        email: input.email ?? null,
        role: input.role ?? "PARTICIPANT",
        joinedAt: new Date(),
      },
    });
  } else {
    participant = await prisma.meetingParticipant.update({
      where: { id: participant.id },
      data: { joinedAt: participant.joinedAt ?? new Date() },
    });
  }

  if (meeting.status === "SCHEDULED") {
    await prisma.meeting.update({
      where: { id: meeting.id },
      data: { status: "LIVE", startedAt: meeting.startedAt ?? new Date() },
    });
  }

  const uid = Math.floor(10000 + Math.random() * 90000);
  const tokenInfo = generateRtcToken({
    channelName: meeting.channelName,
    uid,
    role: "publisher",
  });

  return {
    meetingId: meeting.id,
    participant,
    ...tokenInfo,
  };
}

export async function recordMeetingConsent(input: {
  agencyId: string;
  meetingId: string;
  userId?: string | null;
  clientContactId?: string | null;
  displayName: string;
  email?: string | null;
  consentStatus: ConsentStatus;
}) {
  const meeting = await prisma.meeting.findFirst({
    where: { id: input.meetingId, agencyId: input.agencyId },
  });
  if (!meeting) {
    throw new ApiError(404, "Meeting not found", "MEETING_NOT_FOUND");
  }

  const existing = input.userId
    ? await prisma.meetingParticipant.findFirst({
        where: { agencyId: input.agencyId, meetingId: meeting.id, userId: input.userId },
      })
    : null;

  const participant = existing
    ? await prisma.meetingParticipant.update({
        where: { id: existing.id },
        data: {
          consentStatus: input.consentStatus,
          consentedAt: new Date(),
        },
      })
    : await prisma.meetingParticipant.create({
        data: {
          agencyId: input.agencyId,
          meetingId: meeting.id,
          userId: input.userId ?? null,
          clientContactId: input.clientContactId ?? null,
          displayName: input.displayName,
          email: input.email ?? null,
          consentStatus: input.consentStatus,
          consentedAt: new Date(),
        },
      });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: meeting.projectId,
    entityType: "MeetingParticipant",
    entityId: participant.id,
    eventType: "MEETING_CONSENT_RECORDED",
    actorId: input.userId ?? null,
    metadata: {
      meetingId: meeting.id,
      consentStatus: input.consentStatus,
      displayName: participant.displayName,
    },
  });

  return participant;
}

/**
 * Starts cloud recording when consent is granted.
 * Recording start failures NEVER block the live meeting from continuing.
 */
export async function startMeetingRecording(input: {
  agencyId: string;
  meetingId: string;
  actorId: string;
}) {
  const meeting = await prisma.meeting.findFirst({
    where: { id: input.meetingId, agencyId: input.agencyId },
    include: { participants: true },
  });
  if (!meeting) {
    throw new ApiError(404, "Meeting not found", "MEETING_NOT_FOUND");
  }

  const hasDeclined = meeting.participants.some((p) => p.consentStatus === "DECLINED");
  if (hasDeclined) {
    const skipped = await prisma.meetingRecording.create({
      data: {
        agencyId: input.agencyId,
        meetingId: meeting.id,
        status: "FAILED",
      },
    });
    return {
      started: false,
      reason: "Consent declined by participant; meeting continues without recording.",
      recording: skipped,
    };
  }

  try {
    const started = await startCloudRecording({
      channelName: meeting.channelName,
      recordingUid: 999999,
    });

    const recording = await prisma.meetingRecording.create({
      data: {
        agencyId: input.agencyId,
        meetingId: meeting.id,
        resourceId: started.resourceId,
        sid: started.sid,
        status: "RECORDING",
      },
    });

    await recordBusinessEvent({
      agencyId: input.agencyId,
      projectId: meeting.projectId,
      entityType: "MeetingRecording",
      entityId: recording.id,
      eventType: "MEETING_RECORDING_STARTED",
      actorId: input.actorId,
      metadata: { meetingId: meeting.id, mode: started.mode },
    });

    return { started: true, recording };
  } catch (err) {
    console.warn("[meeting:recording-start-failed]", err);
    const failedRecording = await prisma.meetingRecording.create({
      data: {
        agencyId: input.agencyId,
        meetingId: meeting.id,
        status: "FAILED",
      },
    });

    return {
      started: false,
      reason: "Cloud recording failed to start; live meeting continues uninterrupted.",
      recording: failedRecording,
    };
  }
}

/**
 * Stops cloud recording and enqueues AI post-processing.
 * Never throws if Agora stop fails so the meeting can always conclude cleanly.
 */
export async function stopMeetingRecording(input: {
  agencyId: string;
  meetingId: string;
  actorId: string;
  recordingId?: string;
}) {
  const meeting = await prisma.meeting.findFirst({
    where: { id: input.meetingId, agencyId: input.agencyId },
    include: { recordings: { orderBy: { createdAt: "desc" } } },
  });
  if (!meeting) {
    throw new ApiError(404, "Meeting not found", "MEETING_NOT_FOUND");
  }

  const targetRecording = input.recordingId
    ? meeting.recordings.find((r) => r.id === input.recordingId)
    : meeting.recordings.find((r) => r.status === "RECORDING") ?? meeting.recordings[0];

  let updatedRecording = targetRecording ?? null;

  if (targetRecording && targetRecording.resourceId && targetRecording.sid) {
    try {
      const stopped = await stopCloudRecording({
        channelName: meeting.channelName,
        recordingUid: 999999,
        resourceId: targetRecording.resourceId,
        sid: targetRecording.sid,
      });

      updatedRecording = await prisma.meetingRecording.update({
        where: { id: targetRecording.id },
        data: {
          status: stopped.status,
          fileKey: stopped.fileKey ?? targetRecording.fileKey,
        },
      });
    } catch (err) {
      console.warn("[meeting:recording-stop-failed]", err);
      updatedRecording = await prisma.meetingRecording.update({
        where: { id: targetRecording.id },
        data: { status: "FAILED" },
      });
    }
  }

  const updatedMeeting = await prisma.meeting.update({
    where: { id: meeting.id },
    data: {
      status: "PROCESSING",
      endedAt: meeting.endedAt ?? new Date(),
    },
  });

  try {
    const queue = getMeetingProcessingQueue();
    await queue.add("process-meeting", {
      agencyId: input.agencyId,
      meetingId: meeting.id,
      recordingId: updatedRecording?.id,
      audioFileKey: updatedRecording?.fileKey ?? undefined,
    });
  } catch (err) {
    console.warn("[meeting:queue-fallback] Could not enqueue meeting processing:", err);
  }

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: meeting.projectId,
    entityType: "Meeting",
    entityId: meeting.id,
    eventType: "MEETING_ENDED",
    actorId: input.actorId,
    metadata: { recordingStatus: updatedRecording?.status ?? "NONE" },
    isClientVisible: true,
  });

  return { meeting: updatedMeeting, recording: updatedRecording };
}

export async function reviewMeetingSummary(input: {
  agencyId: string;
  meetingId: string;
  actorId: string;
  executiveSummary?: string;
  keyDecisions?: Prisma.InputJsonValue;
  risks?: Prisma.InputJsonValue;
  suggestedScopeChanges?: Prisma.InputJsonValue | null;
  followUpDraft?: string | null;
  clientVisibleSummary?: string | null;
  isPublishedToClient?: boolean;
}) {
  const meeting = await prisma.meeting.findFirst({
    where: { id: input.meetingId, agencyId: input.agencyId },
    include: { summary: true },
  });
  if (!meeting || !meeting.summary) {
    throw new ApiError(404, "Meeting summary not found", "SUMMARY_NOT_FOUND");
  }

  const summary = await prisma.meetingSummary.update({
    where: { id: meeting.summary.id },
    data: {
      ...(input.executiveSummary !== undefined
        ? { executiveSummary: input.executiveSummary }
        : {}),
      ...(input.keyDecisions !== undefined
        ? { keyDecisions: input.keyDecisions }
        : {}),
      ...(input.risks !== undefined ? { risks: input.risks } : {}),
      ...(input.suggestedScopeChanges !== undefined
        ? {
            suggestedScopeChanges:
              input.suggestedScopeChanges === null
                ? undefined
                : input.suggestedScopeChanges,
          }
        : {}),
      ...(input.followUpDraft !== undefined
        ? { followUpDraft: input.followUpDraft }
        : {}),
      ...(input.clientVisibleSummary !== undefined
        ? { clientVisibleSummary: input.clientVisibleSummary }
        : {}),
      ...(input.isPublishedToClient !== undefined
        ? { isPublishedToClient: input.isPublishedToClient }
        : {}),
    },
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: meeting.projectId,
    entityType: "MeetingSummary",
    entityId: summary.id,
    eventType: summary.isPublishedToClient
      ? "MEETING_SUMMARY_PUBLISHED"
      : "MEETING_SUMMARY_REVIEWED",
    actorId: input.actorId,
    metadata: { meetingId: meeting.id, isPublishedToClient: summary.isPublishedToClient },
    isClientVisible: summary.isPublishedToClient,
  });

  return summary;
}

export async function updateMeetingActionItem(input: {
  agencyId: string;
  meetingId: string;
  actionItemId: string;
  actorId: string;
  title?: string;
  assigneeName?: string | null;
  assigneeId?: string | null;
  dueDate?: Date | null;
  status?: ActionItemStatus;
}) {
  const existing = await prisma.meetingActionItem.findFirst({
    where: {
      id: input.actionItemId,
      meetingId: input.meetingId,
      agencyId: input.agencyId,
    },
    include: { meeting: { select: { projectId: true } } },
  });

  if (!existing) {
    throw new ApiError(404, "Meeting action item not found", "ACTION_ITEM_NOT_FOUND");
  }

  const updated = await prisma.meetingActionItem.update({
    where: { id: existing.id },
    data: {
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.assigneeName !== undefined ? { assigneeName: input.assigneeName } : {}),
      ...(input.assigneeId !== undefined ? { assigneeId: input.assigneeId } : {}),
      ...(input.dueDate !== undefined ? { dueDate: input.dueDate } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      reviewedById: input.actorId,
      reviewedAt: new Date(),
    },
    include: {
      assignee: { select: { id: true, name: true, email: true } },
      convertedTask: { select: { id: true, title: true, status: true } },
      reviewedBy: { select: { id: true, name: true, email: true } },
    },
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: existing.meeting.projectId,
    entityType: "MeetingActionItem",
    entityId: updated.id,
    eventType: "MEETING_ACTION_ITEM_UPDATED",
    actorId: input.actorId,
    metadata: { meetingId: input.meetingId, title: updated.title, status: updated.status },
  });

  return updated;
}

export async function convertActionItemToTask(input: {
  agencyId: string;
  meetingId: string;
  actionItemId: string;
  actorId: string;
  assigneeId?: string | null;
  priority?: TaskPriority;
  isClientVisible?: boolean;
}) {
  const actionItem = await prisma.meetingActionItem.findFirst({
    where: {
      id: input.actionItemId,
      meetingId: input.meetingId,
      agencyId: input.agencyId,
    },
    include: { meeting: true },
  });

  if (!actionItem) {
    throw new ApiError(404, "Meeting action item not found", "ACTION_ITEM_NOT_FOUND");
  }

  if (actionItem.convertedTaskId) {
    const existingTask = await prisma.task.findUnique({
      where: { id: actionItem.convertedTaskId },
    });
    return { actionItem, task: existingTask, alreadyConverted: true };
  }

  const now = new Date();
  const result = await prisma.$transaction(async (tx) => {
    const current = await tx.meetingActionItem.findFirst({
      where: {
        id: input.actionItemId,
        meetingId: input.meetingId,
        agencyId: input.agencyId,
      },
    });
    if (current?.convertedTaskId) {
      const existingTask = await tx.task.findUnique({
        where: { id: current.convertedTaskId },
      });
      return { actionItem: current, task: existingTask, alreadyConverted: true };
    }

    const task = await tx.task.create({
      data: {
        agencyId: input.agencyId,
        projectId: actionItem.meeting.projectId,
        title: actionItem.title,
        description: `Converted from meeting: ${actionItem.meeting.title}`,
        status: "TODO",
        priority: input.priority ?? "MEDIUM",
        assigneeId: input.assigneeId ?? actionItem.assigneeId ?? null,
        dueDate: actionItem.dueDate ?? null,
        originalDueDate: actionItem.dueDate ?? null,
        sourceMeetingId: actionItem.meetingId,
        isClientVisible: input.isClientVisible ?? false,
      },
    });

    const updatedActionItem = await tx.meetingActionItem.update({
      where: { id: actionItem.id },
      data: {
        convertedTaskId: task.id,
        reviewedById: input.actorId,
        reviewedAt: now,
      },
    });

    return { actionItem: updatedActionItem, task, alreadyConverted: false };
  });

  if (!result.alreadyConverted && result.task) {
    await recordBusinessEvent({
      agencyId: input.agencyId,
      projectId: actionItem.meeting.projectId,
      entityType: "MeetingActionItem",
      entityId: actionItem.id,
      eventType: "ACTION_ITEM_CONVERTED_TO_TASK",
      actorId: input.actorId,
      metadata: {
        meetingId: input.meetingId,
        taskId: result.task.id,
        title: result.task.title,
      },
    });
  }

  return result;
}

export async function flagMeetingScopeChange(input: {
  agencyId: string;
  meetingId: string;
  actorId: string;
  targetType: "CLIENT_REQUEST" | "CHANGE_ORDER";
  title: string;
  description: string;
  estimatedMinor?: number | null;
  proposedPriceMinor?: number;
  reason?: string;
  additionalDeliverables?: string;
  deliveryImpact?: string;
  additionalDurationDays?: number | null;
}) {
  const meeting = await prisma.meeting.findFirst({
    where: { id: input.meetingId, agencyId: input.agencyId },
    include: {
      project: { select: { id: true, clientId: true, currency: true } },
    },
  });
  if (!meeting) {
    throw new ApiError(404, "Meeting not found", "MEETING_NOT_FOUND");
  }

  if (input.targetType === "CHANGE_ORDER") {
    const changeOrder = await prisma.changeOrder.create({
      data: {
        agencyId: input.agencyId,
        clientId: meeting.project.clientId,
        projectId: meeting.projectId,
        title: input.title.trim(),
        description: input.description.trim(),
        reason: input.reason?.trim() || `Identified in meeting: ${meeting.title}`,
        additionalDeliverables:
          input.additionalDeliverables?.trim() || input.description.trim(),
        proposedPriceMinor: input.proposedPriceMinor ?? input.estimatedMinor ?? 0,
        currency: meeting.project.currency,
        deliveryImpact:
          input.deliveryImpact?.trim() || "To be confirmed with client",
        additionalDurationDays: input.additionalDurationDays ?? null,
        preparedById: input.actorId,
        status: "DRAFT",
      },
    });

    await recordBusinessEvent({
      agencyId: input.agencyId,
      projectId: meeting.projectId,
      entityType: "ChangeOrder",
      entityId: changeOrder.id,
      eventType: "MEETING_SCOPE_CHANGE_FLAGGED",
      actorId: input.actorId,
      metadata: {
        meetingId: meeting.id,
        targetType: "CHANGE_ORDER",
        changeOrderId: changeOrder.id,
        title: changeOrder.title,
      },
    });

    return { targetType: "CHANGE_ORDER" as const, changeOrder };
  }

  const clientRequest = await prisma.clientRequest.create({
    data: {
      agencyId: input.agencyId,
      projectId: meeting.projectId,
      clientId: meeting.project.clientId,
      createdById: input.actorId,
      title: input.title.trim(),
      description: input.description.trim(),
      classification: "ADDITIONAL_WORK",
      status: "OPEN",
      estimatedMinor: input.estimatedMinor ?? null,
      currency: meeting.project.currency,
    },
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: meeting.projectId,
    entityType: "ClientRequest",
    entityId: clientRequest.id,
    eventType: "MEETING_SCOPE_CHANGE_FLAGGED",
    actorId: input.actorId,
    metadata: {
      meetingId: meeting.id,
      targetType: "CLIENT_REQUEST",
      clientRequestId: clientRequest.id,
      title: clientRequest.title,
    },
  });

  return { targetType: "CLIENT_REQUEST" as const, clientRequest };
}
