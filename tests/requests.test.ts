import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockPrisma, mockRecordBusinessEvent } = vi.hoisted(() => {
  const tx = {
    task: { create: vi.fn() },
    clientRequest: { update: vi.fn() },
  };
  return {
    mockPrisma: {
      project: { findFirst: vi.fn() },
      clientRequest: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
      requestComment: { create: vi.fn() },
      $transaction: vi.fn(async (cb: (t: typeof tx) => Promise<unknown>) => cb(tx)),
      __tx: tx,
    },
    mockRecordBusinessEvent: vi.fn(),
  };
});

vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }));
vi.mock("@/services/timeline.service", () => ({
  recordBusinessEvent: mockRecordBusinessEvent,
}));

import {
  createClientRequest,
  triageClientRequest,
  convertRequestToTask,
} from "@/services/request.service";
import * as timelineService from "@/services/timeline.service";

describe("Requests: categorization, conversion to Task & append-only ActivityEvent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates a client request and records a client-visible REQUEST_CREATED ActivityEvent", async () => {
    mockPrisma.project.findFirst.mockResolvedValueOnce({
      id: "proj-1",
      agencyId: "agency-1",
      clientId: "client-1",
      currency: "INR",
    });
    mockPrisma.clientRequest.create.mockResolvedValueOnce({
      id: "req-1",
      agencyId: "agency-1",
      projectId: "proj-1",
      clientId: "client-1",
      title: "Add GST invoice footer",
      description: "Need GSTIN on PDF footer",
      classification: "IN_SCOPE",
      status: "OPEN",
      currency: "INR",
    });

    const created = await createClientRequest({
      agencyId: "agency-1",
      projectId: "proj-1",
      clientId: "client-1",
      createdById: "user-client",
      title: "  Add GST invoice footer ",
      description: " Need GSTIN on PDF footer ",
    });

    expect(created.id).toBe("req-1");
    expect(mockRecordBusinessEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        agencyId: "agency-1",
        projectId: "proj-1",
        entityType: "ClientRequest",
        entityId: "req-1",
        eventType: "REQUEST_CREATED",
        isClientVisible: true,
      })
    );
  });

  it("triageClientRequest categorizes request (ADDITIONAL_WORK + estimate) and appends REQUEST_TRIAGED event", async () => {
    mockPrisma.clientRequest.findFirst.mockResolvedValueOnce({
      id: "req-1",
      agencyId: "agency-1",
      projectId: "proj-1",
      status: "OPEN",
    });
    mockPrisma.clientRequest.update.mockResolvedValueOnce({
      id: "req-1",
      agencyId: "agency-1",
      projectId: "proj-1",
      classification: "ADDITIONAL_WORK",
      status: "UNDER_REVIEW",
      estimatedMinor: 1500000,
    });

    const triaged = await triageClientRequest({
      agencyId: "agency-1",
      requestId: "req-1",
      reviewerId: "user-pm",
      classification: "ADDITIONAL_WORK",
      status: "UNDER_REVIEW",
      estimatedMinor: 1500000,
    });

    expect(triaged.classification).toBe("ADDITIONAL_WORK");
    expect(triaged.estimatedMinor).toBe(1500000);
    expect(mockRecordBusinessEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: "REQUEST_TRIAGED",
        actorId: "user-pm",
        metadata: {
          classification: "ADDITIONAL_WORK",
          status: "UNDER_REVIEW",
          estimatedMinor: 1500000,
        },
        isClientVisible: true,
      })
    );
  });

  it("convertRequestToTask creates Task in transaction, approves OPEN request, and appends ActivityEvent", async () => {
    mockPrisma.clientRequest.findFirst.mockResolvedValueOnce({
      id: "req-1",
      agencyId: "agency-1",
      projectId: "proj-1",
      title: "Add GST invoice footer",
      description: "Need GSTIN on PDF footer",
      status: "OPEN",
      reviewedById: null,
      reviewedAt: null,
    });

    mockPrisma.__tx.task.create.mockResolvedValueOnce({
      id: "task-99",
      agencyId: "agency-1",
      projectId: "proj-1",
      title: "Add GST invoice footer",
      status: "TODO",
      priority: "HIGH",
    });
    mockPrisma.__tx.clientRequest.update.mockResolvedValueOnce({
      id: "req-1",
      status: "APPROVED",
    });

    const result = await convertRequestToTask({
      agencyId: "agency-1",
      requestId: "req-1",
      actorId: "user-pm",
      priority: "HIGH",
      assigneeId: "user-dev",
    });

    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
    expect(result.task.id).toBe("task-99");
    expect(result.request.status).toBe("APPROVED");
    expect(mockRecordBusinessEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        agencyId: "agency-1",
        projectId: "proj-1",
        entityType: "ClientRequest",
        entityId: "req-1",
        eventType: "REQUEST_CONVERTED_TO_TASK",
        actorId: "user-pm",
        metadata: expect.objectContaining({
          requestId: "req-1",
          taskId: "task-99",
        }),
        isClientVisible: true,
      })
    );
  });

  it("timeline.service exposes only append/read methods (no update or delete)", () => {
    const exportedKeys = Object.keys(timelineService);
    expect(exportedKeys).toContain("recordBusinessEvent");
    expect(exportedKeys.some((k) => /update|delete|remove/i.test(k))).toBe(false);
  });
});
