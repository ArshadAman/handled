import type {
  ClientInputRequestStatus,
  WaitingOnClientReason,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/rbac";
import { notifyUser } from "@/services/notification.service";
import { recordBusinessEvent } from "@/services/timeline.service";

const INPUT_REQUEST_INCLUDE = {
  client: { select: { id: true, name: true, companyName: true } },
  project: {
    select: {
      id: true,
      name: true,
      waitingOnClientReason: true,
      waitingSince: true,
    },
  },
  assignedContact: {
    select: { id: true, name: true, email: true, roleTitle: true, userId: true },
  },
  requestedBy: { select: { id: true, name: true, email: true } },
};

const INPUT_WAITING_REASONS: WaitingOnClientReason[] = [
  "WAITING_INFO",
  "WAITING_CONTENT",
  "WAITING_CREDENTIALS",
];

export async function listInputRequests(params: {
  agencyId: string;
  clientId?: string;
  projectId?: string;
  status?: ClientInputRequestStatus;
  assignedContactId?: string;
}) {
  return prisma.clientInputRequest.findMany({
    where: {
      agencyId: params.agencyId,
      ...(params.clientId ? { clientId: params.clientId } : {}),
      ...(params.projectId ? { projectId: params.projectId } : {}),
      ...(params.status ? { status: params.status } : {}),
      ...(params.assignedContactId
        ? { assignedContactId: params.assignedContactId }
        : {}),
    },
    include: INPUT_REQUEST_INCLUDE,
    orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }],
  });
}

export async function getInputRequestById(
  agencyId: string,
  inputRequestId: string,
  options?: { clientId?: string }
) {
  const item = await prisma.clientInputRequest.findFirst({
    where: {
      id: inputRequestId,
      agencyId,
      ...(options?.clientId ? { clientId: options.clientId } : {}),
    },
    include: INPUT_REQUEST_INCLUDE,
  });

  if (!item) {
    throw new ApiError(404, "Client input request not found", "INPUT_REQUEST_NOT_FOUND");
  }

  return item;
}

export async function createInputRequest(input: {
  agencyId: string;
  clientId: string;
  projectId?: string | null;
  title: string;
  description: string;
  requiredInfo: string;
  assignedContactId?: string | null;
  dueAt?: Date | null;
  requestedById: string;
  waitingOnClientReason?: WaitingOnClientReason;
}) {
  const client = await prisma.client.findFirst({
    where: { id: input.clientId, agencyId: input.agencyId },
  });
  if (!client) {
    throw new ApiError(404, "Client not found", "CLIENT_NOT_FOUND");
  }

  let project: { id: string; waitingOnClientReason: WaitingOnClientReason } | null = null;
  if (input.projectId) {
    project = await prisma.project.findFirst({
      where: {
        id: input.projectId,
        agencyId: input.agencyId,
        clientId: input.clientId,
      },
      select: { id: true, waitingOnClientReason: true },
    });
    if (!project) {
      throw new ApiError(404, "Project not found for this client", "PROJECT_NOT_FOUND");
    }
  }

  let assignedContact: { id: string; userId: string | null; email: string } | null = null;
  if (input.assignedContactId) {
    assignedContact = await prisma.clientContact.findFirst({
      where: {
        id: input.assignedContactId,
        agencyId: input.agencyId,
        clientId: input.clientId,
      },
      select: { id: true, userId: true, email: true },
    });
    if (!assignedContact) {
      throw new ApiError(
        400,
        "Assigned contact does not belong to this client",
        "INVALID_CONTACT"
      );
    }
  }

  const waitingReason = input.waitingOnClientReason ?? "WAITING_INFO";

  const created = await prisma.$transaction(async (tx) => {
    const item = await tx.clientInputRequest.create({
      data: {
        agencyId: input.agencyId,
        clientId: input.clientId,
        projectId: input.projectId ?? null,
        title: input.title.trim(),
        description: input.description.trim(),
        requiredInfo: input.requiredInfo.trim(),
        assignedContactId: input.assignedContactId ?? null,
        dueAt: input.dueAt ?? null,
        status: "PENDING",
        requestedById: input.requestedById,
      },
      include: INPUT_REQUEST_INCLUDE,
    });

    if (
      project &&
      waitingReason !== "NONE" &&
      project.waitingOnClientReason === "NONE"
    ) {
      await tx.project.update({
        where: { id: project.id },
        data: {
          waitingOnClientReason: waitingReason,
          waitingSince: new Date(),
        },
      });
    }

    return item;
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: created.projectId,
    entityType: "ClientInputRequest",
    entityId: created.id,
    eventType: "CLIENT_INPUT_REQUEST_CREATED",
    actorId: input.requestedById,
    metadata: {
      title: created.title,
      assignedContactId: created.assignedContactId,
      dueAt: created.dueAt,
      waitingOnClientReason: waitingReason,
    },
    isClientVisible: true,
  });

  if (assignedContact?.userId) {
    await notifyUser({
      agencyId: input.agencyId,
      userId: assignedContact.userId,
      title: `Action needed: ${created.title}`,
      body: created.requiredInfo,
      linkUrl: "/portal/inputs",
      sendEmail: true,
      emailTo: assignedContact.email,
    });
  }

  return created;
}

