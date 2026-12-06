import { describe, it, expect, vi, beforeEach } from "vitest";

const {
  mockPrisma,
  mockRecordBusinessEvent,
  mockNotifyUser,
  mockAnalyzeVoiceRecap,
  mockGetVoiceRecapQueue,
} = vi.hoisted(() => {
  const tx = {
    clientRequest: { update: vi.fn() },
    changeOrder: { create: vi.fn() },
    task: { create: vi.fn() },
    deliverableApproval: { create: vi.fn() },
    deliverable: { update: vi.fn() },
    clientInputRequest: { create: vi.fn(), update: vi.fn(), count: vi.fn() },
    project: { create: vi.fn(), update: vi.fn() },
    projectOnboarding: { create: vi.fn() },
    invoice: { findFirst: vi.fn(), update: vi.fn() },
    invoicePayment: { create: vi.fn() },
    meetingActionItem: { findFirst: vi.fn(), update: vi.fn() },
  };

  return {
    mockPrisma: {
      project: { findFirst: vi.fn(), findMany: vi.fn(), update: vi.fn() },
      client: { findFirst: vi.fn() },
      clientContact: { findFirst: vi.fn(), findMany: vi.fn() },
      clientRequest: { findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn() },
      changeOrder: { findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn() },
      deliverable: { findFirst: vi.fn(), findMany: vi.fn(), update: vi.fn() },
      clientInputRequest: { findFirst: vi.fn(), findMany: vi.fn(), update: vi.fn() },
      milestone: { findMany: vi.fn(), count: vi.fn() },
      task: { findMany: vi.fn(), findUnique: vi.fn() },
      communicationLog: { findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn() },
      decisionRecord: { findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn() },
      invoice: { findFirst: vi.fn(), findMany: vi.fn(), update: vi.fn() },
      projectOnboarding: { findFirst: vi.fn() },
      meeting: { findFirst: vi.fn() },
      meetingActionItem: { findFirst: vi.fn() },
      $transaction: vi.fn(async (cb: (t: typeof tx) => Promise<unknown>) => cb(tx)),
      __tx: tx,
    },
    mockRecordBusinessEvent: vi.fn(),
    mockNotifyUser: vi.fn(),
    mockAnalyzeVoiceRecap: vi.fn(),
    mockGetVoiceRecapQueue: vi.fn(),
  };
});

vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }));
vi.mock("@/services/timeline.service", () => ({
  recordBusinessEvent: mockRecordBusinessEvent,
}));
vi.mock("@/services/notification.service", () => ({
  notifyUser: mockNotifyUser,
}));
vi.mock("@/lib/ai", () => ({
  analyzeVoiceRecap: mockAnalyzeVoiceRecap,
}));
vi.mock("@/lib/queue", () => ({
  getVoiceRecapQueue: mockGetVoiceRecapQueue,
}));
vi.mock("@/lib/storage", () => ({
  getPresignedUploadUrl: vi.fn(),
  getPresignedDownloadUrl: vi.fn(),
}));

import { triageClientRequest, convertRequestToChangeOrder } from "@/services/request.service";
import {
  decideChangeOrder,
  convertChangeOrderToTasks,
} from "@/services/change-order.service";
import { recordDeliverableDecision } from "@/services/deliverable.service";
import {
  createInputRequest,
  submitInputRequestResponse,
  completeInputRequest,
} from "@/services/input-request.service";
import { listOverdueItems, findAndSendOverdueReminders } from "@/services/reminder.service";
import {
  createManualCommunicationLog,
  createVoiceRecapLog,
  listCommunicationLogs,
} from "@/services/communication.service";
import {
  createDecisionRecord,
  confirmDecisionRecord,
} from "@/services/decision.service";
import {
  recordInvoicePayment,
  updateProjectDeliveryHold,
} from "@/services/invoice.service";
import { listOwnerExceptions } from "@/services/exception.service";
import { createProject } from "@/services/project.service";
import {
  DEFAULT_ONBOARDING_ITEMS,
  calculateOnboardingProgress,
  updateProjectOnboarding,
} from "@/services/onboarding.service";
import {
  convertActionItemToTask,
  flagMeetingScopeChange,
} from "@/services/meeting.service";

