import type {
  ApprovalDecision,
  DeliverableStatus,
  WaitingOnClientReason,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/rbac";
import { getPresignedDownloadUrl, getPresignedUploadUrl } from "@/lib/storage";
import { notifyUser } from "@/services/notification.service";
import { recordBusinessEvent } from "@/services/timeline.service";

async function validateApproverContact(
  agencyId: string,
  clientId: string,
  approverContactId: string
) {
  const contact = await prisma.clientContact.findFirst({
    where: {
      id: approverContactId,
      agencyId,
      clientId,
    },
  });
  if (!contact) {
    throw new ApiError(
      400,
      "Approver contact does not belong to this project's client",
      "INVALID_APPROVER_CONTACT"
    );
  }
  return contact;
}

export async function listDeliverables(params: {
  agencyId: string;
  projectId?: string;
  clientId?: string;
  status?: DeliverableStatus;
}) {
  return prisma.deliverable.findMany({
    where: {
      agencyId: params.agencyId,
      ...(params.projectId ? { projectId: params.projectId } : {}),
      ...(params.status ? { status: params.status } : {}),
      ...(params.clientId ? { project: { clientId: params.clientId } } : {}),
    },
    include: {
      project: {
        select: {
          id: true,
          name: true,
          client: { select: { id: true, name: true, companyName: true } },
        },
      },
      milestone: { select: { id: true, title: true } },
      approverContact: {
        select: { id: true, name: true, email: true, roleTitle: true },
      },
      revisionExceptionBy: {
        select: { id: true, name: true, email: true },
      },
      versions: {
        orderBy: { versionNumber: "desc" },
        include: {
          uploadedBy: { select: { id: true, name: true, email: true } },
        },
      },
      approvals: {
        orderBy: { decidedAt: "desc" },
        include: {
          decidedBy: { select: { id: true, name: true, email: true } },
        },
      },
    },
    orderBy: { updatedAt: "desc" },
  });
}

export async function getDeliverableById(agencyId: string, deliverableId: string) {
  const deliverable = await prisma.deliverable.findFirst({
    where: { id: deliverableId, agencyId },
    include: {
      project: { select: { id: true, name: true, clientId: true } },
      milestone: { select: { id: true, title: true } },
      approverContact: {
        select: { id: true, name: true, email: true, roleTitle: true },
      },
      revisionExceptionBy: {
        select: { id: true, name: true, email: true },
      },
      versions: {
        orderBy: { versionNumber: "desc" },
        include: {
          uploadedBy: { select: { id: true, name: true, email: true } },
        },
      },
      approvals: {
        orderBy: { decidedAt: "desc" },
        include: {
          decidedBy: { select: { id: true, name: true, email: true } },
        },
      },
    },
  });

  if (!deliverable) {
    throw new ApiError(404, "Deliverable not found", "DELIVERABLE_NOT_FOUND");
  }

  return deliverable;
}

export async function createDeliverable(input: {
  agencyId: string;
  projectId: string;
  actorId: string;
  milestoneId?: string | null;
  title: string;
  description?: string | null;
  approverContactId?: string | null;
  slaHours?: number | null;
  approvalDueAt?: Date | null;
  revisionAllowance?: number | null;
  waitingOnClientReason?: WaitingOnClientReason;
  initialVersion?: {
    fileKey: string;
    fileName: string;
    fileSize: number;
    mimeType: string;
    notes?: string | null;
  };
}) {
  const project = await prisma.project.findFirst({
    where: { id: input.projectId, agencyId: input.agencyId },
  });
  if (!project) {
    throw new ApiError(404, "Project not found", "PROJECT_NOT_FOUND");
  }

  if (input.approverContactId) {
    await validateApproverContact(
      input.agencyId,
      project.clientId,
      input.approverContactId
    );
  }

  const waitingReason = input.waitingOnClientReason ?? "NONE";

  const deliverable = await prisma.deliverable.create({
    data: {
      agencyId: input.agencyId,
      projectId: input.projectId,
      milestoneId: input.milestoneId ?? null,
      title: input.title.trim(),
      description: input.description ?? null,
      status: "DRAFT",
      currentVersionNumber: 1,
      approverContactId: input.approverContactId ?? null,
      slaHours: input.slaHours ?? null,
      approvalDueAt: input.approvalDueAt ?? null,
      revisionAllowance: input.revisionAllowance ?? null,
      waitingOnClientReason: waitingReason,
      waitingSince: waitingReason !== "NONE" ? new Date() : null,
      ...(input.initialVersion
        ? {
            versions: {
              create: {
                agencyId: input.agencyId,
                versionNumber: 1,
                fileKey: input.initialVersion.fileKey,
                fileName: input.initialVersion.fileName,
                fileSize: input.initialVersion.fileSize,
                mimeType: input.initialVersion.mimeType,
                notes: input.initialVersion.notes ?? null,
                uploadedById: input.actorId,
              },
            },
          }
        : {}),
    },
    include: {
      versions: true,
      approverContact: {
        select: { id: true, name: true, email: true, roleTitle: true },
      },
    },
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: input.projectId,
    entityType: "Deliverable",
    entityId: deliverable.id,
    eventType: "DELIVERABLE_CREATED",
    actorId: input.actorId,
    metadata: {
      title: deliverable.title,
      approverContactId: deliverable.approverContactId,
      revisionAllowance: deliverable.revisionAllowance,
      slaHours: deliverable.slaHours,
    },
  });

  return deliverable;
}

export async function updateDeliverable(input: {
  agencyId: string;
  deliverableId: string;
  actorId: string;
  title?: string;
  description?: string | null;
  milestoneId?: string | null;
  approverContactId?: string | null;
  slaHours?: number | null;
  approvalDueAt?: Date | null;
  revisionAllowance?: number | null;
  revisionExceptionNote?: string | null;
  waitingOnClientReason?: WaitingOnClientReason;
}) {
  const existing = await prisma.deliverable.findFirst({
    where: { id: input.deliverableId, agencyId: input.agencyId },
    include: { project: { select: { id: true, clientId: true } } },
  });
  if (!existing) {
    throw new ApiError(404, "Deliverable not found", "DELIVERABLE_NOT_FOUND");
  }

  if (input.approverContactId) {
    await validateApproverContact(
      input.agencyId,
      existing.project.clientId,
      input.approverContactId
    );
  }

  let waitingSinceUpdate: Date | null | undefined = undefined;
  if (input.waitingOnClientReason !== undefined) {
    if (input.waitingOnClientReason === "NONE") {
      waitingSinceUpdate = null;
    } else if (existing.waitingOnClientReason === "NONE") {
      waitingSinceUpdate = new Date();
    }
  }

  const updated = await prisma.deliverable.update({
    where: { id: existing.id },
    data: {
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.milestoneId !== undefined ? { milestoneId: input.milestoneId } : {}),
      ...(input.approverContactId !== undefined
        ? { approverContactId: input.approverContactId }
        : {}),
      ...(input.slaHours !== undefined ? { slaHours: input.slaHours } : {}),
      ...(input.approvalDueAt !== undefined
        ? { approvalDueAt: input.approvalDueAt }
        : {}),
      ...(input.revisionAllowance !== undefined
        ? { revisionAllowance: input.revisionAllowance }
        : {}),
      ...(input.revisionExceptionNote !== undefined
        ? {
            revisionExceptionNote: input.revisionExceptionNote,
            revisionExceptionById: input.actorId,
          }
        : {}),
      ...(input.waitingOnClientReason !== undefined
        ? {
            waitingOnClientReason: input.waitingOnClientReason,
            ...(waitingSinceUpdate !== undefined
              ? { waitingSince: waitingSinceUpdate }
              : {}),
          }
        : {}),
    },
    include: {
      approverContact: {
        select: { id: true, name: true, email: true, roleTitle: true },
      },
      revisionExceptionBy: {
        select: { id: true, name: true, email: true },
      },
    },
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: existing.projectId,
    entityType: "Deliverable",
    entityId: existing.id,
    eventType:
      input.revisionExceptionNote !== undefined
        ? "DELIVERABLE_REVISION_EXCEPTION_RECORDED"
        : "DELIVERABLE_UPDATED",
    actorId: input.actorId,
    metadata: {
      approverContactId: updated.approverContactId,
      slaHours: updated.slaHours,
      approvalDueAt: updated.approvalDueAt,
      revisionAllowance: updated.revisionAllowance,
      revisionExceptionNote: updated.revisionExceptionNote,
      waitingOnClientReason: updated.waitingOnClientReason,
    },
  });

  return updated;
}

