import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockPrisma, mockRecordBusinessEvent, mockGetUploadUrl, mockGetDownloadUrl } = vi.hoisted(() => {
  const tx = {
    deliverableVersion: { create: vi.fn() },
    deliverableApproval: { create: vi.fn() },
    deliverable: { update: vi.fn() },
  };
  return {
    mockPrisma: {
      project: { findFirst: vi.fn() },
      deliverable: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
      deliverableVersion: { findFirst: vi.fn() },
      $transaction: vi.fn(async (cb: (t: typeof tx) => Promise<unknown>) => cb(tx)),
      __tx: tx,
    },
    mockRecordBusinessEvent: vi.fn(),
    mockGetUploadUrl: vi.fn(),
    mockGetDownloadUrl: vi.fn(),
  };
});

vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }));
vi.mock("@/services/timeline.service", () => ({
  recordBusinessEvent: mockRecordBusinessEvent,
}));
vi.mock("@/lib/storage", () => ({
  getPresignedUploadUrl: mockGetUploadUrl,
  getPresignedDownloadUrl: mockGetDownloadUrl,
}));

import {
  addDeliverableVersion,
  shareDeliverableForReview,
  recordDeliverableDecision,
} from "@/services/deliverable.service";

describe("Deliverables: versioning, sharing, approval & changes-requested transitions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("increments versionNumber and resets CHANGES_REQUESTED back to DRAFT on new version upload", async () => {
    mockPrisma.deliverable.findFirst.mockResolvedValueOnce({
      id: "del-1",
      agencyId: "agency-1",
      projectId: "proj-1",
      status: "CHANGES_REQUESTED",
      versions: [{ versionNumber: 2 }],
    });

    mockPrisma.__tx.deliverableVersion.create.mockResolvedValueOnce({
      id: "ver-3",
      versionNumber: 3,
      fileName: "brand-kit-v3.pdf",
    });
    mockPrisma.__tx.deliverable.update.mockResolvedValueOnce({
      id: "del-1",
      currentVersionNumber: 3,
      status: "DRAFT",
      versions: [{ id: "ver-3", versionNumber: 3 }],
    });

    const result = await addDeliverableVersion({
      agencyId: "agency-1",
      deliverableId: "del-1",
      uploadedById: "user-designer",
      fileKey: "deliverables/agency-1/del-1/v3.pdf",
      fileName: "brand-kit-v3.pdf",
      fileSize: 204800,
      mimeType: "application/pdf",
      notes: "Updated typography",
    });

    expect(result.version.versionNumber).toBe(3);
    expect(result.deliverable.currentVersionNumber).toBe(3);
    expect(result.deliverable.status).toBe("DRAFT");
    expect(mockRecordBusinessEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: "DELIVERABLE_VERSION_UPLOADED",
        metadata: expect.objectContaining({ versionNumber: 3 }),
      })
    );
  });

  it("prevents sharing a deliverable with zero versions and transitions to IN_REVIEW when versions exist", async () => {
    mockPrisma.deliverable.findFirst.mockResolvedValueOnce({
      id: "del-1",
      agencyId: "agency-1",
      projectId: "proj-1",
      title: "Brand Kit",
      versions: [],
    });

    await expect(
      shareDeliverableForReview({
        agencyId: "agency-1",
        deliverableId: "del-1",
        actorId: "user-pm",
      })
    ).rejects.toMatchObject({ status: 400, code: "NO_VERSION" });

    mockPrisma.deliverable.findFirst.mockResolvedValueOnce({
      id: "del-1",
      agencyId: "agency-1",
      projectId: "proj-1",
      title: "Brand Kit",
      currentVersionNumber: 3,
      approverContactId: null,
      slaHours: null,
      approvalDueAt: null,
      waitingSince: null,
      agency: { defaultApprovalSlaHours: 48 },
      versions: [{ id: "ver-3", versionNumber: 3 }],
    });
    mockPrisma.deliverable.update.mockResolvedValueOnce({
      id: "del-1",
      status: "IN_REVIEW",
    });

    const shared = await shareDeliverableForReview({
      agencyId: "agency-1",
      deliverableId: "del-1",
      actorId: "user-pm",
    });

    expect(shared.status).toBe("IN_REVIEW");
    expect(mockRecordBusinessEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: "DELIVERABLE_SHARED_FOR_REVIEW",
        isClientVisible: true,
      })
    );
  });

  it("transitions deliverable to APPROVED or CHANGES_REQUESTED on client decision", async () => {
    mockPrisma.deliverable.findFirst.mockResolvedValueOnce({
      id: "del-1",
      agencyId: "agency-1",
      projectId: "proj-1",
      versions: [{ id: "ver-3", versionNumber: 3 }],
    });
    mockPrisma.__tx.deliverableApproval.create.mockResolvedValueOnce({
      id: "app-1",
      status: "CHANGES_REQUESTED",
      feedback: "Please adjust contrast on page 2",
    });
    mockPrisma.__tx.deliverable.update.mockResolvedValueOnce({
      id: "del-1",
      status: "CHANGES_REQUESTED",
    });

    const changes = await recordDeliverableDecision({
      agencyId: "agency-1",
      deliverableId: "del-1",
      decidedById: "user-client",
      decision: "CHANGES_REQUESTED",
      feedback: "Please adjust contrast on page 2",
    });

    expect(changes.deliverable.status).toBe("CHANGES_REQUESTED");
    expect(mockRecordBusinessEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: "DELIVERABLE_CHANGES_REQUESTED",
        isClientVisible: true,
      })
    );

    mockPrisma.deliverable.findFirst.mockResolvedValueOnce({
      id: "del-1",
      agencyId: "agency-1",
      projectId: "proj-1",
      versions: [{ id: "ver-3", versionNumber: 3 }],
    });
    mockPrisma.__tx.deliverableApproval.create.mockResolvedValueOnce({
      id: "app-2",
      status: "APPROVED",
      feedback: "Looks great!",
    });
    mockPrisma.__tx.deliverable.update.mockResolvedValueOnce({
      id: "del-1",
      status: "APPROVED",
    });

    const approved = await recordDeliverableDecision({
      agencyId: "agency-1",
      deliverableId: "del-1",
      decidedById: "user-client",
      decision: "APPROVED",
      feedback: "Looks great!",
    });

    expect(approved.deliverable.status).toBe("APPROVED");
    expect(mockRecordBusinessEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: "DELIVERABLE_APPROVED",
        isClientVisible: true,
      })
    );
  });
});
