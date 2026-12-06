import { prisma } from "@/lib/prisma";
import { getNotificationsQueue } from "@/lib/queue";

export interface NotifyUserInput {
  agencyId: string;
  userId: string;
  title: string;
  body: string;
  linkUrl?: string;
  sendEmail?: boolean;
  emailTo?: string;
}

export async function notifyUser(input: NotifyUserInput) {
  const notification = await prisma.notification.create({
    data: {
      agencyId: input.agencyId,
      userId: input.userId,
      title: input.title,
      body: input.body,
      linkUrl: input.linkUrl ?? null,
    },
  });

  if (input.sendEmail) {
    try {
      const queue = getNotificationsQueue();
      await queue.add("send-notification-email", {
        agencyId: input.agencyId,
        userId: input.userId,
        title: input.title,
        body: input.body,
        linkUrl: input.linkUrl,
        sendEmail: true,
        emailTo: input.emailTo,
      });
    } catch (err) {
      console.warn("[notification:queue-fallback] Could not enqueue email job:", err);
    }
  }

  return notification;
}

export async function listNotifications(params: {
  agencyId: string;
  userId: string;
  unreadOnly?: boolean;
  limit?: number;
}) {
  const [items, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: {
        agencyId: params.agencyId,
        userId: params.userId,
        ...(params.unreadOnly ? { isRead: false } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: params.limit ?? 30,
    }),
    prisma.notification.count({
      where: {
        agencyId: params.agencyId,
        userId: params.userId,
        isRead: false,
      },
    }),
  ]);

  return { items, unreadCount };
}

export async function markNotificationRead(params: {
  agencyId: string;
  userId: string;
  notificationId: string;
}) {
  const existing = await prisma.notification.findFirst({
    where: {
      id: params.notificationId,
      agencyId: params.agencyId,
      userId: params.userId,
    },
  });

  if (!existing) {
    return null;
  }

  return prisma.notification.update({
    where: { id: existing.id },
    data: {
      isRead: true,
      readAt: existing.readAt ?? new Date(),
    },
  });
}

export async function markAllNotificationsRead(params: {
  agencyId: string;
  userId: string;
}) {
  return prisma.notification.updateMany({
    where: {
      agencyId: params.agencyId,
      userId: params.userId,
      isRead: false,
    },
    data: {
      isRead: true,
      readAt: new Date(),
    },
  });
}
