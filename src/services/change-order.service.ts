import type { ChangeOrderStatus, TaskPriority } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/rbac";
import { notifyUser } from "@/services/notification.service";
import { recordBusinessEvent } from "@/services/timeline.service";

const CHANGE_ORDER_INCLUDE = {
  project: {
    select: {
      id: true,
      name: true,
      clientId: true,
      onboarding: {
        select: {
          authorizedApproverId: true,
        },
      },
    },
  },
  client: { select: { id: true, name: true, companyName: true } },
  clientRequest: { select: { id: true, title: true, status: true, classification: true } },
  preparedBy: { select: { id: true, name: true, email: true } },
  decidedByContact: { select: { id: true, name: true, email: true, roleTitle: true } },
  tasks: {
    select: {
      id: true,
      title: true,
      status: true,
      priority: true,
      dueDate: true,
      assigneeId: true,
    },
    orderBy: { createdAt: "asc" as const },
  },
};

export async function listChangeOrders(params: {
  agencyId: string;
  projectId?: string;
  clientId?: string;
  status?: ChangeOrderStatus;
  clientVisibleOnly?: boolean;
}) {
  return prisma.changeOrder.findMany({
    where: {
      agencyId: params.agencyId,
      ...(params.projectId ? { projectId: params.projectId } : {}),
      ...(params.clientId ? { clientId: params.clientId } : {}),
      ...(params.status ? { status: params.status } : {}),
      ...(params.clientVisibleOnly ? { status: { not: "DRAFT" } } : {}),
    },
    include: CHANGE_ORDER_INCLUDE,
    orderBy: { updatedAt: "desc" },
  });
}

export async function getChangeOrderById(
  agencyId: string,
  changeOrderId: string,
  options?: { clientId?: string; clientVisibleOnly?: boolean }
) {
  const changeOrder = await prisma.changeOrder.findFirst({
    where: {
      id: changeOrderId,
      agencyId,
      ...(options?.clientId ? { clientId: options.clientId } : {}),
      ...(options?.clientVisibleOnly ? { status: { not: "DRAFT" } } : {}),
    },
    include: CHANGE_ORDER_INCLUDE,
  });

  if (!changeOrder) {
    throw new ApiError(404, "Change order not found", "CHANGE_ORDER_NOT_FOUND");
  }

  return changeOrder;
}

export async function createChangeOrder(input: {
  agencyId: string;
  projectId: string;
  actorId: string;
  clientRequestId?: string | null;
  title: string;
  description: string;
  reason: string;
  additionalDeliverables: string;
  proposedPriceMinor: number;
  currency?: string;
  deliveryImpact: string;
  additionalDurationDays?: number | null;
  revisionAllowance?: number | null;
}) {
  const project = await prisma.project.findFirst({
    where: { id: input.projectId, agencyId: input.agencyId },
  });
  if (!project) {
    throw new ApiError(404, "Project not found", "PROJECT_NOT_FOUND");
  }

  if (input.clientRequestId) {
    const req = await prisma.clientRequest.findFirst({
      where: {
        id: input.clientRequestId,
        agencyId: input.agencyId,
        projectId: project.id,
      },
    });
    if (!req) {
      throw new ApiError(
        404,
        "Client request not found for this project",
        "REQUEST_NOT_FOUND"
      );
    }
  }

  const changeOrder = await prisma.changeOrder.create({
    data: {
      agencyId: input.agencyId,
      clientId: project.clientId,
      projectId: project.id,
      clientRequestId: input.clientRequestId ?? null,
      title: input.title.trim(),
      description: input.description.trim(),
      reason: input.reason.trim(),
      additionalDeliverables: input.additionalDeliverables.trim(),
      proposedPriceMinor: input.proposedPriceMinor,
      currency: input.currency ?? project.currency,
      deliveryImpact: input.deliveryImpact.trim(),
      additionalDurationDays: input.additionalDurationDays ?? null,
      revisionAllowance: input.revisionAllowance ?? null,
      preparedById: input.actorId,
      status: "DRAFT",
    },
    include: CHANGE_ORDER_INCLUDE,
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: project.id,
    entityType: "ChangeOrder",
    entityId: changeOrder.id,
    eventType: "CHANGE_ORDER_CREATED",
    actorId: input.actorId,
    metadata: {
      title: changeOrder.title,
      proposedPriceMinor: changeOrder.proposedPriceMinor,
      currency: changeOrder.currency,
      clientRequestId: changeOrder.clientRequestId,
    },
    isClientVisible: false,
  });

  return changeOrder;
}

