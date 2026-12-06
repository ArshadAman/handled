import { describe, it, expect, vi, beforeEach } from "vitest";

const {
  mockPrisma,
  mockRecordBusinessEvent,
  mockGenerateRtcToken,
  mockStartCloudRecording,
  mockStopCloudRecording,
  mockQueueAdd,
} = vi.hoisted(() => {
  const tx = {
    task: { create: vi.fn() },
    meetingActionItem: { findFirst: vi.fn(), update: vi.fn() },
  };
  return {
    mockPrisma: {
      meeting: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
      meetingParticipant: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
      meetingRecording: { create: vi.fn(), update: vi.fn() },
      meetingActionItem: { findFirst: vi.fn() },
      task: { findUnique: vi.fn() },
      $transaction: vi.fn(async (cb: (t: typeof tx) => Promise<unknown>) => cb(tx)),
      __tx: tx,
    },
    mockRecordBusinessEvent: vi.fn(),
    mockGenerateRtcToken: vi.fn(),
    mockStartCloudRecording: vi.fn(),
    mockStopCloudRecording: vi.fn(),
    mockQueueAdd: vi.fn(),
  };
});

vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }));
vi.mock("@/services/timeline.service", () => ({
  recordBusinessEvent: mockRecordBusinessEvent,
}));
vi.mock("@/lib/agora", () => ({
  generateRtcToken: mockGenerateRtcToken,
  startCloudRecording: mockStartCloudRecording,
  stopCloudRecording: mockStopCloudRecording,
}));
vi.mock("@/lib/queue", () => ({
  getMeetingProcessingQueue: () => ({ add: mockQueueAdd }),
}));

import {
  recordMeetingConsent,
  startMeetingRecording,
  convertActionItemToTask,
} from "@/services/meeting.service";

describe("Meetings: consent-gated recording & action-item conversion to Task", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("does not start cloud recording if any participant declined consent, and meeting continues", async () => {
    mockPrisma.meeting.findFirst.mockResolvedValueOnce({
      id: "mtg-1",
      agencyId: "agency-1",
      projectId: "proj-1",
      channelName: "cenvora-proj-1234",
      participants: [
        { id: "p-1", consentStatus: "GRANTED" },
        { id: "p-2", consentStatus: "DECLINED" },
      ],
    });
    mockPrisma.meetingRecording.create.mockResolvedValueOnce({
      id: "rec-skip",
      status: "FAILED",
    });

    const result = await startMeetingRecording({
      agencyId: "agency-1",
      meetingId: "mtg-1",
      actorId: "user-pm",
    });

    expect(result.started).toBe(false);
    expect(result.reason).toMatch(/Consent declined/i);
    expect(mockStartCloudRecording).not.toHaveBeenCalled();
  });

  it("never throws if Agora cloud recording fails to start (live meeting continues uninterrupted)", async () => {
    mockPrisma.meeting.findFirst.mockResolvedValueOnce({
      id: "mtg-1",
      agencyId: "agency-1",
      projectId: "proj-1",
      channelName: "cenvora-proj-1234",
      participants: [{ id: "p-1", consentStatus: "GRANTED" }],
    });
    mockStartCloudRecording.mockRejectedValueOnce(new Error("Agora 503 unavailable"));
    mockPrisma.meetingRecording.create.mockResolvedValueOnce({
      id: "rec-fail",
      status: "FAILED",
    });

    const result = await startMeetingRecording({
      agencyId: "agency-1",
      meetingId: "mtg-1",
      actorId: "user-pm",
    });

    expect(result.started).toBe(false);
    expect(result.reason).toMatch(/continues uninterrupted/i);
    expect(result.recording.status).toBe("FAILED");
  });

  it("starts cloud recording when consent is granted and Agora succeeds", async () => {
    mockPrisma.meeting.findFirst.mockResolvedValueOnce({
      id: "mtg-1",
      agencyId: "agency-1",
      projectId: "proj-1",
      channelName: "cenvora-proj-1234",
    });
    mockPrisma.meetingParticipant.findFirst.mockResolvedValueOnce(null);
    mockPrisma.meetingParticipant.create.mockResolvedValueOnce({
      id: "p-1",
      displayName: "Asha",
      consentStatus: "GRANTED",
    });

    await recordMeetingConsent({
      agencyId: "agency-1",
      meetingId: "mtg-1",
      userId: "user-1",
      displayName: "Asha",
      consentStatus: "GRANTED",
    });

    mockPrisma.meeting.findFirst.mockResolvedValueOnce({
      id: "mtg-1",
      agencyId: "agency-1",
      projectId: "proj-1",
      channelName: "cenvora-proj-1234",
      participants: [{ id: "p-1", consentStatus: "GRANTED" }],
    });
    mockStartCloudRecording.mockResolvedValueOnce({
      resourceId: "res-1",
      sid: "sid-1",
      mode: "mix",
    });
    mockPrisma.meetingRecording.create.mockResolvedValueOnce({
      id: "rec-1",
      status: "RECORDING",
      resourceId: "res-1",
      sid: "sid-1",
    });

    const started = await startMeetingRecording({
      agencyId: "agency-1",
      meetingId: "mtg-1",
      actorId: "user-1",
    });

    expect(started.started).toBe(true);
    expect(started.recording.status).toBe("RECORDING");
    expect(mockRecordBusinessEvent).toHaveBeenCalledWith(
      expect.objectContaining({ eventType: "MEETING_RECORDING_STARTED" })
    );
  });

  it("converts a meeting action item to a Task and records ACTION_ITEM_CONVERTED_TO_TASK", async () => {
    mockPrisma.meetingActionItem.findFirst.mockResolvedValueOnce({
      id: "ai-1",
      agencyId: "agency-1",
      meetingId: "mtg-1",
      title: "Send updated media kit",
      assigneeId: "user-pm",
      dueDate: null,
      convertedTaskId: null,
      meeting: { id: "mtg-1", projectId: "proj-1", title: "Weekly Sync" },
    });

    mockPrisma.__tx.meetingActionItem.findFirst.mockResolvedValueOnce({
      id: "ai-1",
      convertedTaskId: null,
    });
    mockPrisma.__tx.task.create.mockResolvedValueOnce({
      id: "task-55",
      title: "Send updated media kit",
      status: "TODO",
      priority: "HIGH",
    });
    mockPrisma.__tx.meetingActionItem.update.mockResolvedValueOnce({
      id: "ai-1",
      convertedTaskId: "task-55",
    });

    const result = await convertActionItemToTask({
      agencyId: "agency-1",
      meetingId: "mtg-1",
      actionItemId: "ai-1",
      actorId: "user-pm",
      priority: "HIGH",
    });

    expect(result.task?.id).toBe("task-55");
    expect(result.actionItem.convertedTaskId).toBe("task-55");
    expect(mockRecordBusinessEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: "ACTION_ITEM_CONVERTED_TO_TASK",
        metadata: expect.objectContaining({ taskId: "task-55" }),
      })
    );
  });
});