export async function createDeliverableUploadUrl(input: {
  agencyId: string;
  deliverableId: string;
  fileName: string;
  contentType: string;
}) {
  const deliverable = await prisma.deliverable.findFirst({
    where: { id: input.deliverableId, agencyId: input.agencyId },
  });
  if (!deliverable) {
    throw new ApiError(404, "Deliverable not found", "DELIVERABLE_NOT_FOUND");
  }

  const safeFile = input.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const key = `deliverables/${input.agencyId}/${deliverable.id}/${Date.now()}-${safeFile}`;
  return getPresignedUploadUrl({ key, contentType: input.contentType });
}

export async function addDeliverableVersion(input: {
  agencyId: string;
  deliverableId: string;
  uploadedById: string;
  fileKey: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  notes?: string | null;
}) {
  const deliverable = await prisma.deliverable.findFirst({
    where: { id: input.deliverableId, agencyId: input.agencyId },
    include: { versions: { orderBy: { versionNumber: "desc" }, take: 1 } },
  });

  if (!deliverable) {
    throw new ApiError(404, "Deliverable not found", "DELIVERABLE_NOT_FOUND");
  }

  const nextVersionNumber =
    deliverable.versions.length > 0 ? deliverable.versions[0].versionNumber + 1 : 1;

  const result = await prisma.$transaction(async (tx) => {
    const version = await tx.deliverableVersion.create({
      data: {
        agencyId: input.agencyId,
        deliverableId: deliverable.id,
        versionNumber: nextVersionNumber,
        fileKey: input.fileKey,
        fileName: input.fileName,
        fileSize: input.fileSize,
        mimeType: input.mimeType,
        notes: input.notes ?? null,
        uploadedById: input.uploadedById,
      },
    });

    const updated = await tx.deliverable.update({
      where: { id: deliverable.id },
      data: {
        currentVersionNumber: nextVersionNumber,
        status: deliverable.status === "CHANGES_REQUESTED" ? "DRAFT" : deliverable.status,
      },
      include: { versions: { orderBy: { versionNumber: "desc" } } },
    });

    return { deliverable: updated, version };
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: deliverable.projectId,
    entityType: "DeliverableVersion",
    entityId: result.version.id,
    eventType: "DELIVERABLE_VERSION_UPLOADED",
    actorId: input.uploadedById,
    metadata: {
      deliverableId: deliverable.id,
      versionNumber: nextVersionNumber,
      fileName: input.fileName,
    },
  });

  return result;
}