export async function updateInputRequest(input: {
  agencyId: string;
  inputRequestId: string;
  actorId: string;
  title?: string;
  description?: string;
  requiredInfo?: string;
  assignedContactId?: string | null;
  dueAt?: Date | null;
}) {
  const existing = await prisma.clientInputRequest.findFirst({
    where: { id: input.inputRequestId, agencyId: input.agencyId },
  });
  if (!existing) {
    throw new ApiError(404, "Client input request not found", "INPUT_REQUEST_NOT_FOUND");
  }

  if (input.assignedContactId) {
    const contact = await prisma.clientContact.findFirst({
      where: {
        id: input.assignedContactId,
        agencyId: input.agencyId,
        clientId: existing.clientId,
      },
    });
    if (!contact) {
      throw new ApiError(
        400,
        "Assigned contact does not belong to this client",
        "INVALID_CONTACT"
      );
    }
  }

  const updated = await prisma.clientInputRequest.update({
    where: { id: existing.id },
    data: {
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.description !== undefined ? { description: input.description.trim() } : {}),
      ...(input.requiredInfo !== undefined
        ? { requiredInfo: input.requiredInfo.trim() }
        : {}),
      ...(input.assignedContactId !== undefined
        ? { assignedContactId: input.assignedContactId }
        : {}),
      ...(input.dueAt !== undefined ? { dueAt: input.dueAt } : {}),
    },
    include: INPUT_REQUEST_INCLUDE,
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: updated.projectId,
    entityType: "ClientInputRequest",
    entityId: updated.id,
    eventType: "CLIENT_INPUT_REQUEST_UPDATED",
    actorId: input.actorId,
    metadata: {
      title: updated.title,
      assignedContactId: updated.assignedContactId,
      dueAt: updated.dueAt,
    },
  });

  return updated;
}

export async function submitInputRequestResponse(input: {
  agencyId: string;
  clientId: string;
  inputRequestId: string;
  contactId: string;
  actorUserId: string;
  response: string;
}) {
  const existing = await prisma.clientInputRequest.findFirst({
    where: {
      id: input.inputRequestId,
      agencyId: input.agencyId,
      clientId: input.clientId,
    },
  });
  if (!existing) {
    throw new ApiError(404, "Client input request not found", "INPUT_REQUEST_NOT_FOUND");
  }
  if (existing.status === "COMPLETED") {
    throw new ApiError(
      400,
      "This input request has already been completed",
      "INPUT_REQUEST_ALREADY_COMPLETED"
    );
  }
  if (existing.assignedContactId && existing.assignedContactId !== input.contactId) {
    throw new ApiError(
      403,
      "Only the assigned contact can submit a response for this input request",
      "NOT_ASSIGNED_CONTACT"
    );
  }

  const updated = await prisma.clientInputRequest.update({
    where: { id: existing.id },
    data: {
      status: "SUBMITTED",
      response: input.response.trim(),
      submittedAt: new Date(),
    },
    include: INPUT_REQUEST_INCLUDE,
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: updated.projectId,
    entityType: "ClientInputRequest",
    entityId: updated.id,
    eventType: "CLIENT_INPUT_SUBMITTED",
    actorId: input.actorUserId,
    metadata: {
      title: updated.title,
      contactId: input.contactId,
    },
    isClientVisible: true,
  });

  await notifyUser({
    agencyId: input.agencyId,
    userId: existing.requestedById,
    title: `Client input submitted: ${updated.title}`,
    body: "The client has submitted their response.",
    linkUrl: existing.projectId ? `/projects/${existing.projectId}` : "/projects",
    sendEmail: true,
  });

  return updated;
}

export async function completeInputRequest(input: {
  agencyId: string;
  inputRequestId: string;
  actorId: string;
}) {
  const existing = await prisma.clientInputRequest.findFirst({
    where: { id: input.inputRequestId, agencyId: input.agencyId },
    include: { project: { select: { id: true, waitingOnClientReason: true } } },
  });
  if (!existing) {
    throw new ApiError(404, "Client input request not found", "INPUT_REQUEST_NOT_FOUND");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const item = await tx.clientInputRequest.update({
      where: { id: existing.id },
      data: {
        status: "COMPLETED",
        completedAt: new Date(),
      },
      include: INPUT_REQUEST_INCLUDE,
    });

    if (
      existing.project &&
      INPUT_WAITING_REASONS.includes(existing.project.waitingOnClientReason)
    ) {
      const remainingOpen = await tx.clientInputRequest.count({
        where: {
          agencyId: input.agencyId,
          projectId: existing.project.id,
          id: { not: existing.id },
          status: { in: ["PENDING", "OVERDUE"] },
        },
      });
      if (remainingOpen === 0) {
        await tx.project.update({
          where: { id: existing.project.id },
          data: {
            waitingOnClientReason: "NONE",
            waitingSince: null,
          },
        });
      }
    }

    return item;
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: updated.projectId,
    entityType: "ClientInputRequest",
    entityId: updated.id,
    eventType: "CLIENT_INPUT_COMPLETED",
    actorId: input.actorId,
    metadata: { title: updated.title },
    isClientVisible: true,
  });

  return updated;
}
