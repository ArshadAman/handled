import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ApiError, handleApiError, requireClientPortalContext } from "@/lib/rbac";

export async function GET(
  _req: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    const ctx = await requireClientPortalContext();
    const { projectId } = await context.params;

    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        agencyId: ctx.agencyId,
        clientId: ctx.clientId,
      },
      select: {
        id: true,
        name: true,
        description: true,
        clientVisibleStatus: true,
        clientStatusSummary: true,
        startDate: true,
        targetDate: true,
        currency: true,
        waitingOnClientReason: true,
        waitingSince: true,
        milestones: {
          select: {
            id: true,
            title: true,
            description: true,
            status: true,
            dueDate: true,
            orderIndex: true,
          },
          orderBy: { orderIndex: "asc" },
        },
        tasks: {
          where: { isClientVisible: true },
          select: {
            id: true,
            title: true,
            status: true,
            dueDate: true,
            milestoneId: true,
          },
          orderBy: { createdAt: "desc" },
        },
        deliverables: {
          where: { status: { not: "DRAFT" } },
          include: {
            approverContact: {
              select: { id: true, name: true, email: true, roleTitle: true },
            },
            versions: { orderBy: { versionNumber: "desc" } },
            approvals: { orderBy: { decidedAt: "desc" } },
          },
          orderBy: { updatedAt: "desc" },
        },
        clientRequests: {
          select: {
            id: true,
            projectId: true,
            title: true,
            description: true,
            classification: true,
            status: true,
            estimatedMinor: true,
            currency: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
        },
        decisionRecords: {
          where: { confirmationStatus: "CONFIRMED" },
          select: {
            id: true,
            title: true,
            description: true,
            decisionDate: true,
            confirmationStatus: true,
            supportingEvidence: true,
            relatedEntityType: true,
            relatedEntityId: true,
          },
          orderBy: { decisionDate: "desc" },
        },
        communicationLogs: {
          where: { isClientVisible: true },
          select: {
            id: true,
            channel: true,
            direction: true,
            summary: true,
            participants: true,
            occurredAt: true,
            createdAt: true,
          },
          orderBy: { occurredAt: "desc" },
        },
        meetings: {
          select: {
            id: true,
            title: true,
            status: true,
            scheduledAt: true,
            summary: {
              where: { isPublishedToClient: true },
              select: {
                clientVisibleSummary: true,
                keyDecisions: true,
              },
            },
          },
          orderBy: { scheduledAt: "desc" },
        },
        activityEvents: {
          where: { isClientVisible: true },
          select: {
            id: true,
            entityType: true,
            entityId: true,
            eventType: true,
            metadata: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
          take: 30,
        },
      },
    });

    if (!project) {
      throw new ApiError(404, "Project not found", "PROJECT_NOT_FOUND");
    }

    return NextResponse.json({ project });
  } catch (error) {
    return handleApiError(error);
  }
}
