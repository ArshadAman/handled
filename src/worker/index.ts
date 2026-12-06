import { Worker, type Job } from "bullmq";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getObjectBuffer } from "@/lib/storage";
import { analyzeMeetingAudio, analyzeVoiceRecap } from "@/lib/ai";
import { sendEmail } from "@/lib/email";
import {
  QUEUE_NAMES,
  getRedisConnection,
  type MeetingProcessingJobData,
  type NotificationJobData,
  type VoiceRecapJobData,
} from "@/lib/queue";
import { recordBusinessEvent } from "@/services/timeline.service";
import { processOverdueInvoiceReminders } from "@/services/invoice.service";

export const OVERDUE_REMINDERS_QUEUE = "overdue-reminders";

export interface OverdueRemindersJobData {
  agencyId?: string;
}

export async function processMeetingJob(job: Job<MeetingProcessingJobData>) {
  const { agencyId, meetingId, recordingId, audioFileKey } = job.data;

  const meeting = await prisma.meeting.findFirst({
    where: { id: meetingId, agencyId },
  });
  if (!meeting) {
    return { skipped: true, reason: "Meeting not found" };
  }

  try {
    let audioBuffer: Buffer | undefined;
    if (audioFileKey) {
      try {
        audioBuffer = await getObjectBuffer(audioFileKey);
      } catch {
        // Simulation or missing file: analyzeMeetingAudio falls back gracefully
      }
    }

    const analysis = await analyzeMeetingAudio({
      meetingTitle: meeting.title,
      audioBuffer,
    });

    await prisma.$transaction(async (tx) => {
      await tx.meetingTranscript.upsert({
        where: { meetingId: meeting.id },
        update: {
          language: analysis.language,
          fullText: analysis.fullText,
          segments: analysis.segments as unknown as Prisma.InputJsonValue,
          modelUsed: analysis.modelUsed,
        },
        create: {
          agencyId,
          meetingId: meeting.id,
          language: analysis.language,
          fullText: analysis.fullText,
          segments: analysis.segments as unknown as Prisma.InputJsonValue,
          modelUsed: analysis.modelUsed,
        },
      });

      await tx.meetingSummary.upsert({
        where: { meetingId: meeting.id },
        update: {
          executiveSummary: analysis.executiveSummary,
          keyDecisions: analysis.keyDecisions as unknown as Prisma.InputJsonValue,
          risks: analysis.risks as unknown as Prisma.InputJsonValue,
          clientVisibleSummary: analysis.clientVisibleSummary,
        },
        create: {
          agencyId,
          meetingId: meeting.id,
          executiveSummary: analysis.executiveSummary,
          keyDecisions: analysis.keyDecisions as unknown as Prisma.InputJsonValue,
          risks: analysis.risks as unknown as Prisma.InputJsonValue,
          clientVisibleSummary: analysis.clientVisibleSummary,
          isPublishedToClient: false,
        },
      });

      const existingItems = await tx.meetingActionItem.count({
        where: { meetingId: meeting.id },
      });

      if (existingItems === 0 && analysis.actionItems.length > 0) {
        await tx.meetingActionItem.createMany({
          data: analysis.actionItems.map((item) => ({
            agencyId,
            meetingId: meeting.id,
            title: item.title,
            assigneeName: item.assigneeName ?? null,
            dueDate: item.dueDaysFromNow
              ? new Date(Date.now() + item.dueDaysFromNow * 24 * 60 * 60 * 1000)
              : null,
          })),
        });
      }

      if (recordingId) {
        await tx.meetingRecording.updateMany({
          where: { id: recordingId, agencyId },
          data: { status: "UPLOADED" },
        });
      }

      await tx.meeting.update({
        where: { id: meeting.id },
        data: { status: "PROCESSED" },
      });
    });

    await recordBusinessEvent({
      agencyId,
      projectId: meeting.projectId,
      entityType: "Meeting",
      entityId: meeting.id,
      eventType: "MEETING_AI_PROCESSED",
      metadata: { mode: analysis.mode, modelUsed: analysis.modelUsed },
    });

    return { processed: true, mode: analysis.mode };
  } catch (error) {
    await prisma.meeting.update({
      where: { id: meeting.id },
      data: { status: "FAILED" },
    });
    throw error;
  }
}

export async function processVoiceRecapJob(job: Job<VoiceRecapJobData>) {
  const { agencyId, communicationLogId, audioFileKey } = job.data;

  const log = await prisma.communicationLog.findFirst({
    where: { id: communicationLogId, agencyId },
  });
  if (!log) {
    return { skipped: true, reason: "CommunicationLog not found" };
  }

  let audioBuffer: Buffer | undefined;
  try {
    audioBuffer = await getObjectBuffer(audioFileKey);
  } catch {
    // Simulation fallback
  }

  const analysis = await analyzeVoiceRecap({
    audioBuffer,
    rawText: log.rawText ?? undefined,
  });

  await prisma.communicationLog.update({
    where: { id: log.id },
    data: {
      transcriptText: analysis.transcriptText,
      summary: analysis.summary,
      structuredRecap: {
        decisions: analysis.decisions,
        followUps: analysis.followUps,
        mode: analysis.mode,
      } as Prisma.InputJsonValue,
    },
  });

  return { processed: true, mode: analysis.mode };
}

export async function processNotificationJob(job: Job<NotificationJobData>) {
  const { userId, title, body, linkUrl, sendEmail: shouldEmail, emailTo } = job.data;
  if (!shouldEmail) return { skipped: true };

  let recipient = emailTo;
  if (!recipient) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });
    recipient = user?.email;
  }

  if (!recipient) return { skipped: true, reason: "No recipient email" };

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const fullLink = linkUrl ? `${baseUrl}${linkUrl}` : baseUrl;

  await sendEmail({
    to: recipient,
    subject: title,
    html: `<p>${body}</p><p><a href="${fullLink}">Open in Handled by Cenvora</a></p>`,
    text: `${body}\n\n${fullLink}`,
  });

  return { sent: true, to: recipient };
}

export async function processOverdueRemindersJob(
  job: Job<OverdueRemindersJobData>
) {
  return processOverdueInvoiceReminders(job.data?.agencyId);
}

export function startWorkers() {
  const connection = getRedisConnection();

  const meetingWorker = new Worker<MeetingProcessingJobData>(
    QUEUE_NAMES.MEETING_PROCESSING,
    processMeetingJob,
    { connection }
  );

  const voiceRecapWorker = new Worker<VoiceRecapJobData>(
    QUEUE_NAMES.VOICE_RECAP,
    processVoiceRecapJob,
    { connection }
  );

  const notificationWorker = new Worker<NotificationJobData>(
    QUEUE_NAMES.NOTIFICATIONS,
    processNotificationJob,
    { connection }
  );

  const overdueRemindersWorker = new Worker<OverdueRemindersJobData>(
    OVERDUE_REMINDERS_QUEUE,
    processOverdueRemindersJob,
    { connection }
  );

  return {
    meetingWorker,
    voiceRecapWorker,
    notificationWorker,
    overdueRemindersWorker,
  };
}

if (require.main === module) {
  console.info("[worker] Starting BullMQ workers for Handled by Cenvora...");
  startWorkers();
}