export async function updateChangeOrder(input: {
  agencyId: string;
  changeOrderId: string;
  actorId: string;
  title?: string;
  description?: string;
  reason?: string;
  additionalDeliverables?: string;
  proposedPriceMinor?: number;
  currency?: string;
  deliveryImpact?: string;
  additionalDurationDays?: number | null;
  revisionAllowance?: number | null;
}) {
  const existing = await prisma.changeOrder.findFirst({
    where: { id: input.changeOrderId, agencyId: input.agencyId },
  });
  if (!existing) {
    throw new ApiError(404, "Change order not found", "CHANGE_ORDER_NOT_FOUND");
  }
  if (existing.status !== "DRAFT") {
    throw new ApiError(
      400,
      "Only draft change orders can be edited",
      "CHANGE_ORDER_NOT_EDITABLE"
    );
  }

  const updated = await prisma.changeOrder.update({
    where: { id: existing.id },
    data: {
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.description !== undefined ? { description: input.description.trim() } : {}),
      ...(input.reason !== undefined ? { reason: input.reason.trim() } : {}),
      ...(input.additionalDeliverables !== undefined
        ? { additionalDeliverables: input.additionalDeliverables.trim() }
        : {}),
      ...(input.proposedPriceMinor !== undefined
        ? { proposedPriceMinor: input.proposedPriceMinor }
        : {}),
      ...(input.currency !== undefined ? { currency: input.currency } : {}),
      ...(input.deliveryImpact !== undefined
        ? { deliveryImpact: input.deliveryImpact.trim() }
        : {}),
      ...(input.additionalDurationDays !== undefined
        ? { additionalDurationDays: input.additionalDurationDays }
        : {}),
      ...(input.revisionAllowance !== undefined
        ? { revisionAllowance: input.revisionAllowance }
        : {}),
    },
    include: CHANGE_ORDER_INCLUDE,
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: updated.projectId,
    entityType: "ChangeOrder",
    entityId: updated.id,
    eventType: "CHANGE_ORDER_UPDATED",
    actorId: input.actorId,
    metadata: { title: updated.title, proposedPriceMinor: updated.proposedPriceMinor },
    isClientVisible: false,
  });

  return updated;
}

export async function submitChangeOrder(input: {
  agencyId: string;
  changeOrderId: string;
  actorId: string;
}) {
  const existing = await prisma.changeOrder.findFirst({
    where: { id: input.changeOrderId, agencyId: input.agencyId },
    include: {
      project: {
        select: {
          id: true,
          name: true,
          onboarding: { select: { authorizedApproverId: true } },
        },
      },
    },
  });
  if (!existing) {
    throw new ApiError(404, "Change order not found", "CHANGE_ORDER_NOT_FOUND");
  }
  if (existing.status !== "DRAFT") {
    throw new ApiError(
      400,
      "Only draft change orders can be submitted for client approval",
      "INVALID_CHANGE_ORDER_STATE"
    );
  }

  const updated = await prisma.changeOrder.update({
    where: { id: existing.id },
    data: {
      status: "PENDING_CLIENT_APPROVAL",
      submittedAt: new Date(),
    },
    include: CHANGE_ORDER_INCLUDE,
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: existing.projectId,
    entityType: "ChangeOrder",
    entityId: existing.id,
    eventType: "CHANGE_ORDER_SUBMITTED",
    actorId: input.actorId,
    metadata: {
      title: updated.title,
      proposedPriceMinor: updated.proposedPriceMinor,
      currency: updated.currency,
    },
    isClientVisible: true,
  });

  // Notify designated approver or portal-enabled contacts
  const approverId = existing.project.onboarding?.authorizedApproverId;
  const contacts = await prisma.clientContact.findMany({
    where: {
      agencyId: input.agencyId,
      clientId: existing.clientId,
      userId: { not: null },
      ...(approverId ? { id: approverId } : {}),
    },
  });

  for (const contact of contacts) {
    if (!contact.userId) continue;
    await notifyUser({
      agencyId: input.agencyId,
      userId: contact.userId,
      title: `Change order awaiting approval: ${updated.title}`,
      body: `A scope change order for ${existing.project.name} has been submitted for your review.`,
      linkUrl: "/portal/change-orders",
      sendEmail: true,
      emailTo: contact.email,
    });
  }

  return updated;
}

