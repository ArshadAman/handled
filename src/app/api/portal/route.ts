import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireClientPortalContext } from "@/lib/rbac";
import { listChangeOrders } from "@/services/change-order.service";
import { listInputRequests } from "@/services/input-request.service";

export async function GET() {
  try {
    const ctx = await requireClientPortalContext();

    const [
      client,
      projects,
      pendingDeliverables,
      recentRequests,
      upcomingMeetings,
      invoices,
      pendingChangeOrders,
      pendingInputRequests,
    ] = await Promise.all([
        prisma.client.findFirst({
          where: { id: ctx.clientId, agencyId: ctx.agencyId },
          select: {
            id: true,
            name: true,
            companyName: true,
            agency: { select: { id: true, name: true, logoUrl: true, defaultCurrency: true } },
          },
        }),
        prisma.project.findMany({
          where: { agencyId: ctx.agencyId, clientId: ctx.clientId },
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
              select: { id: true, title: true, status: true, dueDate: true, orderIndex: true },
              orderBy: { orderIndex: "asc" },
            },
          },
          orderBy: { updatedAt: "desc" },
        }),
        prisma.deliverable.findMany({
          where: {
            agencyId: ctx.agencyId,
            project: { clientId: ctx.clientId },
            status: "IN_REVIEW",
          },
          include: {
            project: { select: { id: true, name: true } },
            approverContact: {
              select: { id: true, name: true, email: true, roleTitle: true },
            },
            versions: { orderBy: { versionNumber: "desc" }, take: 1 },
          },
          orderBy: { updatedAt: "desc" },
        }),
        prisma.clientRequest.findMany({
          where: { agencyId: ctx.agencyId, clientId: ctx.clientId },
          select: {
            id: true,
            projectId: true,
            title: true,
            status: true,
            classification: true,
            estimatedMinor: true,
            currency: true,
            createdAt: true,
            project: { select: { id: true, name: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 10,
        }),
        prisma.meeting.findMany({
          where: {
            agencyId: ctx.agencyId,
            project: { clientId: ctx.clientId },
            status: { in: ["SCHEDULED", "LIVE", "PROCESSED"] },
          },
          select: {
            id: true,
            projectId: true,
            title: true,
            status: true,
            scheduledAt: true,
            project: { select: { id: true, name: true } },
            summary: {
              where: { isPublishedToClient: true },
              select: { clientVisibleSummary: true, keyDecisions: true },
            },
          },
          orderBy: { scheduledAt: "desc" },
          take: 10,
        }),
        prisma.invoice.findMany({
          where: {
            agencyId: ctx.agencyId,
            clientId: ctx.clientId,
            status: { not: "DRAFT" },
          },
          select: {
            id: true,
            invoiceNumber: true,
            status: true,
            currency: true,
            totalMinor: true,
            issueDate: true,
            dueDate: true,
            paidAt: true,
            project: { select: { id: true, name: true } },
          },
          orderBy: { issueDate: "desc" },
          take: 10,
        }),
        listChangeOrders({
          agencyId: ctx.agencyId,
          clientId: ctx.clientId,
          status: "PENDING_CLIENT_APPROVAL",
        }),
        listInputRequests({
          agencyId: ctx.agencyId,
          clientId: ctx.clientId,
          status: "PENDING",
        }),
      ]);

    return NextResponse.json({
      portalContext: ctx,
      client,
      projects,
      pendingDeliverables,
      recentRequests,
      upcomingMeetings,
      invoices,
      pendingChangeOrders,
      pendingInputRequests,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
