import { prisma } from "@/lib/prisma";

export type ExceptionCategory =
  | "CLIENT_BLOCKER"
  | "INTERNAL_BLOCKER"
  | "REVENUE_EXCEPTION";

export type ExceptionSeverity = "HIGH" | "MEDIUM" | "LOW";

export interface OwnerExceptionItem {
  id: string;
  category: ExceptionCategory;
  severity: ExceptionSeverity;
  entityType: string;
  entityId: string;
  title: string;
  reason: string;
  status: string;
  clientId: string | null;
  clientName: string | null;
  projectId: string | null;
  projectName: string | null;
  assigneeId: string | null;
  assigneeName: string | null;
  dueAt: string | null;
  waitingSince: string | null;
  sourceUrl: string;
}

export async function listOwnerExceptions(params: {
  agencyId: string;
  clientId?: string;
  projectId?: string;
  category?: ExceptionCategory;
  status?: string;
  assigneeId?: string;
}) {
  const now = new Date();
  const { agencyId, clientId, projectId, category, status, assigneeId } = params;

  const [
    waitingProjects,
    blockedProjects,
    paymentHoldProjects,
    waitingMilestones,
    overdueMilestones,
    waitingTasks,
    overdueTasks,
    waitingDeliverables,
    overdueClientInputs,
    pendingChangeOrders,
    openRequests,
    unreviewedVoiceRecaps,
    overdueInvoices,
    approvedUnbilledChangeOrders,
  ] = await Promise.all([
    // Client-side blockers: projects waiting on client
    prisma.project.findMany({
      where: {
        agencyId,
        waitingOnClientReason: { not: "NONE" },
        ...(clientId ? { clientId } : {}),
        ...(projectId ? { id: projectId } : {}),
      },
      include: { client: { select: { id: true, name: true, companyName: true } } },
    }),
    // Internal blockers: blocked/on-hold projects
    prisma.project.findMany({
      where: {
        agencyId,
        internalStatus: { in: ["BLOCKED", "ON_HOLD"] },
        ...(clientId ? { clientId } : {}),
        ...(projectId ? { id: projectId } : {}),
      },
      include: { client: { select: { id: true, name: true, companyName: true } } },
    }),
    // Revenue exceptions: projects on payment hold
    prisma.project.findMany({
      where: {
        agencyId,
        deliveryHoldStatus: { in: ["PAYMENT_HOLD_REVIEW", "PAUSED_FOR_PAYMENT"] },
        ...(clientId ? { clientId } : {}),
        ...(projectId ? { id: projectId } : {}),
      },
      include: { client: { select: { id: true, name: true, companyName: true } } },
    }),
    // Client-side blockers: milestones waiting on client
    prisma.milestone.findMany({
      where: {
        agencyId,
        waitingOnClientReason: { not: "NONE" },
        status: { not: "COMPLETED" },
        ...(projectId ? { projectId } : {}),
        ...(clientId ? { project: { clientId } } : {}),
      },
      include: {
        project: {
          select: {
            id: true,
            name: true,
            clientId: true,
            client: { select: { id: true, name: true, companyName: true } },
          },
        },
      },
    }),
    // Internal blockers: overdue milestones
    prisma.milestone.findMany({
      where: {
        agencyId,
        status: { not: "COMPLETED" },
        dueDate: { lt: now },
        ...(projectId ? { projectId } : {}),
        ...(clientId ? { project: { clientId } } : {}),
      },
      include: {
        project: {
          select: {
            id: true,
            name: true,
            clientId: true,
            client: { select: { id: true, name: true, companyName: true } },
          },
        },
      },
    }),
    // Client-side blockers: tasks waiting on client
    prisma.task.findMany({
      where: {
        agencyId,
        waitingOnClientReason: { not: "NONE" },
        status: { not: "DONE" },
        ...(projectId ? { projectId } : {}),
        ...(clientId ? { project: { clientId } } : {}),
        ...(assigneeId ? { assigneeId } : {}),
      },
      include: {
        assignee: { select: { id: true, name: true, email: true } },
        project: {
          select: {
            id: true,
            name: true,
            clientId: true,
            client: { select: { id: true, name: true, companyName: true } },
          },
        },
      },
    }),
    // Internal blockers: overdue tasks
    prisma.task.findMany({
      where: {
        agencyId,
        status: { not: "DONE" },
        dueDate: { lt: now },
        ...(projectId ? { projectId } : {}),
        ...(clientId ? { project: { clientId } } : {}),
        ...(assigneeId ? { assigneeId } : {}),
      },
      include: {
        assignee: { select: { id: true, name: true, email: true } },
        project: {
          select: {
            id: true,
            name: true,
            clientId: true,
            client: { select: { id: true, name: true, companyName: true } },
          },
        },
      },
    }),
    // Client-side blockers: deliverables waiting on client or overdue approval
    prisma.deliverable.findMany({
      where: {
        agencyId,
        OR: [
          { waitingOnClientReason: { not: "NONE" } },
          { status: "IN_REVIEW", approvalDueAt: { lt: now } },
        ],
        ...(projectId ? { projectId } : {}),
        ...(clientId ? { project: { clientId } } : {}),
      },
      include: {
        project: {
          select: {
            id: true,
            name: true,
            clientId: true,
            client: { select: { id: true, name: true, companyName: true } },
          },
        },
      },
    }),
    // Client-side blockers: overdue client input requests
    prisma.clientInputRequest.findMany({
      where: {
        agencyId,
        OR: [
          { status: "OVERDUE" },
          { status: "PENDING", dueAt: { lt: now } },
        ],
        ...(clientId ? { clientId } : {}),
        ...(projectId ? { projectId } : {}),
      },
      include: {
        client: { select: { id: true, name: true, companyName: true } },
        project: { select: { id: true, name: true } },
        requestedBy: { select: { id: true, name: true } },
      },
    }),
    // Client-side blockers: change orders awaiting client approval
    prisma.changeOrder.findMany({
      where: {
        agencyId,
        status: "PENDING_CLIENT_APPROVAL",
        ...(clientId ? { clientId } : {}),
        ...(projectId ? { projectId } : {}),
      },
      include: {
        client: { select: { id: true, name: true, companyName: true } },
        project: { select: { id: true, name: true } },
        preparedBy: { select: { id: true, name: true } },
      },
    }),
    // Internal & revenue blockers: open/under-review client requests
    prisma.clientRequest.findMany({
      where: {
        agencyId,
        status: { in: ["OPEN", "UNDER_REVIEW"] },
        ...(clientId ? { clientId } : {}),
        ...(projectId ? { projectId } : {}),
      },
      include: {
        client: { select: { id: true, name: true, companyName: true } },
        project: { select: { id: true, name: true } },
      },
    }),
    // Internal blockers: unreviewed voice recaps
    prisma.communicationLog.findMany({
      where: {
        agencyId,
        isReviewed: false,
        ...(clientId ? { clientId } : {}),
        ...(projectId ? { projectId } : {}),
        ...(assigneeId ? { loggedById: assigneeId } : {}),
      },
      include: {
        client: { select: { id: true, name: true, companyName: true } },
        project: { select: { id: true, name: true } },
        loggedBy: { select: { id: true, name: true } },
      },
    }),
    // Revenue exceptions: overdue or unpaid past-due invoices
    prisma.invoice.findMany({
      where: {
        agencyId,
        OR: [
          { status: "OVERDUE" },
          { status: "SENT", dueDate: { lt: now } },
        ],
        ...(clientId ? { clientId } : {}),
        ...(projectId ? { projectId } : {}),
      },
      include: {
        client: { select: { id: true, name: true, companyName: true } },
        project: { select: { id: true, name: true } },
        payments: { select: { amountMinor: true } },
      },
    }),
    // Revenue exceptions: approved change orders ready to bill
    prisma.changeOrder.findMany({
      where: {
        agencyId,
        status: "APPROVED",
        ...(clientId ? { clientId } : {}),
        ...(projectId ? { projectId } : {}),
      },
      include: {
        client: { select: { id: true, name: true, companyName: true } },
        project: { select: { id: true, name: true } },
        preparedBy: { select: { id: true, name: true } },
      },
    }),
  ]);

  const exceptions: OwnerExceptionItem[] = [];

  for (const p of waitingProjects) {
    exceptions.push({
      id: `project-waiting-${p.id}`,
      category: "CLIENT_BLOCKER",
      severity: "HIGH",
      entityType: "Project",
      entityId: p.id,
      title: `Project waiting on client: ${p.name}`,
      reason: p.waitingOnClientReason,
      status: p.clientVisibleStatus,
      clientId: p.clientId,
      clientName: p.client.companyName || p.client.name,
      projectId: p.id,
      projectName: p.name,
      assigneeId: null,
      assigneeName: null,
      dueAt: p.targetDate ? p.targetDate.toISOString() : null,
      waitingSince: p.waitingSince ? p.waitingSince.toISOString() : null,
      sourceUrl: `/projects/${p.id}`,
    });
  }

  for (const m of waitingMilestones) {
    exceptions.push({
      id: `milestone-waiting-${m.id}`,
      category: "CLIENT_BLOCKER",
      severity: "MEDIUM",
      entityType: "Milestone",
      entityId: m.id,
      title: `Milestone waiting on client: ${m.title}`,
      reason: m.waitingOnClientReason,
      status: m.status,
      clientId: m.project.clientId,
      clientName: m.project.client.companyName || m.project.client.name,
      projectId: m.projectId,
      projectName: m.project.name,
      assigneeId: null,
      assigneeName: null,
      dueAt: m.dueDate ? m.dueDate.toISOString() : null,
      waitingSince: m.waitingSince ? m.waitingSince.toISOString() : null,
      sourceUrl: `/projects/${m.projectId}`,
    });
  }

  for (const t of waitingTasks) {
    exceptions.push({
      id: `task-waiting-${t.id}`,
      category: "CLIENT_BLOCKER",
      severity: "MEDIUM",
      entityType: "Task",
      entityId: t.id,
      title: `Task waiting on client: ${t.title}`,
      reason: t.waitingOnClientReason,
      status: t.status,
      clientId: t.project.clientId,
      clientName: t.project.client.companyName || t.project.client.name,
      projectId: t.projectId,
      projectName: t.project.name,
      assigneeId: t.assigneeId,
      assigneeName: t.assignee?.name ?? t.assignee?.email ?? null,
      dueAt: t.dueDate ? t.dueDate.toISOString() : null,
      waitingSince: t.waitingSince ? t.waitingSince.toISOString() : null,
      sourceUrl: `/projects/${t.projectId}`,
    });
  }

  for (const d of waitingDeliverables) {
    exceptions.push({
      id: `deliverable-waiting-${d.id}`,
      category: "CLIENT_BLOCKER",
      severity: "HIGH",
      entityType: "Deliverable",
      entityId: d.id,
      title: `Deliverable awaiting client review: ${d.title}`,
      reason:
        d.waitingOnClientReason !== "NONE"
          ? d.waitingOnClientReason
          : "APPROVAL_SLA_OVERDUE",
      status: d.status,
      clientId: d.project.clientId,
      clientName: d.project.client.companyName || d.project.client.name,
      projectId: d.projectId,
      projectName: d.project.name,
      assigneeId: null,
      assigneeName: null,
      dueAt: d.approvalDueAt ? d.approvalDueAt.toISOString() : null,
      waitingSince: d.waitingSince ? d.waitingSince.toISOString() : null,
      sourceUrl: `/projects/${d.projectId}`,
    });
  }

  for (const req of overdueClientInputs) {
    exceptions.push({
      id: `client-input-${req.id}`,
      category: "CLIENT_BLOCKER",
      severity: "HIGH",
      entityType: "ClientInputRequest",
      entityId: req.id,
      title: `Overdue client input: ${req.title}`,
      reason: "OVERDUE_CLIENT_INPUT",
      status: req.status,
      clientId: req.clientId,
      clientName: req.client.companyName || req.client.name,
      projectId: req.projectId,
      projectName: req.project?.name ?? null,
      assigneeId: req.requestedById,
      assigneeName: req.requestedBy.name,
      dueAt: req.dueAt ? req.dueAt.toISOString() : null,
      waitingSince: req.createdAt.toISOString(),
      sourceUrl: req.projectId
        ? `/projects/${req.projectId}`
        : `/clients/${req.clientId}`,
    });
  }

  for (const co of pendingChangeOrders) {
    exceptions.push({
      id: `change-order-pending-${co.id}`,
      category: "CLIENT_BLOCKER",
      severity: "MEDIUM",
      entityType: "ChangeOrder",
      entityId: co.id,
      title: `Change order awaiting client approval: ${co.title}`,
      reason: "PENDING_CLIENT_APPROVAL",
      status: co.status,
      clientId: co.clientId,
      clientName: co.client.companyName || co.client.name,
      projectId: co.projectId,
      projectName: co.project.name,
      assigneeId: co.preparedById,
      assigneeName: co.preparedBy.name,
      dueAt: null,
      waitingSince: co.submittedAt ? co.submittedAt.toISOString() : null,
      sourceUrl: `/projects/${co.projectId}`,
    });
  }

  for (const p of blockedProjects) {
    exceptions.push({
      id: `project-blocked-${p.id}`,
      category: "INTERNAL_BLOCKER",
      severity: "HIGH",
      entityType: "Project",
      entityId: p.id,
      title: `Project ${p.internalStatus.toLowerCase()}: ${p.name}`,
      reason: p.internalStatus,
      status: p.internalStatus,
      clientId: p.clientId,
      clientName: p.client.companyName || p.client.name,
      projectId: p.id,
      projectName: p.name,
      assigneeId: null,
      assigneeName: null,
      dueAt: p.targetDate ? p.targetDate.toISOString() : null,
      waitingSince: null,
      sourceUrl: `/projects/${p.id}`,
    });
  }

  for (const m of overdueMilestones) {
    exceptions.push({
      id: `milestone-overdue-${m.id}`,
      category: "INTERNAL_BLOCKER",
      severity: "HIGH",
      entityType: "Milestone",
      entityId: m.id,
      title: `Overdue milestone: ${m.title}`,
      reason: "MILESTONE_OVERDUE",
      status: m.status,
      clientId: m.project.clientId,
      clientName: m.project.client.companyName || m.project.client.name,
      projectId: m.projectId,
      projectName: m.project.name,
      assigneeId: null,
      assigneeName: null,
      dueAt: m.dueDate ? m.dueDate.toISOString() : null,
      waitingSince: null,
      sourceUrl: `/projects/${m.projectId}`,
    });
  }

  for (const t of overdueTasks) {
    exceptions.push({
      id: `task-overdue-${t.id}`,
      category: "INTERNAL_BLOCKER",
      severity: t.priority === "URGENT" || t.priority === "HIGH" ? "HIGH" : "MEDIUM",
      entityType: "Task",
      entityId: t.id,
      title: `Overdue task: ${t.title}`,
      reason: "TASK_OVERDUE",
      status: t.status,
      clientId: t.project.clientId,
      clientName: t.project.client.companyName || t.project.client.name,
      projectId: t.projectId,
      projectName: t.project.name,
      assigneeId: t.assigneeId,
      assigneeName: t.assignee?.name ?? t.assignee?.email ?? null,
      dueAt: t.dueDate ? t.dueDate.toISOString() : null,
      waitingSince: null,
      sourceUrl: `/projects/${t.projectId}`,
    });
  }

  for (const log of unreviewedVoiceRecaps) {
    exceptions.push({
      id: `comm-unreviewed-${log.id}`,
      category: "INTERNAL_BLOCKER",
      severity: "LOW",
      entityType: "CommunicationLog",
      entityId: log.id,
      title: "Unreviewed voice recap draft",
      reason: "VOICE_RECAP_DRAFT_UNREVIEWED",
      status: "DRAFT",
      clientId: log.clientId,
      clientName: log.client ? log.client.companyName || log.client.name : null,
      projectId: log.projectId,
      projectName: log.project.name,
      assigneeId: log.loggedById,
      assigneeName: log.loggedBy.name,
      dueAt: null,
      waitingSince: log.createdAt.toISOString(),
      sourceUrl: `/projects/${log.projectId}`,
    });
  }

  for (const req of openRequests) {
    const isRevenue =
      req.classification === "PRICING_REQUIRED" ||
      req.classification === "ADDITIONAL_WORK";
    exceptions.push({
      id: `request-${req.id}`,
      category: isRevenue ? "REVENUE_EXCEPTION" : "INTERNAL_BLOCKER",
      severity: isRevenue ? "HIGH" : "MEDIUM",
      entityType: "ClientRequest",
      entityId: req.id,
      title: `Client request (${req.classification}): ${req.title}`,
      reason: req.classification,
      status: req.status,
      clientId: req.clientId,
      clientName: req.client.companyName || req.client.name,
      projectId: req.projectId,
      projectName: req.project.name,
      assigneeId: null,
      assigneeName: null,
      dueAt: null,
      waitingSince: req.createdAt.toISOString(),
      sourceUrl: `/projects/${req.projectId}`,
    });
  }

  for (const inv of overdueInvoices) {
    const paidMinor = inv.payments.reduce((s, p) => s + p.amountMinor, 0);
    const outstandingMinor = Math.max(0, inv.totalMinor - paidMinor);
    if (outstandingMinor <= 0) continue;

    exceptions.push({
      id: `invoice-overdue-${inv.id}`,
      category: "REVENUE_EXCEPTION",
      severity: "HIGH",
      entityType: "Invoice",
      entityId: inv.id,
      title: `Overdue invoice ${inv.invoiceNumber} (${outstandingMinor} ${inv.currency} outstanding)`,
      reason: "INVOICE_OVERDUE",
      status: inv.status,
      clientId: inv.clientId,
      clientName: inv.client.companyName || inv.client.name,
      projectId: inv.projectId,
      projectName: inv.project.name,
      assigneeId: null,
      assigneeName: null,
      dueAt: inv.dueDate.toISOString(),
      waitingSince: inv.dueDate.toISOString(),
      sourceUrl: `/invoices/${inv.id}`,
    });
  }

  for (const p of paymentHoldProjects) {
    exceptions.push({
      id: `project-payment-hold-${p.id}`,
      category: "REVENUE_EXCEPTION",
      severity: "HIGH",
      entityType: "Project",
      entityId: p.id,
      title: `Delivery hold (${p.deliveryHoldStatus}): ${p.name}`,
      reason: p.deliveryHoldReason || p.deliveryHoldStatus,
      status: p.deliveryHoldStatus,
      clientId: p.clientId,
      clientName: p.client.companyName || p.client.name,
      projectId: p.id,
      projectName: p.name,
      assigneeId: null,
      assigneeName: null,
      dueAt: p.targetDate ? p.targetDate.toISOString() : null,
      waitingSince: p.deliveryHoldDecidedAt
        ? p.deliveryHoldDecidedAt.toISOString()
        : null,
      sourceUrl: `/projects/${p.id}`,
    });
  }

  for (const co of approvedUnbilledChangeOrders) {
    exceptions.push({
      id: `change-order-approved-${co.id}`,
      category: "REVENUE_EXCEPTION",
      severity: "MEDIUM",
      entityType: "ChangeOrder",
      entityId: co.id,
      title: `Approved change order ready for billing: ${co.title}`,
      reason: "APPROVED_CHANGE_ORDER",
      status: co.status,
      clientId: co.clientId,
      clientName: co.client.companyName || co.client.name,
      projectId: co.projectId,
      projectName: co.project.name,
      assigneeId: co.preparedById,
      assigneeName: co.preparedBy.name,
      dueAt: null,
      waitingSince: co.decidedAt ? co.decidedAt.toISOString() : null,
      sourceUrl: `/projects/${co.projectId}`,
    });
  }

  const filtered = exceptions.filter((item) => {
    if (category && item.category !== category) return false;
    if (status && item.status !== status) return false;
    if (assigneeId && item.assigneeId !== assigneeId) return false;
    return true;
  });

  const summary = {
    total: filtered.length,
    clientBlockers: filtered.filter((e) => e.category === "CLIENT_BLOCKER").length,
    internalBlockers: filtered.filter((e) => e.category === "INTERNAL_BLOCKER").length,
    revenueExceptions: filtered.filter((e) => e.category === "REVENUE_EXCEPTION").length,
  };

  return { exceptions: filtered, summary };
}
