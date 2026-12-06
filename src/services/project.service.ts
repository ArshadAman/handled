import type {
  MilestoneStatus,
  PaymentGatePolicy,
  ProjectClientStatus,
  ProjectInternalStatus,
  TaskPriority,
  TaskStatus,
  WaitingOnClientReason,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/rbac";
import { createDefaultOnboardingInTx } from "@/services/onboarding.service";
import { recordBusinessEvent } from "@/services/timeline.service";

function resolveWaitingSinceUpdate(
  nextReason: WaitingOnClientReason | undefined,
  existingReason: WaitingOnClientReason,
  existingWaitingSince: Date | null
): { waitingOnClientReason?: WaitingOnClientReason; waitingSince?: Date | null } {
  if (nextReason === undefined) return {};
  if (nextReason === "NONE") {
    return { waitingOnClientReason: "NONE", waitingSince: null };
  }
  return {
    waitingOnClientReason: nextReason,
    waitingSince:
      existingReason === "NONE" || !existingWaitingSince
        ? new Date()
        : existingWaitingSince,
  };
}

export async function listProjects(agencyId: string, clientId?: string) {
  return prisma.project.findMany({
    where: {
      agencyId,
      ...(clientId ? { clientId } : {}),
    },
    include: {
      client: { select: { id: true, name: true, companyName: true } },
      _count: {
        select: {
          milestones: true,
          tasks: true,
          deliverables: true,
          clientRequests: true,
        },
      },
    },
    orderBy: { updatedAt: "desc" },
  });
}

export async function getProjectById(agencyId: string, projectId: string) {
  const project = await prisma.project.findFirst({
    where: { id: projectId, agencyId },
    include: {
      client: { select: { id: true, name: true, companyName: true, email: true, phone: true } },
      milestones: { orderBy: { orderIndex: "asc" } },
      tasks: {
        include: { assignee: { select: { id: true, name: true, email: true } } },
        orderBy: { createdAt: "desc" },
      },
      deliverables: {
        include: {
          versions: { orderBy: { versionNumber: "desc" }, take: 1 },
        },
        orderBy: { updatedAt: "desc" },
      },
      clientRequests: { orderBy: { createdAt: "desc" } },
      meetings: { orderBy: { scheduledAt: "desc" } },
    },
  });

  if (!project) {
    throw new ApiError(404, "Project not found", "PROJECT_NOT_FOUND");
  }

  return project;
}

export async function createProject(input: {
  agencyId: string;
  actorId: string;
  clientId: string;
  name: string;
  description?: string | null;
  internalStatus?: ProjectInternalStatus;
  clientVisibleStatus?: ProjectClientStatus;
  clientStatusSummary?: string | null;
  startDate?: Date | null;
  targetDate?: Date | null;
  budgetMinor?: number | null;
  currency?: string;
  waitingOnClientReason?: WaitingOnClientReason;
  paymentGatePolicy?: PaymentGatePolicy;
}) {
  const client = await prisma.client.findFirst({
    where: { id: input.clientId, agencyId: input.agencyId },
  });
  if (!client) {
    throw new ApiError(404, "Client not found in this agency", "CLIENT_NOT_FOUND");
  }

  const waitingReason = input.waitingOnClientReason ?? "NONE";

  const project = await prisma.$transaction(async (tx) => {
    const created = await tx.project.create({
      data: {
        agencyId: input.agencyId,
        clientId: input.clientId,
        name: input.name.trim(),
        description: input.description ?? null,
        internalStatus: input.internalStatus ?? "DISCOVERY",
        clientVisibleStatus: input.clientVisibleStatus ?? "ON_TRACK",
        clientStatusSummary: input.clientStatusSummary ?? null,
        startDate: input.startDate ?? null,
        targetDate: input.targetDate ?? null,
        originalDueDate: input.targetDate ?? null,
        budgetMinor: input.budgetMinor ?? null,
        currency: input.currency ?? "INR",
        waitingOnClientReason: waitingReason,
        waitingSince: waitingReason !== "NONE" ? new Date() : null,
        paymentGatePolicy: input.paymentGatePolicy ?? "NONE",
      },
      include: {
        client: { select: { id: true, name: true, companyName: true } },
      },
    });

    await createDefaultOnboardingInTx(tx, {
      agencyId: input.agencyId,
      projectId: created.id,
    });

    return created;
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: project.id,
    entityType: "Project",
    entityId: project.id,
    eventType: "PROJECT_CREATED",
    actorId: input.actorId,
    metadata: { name: project.name, clientId: project.clientId },
    isClientVisible: true,
  });

  return project;
}

export async function updateProject(
  agencyId: string,
  projectId: string,
  actorId: string,
  data: {
    name?: string;
    description?: string | null;
    internalStatus?: ProjectInternalStatus;
    clientVisibleStatus?: ProjectClientStatus;
    clientStatusSummary?: string | null;
    startDate?: Date | null;
    targetDate?: Date | null;
    budgetMinor?: number | null;
    waitingOnClientReason?: WaitingOnClientReason;
  }
) {
  const existing = await prisma.project.findFirst({
    where: { id: projectId, agencyId },
  });
  if (!existing) {
    throw new ApiError(404, "Project not found", "PROJECT_NOT_FOUND");
  }

  const waitingFields = resolveWaitingSinceUpdate(
    data.waitingOnClientReason,
    existing.waitingOnClientReason,
    existing.waitingSince
  );

  // Preserve originalDueDate once set; only populate if it was previously null
  const originalDueDateUpdate =
    existing.originalDueDate === null && data.targetDate
      ? { originalDueDate: data.targetDate }
      : {};

  const updated = await prisma.project.update({
    where: { id: existing.id },
    data: {
      ...(data.name !== undefined ? { name: data.name.trim() } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.internalStatus !== undefined ? { internalStatus: data.internalStatus } : {}),
      ...(data.clientVisibleStatus !== undefined
        ? { clientVisibleStatus: data.clientVisibleStatus }
        : {}),
      ...(data.clientStatusSummary !== undefined
        ? { clientStatusSummary: data.clientStatusSummary }
        : {}),
      ...(data.startDate !== undefined ? { startDate: data.startDate } : {}),
      ...(data.targetDate !== undefined ? { targetDate: data.targetDate } : {}),
      ...originalDueDateUpdate,
      ...(data.budgetMinor !== undefined ? { budgetMinor: data.budgetMinor } : {}),
      ...waitingFields,
    },
  });

  const clientStatusChanged =
    data.clientVisibleStatus !== undefined &&
    data.clientVisibleStatus !== existing.clientVisibleStatus;

  await recordBusinessEvent({
    agencyId,
    projectId: updated.id,
    entityType: "Project",
    entityId: updated.id,
    eventType: clientStatusChanged ? "PROJECT_CLIENT_STATUS_UPDATED" : "PROJECT_UPDATED",
    actorId,
    metadata: {
      internalStatus: updated.internalStatus,
      clientVisibleStatus: updated.clientVisibleStatus,
      waitingOnClientReason: updated.waitingOnClientReason,
    },
    isClientVisible: clientStatusChanged,
  });

  return updated;
}

export async function createMilestone(input: {
  agencyId: string;
  projectId: string;
  actorId: string;
  title: string;
  description?: string | null;
  status?: MilestoneStatus;
  dueDate?: Date | null;
  orderIndex?: number;
  waitingOnClientReason?: WaitingOnClientReason;
}) {
  const project = await prisma.project.findFirst({
    where: { id: input.projectId, agencyId: input.agencyId },
  });
  if (!project) {
    throw new ApiError(404, "Project not found", "PROJECT_NOT_FOUND");
  }

  const waitingReason = input.waitingOnClientReason ?? "NONE";

  const milestone = await prisma.milestone.create({
    data: {
      agencyId: input.agencyId,
      projectId: input.projectId,
      title: input.title.trim(),
      description: input.description ?? null,
      status: input.status ?? "PLANNED",
      dueDate: input.dueDate ?? null,
      originalDueDate: input.dueDate ?? null,
      waitingOnClientReason: waitingReason,
      waitingSince: waitingReason !== "NONE" ? new Date() : null,
      orderIndex: input.orderIndex ?? 0,
    },
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: input.projectId,
    entityType: "Milestone",
    entityId: milestone.id,
    eventType: "MILESTONE_CREATED",
    actorId: input.actorId,
    metadata: { title: milestone.title },
    isClientVisible: true,
  });

  return milestone;
}

export async function updateMilestone(
  agencyId: string,
  milestoneId: string,
  actorId: string,
  data: {
    title?: string;
    description?: string | null;
    status?: MilestoneStatus;
    dueDate?: Date | null;
    orderIndex?: number;
    waitingOnClientReason?: WaitingOnClientReason;
  }
) {
  const existing = await prisma.milestone.findFirst({
    where: { id: milestoneId, agencyId },
  });
  if (!existing) {
    throw new ApiError(404, "Milestone not found", "MILESTONE_NOT_FOUND");
  }

  const waitingFields = resolveWaitingSinceUpdate(
    data.waitingOnClientReason,
    existing.waitingOnClientReason,
    existing.waitingSince
  );

  const originalDueDateUpdate =
    existing.originalDueDate === null && data.dueDate
      ? { originalDueDate: data.dueDate }
      : {};

  const updated = await prisma.milestone.update({
    where: { id: existing.id },
    data: {
      ...(data.title !== undefined ? { title: data.title.trim() } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
      ...(data.dueDate !== undefined ? { dueDate: data.dueDate } : {}),
      ...originalDueDateUpdate,
      ...(data.orderIndex !== undefined ? { orderIndex: data.orderIndex } : {}),
      ...waitingFields,
    },
  });

  await recordBusinessEvent({
    agencyId,
    projectId: updated.projectId,
    entityType: "Milestone",
    entityId: updated.id,
    eventType: data.status === "COMPLETED" ? "MILESTONE_COMPLETED" : "MILESTONE_UPDATED",
    actorId,
    metadata: {
      title: updated.title,
      status: updated.status,
      waitingOnClientReason: updated.waitingOnClientReason,
    },
    isClientVisible: true,
  });

  return updated;
}

export async function listTasks(params: {
  agencyId: string;
  projectId?: string;
  assigneeId?: string;
}) {
  return prisma.task.findMany({
    where: {
      agencyId: params.agencyId,
      ...(params.projectId ? { projectId: params.projectId } : {}),
      ...(params.assigneeId ? { assigneeId: params.assigneeId } : {}),
    },
    include: {
      project: { select: { id: true, name: true } },
      milestone: { select: { id: true, title: true } },
      assignee: { select: { id: true, name: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function createTask(input: {
  agencyId: string;
  projectId: string;
  actorId: string;
  milestoneId?: string | null;
  title: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  assigneeId?: string | null;
  dueDate?: Date | null;
  isClientVisible?: boolean;
  waitingOnClientReason?: WaitingOnClientReason;
}) {
  const project = await prisma.project.findFirst({
    where: { id: input.projectId, agencyId: input.agencyId },
  });
  if (!project) {
    throw new ApiError(404, "Project not found", "PROJECT_NOT_FOUND");
  }

  const waitingReason = input.waitingOnClientReason ?? "NONE";

  const task = await prisma.task.create({
    data: {
      agencyId: input.agencyId,
      projectId: input.projectId,
      milestoneId: input.milestoneId ?? null,
      title: input.title.trim(),
      description: input.description ?? null,
      status: input.status ?? "TODO",
      priority: input.priority ?? "MEDIUM",
      assigneeId: input.assigneeId ?? null,
      dueDate: input.dueDate ?? null,
      originalDueDate: input.dueDate ?? null,
      waitingOnClientReason: waitingReason,
      waitingSince: waitingReason !== "NONE" ? new Date() : null,
      isClientVisible: input.isClientVisible ?? false,
    },
    include: {
      assignee: { select: { id: true, name: true, email: true } },
    },
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: input.projectId,
    entityType: "Task",
    entityId: task.id,
    eventType: "TASK_CREATED",
    actorId: input.actorId,
    metadata: { title: task.title, priority: task.priority },
    isClientVisible: task.isClientVisible,
  });

  return task;
}

export async function updateTask(
  agencyId: string,
  taskId: string,
  actorId: string,
  data: {
    title?: string;
    description?: string | null;
    status?: TaskStatus;
    priority?: TaskPriority;
    assigneeId?: string | null;
    milestoneId?: string | null;
    dueDate?: Date | null;
    isClientVisible?: boolean;
    waitingOnClientReason?: WaitingOnClientReason;
  }
) {
  const existing = await prisma.task.findFirst({
    where: { id: taskId, agencyId },
  });
  if (!existing) {
    throw new ApiError(404, "Task not found", "TASK_NOT_FOUND");
  }

  const waitingFields = resolveWaitingSinceUpdate(
    data.waitingOnClientReason,
    existing.waitingOnClientReason,
    existing.waitingSince
  );

  const originalDueDateUpdate =
    existing.originalDueDate === null && data.dueDate
      ? { originalDueDate: data.dueDate }
      : {};

  const updated = await prisma.task.update({
    where: { id: existing.id },
    data: {
      ...(data.title !== undefined ? { title: data.title.trim() } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
      ...(data.priority !== undefined ? { priority: data.priority } : {}),
      ...(data.assigneeId !== undefined ? { assigneeId: data.assigneeId } : {}),
      ...(data.milestoneId !== undefined ? { milestoneId: data.milestoneId } : {}),
      ...(data.dueDate !== undefined ? { dueDate: data.dueDate } : {}),
      ...originalDueDateUpdate,
      ...(data.isClientVisible !== undefined ? { isClientVisible: data.isClientVisible } : {}),
      ...waitingFields,
    },
    include: {
      assignee: { select: { id: true, name: true, email: true } },
    },
  });

  await recordBusinessEvent({
    agencyId,
    projectId: updated.projectId,
    entityType: "Task",
    entityId: updated.id,
    eventType: data.status === "DONE" ? "TASK_COMPLETED" : "TASK_UPDATED",
    actorId,
    metadata: {
      status: updated.status,
      title: updated.title,
      waitingOnClientReason: updated.waitingOnClientReason,
    },
    isClientVisible: updated.isClientVisible,
  });

  return updated;
}
