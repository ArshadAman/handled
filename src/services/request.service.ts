import type {
  RequestClassification,
  RequestStatus,
  TaskPriority,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/rbac";
import { recordBusinessEvent } from "@/services/timeline.service";

export async function listRequests(params: {
  agencyId: string;
  projectId?: string;
  clientId?: string;
  status?: RequestStatus;
}) {
  return prisma.clientRequest.findMany({
    where: {
      agencyId: params.agencyId,
      ...(params.projectId ? { projectId: params.projectId } : {}),
      ...(params.clientId ? { clientId: params.clientId } : {}),
      ...(params.status ? { status: params.status } : {}),
    },
    include: {
      project: { select: { id: true, name: true } },
      client: { select: { id: true, name: true, companyName: true } },
      createdBy: { select: { id: true, name: true, email: true } },
      reviewedBy: { select: { id: true, name: true, email: true } },
      _count: { select: { comments: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getRequestById(
  agencyId: string,
  requestId: string,
  options?: { includeInternalComments?: boolean }
) {
  const request = await prisma.clientRequest.findFirst({
    where: { id: requestId, agencyId },
    include: {
      project: { select: { id: true, name: true } },
      client: { select: { id: true, name: true, companyName: true } },
      createdBy: { select: { id: true, name: true, email: true } },
      reviewedBy: { select: { id: true, name: true, email: true } },
      comments: {
        where: options?.includeInternalComments === false ? { isInternal: false } : undefined,
        include: { author: { select: { id: true, name: true, email: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!request) {
    throw new ApiError(404, "Client request not found", "REQUEST_NOT_FOUND");
  }

  return request;
}

export async function createClientRequest(input: {
  agencyId: string;
  projectId: string;
  clientId: string;
  createdById: string;
  title: string;
  description: string;
}) {
  const project = await prisma.project.findFirst({
    where: { id: input.projectId, agencyId: input.agencyId, clientId: input.clientId },
  });
  if (!project) {
    throw new ApiError(404, "Project not found for this client", "PROJECT_NOT_FOUND");
  }

  const request = await prisma.clientRequest.create({
    data: {
      agencyId: input.agencyId,
      projectId: input.projectId,
      clientId: input.clientId,
      createdById: input.createdById,
      title: input.title.trim(),
      description: input.description.trim(),
      classification: "IN_SCOPE",
      status: "OPEN",
      currency: project.currency,
    },
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: input.projectId,
    entityType: "ClientRequest",
    entityId: request.id,
    eventType: "REQUEST_CREATED",
    actorId: input.createdById,
    metadata: { title: request.title },
    isClientVisible: true,
  });

  return request;
}

export async function triageClientRequest(input: {
  agencyId: string;
  requestId: string;
  reviewerId: string;
  classification?: RequestClassification;
  status?: RequestStatus;
  estimatedMinor?: number | null;
}) {
  const existing = await prisma.clientRequest.findFirst({
    where: { id: input.requestId, agencyId: input.agencyId },
  });
  if (!existing) {
    throw new ApiError(404, "Client request not found", "REQUEST_NOT_FOUND");
  }

  const updated = await prisma.clientRequest.update({
    where: { id: existing.id },
    data: {
      ...(input.classification !== undefined ? { classification: input.classification } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.estimatedMinor !== undefined ? { estimatedMinor: input.estimatedMinor } : {}),
      reviewedById: input.reviewerId,
      reviewedAt: new Date(),
    },
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: updated.projectId,
    entityType: "ClientRequest",
    entityId: updated.id,
    eventType: "REQUEST_TRIAGED",
    actorId: input.reviewerId,
    metadata: {
      classification: updated.classification,
      status: updated.status,
      estimatedMinor: updated.estimatedMinor,
    },
    isClientVisible: true,
  });

  return updated;
}

export async function addRequestComment(input: {
  agencyId: string;
  requestId: string;
  authorId: string;
  body: string;
  isInternal?: boolean;
}) {
  const request = await prisma.clientRequest.findFirst({
    where: { id: input.requestId, agencyId: input.agencyId },
  });
  if (!request) {
    throw new ApiError(404, "Client request not found", "REQUEST_NOT_FOUND");
  }

  const comment = await prisma.requestComment.create({
    data: {
      agencyId: input.agencyId,
      requestId: input.requestId,
      authorId: input.authorId,
      body: input.body.trim(),
      isInternal: input.isInternal ?? false,
    },
    include: {
      author: { select: { id: true, name: true, email: true } },
    },
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: request.projectId,
    entityType: "RequestComment",
    entityId: comment.id,
    eventType: "REQUEST_COMMENT_ADDED",
    actorId: input.authorId,
    metadata: { requestId: request.id, isInternal: comment.isInternal },
    isClientVisible: !comment.isInternal,
  });

  return comment;
}

export async function convertRequestToTask(input: {
  agencyId: string;
  requestId: string;
  actorId: string;
  assigneeId?: string | null;
  milestoneId?: string | null;
  priority?: TaskPriority;
  dueDate?: Date | null;
  isClientVisible?: boolean;
}) {
  const request = await prisma.clientRequest.findFirst({
    where: { id: input.requestId, agencyId: input.agencyId },
  });
  if (!request) {
    throw new ApiError(404, "Client request not found", "REQUEST_NOT_FOUND");
  }

  const result = await prisma.$transaction(async (tx) => {
    const task = await tx.task.create({
      data: {
        agencyId: input.agencyId,
        projectId: request.projectId,
        milestoneId: input.milestoneId ?? null,
        title: request.title,
        description: request.description,
        status: "TODO",
        priority: input.priority ?? "MEDIUM",
        assigneeId: input.assigneeId ?? null,
        dueDate: input.dueDate ?? null,
        isClientVisible: input.isClientVisible ?? true,
      },
    });

    const updatedRequest = await tx.clientRequest.update({
      where: { id: request.id },
      data: {
        status: request.status === "OPEN" ? "APPROVED" : request.status,
        reviewedById: request.reviewedById ?? input.actorId,
        reviewedAt: request.reviewedAt ?? new Date(),
      },
    });

    return { task, request: updatedRequest };
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: request.projectId,
    entityType: "ClientRequest",
    entityId: request.id,
    eventType: "REQUEST_CONVERTED_TO_TASK",
    actorId: input.actorId,
    metadata: {
      requestId: request.id,
      taskId: result.task.id,
      taskTitle: result.task.title,
    },
    isClientVisible: true,
  });

  return result;
}

export async function convertRequestToChangeOrder(input: {
  agencyId: string;
  requestId: string;
  actorId: string;
  title?: string;
  description?: string;
  reason: string;
  additionalDeliverables: string;
  proposedPriceMinor: number;
  currency?: string;
  deliveryImpact: string;
  additionalDurationDays?: number | null;
  revisionAllowance?: number | null;
  submitImmediately?: boolean;
}) {
  const request = await prisma.clientRequest.findFirst({
    where: { id: input.requestId, agencyId: input.agencyId },
  });
  if (!request) {
    throw new ApiError(404, "Client request not found", "REQUEST_NOT_FOUND");
  }
  if (request.status === "REJECTED" || request.status === "COMPLETED") {
    throw new ApiError(
      400,
      `Cannot convert a request in ${request.status} status to a change order`,
      "REQUEST_NOT_CONVERTIBLE"
    );
  }

  const submitImmediately = input.submitImmediately ?? false;

  const result = await prisma.$transaction(async (tx) => {
    const changeOrder = await tx.changeOrder.create({
      data: {
        agencyId: input.agencyId,
        clientId: request.clientId,
        projectId: request.projectId,
        clientRequestId: request.id,
        title: (input.title ?? request.title).trim(),
        description: (input.description ?? request.description).trim(),
        reason: input.reason.trim(),
        additionalDeliverables: input.additionalDeliverables.trim(),
        proposedPriceMinor: input.proposedPriceMinor,
        currency: input.currency ?? request.currency,
        deliveryImpact: input.deliveryImpact.trim(),
        additionalDurationDays: input.additionalDurationDays ?? null,
        revisionAllowance: input.revisionAllowance ?? null,
        preparedById: input.actorId,
        status: submitImmediately ? "PENDING_CLIENT_APPROVAL" : "DRAFT",
        submittedAt: submitImmediately ? new Date() : null,
      },
    });

    const updatedRequest = await tx.clientRequest.update({
      where: { id: request.id },
      data: {
        classification:
          request.classification === "IN_SCOPE" ||
          request.classification === "PRICING_REQUIRED"
            ? "ADDITIONAL_WORK"
            : request.classification,
        status: request.status === "OPEN" ? "UNDER_REVIEW" : request.status,
        reviewedById: request.reviewedById ?? input.actorId,
        reviewedAt: request.reviewedAt ?? new Date(),
      },
    });

    return { changeOrder, request: updatedRequest };
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: request.projectId,
    entityType: "ClientRequest",
    entityId: request.id,
    eventType: "REQUEST_CONVERTED_TO_CHANGE_ORDER",
    actorId: input.actorId,
    metadata: {
      requestId: request.id,
      changeOrderId: result.changeOrder.id,
      title: result.changeOrder.title,
      submitted: submitImmediately,
    },
    isClientVisible: true,
  });

  return result;
}