export async function withdrawChangeOrder(input: {
  agencyId: string;
  changeOrderId: string;
  actorId: string;
  reason?: string | null;
}) {
  const existing = await prisma.changeOrder.findFirst({
    where: { id: input.changeOrderId, agencyId: input.agencyId },
  });
  if (!existing) {
    throw new ApiError(404, "Change order not found", "CHANGE_ORDER_NOT_FOUND");
  }
  if (existing.status !== "DRAFT" && existing.status !== "PENDING_CLIENT_APPROVAL") {
    throw new ApiError(
      400,
      `Cannot withdraw a change order in ${existing.status} status`,
      "INVALID_CHANGE_ORDER_STATE"
    );
  }

  const wasClientVisible = existing.status === "PENDING_CLIENT_APPROVAL";

  const updated = await prisma.changeOrder.update({
    where: { id: existing.id },
    data: { status: "WITHDRAWN" },
    include: CHANGE_ORDER_INCLUDE,
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: existing.projectId,
    entityType: "ChangeOrder",
    entityId: existing.id,
    eventType: "CHANGE_ORDER_WITHDRAWN",
    actorId: input.actorId,
    metadata: {
      title: updated.title,
      reason: input.reason ?? null,
    },
    isClientVisible: wasClientVisible,
  });

  return updated;
}

export async function decideChangeOrder(input: {
  agencyId: string;
  clientId: string;
  changeOrderId: string;
  contactId: string;
  actorUserId: string;
  decision: "APPROVED" | "REJECTED";
  clientFeedback?: string | null;
}) {
  const existing = await prisma.changeOrder.findFirst({
    where: {
      id: input.changeOrderId,
      agencyId: input.agencyId,
      clientId: input.clientId,
    },
    include: {
      project: {
        select: {
          id: true,
          name: true,
          onboarding: { select: { authorizedApproverId: true } },
        },
      },
    },
  });

  if (!existing) {
    throw new ApiError(404, "Change order not found", "CHANGE_ORDER_NOT_FOUND");
  }
  if (existing.status !== "PENDING_CLIENT_APPROVAL") {
    throw new ApiError(
      400,
      "Change order is not awaiting client approval",
      "INVALID_CHANGE_ORDER_STATE"
    );
  }

  const designatedApproverId = existing.project.onboarding?.authorizedApproverId;
  if (designatedApproverId && designatedApproverId !== input.contactId) {
    throw new ApiError(
      403,
      "Only the designated project approver can decide this change order",
      "NOT_DESIGNATED_APPROVER"
    );
  }

  const contact = await prisma.clientContact.findFirst({
    where: {
      id: input.contactId,
      agencyId: input.agencyId,
      clientId: input.clientId,
    },
  });
  if (!contact || !contact.userId) {
    throw new ApiError(
      403,
      "A portal-enabled client contact is required to decide this change order",
      "PORTAL_CONTACT_REQUIRED"
    );
  }

  const updated = await prisma.changeOrder.update({
    where: { id: existing.id },
    data: {
      status: input.decision,
      decidedByContactId: contact.id,
      decidedAt: new Date(),
      clientFeedback: input.clientFeedback ?? null,
    },
    include: CHANGE_ORDER_INCLUDE,
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: existing.projectId,
    entityType: "ChangeOrder",
    entityId: existing.id,
    eventType:
      input.decision === "APPROVED" ? "CHANGE_ORDER_APPROVED" : "CHANGE_ORDER_REJECTED",
    actorId: input.actorUserId,
    metadata: {
      title: updated.title,
      decidedByContactId: contact.id,
      clientFeedback: input.clientFeedback ?? null,
    },
    isClientVisible: true,
  });

  await notifyUser({
    agencyId: input.agencyId,
    userId: existing.preparedById,
    title: `Change order ${input.decision === "APPROVED" ? "approved" : "rejected"}: ${updated.title}`,
    body: `${contact.name} ${input.decision === "APPROVED" ? "approved" : "rejected"} the change order for ${existing.project.name}.`,
    linkUrl: `/projects/${existing.projectId}`,
    sendEmail: true,
  });

  return updated;
}

