import crypto from "crypto";
import type { ClientStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/rbac";
import { sendEmail } from "@/lib/email";
import { recordBusinessEvent } from "@/services/timeline.service";

export async function listClients(agencyId: string) {
  return prisma.client.findMany({
    where: { agencyId },
    include: {
      contacts: true,
      _count: {
        select: { projects: true, invoices: true, clientRequests: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getClientById(agencyId: string, clientId: string) {
  const client = await prisma.client.findFirst({
    where: { id: clientId, agencyId },
    include: {
      contacts: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
      invites: { where: { acceptedAt: null }, orderBy: { createdAt: "desc" } },
      projects: { orderBy: { updatedAt: "desc" } },
      invoices: { orderBy: { createdAt: "desc" } },
      communicationLogs: { orderBy: { occurredAt: "desc" }, take: 20 },
    },
  });

  if (!client) {
    throw new ApiError(404, "Client not found", "CLIENT_NOT_FOUND");
  }

  return client;
}

export async function createClient(input: {
  agencyId: string;
  actorId: string;
  name: string;
  companyName: string;
  email: string;
  phone?: string | null;
  notes?: string | null;
}) {
  const client = await prisma.client.create({
    data: {
      agencyId: input.agencyId,
      name: input.name.trim(),
      companyName: input.companyName.trim(),
      email: input.email.toLowerCase().trim(),
      phone: input.phone ?? null,
      notes: input.notes ?? null,
      contacts: {
        create: {
          agencyId: input.agencyId,
          name: input.name.trim(),
          email: input.email.toLowerCase().trim(),
          phone: input.phone ?? null,
          isPrimary: true,
        },
      },
    },
    include: { contacts: true },
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    entityType: "Client",
    entityId: client.id,
    eventType: "CLIENT_CREATED",
    actorId: input.actorId,
    metadata: { companyName: client.companyName, email: client.email },
  });

  return client;
}

export async function updateClient(
  agencyId: string,
  clientId: string,
  actorId: string,
  data: {
    name?: string;
    companyName?: string;
    email?: string;
    phone?: string | null;
    status?: ClientStatus;
    notes?: string | null;
  }
) {
  const existing = await prisma.client.findFirst({
    where: { id: clientId, agencyId },
  });
  if (!existing) {
    throw new ApiError(404, "Client not found", "CLIENT_NOT_FOUND");
  }

  const updated = await prisma.client.update({
    where: { id: existing.id },
    data: {
      ...(data.name !== undefined ? { name: data.name.trim() } : {}),
      ...(data.companyName !== undefined ? { companyName: data.companyName.trim() } : {}),
      ...(data.email !== undefined ? { email: data.email.toLowerCase().trim() } : {}),
      ...(data.phone !== undefined ? { phone: data.phone } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
      ...(data.notes !== undefined ? { notes: data.notes } : {}),
    },
  });

  await recordBusinessEvent({
    agencyId,
    entityType: "Client",
    entityId: updated.id,
    eventType: "CLIENT_UPDATED",
    actorId,
    metadata: { status: updated.status },
  });

  return updated;
}

export async function addClientContact(input: {
  agencyId: string;
  clientId: string;
  actorId: string;
  name: string;
  email: string;
  phone?: string | null;
  roleTitle?: string | null;
  isPrimary?: boolean;
}) {
  const client = await prisma.client.findFirst({
    where: { id: input.clientId, agencyId: input.agencyId },
  });
  if (!client) {
    throw new ApiError(404, "Client not found", "CLIENT_NOT_FOUND");
  }

  const contact = await prisma.clientContact.create({
    data: {
      agencyId: input.agencyId,
      clientId: input.clientId,
      name: input.name.trim(),
      email: input.email.toLowerCase().trim(),
      phone: input.phone ?? null,
      roleTitle: input.roleTitle ?? null,
      isPrimary: input.isPrimary ?? false,
    },
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    entityType: "ClientContact",
    entityId: contact.id,
    eventType: "CLIENT_CONTACT_ADDED",
    actorId: input.actorId,
    metadata: { clientId: input.clientId, email: contact.email },
  });

  return contact;
}

export async function inviteClientContact(input: {
  agencyId: string;
  clientId: string;
  invitedById: string;
  email: string;
}) {
  const client = await prisma.client.findFirst({
    where: { id: input.clientId, agencyId: input.agencyId },
    include: { agency: { select: { name: true } } },
  });
  if (!client) {
    throw new ApiError(404, "Client not found", "CLIENT_NOT_FOUND");
  }

  const email = input.email.toLowerCase().trim();
  const token = crypto.randomBytes(24).toString("hex");
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);

  const invite = await prisma.clientInvite.create({
    data: {
      agencyId: input.agencyId,
      clientId: input.clientId,
      email,
      token,
      invitedById: input.invitedById,
      expiresAt,
    },
  });

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const inviteUrl = `${baseUrl}/invite/${token}`;

  await sendEmail({
    to: email,
    subject: `${client.agency.name} invited you to your Client Portal`,
    html: `<p>You have been invited to access the client portal for <strong>${client.companyName}</strong> with ${client.agency.name}.</p><p><a href="${inviteUrl}">Accept Portal Invite</a></p>`,
    text: `Accept your client portal invite: ${inviteUrl}`,
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    entityType: "ClientInvite",
    entityId: invite.id,
    eventType: "CLIENT_PORTAL_INVITED",
    actorId: input.invitedById,
    metadata: { clientId: input.clientId, email },
  });

  return invite;
}