describe("Business-Critical Workflows (Capabilities 1–7)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // =========================================================================
  // 1. Change orders & revisions
  // =========================================================================
  describe("1. Change Orders: classification -> change order -> approve/reject -> task conversion & revisions", () => {
    it("triages a request, converts it to a ChangeOrder, enforces approver, and blocks converting unapproved ChangeOrder to tasks", async () => {
      mockPrisma.clientRequest.findFirst.mockResolvedValueOnce({
        id: "req-1",
        agencyId: "agency-1",
        projectId: "proj-1",
        status: "OPEN",
      });
      mockPrisma.clientRequest.update.mockResolvedValueOnce({
        id: "req-1",
        classification: "ADDITIONAL_WORK",
        status: "UNDER_REVIEW",
        estimatedMinor: 250000,
      });

      const triaged = await triageClientRequest({
        agencyId: "agency-1",
        requestId: "req-1",
        reviewerId: "user-pm",
        classification: "ADDITIONAL_WORK",
        status: "UNDER_REVIEW",
        estimatedMinor: 250000,
      });
      expect(triaged.classification).toBe("ADDITIONAL_WORK");

      mockPrisma.clientRequest.findFirst.mockResolvedValueOnce({
        id: "req-1",
        agencyId: "agency-1",
        clientId: "client-1",
        projectId: "proj-1",
        title: "Add SSO Integration",
        description: "Support SAML SSO",
        classification: "ADDITIONAL_WORK",
        status: "UNDER_REVIEW",
        currency: "INR",
        reviewedById: "user-pm",
        reviewedAt: new Date(),
      });
      mockPrisma.__tx.changeOrder.create.mockResolvedValueOnce({
        id: "co-1",
        agencyId: "agency-1",
        projectId: "proj-1",
        clientId: "client-1",
        clientRequestId: "req-1",
        title: "Add SSO Integration",
        proposedPriceMinor: 250000,
        currency: "INR",
        status: "PENDING_CLIENT_APPROVAL",
      });
      mockPrisma.__tx.clientRequest.update.mockResolvedValueOnce({
        id: "req-1",
        status: "UNDER_REVIEW",
        classification: "ADDITIONAL_WORK",
      });

      const converted = await convertRequestToChangeOrder({
        agencyId: "agency-1",
        requestId: "req-1",
        actorId: "user-pm",
        reason: "Out of original scope",
        additionalDeliverables: "SAML SSO module + docs",
        proposedPriceMinor: 250000,
        deliveryImpact: "+5 business days",
        additionalDurationDays: 5,
        submitImmediately: true,
      });
      expect(converted.changeOrder.status).toBe("PENDING_CLIENT_APPROVAL");

      // Prevent converting unapproved ChangeOrder to tasks
      mockPrisma.changeOrder.findFirst.mockResolvedValueOnce({
        id: "co-1",
        agencyId: "agency-1",
        projectId: "proj-1",
        status: "PENDING_CLIENT_APPROVAL",
      });

      await expect(
        convertChangeOrderToTasks({
          agencyId: "agency-1",
          changeOrderId: "co-1",
          actorId: "user-pm",
        })
      ).rejects.toMatchObject({ status: 400, code: "CHANGE_ORDER_NOT_APPROVED" });

      // Client rejects ChangeOrder
      mockPrisma.changeOrder.findFirst.mockResolvedValueOnce({
        id: "co-1",
        agencyId: "agency-1",
        clientId: "client-1",
        projectId: "proj-1",
        preparedById: "user-pm",
        status: "PENDING_CLIENT_APPROVAL",
        project: {
          id: "proj-1",
          name: "Portal Revamp",
          onboarding: { authorizedApproverId: "contact-approver" },
        },
      });
      mockPrisma.clientContact.findFirst.mockResolvedValueOnce({
        id: "contact-approver",
        name: "Asha",
        userId: "user-client-1",
      });
      mockPrisma.changeOrder.update.mockResolvedValueOnce({
        id: "co-1",
        title: "Add SSO Integration",
        status: "REJECTED",
        clientFeedback: "Too expensive for Q1",
      });

      const rejected = await decideChangeOrder({
        agencyId: "agency-1",
        clientId: "client-1",
        changeOrderId: "co-1",
        contactId: "contact-approver",
        actorUserId: "user-client-1",
        decision: "REJECTED",
        clientFeedback: "Too expensive for Q1",
      });
      expect(rejected.status).toBe("REJECTED");

      // Prevent converting REJECTED ChangeOrder to tasks
      mockPrisma.changeOrder.findFirst.mockResolvedValueOnce({
        id: "co-1",
        agencyId: "agency-1",
        projectId: "proj-1",
        status: "REJECTED",
      });
      await expect(
        convertChangeOrderToTasks({
          agencyId: "agency-1",
          changeOrderId: "co-1",
          actorId: "user-pm",
        })
      ).rejects.toMatchObject({ status: 400, code: "CHANGE_ORDER_NOT_APPROVED" });

      // Approved ChangeOrder converts cleanly to tasks
      mockPrisma.changeOrder.findFirst.mockResolvedValueOnce({
        id: "co-2",
        agencyId: "agency-1",
        projectId: "proj-1",
        title: "Phase 2 Analytics",
        description: "Analytics dashboard",
        additionalDeliverables: "3 charts",
        status: "APPROVED",
      });
      mockPrisma.__tx.task.create.mockResolvedValueOnce({
        id: "task-co-1",
        title: "Phase 2 Analytics",
        sourceChangeOrderId: "co-2",
      });

      const taskResult = await convertChangeOrderToTasks({
        agencyId: "agency-1",
        changeOrderId: "co-2",
        actorId: "user-pm",
      });
      expect(taskResult.tasks).toHaveLength(1);
      expect(taskResult.tasks[0].sourceChangeOrderId).toBe("co-2");
    });

    it("tracks deliverable revisionCount and flags revisionAllowanceExceeded + exception note without auto-charging", async () => {
      mockPrisma.deliverable.findFirst.mockResolvedValueOnce({
        id: "del-1",
        agencyId: "agency-1",
        projectId: "proj-1",
        revisionCount: 2,
        revisionAllowance: 2,
        approverContactId: "contact-1",
        versions: [{ id: "ver-2", versionNumber: 2 }],
        project: {
          id: "proj-1",
          clientId: "client-1",
          onboarding: { authorizedApproverId: "contact-1" },
        },
      });
      mockPrisma.clientContact.findFirst.mockResolvedValueOnce({
        id: "contact-1",
        userId: "user-client-1",
      });
      mockPrisma.__tx.deliverableApproval.create.mockResolvedValueOnce({
        id: "app-3",
        status: "CHANGES_REQUESTED",
      });
      mockPrisma.__tx.deliverable.update.mockResolvedValueOnce({
        id: "del-1",
        status: "CHANGES_REQUESTED",
        revisionCount: 3,
        revisionExceptionNote: "Complimentary 3rd round approved by PM",
      });

      const res = await recordDeliverableDecision({
        agencyId: "agency-1",
        deliverableId: "del-1",
        decidedById: "user-client-1",
        contactId: "contact-1",
        decision: "CHANGES_REQUESTED",
        feedback: "Adjust header spacing",
        revisionExceptionNote: "Complimentary 3rd round approved by PM",
      });

      expect(res.revisionAllowanceExceeded).toBe(true);
      expect(res.deliverable.revisionCount).toBe(3);
      expect(res.deliverable.revisionExceptionNote).toBe(
        "Complimentary 3rd round approved by PM"
      );
      expect(mockPrisma.__tx.invoicePayment.create).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // 2. Approvals & inputs
  // =========================================================================
  describe("2. Approvals & Inputs: named approver, no auto-approve on overdue, input submission & reminders", () => {
    it("enforces designated approver on deliverable decisions", async () => {
      mockPrisma.deliverable.findFirst.mockResolvedValueOnce({
        id: "del-1",
        agencyId: "agency-1",
        projectId: "proj-1",
        approverContactId: "contact-approver",
        versions: [{ id: "ver-1", versionNumber: 1 }],
        project: {
          id: "proj-1",
          clientId: "client-1",
          onboarding: { authorizedApproverId: "contact-approver" },
        },
      });

      await expect(
        recordDeliverableDecision({
          agencyId: "agency-1",
          deliverableId: "del-1",
          decidedById: "user-other-client",
          contactId: "contact-other",
          decision: "APPROVED",
        })
      ).rejects.toMatchObject({ status: 403, code: "NOT_DESIGNATED_APPROVER" });
    });

    it("never auto-approves overdue deliverables and generates reminders for overdue deliverables & input requests", async () => {
      const pastDue = new Date(Date.now() - 48 * 60 * 60 * 1000);

      mockPrisma.deliverable.findMany.mockResolvedValueOnce([
        {
          id: "del-overdue",
          projectId: "proj-1",
          title: "Homepage Wireframe",
          status: "IN_REVIEW",
          approvalDueAt: pastDue,
          approverContact: {
            id: "contact-1",
            userId: "user-client-1",
            name: "Asha",
            email: "asha@client.com",
          },
          project: {
            id: "proj-1",
            name: "Website Redesign",
            client: { id: "client-1", contacts: [] },
          },
        },
      ]);
      mockPrisma.clientInputRequest.findMany.mockResolvedValueOnce([
        {
          id: "inp-overdue",
          projectId: "proj-1",
          title: "Brand Guidelines PDF",
          requiredInfo: "Upload PDF",
          dueAt: pastDue,
          status: "PENDING",
          assignedContact: {
            id: "contact-1",
            userId: "user-client-1",
            name: "Asha",
            email: "asha@client.com",
          },
          client: { id: "client-1", contacts: [] },
        },
      ]);
      mockPrisma.deliverable.update.mockResolvedValueOnce({ id: "del-overdue" });
      mockPrisma.clientInputRequest.update.mockResolvedValueOnce({
        id: "inp-overdue",
        status: "OVERDUE",
      });

      const summary = await findAndSendOverdueReminders({
        agencyId: "agency-1",
        actorId: "user-owner",
      });

      expect(summary.deliverablesReminded).toBe(1);
      expect(summary.inputRequestsReminded).toBe(1);

      // Deliverable update must ONLY set lastReminderAt, never status: "APPROVED"
      expect(mockPrisma.deliverable.update).toHaveBeenCalledWith({
        where: { id: "del-overdue" },
        data: { lastReminderAt: expect.any(Date) },
      });
      // Input request transitions to OVERDUE with lastReminderAt
      expect(mockPrisma.clientInputRequest.update).toHaveBeenCalledWith({
        where: { id: "inp-overdue" },
        data: { status: "OVERDUE", lastReminderAt: expect.any(Date) },
      });
      expect(mockNotifyUser).toHaveBeenCalledTimes(2);
      expect(mockRecordBusinessEvent).toHaveBeenCalledWith(
        expect.objectContaining({ eventType: "DELIVERABLE_APPROVAL_REMINDER_SENT" })
      );
      expect(mockRecordBusinessEvent).toHaveBeenCalledWith(
        expect.objectContaining({ eventType: "CLIENT_INPUT_REMINDER_SENT" })
      );

      // listOverdueItems surfaces both
      mockPrisma.deliverable.findMany.mockResolvedValueOnce([{ id: "del-overdue" }]);
      mockPrisma.clientInputRequest.findMany.mockResolvedValueOnce([{ id: "inp-overdue" }]);
      const overdue = await listOverdueItems("agency-1");
      expect(overdue.overdueDeliverables).toHaveLength(1);
      expect(overdue.overdueInputRequests).toHaveLength(1);
    });

    it("creates ClientInputRequest, enforces assignedContactId on submission, and clears project waitingOnClientReason on completion", async () => {
      mockPrisma.client.findFirst.mockResolvedValueOnce({
        id: "client-1",
        agencyId: "agency-1",
      });
      mockPrisma.project.findFirst.mockResolvedValueOnce({
        id: "proj-1",
        waitingOnClientReason: "NONE",
      });
      mockPrisma.clientContact.findFirst.mockResolvedValueOnce({
        id: "contact-1",
        userId: "user-client-1",
        email: "asha@client.com",
      });
      mockPrisma.__tx.clientInputRequest.create.mockResolvedValueOnce({
        id: "inp-1",
        projectId: "proj-1",
        title: "DNS Access",
        requiredInfo: "Add agency email as delegate",
        assignedContactId: "contact-1",
        dueAt: null,
        status: "PENDING",
      });

      const created = await createInputRequest({
        agencyId: "agency-1",
        clientId: "client-1",
        projectId: "proj-1",
        title: "DNS Access",
        description: "Need Cloudflare delegate",
        requiredInfo: "Add agency email as delegate",
        assignedContactId: "contact-1",
        requestedById: "user-pm",
        waitingOnClientReason: "WAITING_CREDENTIALS",
      });
      expect(created.status).toBe("PENDING");
      expect(mockPrisma.__tx.project.update).toHaveBeenCalledWith({
        where: { id: "proj-1" },
        data: expect.objectContaining({ waitingOnClientReason: "WAITING_CREDENTIALS" }),
      });

      // Wrong contact cannot submit
      mockPrisma.clientInputRequest.findFirst.mockResolvedValueOnce({
        id: "inp-1",
        agencyId: "agency-1",
        clientId: "client-1",
        status: "PENDING",
        assignedContactId: "contact-1",
      });
      await expect(
        submitInputRequestResponse({
          agencyId: "agency-1",
          clientId: "client-1",
          inputRequestId: "inp-1",
          contactId: "contact-wrong",
          actorUserId: "user-wrong",
          response: "Done",
        })
      ).rejects.toMatchObject({ status: 403, code: "NOT_ASSIGNED_CONTACT" });

      // Assigned contact submits
      mockPrisma.clientInputRequest.findFirst.mockResolvedValueOnce({
        id: "inp-1",
        agencyId: "agency-1",
        clientId: "client-1",
        projectId: "proj-1",
        status: "PENDING",
        assignedContactId: "contact-1",
        requestedById: "user-pm",
      });
      mockPrisma.clientInputRequest.update.mockResolvedValueOnce({
        id: "inp-1",
        projectId: "proj-1",
        title: "DNS Access",
        status: "SUBMITTED",
        response: "Delegate invite sent",
      });

      const submitted = await submitInputRequestResponse({
        agencyId: "agency-1",
        clientId: "client-1",
        inputRequestId: "inp-1",
        contactId: "contact-1",
        actorUserId: "user-client-1",
        response: "Delegate invite sent",
      });
      expect(submitted.status).toBe("SUBMITTED");

      // Completing last open input clears waitingOnClientReason
      mockPrisma.clientInputRequest.findFirst.mockResolvedValueOnce({
        id: "inp-1",
        agencyId: "agency-1",
        project: { id: "proj-1", waitingOnClientReason: "WAITING_CREDENTIALS" },
      });
      mockPrisma.__tx.clientInputRequest.update.mockResolvedValueOnce({
        id: "inp-1",
        projectId: "proj-1",
        title: "DNS Access",
        status: "COMPLETED",
      });
      mockPrisma.__tx.clientInputRequest.count.mockResolvedValueOnce(0);

      const completed = await completeInputRequest({
        agencyId: "agency-1",
        inputRequestId: "inp-1",
        actorId: "user-pm",
      });
      expect(completed.status).toBe("COMPLETED");
      expect(mockPrisma.__tx.project.update).toHaveBeenCalledWith({
        where: { id: "proj-1" },
        data: { waitingOnClientReason: "NONE", waitingSince: null },
      });
    });
  });

  // =========================================================================
  // 3. Communication & decisions
  // =========================================================================
  describe("3. Communication & Decisions: DecisionRecord confirmation vs CommunicationLog visibility", () => {
    it("confirms DecisionRecord (PROPOSED -> CONFIRMED) and marks confirmation client-visible", async () => {
      mockPrisma.client.findFirst.mockResolvedValueOnce({ id: "client-1", agencyId: "agency-1" });
      mockPrisma.project.findFirst.mockResolvedValueOnce({ id: "proj-1" });
      mockPrisma.decisionRecord.create.mockResolvedValueOnce({
        id: "dec-1",
        agencyId: "agency-1",
        clientId: "client-1",
        projectId: "proj-1",
        title: "Use Stripe for INR + USD",
        confirmationStatus: "PROPOSED",
      });

      const proposed = await createDecisionRecord({
        agencyId: "agency-1",
        clientId: "client-1",
        projectId: "proj-1",
        recordedById: "user-pm",
        title: "Use Stripe for INR + USD",
        description: "Agreed on call",
      });
      expect(proposed.confirmationStatus).toBe("PROPOSED");
      expect(mockRecordBusinessEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          eventType: "DECISION_RECORDED",
          isClientVisible: false,
        })
      );

      mockPrisma.decisionRecord.findFirst.mockResolvedValueOnce({
        id: "dec-1",
        agencyId: "agency-1",
        confirmationStatus: "PROPOSED",
      });
      mockPrisma.decisionRecord.update.mockResolvedValueOnce({
        id: "dec-1",
        projectId: "proj-1",
        title: "Use Stripe for INR + USD",
        confirmationStatus: "CONFIRMED",
      });

      const confirmed = await confirmDecisionRecord({
        agencyId: "agency-1",
        decisionId: "dec-1",
        actorId: "user-owner",
        supportingEvidence: "Confirmed via email thread #44",
      });
      expect(confirmed.confirmationStatus).toBe("CONFIRMED");
      expect(mockRecordBusinessEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          eventType: "DECISION_CONFIRMED",
          isClientVisible: true,
        })
      );
    });

    it("separates internal vs client-visible CommunicationLogs and keeps unreviewed voice recaps internal drafts", async () => {
      mockPrisma.project.findFirst.mockResolvedValueOnce({
        id: "proj-1",
        agencyId: "agency-1",
        clientId: "client-1",
      });
      mockPrisma.communicationLog.create.mockResolvedValueOnce({
        id: "log-internal",
        channel: "CALL",
        direction: "INBOUND",
        isClientVisible: false,
        isReviewed: true,
      });

      const internalLog = await createManualCommunicationLog({
        agencyId: "agency-1",
        projectId: "proj-1",
        loggedById: "user-pm",
        channel: "CALL",
        direction: "INBOUND",
        summary: "Internal pricing margin discussion",
        isClientVisible: false,
      });
      expect(internalLog.isClientVisible).toBe(false);

      // Voice recap starts unreviewed & not client-visible
      mockPrisma.project.findFirst.mockResolvedValueOnce({
        id: "proj-1",
        agencyId: "agency-1",
        clientId: "client-1",
      });
      mockAnalyzeVoiceRecap.mockResolvedValueOnce({
        summary: "Draft recap",
        transcriptText: "Transcript...",
        decisions: ["D1"],
        followUps: ["F1"],
        mode: "simulation",
      });
      mockGetVoiceRecapQueue.mockReturnValueOnce({ add: vi.fn() });
      mockPrisma.communicationLog.create.mockResolvedValueOnce({
        id: "log-voice",
        channel: "VOICE_RECAP",
        isClientVisible: false,
        isReviewed: false,
      });

      const voiceLog = await createVoiceRecapLog({
        agencyId: "agency-1",
        projectId: "proj-1",
        loggedById: "user-pm",
        audioFileKey: "recaps/call-1.mp3",
      });
      expect(voiceLog.isDraft).toBe(true);
      expect(voiceLog.isReviewed).toBe(false);
      expect(voiceLog.isClientVisible).toBe(false);

      // Filtering by isClientVisible passes exact filter to Prisma
      mockPrisma.communicationLog.findMany.mockResolvedValueOnce([
        { id: "log-public", isClientVisible: true, isReviewed: true },
      ]);
      const visible = await listCommunicationLogs({
        agencyId: "agency-1",
        projectId: "proj-1",
        isClientVisible: true,
      });
      expect(mockPrisma.communicationLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            agencyId: "agency-1",
            projectId: "proj-1",
            isClientVisible: true,
          }),
        })
      );
      expect(visible).toHaveLength(1);
    });
  });

  // =========================================================================
  // 4. Payments & delivery hold RBAC
  // =========================================================================
  describe("4. Payments: partial InvoicePayment, balance calculation, overpayment rejection, delivery hold RBAC", () => {
    it("records partial payments, computes outstanding balance, and rejects overpayment", async () => {
      // First partial payment: 40,000 of 100,000
      mockPrisma.__tx.invoice.findFirst.mockResolvedValueOnce({
        id: "inv-1",
        agencyId: "agency-1",
        totalMinor: 100000,
        currency: "INR",
        status: "SENT",
        payments: [],
      });
      mockPrisma.__tx.invoicePayment.create.mockResolvedValueOnce({
        id: "pay-1",
        amountMinor: 40000,
        method: "BANK_TRANSFER",
        reference: "UTR-001",
      });
      mockPrisma.__tx.invoice.update.mockResolvedValueOnce({
        id: "inv-1",
        projectId: "proj-1",
        invoiceNumber: "INV-2026-001",
        totalMinor: 100000,
        status: "SENT",
        payments: [{ id: "pay-1", amountMinor: 40000 }],
      });

      const first = await recordInvoicePayment({
        agencyId: "agency-1",
        invoiceId: "inv-1",
        actorId: "user-finance",
        amountMinor: 40000,
        method: "BANK_TRANSFER",
        reference: "UTR-001",
      });
      expect(first.invoice.paidAmountMinor).toBe(40000);
      expect(first.invoice.outstandingMinor).toBe(60000);
      expect(first.invoice.paymentStatus).toBe("PARTIALLY_PAID");

      // Overpayment (> 60,000) rejected
      mockPrisma.__tx.invoice.findFirst.mockResolvedValueOnce({
        id: "inv-1",
        agencyId: "agency-1",
        totalMinor: 100000,
        currency: "INR",
        status: "SENT",
        payments: [{ id: "pay-1", amountMinor: 40000 }],
      });

      await expect(
        recordInvoicePayment({
          agencyId: "agency-1",
          invoiceId: "inv-1",
          actorId: "user-finance",
          amountMinor: 70000,
        })
      ).rejects.toMatchObject({ status: 400, code: "OVERPAYMENT_NOT_ALLOWED" });

      // Remaining 60,000 settles invoice to PAID
      mockPrisma.__tx.invoice.findFirst.mockResolvedValueOnce({
        id: "inv-1",
        agencyId: "agency-1",
        totalMinor: 100000,
        currency: "INR",
        status: "SENT",
        payments: [{ id: "pay-1", amountMinor: 40000 }],
      });
      mockPrisma.__tx.invoicePayment.create.mockResolvedValueOnce({
        id: "pay-2",
        amountMinor: 60000,
        method: "UPI",
        reference: "UPI-002",
      });
      mockPrisma.__tx.invoice.update.mockResolvedValueOnce({
        id: "inv-1",
        projectId: "proj-1",
        invoiceNumber: "INV-2026-001",
        totalMinor: 100000,
        status: "PAID",
        payments: [
          { id: "pay-2", amountMinor: 60000 },
          { id: "pay-1", amountMinor: 40000 },
        ],
      });

      const settled = await recordInvoicePayment({
        agencyId: "agency-1",
        invoiceId: "inv-1",
        actorId: "user-finance",
        amountMinor: 60000,
        method: "UPI",
        reference: "UPI-002",
      });
      expect(settled.invoice.paidAmountMinor).toBe(100000);
      expect(settled.invoice.outstandingMinor).toBe(0);
      expect(settled.invoice.paymentStatus).toBe("PAID");
    });

    it("enforces delivery pause RBAC: PM denied, FINANCE and OWNER allowed", async () => {
      await expect(
        updateProjectDeliveryHold({
          agencyId: "agency-1",
          projectId: "proj-1",
          actorId: "user-pm",
          actorRoles: ["PROJECT_MANAGER"],
          deliveryHoldStatus: "PAUSED_FOR_PAYMENT",
          deliveryHoldReason: "Overdue milestone invoice",
        })
      ).rejects.toMatchObject({ status: 403, code: "INSUFFICIENT_ROLE" });

      mockPrisma.project.findFirst.mockResolvedValueOnce({
        id: "proj-1",
        agencyId: "agency-1",
        deliveryHoldStatus: "ACTIVE",
      });
      mockPrisma.project.update.mockResolvedValueOnce({
        id: "proj-1",
        deliveryHoldStatus: "PAUSED_FOR_PAYMENT",
        deliveryHoldReason: "Overdue milestone invoice",
        paymentGatePolicy: "REVIEW_IF_OVERDUE",
      });

      const byFinance = await updateProjectDeliveryHold({
        agencyId: "agency-1",
        projectId: "proj-1",
        actorId: "user-finance",
        actorRoles: ["FINANCE"],
        deliveryHoldStatus: "PAUSED_FOR_PAYMENT",
        deliveryHoldReason: "Overdue milestone invoice",
        paymentGatePolicy: "REVIEW_IF_OVERDUE",
      });
      expect(byFinance.deliveryHoldStatus).toBe("PAUSED_FOR_PAYMENT");

      mockPrisma.project.findFirst.mockResolvedValueOnce({
        id: "proj-1",
        agencyId: "agency-1",
        deliveryHoldStatus: "PAUSED_FOR_PAYMENT",
      });
      mockPrisma.project.update.mockResolvedValueOnce({
        id: "proj-1",
        deliveryHoldStatus: "ACTIVE",
        deliveryHoldReason: null,
        paymentGatePolicy: "REVIEW_IF_OVERDUE",
      });

      const byOwner = await updateProjectDeliveryHold({
        agencyId: "agency-1",
        projectId: "proj-1",
        actorId: "user-owner",
        actorRoles: ["OWNER"],
        deliveryHoldStatus: "ACTIVE",
        deliveryHoldReason: null,
      });
      expect(byOwner.deliveryHoldStatus).toBe("ACTIVE");
    });
  });

  // =========================================================================
  // 5. Exception dashboard
  // =========================================================================
  describe("5. Exception Dashboard: aggregation & tenant isolation", () => {
    it("aggregates client blockers, internal blockers, and revenue exceptions while scoping every query to agencyId", async () => {
      const pastDue = new Date(Date.now() - 86400000);

      mockPrisma.project.findMany
        // waitingProjects
        .mockResolvedValueOnce([
          {
            id: "proj-1",
            name: "Alpha Launch",
            clientId: "client-1",
            waitingOnClientReason: "WAITING_APPROVAL",
            waitingSince: pastDue,
            targetDate: null,
            client: { id: "client-1", name: "Acme", companyName: "Acme Corp" },
          },
        ])
        // blockedProjects
        .mockResolvedValueOnce([
          {
            id: "proj-2",
            name: "Beta Migration",
            clientId: "client-1",
            internalStatus: "BLOCKED",
            targetDate: null,
            updatedAt: pastDue,
            client: { id: "client-1", name: "Acme", companyName: "Acme Corp" },
          },
        ])
        // paymentHoldProjects
        .mockResolvedValueOnce([
          {
            id: "proj-3",
            name: "Gamma Retainer",
            clientId: "client-1",
            deliveryHoldStatus: "PAUSED_FOR_PAYMENT",
            deliveryHoldReason: "Invoice overdue 15d",
            deliveryHoldDecidedAt: pastDue,
            targetDate: null,
            client: { id: "client-1", name: "Acme", companyName: "Acme Corp" },
          },
        ]);

      mockPrisma.milestone.findMany.mockResolvedValue([]);
      mockPrisma.task.findMany.mockResolvedValue([]);
      mockPrisma.deliverable.findMany.mockResolvedValue([]);
      mockPrisma.clientInputRequest.findMany.mockResolvedValueOnce([
        {
          id: "inp-1",
          title: "Logo SVG",
          status: "OVERDUE",
          dueAt: pastDue,
          createdAt: pastDue,
          clientId: "client-1",
          projectId: "proj-1",
          requestedById: "user-pm",
          requestedBy: { id: "user-pm", name: "Priya" },
          client: { id: "client-1", name: "Acme", companyName: "Acme Corp" },
          project: { id: "proj-1", name: "Alpha Launch" },
        },
      ]);
      mockPrisma.changeOrder.findMany
        // pendingChangeOrders
        .mockResolvedValueOnce([])
        // approvedUnbilledChangeOrders
        .mockResolvedValueOnce([
          {
            id: "co-9",
            title: "Extra Landing Page",
            status: "APPROVED",
            clientId: "client-1",
            projectId: "proj-1",
            preparedById: "user-pm",
            decidedAt: pastDue,
            client: { id: "client-1", name: "Acme", companyName: "Acme Corp" },
            project: { id: "proj-1", name: "Alpha Launch" },
            preparedBy: { id: "user-pm", name: "Priya" },
          },
        ]);
      mockPrisma.clientRequest.findMany.mockResolvedValueOnce([]);
      mockPrisma.communicationLog.findMany.mockResolvedValueOnce([]);
      mockPrisma.invoice.findMany.mockResolvedValueOnce([
        {
          id: "inv-9",
          invoiceNumber: "INV-009",
          status: "OVERDUE",
          totalMinor: 50000,
          currency: "INR",
          dueDate: pastDue,
          clientId: "client-1",
          projectId: "proj-1",
          payments: [{ amountMinor: 20000 }],
          client: { id: "client-1", name: "Acme", companyName: "Acme Corp" },
          project: { id: "proj-1", name: "Alpha Launch" },
        },
      ]);

      const result = await listOwnerExceptions({ agencyId: "agency-tenant-a" });

      expect(result.summary).toEqual({
        total: 6,
        clientBlockers: 2,
        internalBlockers: 1,
        revenueExceptions: 3,
      });

      // Verify tenant isolation: every Prisma findMany call scoped to agency-tenant-a
      for (const call of mockPrisma.project.findMany.mock.calls) {
        expect(call[0].where.agencyId).toBe("agency-tenant-a");
      }
      expect(mockPrisma.invoice.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ agencyId: "agency-tenant-a" }),
        })
      );
      expect(mockPrisma.clientInputRequest.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ agencyId: "agency-tenant-a" }),
        })
      );
    });
  });

  // =========================================================================
  // 6. Onboarding
  // =========================================================================
  describe("6. Onboarding: auto-scaffold & progress calculation", () => {
    it("auto-scaffolds default ProjectOnboarding checklist on createProject and rejects raw passwords", async () => {
      mockPrisma.client.findFirst.mockResolvedValueOnce({
        id: "client-1",
        agencyId: "agency-1",
      });
      mockPrisma.__tx.project.create.mockResolvedValueOnce({
        id: "proj-new",
        agencyId: "agency-1",
        clientId: "client-1",
        name: "New Brand Launch",
      });
      mockPrisma.__tx.projectOnboarding.create.mockResolvedValueOnce({
        id: "onb-1",
        projectId: "proj-new",
        items: DEFAULT_ONBOARDING_ITEMS.map((item, idx) => ({
          id: `item-${idx}`,
          ...item,
          status: "PENDING",
        })),
      });

      const project = await createProject({
        agencyId: "agency-1",
        actorId: "user-pm",
        clientId: "client-1",
        name: "New Brand Launch",
      });
      expect(project.id).toBe("proj-new");
      expect(mockPrisma.__tx.projectOnboarding.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            agencyId: "agency-1",
            projectId: "proj-new",
            items: {
              create: expect.arrayContaining([
                expect.objectContaining({
                  category: "COMMERCIAL",
                  status: "PENDING",
                }),
              ]),
            },
          }),
        })
      );

      await expect(
        updateProjectOnboarding({
          agencyId: "agency-1",
          projectId: "proj-new",
          actorId: "user-pm",
          communicationPrefs: "password=SuperSecret123",
        })
      ).rejects.toMatchObject({ status: 400, code: "RAW_PASSWORD_FORBIDDEN" });
    });

    it("calculates onboarding progress excluding NOT_APPLICABLE items", () => {
      const progress = calculateOnboardingProgress([
        { status: "COMPLETED" },
        { status: "COMPLETED" },
        { status: "PENDING" },
        { status: "NOT_APPLICABLE" },
        { status: "NOT_APPLICABLE" },
      ]);

      expect(progress).toEqual({
        totalItems: 5,
        applicableItems: 3,
        completedItems: 2,
        pendingItems: 1,
        notApplicableItems: 2,
        progressPercent: 67,
      });

      expect(
        calculateOnboardingProgress([
          { status: "NOT_APPLICABLE" },
          { status: "NOT_APPLICABLE" },
        ]).progressPercent
      ).toBe(100);
    });
  });

  // =========================================================================
  // 7. Meeting intelligence
  // =========================================================================
  describe("7. Meeting Intelligence: idempotent action-item task conversion & scope-change flagging", () => {
    it("converts a meeting action item to a Task idempotently without creating duplicates", async () => {
      const dueDate = new Date("2026-12-20T00:00:00Z");

      // First conversion
      mockPrisma.meetingActionItem.findFirst.mockResolvedValueOnce({
        id: "ai-1",
        meetingId: "mtg-1",
        agencyId: "agency-1",
        title: "Prepare staging environment",
        assigneeId: "user-dev",
        dueDate,
        convertedTaskId: null,
        meeting: { id: "mtg-1", projectId: "proj-1", title: "Kickoff Sync" },
      });
      mockPrisma.__tx.meetingActionItem.findFirst.mockResolvedValueOnce({
        id: "ai-1",
        convertedTaskId: null,
      });
      mockPrisma.__tx.task.create.mockResolvedValueOnce({
        id: "task-from-ai-1",
        title: "Prepare staging environment",
        sourceMeetingId: "mtg-1",
      });
      mockPrisma.__tx.meetingActionItem.update.mockResolvedValueOnce({
        id: "ai-1",
        convertedTaskId: "task-from-ai-1",
        reviewedById: "user-pm",
      });

      const first = await convertActionItemToTask({
        agencyId: "agency-1",
        meetingId: "mtg-1",
        actionItemId: "ai-1",
        actorId: "user-pm",
      });
      expect(first.alreadyConverted).toBe(false);
      expect(first.task?.id).toBe("task-from-ai-1");
      expect(mockPrisma.__tx.task.create).toHaveBeenCalledTimes(1);

      // Second conversion returns existing task without calling task.create
      mockPrisma.meetingActionItem.findFirst.mockResolvedValueOnce({
        id: "ai-1",
        meetingId: "mtg-1",
        agencyId: "agency-1",
        title: "Prepare staging environment",
        convertedTaskId: "task-from-ai-1",
        meeting: { id: "mtg-1", projectId: "proj-1", title: "Kickoff Sync" },
      });
      mockPrisma.task.findUnique.mockResolvedValueOnce({
        id: "task-from-ai-1",
        title: "Prepare staging environment",
        sourceMeetingId: "mtg-1",
      });

      const second = await convertActionItemToTask({
        agencyId: "agency-1",
        meetingId: "mtg-1",
        actionItemId: "ai-1",
        actorId: "user-pm",
      });
      expect(second.alreadyConverted).toBe(true);
      expect(second.task?.id).toBe("task-from-ai-1");
      expect(mockPrisma.__tx.task.create).toHaveBeenCalledTimes(1);
    });

    it("flags a meeting scope change into a ClientRequest or ChangeOrder", async () => {
      mockPrisma.meeting.findFirst.mockResolvedValueOnce({
        id: "mtg-1",
        agencyId: "agency-1",
        projectId: "proj-1",
        title: "Sprint Review",
        project: { id: "proj-1", clientId: "client-1", currency: "INR" },
      });
      mockPrisma.clientRequest.create.mockResolvedValueOnce({
        id: "req-from-mtg",
        classification: "ADDITIONAL_WORK",
        status: "OPEN",
        title: "Multi-currency checkout",
      });

      const reqFlag = await flagMeetingScopeChange({
        agencyId: "agency-1",
        meetingId: "mtg-1",
        actorId: "user-pm",
        targetType: "CLIENT_REQUEST",
        title: "Multi-currency checkout",
        description: "Client asked for EUR & GBP checkout",
        estimatedMinor: 180000,
      });
      expect(reqFlag.targetType).toBe("CLIENT_REQUEST");
      expect(reqFlag.clientRequest?.classification).toBe("ADDITIONAL_WORK");

      mockPrisma.meeting.findFirst.mockResolvedValueOnce({
        id: "mtg-1",
        agencyId: "agency-1",
        projectId: "proj-1",
        title: "Sprint Review",
        project: { id: "proj-1", clientId: "client-1", currency: "INR" },
      });
      mockPrisma.changeOrder.create.mockResolvedValueOnce({
        id: "co-from-mtg",
        status: "DRAFT",
        title: "Multi-currency checkout",
        proposedPriceMinor: 180000,
      });

      const coFlag = await flagMeetingScopeChange({
        agencyId: "agency-1",
        meetingId: "mtg-1",
        actorId: "user-pm",
        targetType: "CHANGE_ORDER",
        title: "Multi-currency checkout",
        description: "Client asked for EUR & GBP checkout",
        proposedPriceMinor: 180000,
      });
      expect(coFlag.targetType).toBe("CHANGE_ORDER");
      expect(coFlag.changeOrder?.status).toBe("DRAFT");
      expect(mockRecordBusinessEvent).toHaveBeenCalledWith(
        expect.objectContaining({ eventType: "MEETING_SCOPE_CHANGE_FLAGGED" })
      );
    });
  });
});