export async function convertChangeOrderToTasks(input: {
  agencyId: string;
  changeOrderId: string;
  actorId: string;
  tasks?: Array<{
    title: string;
    description?: string | null;
    milestoneId?: string | null;
    assigneeId?: string | null;
    priority?: TaskPriority;
    dueDate?: Date | null;
    isClientVisible?: boolean;
  }>;
}) {
  const changeOrder = await prisma.changeOrder.findFirst({
    where: { id: input.changeOrderId, agencyId: input.agencyId },
  });
  if (!changeOrder) {
    throw new ApiError(404, "Change order not found", "CHANGE_ORDER_NOT_FOUND");
  }
  if (changeOrder.status !== "APPROVED") {
    throw new ApiError(
      400,
      "Only APPROVED change orders can be converted into tasks",
      "CHANGE_ORDER_NOT_APPROVED"
    );
  }

  const taskInputs =
    input.tasks && input.tasks.length > 0
      ? input.tasks
      : [
          {
            title: changeOrder.title,
            description: `${changeOrder.description}\n\nAdditional Deliverables:\n${changeOrder.additionalDeliverables}`,
            priority: "MEDIUM" as TaskPriority,
            isClientVisible: true,
          },
        ];

  // Validate any milestoneIds belong to the same project & agency
  const milestoneIds = Array.from(
    new Set(taskInputs.map((t) => t.milestoneId).filter((id): id is string => Boolean(id)))
  );
  if (milestoneIds.length > 0) {
    const count = await prisma.milestone.count({
      where: {
        id: { in: milestoneIds },
        agencyId: input.agencyId,
        projectId: changeOrder.projectId,
      },
    });
    if (count !== milestoneIds.length) {
      throw new ApiError(400, "Invalid milestoneId for this project", "INVALID_MILESTONE");
    }
  }

  const createdTasks = await prisma.$transaction(async (tx) => {
    const results = [];
    for (const t of taskInputs) {
      const task = await tx.task.create({
        data: {
          agencyId: input.agencyId,
          projectId: changeOrder.projectId,
          milestoneId: t.milestoneId ?? null,
          title: t.title.trim(),
          description: t.description ?? null,
          status: "TODO",
          priority: t.priority ?? "MEDIUM",
          assigneeId: t.assigneeId ?? null,
          dueDate: t.dueDate ?? null,
          isClientVisible: t.isClientVisible ?? true,
          sourceChangeOrderId: changeOrder.id,
        },
      });
      results.push(task);
    }
    return results;
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: changeOrder.projectId,
    entityType: "ChangeOrder",
    entityId: changeOrder.id,
    eventType: "CHANGE_ORDER_CONVERTED_TO_TASKS",
    actorId: input.actorId,
    metadata: {
      changeOrderId: changeOrder.id,
      taskIds: createdTasks.map((t) => t.id),
      taskCount: createdTasks.length,
    },
    isClientVisible: true,
  });

  return { changeOrder, tasks: createdTasks };
}
