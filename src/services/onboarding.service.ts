import type {
  OnboardingItemCategory,
  OnboardingItemStatus,
  Prisma,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/rbac";
import { recordBusinessEvent } from "@/services/timeline.service";

export const DEFAULT_ONBOARDING_ITEMS: ReadonlyArray<{
  category: OnboardingItemCategory;
  title: string;
  description: string;
  sortOrder: number;
}> = [
  {
    category: "COMMERCIAL",
    title: "Confirm signed scope, assumptions, and exclusions",
    description:
      "Verify agreed deliverables, exclusions, and commercial boundaries are documented.",
    sortOrder: 1,
  },
  {
    category: "COMMERCIAL",
    title: "Verify payment terms and initial invoice schedule",
    description:
      "Confirm billing milestones, currency, and payment gate policy with client.",
    sortOrder: 2,
  },
  {
    category: "STAKEHOLDERS",
    title: "Assign primary client contact and authorized approver",
    description:
      "Confirm who owns day-to-day communication and who has final sign-off authority.",
    sortOrder: 3,
  },
  {
    category: "PREREQUISITES",
    title: "Collect brand assets and required access via secure vault",
    description:
      "Request delegated access or shared vault links (never store raw passwords in onboarding notes).",
    sortOrder: 4,
  },
  {
    category: "DELIVERY_SETUP",
    title: "Schedule kickoff call and share client portal workspace",
    description:
      "Confirm communication preferences, approval SLA, and initial milestone dates.",
    sortOrder: 5,
  },
];

const RAW_PASSWORD_PATTERN = /\b(password|passcode|pwd)\s*[:=]\s*\S+/i;

function assertNoRawPasswords(...values: Array<string | null | undefined>) {
  for (const val of values) {
    if (val && RAW_PASSWORD_PATTERN.test(val)) {
      throw new ApiError(
        400,
        "Raw passwords must never be stored in onboarding records; use a secure password vault or delegated access.",
        "RAW_PASSWORD_FORBIDDEN"
      );
    }
  }
}

export function calculateOnboardingProgress(
  items: Array<{ status: OnboardingItemStatus }>
) {
  const totalItems = items.length;
  const completedItems = items.filter((i) => i.status === "COMPLETED").length;
  const notApplicableItems = items.filter(
    (i) => i.status === "NOT_APPLICABLE"
  ).length;
  const pendingItems = items.filter((i) => i.status === "PENDING").length;
  const applicableItems = totalItems - notApplicableItems;
  const progressPercent =
    applicableItems === 0
      ? 100
      : Math.round((completedItems / applicableItems) * 100);

  return {
    totalItems,
    applicableItems,
    completedItems,
    pendingItems,
    notApplicableItems,
    progressPercent,
  };
}

export async function createDefaultOnboardingInTx(
  tx: Prisma.TransactionClient,
  params: { agencyId: string; projectId: string }
) {
  return tx.projectOnboarding.create({
    data: {
      agencyId: params.agencyId,
      projectId: params.projectId,
      items: {
        create: DEFAULT_ONBOARDING_ITEMS.map((item) => ({
          category: item.category,
          title: item.title,
          description: item.description,
          status: "PENDING",
          sortOrder: item.sortOrder,
        })),
      },
    },
    include: {
      primaryContact: {
        select: { id: true, name: true, email: true, roleTitle: true },
      },
      authorizedApprover: {
        select: { id: true, name: true, email: true, roleTitle: true },
      },
      items: {
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        include: {
          assignedTo: { select: { id: true, name: true, email: true } },
        },
      },
    },
  });
}

export async function getProjectOnboarding(agencyId: string, projectId: string) {
  const project = await prisma.project.findFirst({
    where: { id: projectId, agencyId },
    select: { id: true, clientId: true },
  });
  if (!project) {
    throw new ApiError(404, "Project not found", "PROJECT_NOT_FOUND");
  }

  let onboarding = await prisma.projectOnboarding.findFirst({
    where: { projectId, agencyId },
    include: {
      primaryContact: {
        select: { id: true, name: true, email: true, roleTitle: true },
      },
      authorizedApprover: {
        select: { id: true, name: true, email: true, roleTitle: true },
      },
      items: {
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        include: {
          assignedTo: { select: { id: true, name: true, email: true } },
        },
      },
    },
  });

  if (!onboarding) {
    onboarding = await prisma.$transaction((tx) =>
      createDefaultOnboardingInTx(tx, { agencyId, projectId })
    );
  }

  return {
    ...onboarding,
    progress: calculateOnboardingProgress(onboarding.items),
  };
}

export async function updateProjectOnboarding(input: {
  agencyId: string;
  projectId: string;
  actorId: string;
  agreedScope?: string | null;
  deliverablesSummary?: string | null;
  pricingSummary?: string | null;
  paymentTerms?: string | null;
  assumptions?: string | null;
  exclusions?: string | null;
  primaryContactId?: string | null;
  authorizedApproverId?: string | null;
  communicationPrefs?: string | null;
  approvalProcess?: string | null;
}) {
  assertNoRawPasswords(
    input.agreedScope,
    input.deliverablesSummary,
    input.pricingSummary,
    input.paymentTerms,
    input.assumptions,
    input.exclusions,
    input.communicationPrefs,
    input.approvalProcess
  );

  const project = await prisma.project.findFirst({
    where: { id: input.projectId, agencyId: input.agencyId },
    select: { id: true, clientId: true },
  });
  if (!project) {
    throw new ApiError(404, "Project not found", "PROJECT_NOT_FOUND");
  }

  if (input.primaryContactId) {
    const contact = await prisma.clientContact.findFirst({
      where: {
        id: input.primaryContactId,
        agencyId: input.agencyId,
        clientId: project.clientId,
      },
    });
    if (!contact) {
      throw new ApiError(
        404,
        "Primary contact not found for this client",
        "CONTACT_NOT_FOUND"
      );
    }
  }

  if (input.authorizedApproverId) {
    const contact = await prisma.clientContact.findFirst({
      where: {
        id: input.authorizedApproverId,
        agencyId: input.agencyId,
        clientId: project.clientId,
      },
    });
    if (!contact) {
      throw new ApiError(
        404,
        "Authorized approver not found for this client",
        "CONTACT_NOT_FOUND"
      );
    }
  }

  let existing = await prisma.projectOnboarding.findFirst({
    where: { projectId: input.projectId, agencyId: input.agencyId },
  });
  if (!existing) {
    existing = await prisma.$transaction((tx) =>
      createDefaultOnboardingInTx(tx, {
        agencyId: input.agencyId,
        projectId: input.projectId,
      })
    );
  }

  const updated = await prisma.projectOnboarding.update({
    where: { id: existing.id },
    data: {
      ...(input.agreedScope !== undefined ? { agreedScope: input.agreedScope } : {}),
      ...(input.deliverablesSummary !== undefined
        ? { deliverablesSummary: input.deliverablesSummary }
        : {}),
      ...(input.pricingSummary !== undefined
        ? { pricingSummary: input.pricingSummary }
        : {}),
      ...(input.paymentTerms !== undefined
        ? { paymentTerms: input.paymentTerms }
        : {}),
      ...(input.assumptions !== undefined ? { assumptions: input.assumptions } : {}),
      ...(input.exclusions !== undefined ? { exclusions: input.exclusions } : {}),
      ...(input.primaryContactId !== undefined
        ? { primaryContactId: input.primaryContactId }
        : {}),
      ...(input.authorizedApproverId !== undefined
        ? { authorizedApproverId: input.authorizedApproverId }
        : {}),
      ...(input.communicationPrefs !== undefined
        ? { communicationPrefs: input.communicationPrefs }
        : {}),
      ...(input.approvalProcess !== undefined
        ? { approvalProcess: input.approvalProcess }
        : {}),
    },
    include: {
      primaryContact: {
        select: { id: true, name: true, email: true, roleTitle: true },
      },
      authorizedApprover: {
        select: { id: true, name: true, email: true, roleTitle: true },
      },
      items: {
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        include: {
          assignedTo: { select: { id: true, name: true, email: true } },
        },
      },
    },
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: input.projectId,
    entityType: "ProjectOnboarding",
    entityId: updated.id,
    eventType: "PROJECT_ONBOARDING_UPDATED",
    actorId: input.actorId,
    metadata: {
      primaryContactId: updated.primaryContactId,
      authorizedApproverId: updated.authorizedApproverId,
    },
  });

  return {
    ...updated,
    progress: calculateOnboardingProgress(updated.items),
  };
}

export async function createOnboardingItem(input: {
  agencyId: string;
  projectId: string;
  actorId: string;
  category: OnboardingItemCategory;
  title: string;
  description?: string | null;
  assignedToId?: string | null;
  notes?: string | null;
  sortOrder?: number;
}) {
  assertNoRawPasswords(input.title, input.description, input.notes);

  const onboarding = await getProjectOnboarding(input.agencyId, input.projectId);

  const item = await prisma.projectOnboardingItem.create({
    data: {
      onboardingId: onboarding.id,
      category: input.category,
      title: input.title.trim(),
      description: input.description ?? null,
      status: "PENDING",
      assignedToId: input.assignedToId ?? null,
      notes: input.notes ?? null,
      sortOrder: input.sortOrder ?? onboarding.items.length + 1,
    },
    include: {
      assignedTo: { select: { id: true, name: true, email: true } },
    },
  });

  const allItems = [...onboarding.items, item];

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: input.projectId,
    entityType: "ProjectOnboardingItem",
    entityId: item.id,
    eventType: "ONBOARDING_ITEM_CREATED",
    actorId: input.actorId,
    metadata: { title: item.title, category: item.category },
  });

  return {
    item,
    progress: calculateOnboardingProgress(allItems),
  };
}