export async function shareDeliverableForReview(input: {
  agencyId: string;
  deliverableId: string;
  actorId: string;
  approverContactId?: string | null;
  slaHours?: number | null;
  approvalDueAt?: Date | null;
}) {
  const deliverable = await prisma.deliverable.findFirst({
    where: { id: input.deliverableId, agencyId: input.agencyId },
    include: {
      versions: true,
      agency: { select: { defaultApprovalSlaHours: true } },
      project: { select: { id: true, name: true, clientId: true } },
    },
  });
  if (!deliverable) {
    throw new ApiError(404, "Deliverable not found", "DELIVERABLE_NOT_FOUND");
  }
  if (deliverable.versions.length === 0) {
    throw new ApiError(
      400,
      "Upload at least one version before sharing for client review",
      "NO_VERSION"
    );
  }

  const effectiveApproverId =
    input.approverContactId !== undefined
      ? input.approverContactId
      : deliverable.approverContactId;

  let approverContact: { id: string; userId: string | null; email: string; name: string } | null =
    null;
  if (effectiveApproverId) {
    approverContact = await validateApproverContact(
      input.agencyId,
      deliverable.project.clientId,
      effectiveApproverId
    );
  }

  const effectiveSlaHours =
    input.slaHours ?? deliverable.slaHours ?? deliverable.agency.defaultApprovalSlaHours;
  const now = new Date();
  const computedDueAt =
    input.approvalDueAt ??
    deliverable.approvalDueAt ??
    new Date(now.getTime() + effectiveSlaHours * 60 * 60 * 1000);

  const updated = await prisma.deliverable.update({
    where: { id: deliverable.id },
    data: {
      status: "IN_REVIEW",
      approverContactId: effectiveApproverId ?? null,
      slaHours: effectiveSlaHours,
      approvalDueAt: computedDueAt,
      waitingOnClientReason: "WAITING_APPROVAL",
      waitingSince: deliverable.waitingSince ?? now,
    },
    include: {
      approverContact: {
        select: { id: true, name: true, email: true, roleTitle: true },
      },
    },
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: deliverable.projectId,
    entityType: "Deliverable",
    entityId: deliverable.id,
    eventType: "DELIVERABLE_SHARED_FOR_REVIEW",
    actorId: input.actorId,
    metadata: {
      title: deliverable.title,
      versionNumber: deliverable.currentVersionNumber,
      approverContactId: updated.approverContactId,
      approvalDueAt: updated.approvalDueAt,
      slaHours: updated.slaHours,
    },
    isClientVisible: true,
  });

  if (approverContact?.userId) {
    await notifyUser({
      agencyId: input.agencyId,
      userId: approverContact.userId,
      title: `Deliverable ready for review: ${deliverable.title}`,
      body: `Please review v${deliverable.currentVersionNumber} for ${deliverable.project.name}.`,
      linkUrl: "/portal/deliverables",
      sendEmail: true,
      emailTo: approverContact.email,
    });
  }

  return updated;
}

