import { prisma } from "@/lib/prisma";
import { notifyUser } from "@/services/notification.service";
import { recordBusinessEvent } from "@/services/timeline.service";

export async function listOverdueItems(agencyId: string) {
  const now = new Date();

  const [overdueDeliverables, overdueInputRequests] = await Promise.all([
    prisma.deliverable.findMany({
      where: {
        agencyId,
        status: "IN_REVIEW",
        approvalDueAt: { lt: now },
      },
      include: {
        project: { select: { id: true, name: true, clientId: true } },
        approverContact: { select: { id: true, name: true, email: true } },
      },
      orderBy: { approvalDueAt: "asc" },
    }),
    prisma.clientInputRequest.findMany({
      where: {
        agencyId,
        status: { in: ["PENDING", "OVERDUE"] },
        dueAt: { lt: now },
      },
      include: {
        client: { select: { id: true, name: true, companyName: true } },
        project: { select: { id: true, name: true } },
        assignedContact: { select: { id: true, name: true, email: true } },
      },
      orderBy: { dueAt: "asc" },
    }),
  ]);

  return { overdueDeliverables, overdueInputRequests };
}

export async function findAndSendOverdueReminders(params: {
  agencyId: string;
  actorId?: string | null;
  minIntervalHours?: number;
}) {
  const now = new Date();
  const minIntervalMs = (params.minIntervalHours ?? 24) * 60 * 60 * 1000;
  const cutoff = new Date(now.getTime() - minIntervalMs);

  const [deliverables, inputRequests] = await Promise.all([
    prisma.deliverable.findMany({
      where: {
        agencyId: params.agencyId,
        status: "IN_REVIEW",
        approvalDueAt: { lt: now },
        OR: [{ lastReminderAt: null }, { lastReminderAt: { lt: cutoff } }],
      },
      include: {
        approverContact: {
          select: { id: true, userId: true, name: true, email: true },
        },
        project: {
          select: {
            id: true,
            name: true,
            client: {
              select: {
                id: true,
                contacts: {
                  where: { userId: { not: null } },
                  select: { id: true, userId: true, name: true, email: true },
                },
              },
            },
          },
        },
      },
    }),
    prisma.clientInputRequest.findMany({
      where: {
        agencyId: params.agencyId,
        status: { in: ["PENDING", "OVERDUE"] },
        dueAt: { lt: now },
        OR: [{ lastReminderAt: null }, { lastReminderAt: { lt: cutoff } }],
      },
      include: {
        assignedContact: {
          select: { id: true, userId: true, name: true, email: true },
        },
        client: {
          select: {
            id: true,
            contacts: {
              where: { userId: { not: null } },
              select: { id: true, userId: true, name: true, email: true },
            },
          },
        },
      },
    }),
  ]);

  const deliverableIds: string[] = [];
  for (const deliverable of deliverables) {
    const recipients = deliverable.approverContact?.userId
      ? [deliverable.approverContact]
      : deliverable.project.client.contacts;

    for (const contact of recipients) {
      if (!contact.userId) continue;
      await notifyUser({
        agencyId: params.agencyId,
        userId: contact.userId,
        title: `Reminder: Deliverable approval overdue (${deliverable.title})`,
        body: `Your review for "${deliverable.title}" on ${deliverable.project.name} is past its due date.`,
        linkUrl: "/portal/deliverables",
        sendEmail: true,
        emailTo: contact.email,
      });
    }

    await prisma.deliverable.update({
      where: { id: deliverable.id },
      data: { lastReminderAt: now },
    });

    await recordBusinessEvent({
      agencyId: params.agencyId,
      projectId: deliverable.projectId,
      entityType: "Deliverable",
      entityId: deliverable.id,
      eventType: "DELIVERABLE_APPROVAL_REMINDER_SENT",
      actorId: params.actorId ?? null,
      metadata: {
        title: deliverable.title,
        approvalDueAt: deliverable.approvalDueAt,
        recipientCount: recipients.filter((c) => Boolean(c.userId)).length,
      },
      isClientVisible: true,
    });

    deliverableIds.push(deliverable.id);
  }

  const inputRequestIds: string[] = [];
  for (const reqItem of inputRequests) {
    const recipients = reqItem.assignedContact?.userId
      ? [reqItem.assignedContact]
      : reqItem.client.contacts;

    for (const contact of recipients) {
      if (!contact.userId) continue;
      await notifyUser({
        agencyId: params.agencyId,
        userId: contact.userId,
        title: `Reminder: Client input overdue (${reqItem.title})`,
        body: `Please submit the requested information: ${reqItem.requiredInfo}`,
        linkUrl: "/portal/inputs",
        sendEmail: true,
        emailTo: contact.email,
      });
    }

    await prisma.clientInputRequest.update({
      where: { id: reqItem.id },
      data: {
        status: "OVERDUE",
        lastReminderAt: now,
      },
    });

    await recordBusinessEvent({
      agencyId: params.agencyId,
      projectId: reqItem.projectId,
      entityType: "ClientInputRequest",
      entityId: reqItem.id,
      eventType: "CLIENT_INPUT_REMINDER_SENT",
      actorId: params.actorId ?? null,
      metadata: {
        title: reqItem.title,
        dueAt: reqItem.dueAt,
        recipientCount: recipients.filter((c) => Boolean(c.userId)).length,
      },
      isClientVisible: true,
    });

    inputRequestIds.push(reqItem.id);
  }

  return {
    deliverablesReminded: deliverableIds.length,
    inputRequestsReminded: inputRequestIds.length,
    deliverableIds,
    inputRequestIds,
  };
}