export async function updateOnboardingItem(input: {
  agencyId: string;
  projectId: string;
  itemId: string;
  actorId: string;
  status?: OnboardingItemStatus;
  title?: string;
  description?: string | null;
  assignedToId?: string | null;
  notes?: string | null;
  sortOrder?: number;
}) {
  assertNoRawPasswords(input.title, input.description, input.notes);

  const onboarding = await prisma.projectOnboarding.findFirst({
    where: { projectId: input.projectId, agencyId: input.agencyId },
    include: { items: true },
  });
  if (!onboarding) {
    throw new ApiError(404, "Project onboarding not found", "ONBOARDING_NOT_FOUND");
  }

  const existing = onboarding.items.find((i) => i.id === input.itemId);
  if (!existing) {
    throw new ApiError(404, "Onboarding item not found", "ONBOARDING_ITEM_NOT_FOUND");
  }

  const nextStatus = input.status ?? existing.status;
  const completedAt =
    nextStatus === "COMPLETED"
      ? existing.completedAt ?? new Date()
      : nextStatus === "PENDING"
        ? null
        : existing.completedAt;

  const updatedItem = await prisma.projectOnboardingItem.update({
    where: { id: existing.id },
    data: {
      ...(input.status !== undefined ? { status: input.status, completedAt } : {}),
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.assignedToId !== undefined
        ? { assignedToId: input.assignedToId }
        : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
    },
    include: {
      assignedTo: { select: { id: true, name: true, email: true } },
    },
  });

  const allItems = onboarding.items.map((i) =>
    i.id === updatedItem.id ? updatedItem : i
  );

  await recordBusinessEvent({
    agencyId: input.agencyId,
    projectId: input.projectId,
    entityType: "ProjectOnboardingItem",
    entityId: updatedItem.id,
    eventType: "ONBOARDING_ITEM_UPDATED",
    actorId: input.actorId,
    metadata: { title: updatedItem.title, status: updatedItem.status },
  });

  return {
    item: updatedItem,
    progress: calculateOnboardingProgress(allItems),
  };
}