export async function recordDeliverableDecision(input: {
  agencyId: string;
  deliverableId: string;
  decidedById: string;
  decision: ApprovalDecision;
  feedback?: string | null;
  versionId?: string;
  contactId?: string;
  revisionExceptionNote?: string | null;
}) {
  const deliverable = await prisma.deliverable.findFirst({
    where: { id: input.deliverableId, agencyId: input.agencyId },
    include: {
      versions: { orderBy: { versionNumber: "desc" } },
      project: {
        select: {
          id: true,
          clientId: true,
          onboarding: { select: { authorizedApproverId: true } },
        },
      },
    },
  });
  if (!deliverable) {
    throw new ApiError(404, "Deliverable not found", "DELIVERABLE_NOT_FOUND");
  }

  // Enforce designated approver for portal decisions
  if (input.contactId) {
    const designatedId =
      deliverable.approverContactId ??
      deliverable.project.onboarding?.authorizedApproverId ??
      null;

    if (designatedId && designatedId !== input.contactId) {
      throw new ApiError(
        403,
        "Only the designated approver can decide this deliverable",
        "NOT_DESIGNATED_APPROVER"
      );
    }

    const contact = await prisma.clientContact.findFirst({
      where: {
        id: input.contactId,
        agencyId: input.agencyId,
        clientId: deliverable.project.clientId,
      },
    });
    if (!contact || !contact.userId) {
      throw new ApiError(
        403,
        "A portal-enabled client contact is required to decide this deliverable",
        "PORTAL_CONTACT_REQUIRED"
      );
    }
  }

  const targetVersion = input.versionId
    ? deliverable.versions.find((v) => v.id === input.versionId)
    : deliverable.versions[0];

  if (!targetVersion) {
    throw new ApiError(400, "Deliverable version not found", "VERSION_NOT_FOUND");
  }

  const nextStatus: DeliverableStatus =
    input.decision === "APPROVED" ? "APPROVED" : "CHANGES_REQUESTED";

  const nextRevisionCount =
    input.decision === "CHANGES_REQUESTED"
      ? deliverable.revisionCount + 1
      : deliverable.revisionCount;

  const revisionAllowanceExceeded =
    input.decision === "CHANGES_REQUESTED" &&
    deliverable.revisionAllowance !== null &&
    nextRevisionCount > deliverable.revisionAllowance;

  const result = await prisma.$transaction(async (tx) => {
    const approval = await tx.deliverableApproval.create({
      data: {
        agencyId: input.agencyId,
        deliverableId: deliverable.id,
        versionId: targetVersion.id,
        decidedById: input.decidedById,
        status: input.decision,
        feedback: input.feedback ?? null,
      },
    });

    const updated = await tx.deliverable.update({
      where: { id: deliverable.id },
      data: {
        status: nextStatus,
        waitingOnClientReason: "NONE",
        waitingSince: null,
        ...(input.decision === "CHANGES_REQUESTED"
          ? { revisionCount: { increment: 1 } }
          : {}),
        ...(input.revisionExceptionNote !== undefined
          ? {
              revisionExceptionNote: input.revisionExceptionNote,
              revisionExceptionById: input.decidedById,
            }
          : {}),
      },
    });

    return { deliverable: updated, approval, revisionAllowanceExceeded };
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: deliverable.projectId,
    entityType: "DeliverableApproval",
    entityId: result.approval.id,
    eventType:
      input.decision === "APPROVED"
        ? "DELIVERABLE_APPROVED"
        : "DELIVERABLE_CHANGES_REQUESTED",
    actorId: input.decidedById,
    metadata: {
      deliverableId: deliverable.id,
      versionNumber: targetVersion.versionNumber,
      feedback: input.feedback ?? null,
      revisionCount: result.deliverable.revisionCount,
      revisionAllowance: deliverable.revisionAllowance,
      revisionAllowanceExceeded,
    },
    isClientVisible: true,
  });

  return result;
}

export async function getDeliverableVersionDownloadUrl(
  agencyId: string,
  deliverableId: string,
  versionId: string
) {
  const version = await prisma.deliverableVersion.findFirst({
    where: { id: versionId, deliverableId, agencyId },
  });
  if (!version) {
    throw new ApiError(404, "Deliverable version not found", "VERSION_NOT_FOUND");
  }
  return getPresignedDownloadUrl({ key: version.fileKey });
}
