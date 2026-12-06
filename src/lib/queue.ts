import { Queue, type JobsOptions } from "bullmq";
import IORedis from "ioredis";

export const QUEUE_NAMES = {
  MEETING_PROCESSING: "meeting-processing",
  VOICE_RECAP: "voice-recap",
  NOTIFICATIONS: "notifications",
} as const;

export interface MeetingProcessingJobData {
  agencyId: string;
  meetingId: string;
  recordingId?: string;
  audioFileKey?: string;
}

export interface VoiceRecapJobData {
  agencyId: string;
  communicationLogId: string;
  audioFileKey: string;
}

export interface NotificationJobData {
  agencyId: string;
  userId: string;
  title: string;
  body: string;
  linkUrl?: string;
  sendEmail?: boolean;
  emailTo?: string;
}

const globalForQueue = globalThis as unknown as {
  redisConnection: IORedis | undefined;
  meetingQueue: Queue<MeetingProcessingJobData> | undefined;
  voiceRecapQueue: Queue<VoiceRecapJobData> | undefined;
  notificationsQueue: Queue<NotificationJobData> | undefined;
};

export function getRedisConnection(): IORedis {
  if (!globalForQueue.redisConnection) {
    const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";
    globalForQueue.redisConnection = new IORedis(redisUrl, {
      maxRetriesPerRequest: null,
      lazyConnect: true,
    });
  }
  return globalForQueue.redisConnection;
}

const defaultJobOptions: JobsOptions = {
  attempts: 3,
  backoff: {
    type: "exponential",
    delay: 2000,
  },
  removeOnComplete: 100,
  removeOnFail: 200,
};

export function getMeetingProcessingQueue(): Queue<MeetingProcessingJobData> {
  if (!globalForQueue.meetingQueue) {
    globalForQueue.meetingQueue = new Queue<MeetingProcessingJobData>(
      QUEUE_NAMES.MEETING_PROCESSING,
      {
        connection: getRedisConnection(),
        defaultJobOptions,
      }
    );
  }
  return globalForQueue.meetingQueue;
}

export function getVoiceRecapQueue(): Queue<VoiceRecapJobData> {
  if (!globalForQueue.voiceRecapQueue) {
    globalForQueue.voiceRecapQueue = new Queue<VoiceRecapJobData>(
      QUEUE_NAMES.VOICE_RECAP,
      {
        connection: getRedisConnection(),
        defaultJobOptions,
      }
    );
  }
  return globalForQueue.voiceRecapQueue;
}

export function getNotificationsQueue(): Queue<NotificationJobData> {
  if (!globalForQueue.notificationsQueue) {
    globalForQueue.notificationsQueue = new Queue<NotificationJobData>(
      QUEUE_NAMES.NOTIFICATIONS,
      {
        connection: getRedisConnection(),
        defaultJobOptions,
      }
    );
  }
  return globalForQueue.notificationsQueue;
}
