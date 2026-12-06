import crypto from "crypto";
import bcrypt from "bcryptjs";
import type { AgencyRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/rbac";
import { sendEmail } from "@/lib/email";
import { recordBusinessEvent } from "@/services/timeline.service";

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || `agency-${Date.now()}`;
}

export async function registerAgencyWithOwner(input: {
  name: string;
  email: string;
  password: string;
  agencyName: string;
  defaultCurrency?: string;
}) {
  const normalizedEmail = input.email.toLowerCase().trim();
  const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (existing) {
    throw new ApiError(409, "An account with this email already exists", "EMAIL_EXISTS");
  }

  const passwordHash = await bcrypt.hash(input.password, 10);
  const baseSlug = slugify(input.agencyName);
  const existingSlug = await prisma.agency.findUnique({ where: { slug: baseSlug } });
  const slug = existingSlug ? `${baseSlug}-${crypto.randomBytes(3).toString("hex")}` : baseSlug;

  const result = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        name: input.name.trim(),
        email: normalizedEmail,
        passwordHash,
      },
    });

    const agency = await tx.agency.create({
      data: {
        name: input.agencyName.trim(),
        slug,
        defaultCurrency: input.defaultCurrency || "INR",
      },
    });

    const membership = await tx.agencyMembership.create({
      data: {
        agencyId: agency.id,
        userId: user.id,
        roles: ["OWNER"],
        isActive: true,
      },
    });

    return { user, agency, membership };
  });

  await recordBusinessEvent({
    agencyId: result.agency.id,
    entityType: "Agency",
    entityId: result.agency.id,
    eventType: "AGENCY_CREATED",
    actorId: result.user.id,
    metadata: { agencyName: result.agency.name },
  });

  return {
    user: {
      id: result.user.id,
      name: result.user.name,
      email: result.user.email,
    },
    agency: result.agency,
    membership: result.membership,
  };
}

export async function getAgencyDetails(agencyId: string) {
  const agency = await prisma.agency.findUnique({
    where: { id: agencyId },
    include: {
      memberships: {
        include: {
          user: {
            select: { id: true, name: true, email: true, image: true },
          },
        },
        orderBy: { createdAt: "asc" },
      },
      invites: {
        where: { acceptedAt: null },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!agency) {
    throw new ApiError(404, "Agency not found", "AGENCY_NOT_FOUND");
  }

  return agency;
}

export async function updateAgencyProfile(
  agencyId: string,
  actorId: string,
  data: {
    name?: string;
    defaultCurrency?: string;
    logoUrl?: string | null;
    website?: string | null;
  }
) {
  const updated = await prisma.agency.update({
    where: { id: agencyId },
    data: {
      ...(data.name !== undefined ? { name: data.name.trim() } : {}),
      ...(data.defaultCurrency !== undefined ? { defaultCurrency: data.defaultCurrency } : {}),
      ...(data.logoUrl !== undefined ? { logoUrl: data.logoUrl } : {}),
      ...(data.website !== undefined ? { website: data.website } : {}),
    },
  });

  await recordBusinessEvent({
    agencyId,
    entityType: "Agency",
    entityId: agencyId,
    eventType: "AGENCY_UPDATED",
    actorId,
    metadata: { name: updated.name, defaultCurrency: updated.defaultCurrency },
  });

  return updated;
}

export async function getAgencySetupChecklist(agencyId: string) {
  const [agency, teamCount, clientCount, projectCount, deliverableCount] = await Promise.all([
    prisma.agency.findUnique({ where: { id: agencyId } }),
    prisma.agencyMembership.count({ where: { agencyId, isActive: true } }),
    prisma.client.count({ where: { agencyId } }),
    prisma.project.count({ where: { agencyId } }),
    prisma.deliverable.count({ where: { agencyId } }),
  ]);

  if (!agency) {
    throw new ApiError(404, "Agency not found", "AGENCY_NOT_FOUND");
  }

  const steps = [
    {
      key: "profile",
      label: "Configure agency profile & currency",
      completed: Boolean(agency.name && agency.defaultCurrency),
    },
    {
      key: "client",
      label: "Add your first client",
      completed: clientCount > 0,
    },
    {
      key: "project",
      label: "Create an active project",
      completed: projectCount > 0,
    },
    {
      key: "deliverable",
      label: "Upload a deliverable for client review",
      completed: deliverableCount > 0,
    },
    {
      key: "team",
      label: "Invite a team member",
      completed: teamCount > 1,
    },
  ];

  const completedCount = steps.filter((s) => s.completed).length;

  return {
    steps,
    completedCount,
    totalCount: steps.length,
    percentComplete: Math.round((completedCount / steps.length) * 100),
  };
}

export async function inviteAgencyMember(input: {
  agencyId: string;
  invitedById: string;
  email: string;
  roles: AgencyRole[];
}) {
  const email = input.email.toLowerCase().trim();
  const token = crypto.randomBytes(24).toString("hex");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  const agency = await prisma.agency.findUnique({ where: { id: input.agencyId } });
  if (!agency) {
    throw new ApiError(404, "Agency not found", "AGENCY_NOT_FOUND");
  }

  const invite = await prisma.agencyInvite.create({
    data: {
      agencyId: input.agencyId,
      email,
      roles: input.roles.length > 0 ? input.roles : ["TEAM_MEMBER"],
      token,
      invitedById: input.invitedById,
      expiresAt,
    },
  });

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const inviteUrl = `${baseUrl}/invite/${token}`;

  await sendEmail({
    to: email,
    subject: `You are invited to join ${agency.name} on Handled by Cenvora`,
    html: `<p>You have been invited to join <strong>${agency.name}</strong>.</p><p><a href="${inviteUrl}">Accept Invitation</a></p>`,
    text: `You have been invited to join ${agency.name}. Accept at: ${inviteUrl}`,
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    entityType: "AgencyInvite",
    entityId: invite.id,
    eventType: "TEAM_MEMBER_INVITED",
    actorId: input.invitedById,
    metadata: { email, roles: invite.roles },
  });

  return invite;
}

export async function updateMembershipRoles(input: {
  agencyId: string;
  actorId: string;
  membershipId: string;
  roles?: AgencyRole[];
  isActive?: boolean;
}) {
  const existing = await prisma.agencyMembership.findFirst({
    where: { id: input.membershipId, agencyId: input.agencyId },
  });

  if (!existing) {
    throw new ApiError(404, "Membership not found", "MEMBERSHIP_NOT_FOUND");
  }

  const updated = await prisma.agencyMembership.update({
    where: { id: existing.id },
    data: {
      ...(input.roles !== undefined ? { roles: input.roles } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
    include: {
      user: { select: { id: true, name: true, email: true } },
    },
  });

  await recordBusinessEvent({
    agencyId: input.agencyId,
    entityType: "AgencyMembership",
    entityId: updated.id,
    eventType: "MEMBERSHIP_UPDATED",
    actorId: input.actorId,
    metadata: { roles: updated.roles, isActive: updated.isActive },
  });

  return updated;
}

export async function getInviteByToken(token: string) {
  const agencyInvite = await prisma.agencyInvite.findUnique({
    where: { token },
    include: { agency: { select: { id: true, name: true, slug: true } } },
  });

  if (agencyInvite) {
    return {
      kind: "agency" as const,
      id: agencyInvite.id,
      email: agencyInvite.email,
      agencyName: agencyInvite.agency.name,
      roles: agencyInvite.roles,
      expiresAt: agencyInvite.expiresAt,
      acceptedAt: agencyInvite.acceptedAt,
    };
  }

  const clientInvite = await prisma.clientInvite.findUnique({
    where: { token },
    include: {
      agency: { select: { id: true, name: true } },
      client: { select: { id: true, name: true, companyName: true } },
    },
  });

  if (clientInvite) {
    return {
      kind: "client" as const,
      id: clientInvite.id,
      email: clientInvite.email,
      agencyName: clientInvite.agency.name,
      clientName: clientInvite.client.companyName || clientInvite.client.name,
      expiresAt: clientInvite.expiresAt,
      acceptedAt: clientInvite.acceptedAt,
    };
  }

  throw new ApiError(404, "Invite not found or invalid", "INVITE_NOT_FOUND");
}

export async function acceptInviteByToken(input: {
  token: string;
  name: string;
  password?: string;
}) {
  const agencyInvite = await prisma.agencyInvite.findUnique({
    where: { token: input.token },
  });

  if (agencyInvite) {
    if (agencyInvite.acceptedAt) {
      throw new ApiError(400, "Invite has already been accepted", "INVITE_USED");
    }
    if (agencyInvite.expiresAt < new Date()) {
      throw new ApiError(400, "Invite has expired", "INVITE_EXPIRED");
    }

    const email = agencyInvite.email.toLowerCase().trim();
    const passwordHash = input.password ? await bcrypt.hash(input.password, 10) : undefined;

    const result = await prisma.$transaction(async (tx) => {
      let user = await tx.user.findUnique({ where: { email } });
      if (!user) {
        user = await tx.user.create({
          data: {
            email,
            name: input.name.trim(),
            passwordHash: passwordHash ?? null,
          },
        });
      } else if (passwordHash && !user.passwordHash) {
        user = await tx.user.update({
          where: { id: user.id },
          data: { passwordHash, name: user.name || input.name.trim() },
        });
      }

      const membership = await tx.agencyMembership.upsert({
        where: {
          agencyId_userId: {
            agencyId: agencyInvite.agencyId,
            userId: user.id,
          },
        },
        update: {
          roles: agencyInvite.roles,
          isActive: true,
        },
        create: {
          agencyId: agencyInvite.agencyId,
          userId: user.id,
          roles: agencyInvite.roles,
          isActive: true,
        },
      });

      await tx.agencyInvite.update({
        where: { id: agencyInvite.id },
        data: { acceptedAt: new Date() },
      });

      return { kind: "agency" as const, user, membership };
    });

    await recordBusinessEvent({
      agencyId: agencyInvite.agencyId,
      entityType: "AgencyMembership",
      entityId: result.membership.id,
      eventType: "TEAM_INVITE_ACCEPTED",
      actorId: result.user.id,
      metadata: { email },
    });

    return result;
  }

  const clientInvite = await prisma.clientInvite.findUnique({
    where: { token: input.token },
  });

  if (!clientInvite) {
    throw new ApiError(404, "Invite not found", "INVITE_NOT_FOUND");
  }
  if (clientInvite.acceptedAt) {
    throw new ApiError(400, "Invite has already been accepted", "INVITE_USED");
  }
  if (clientInvite.expiresAt < new Date()) {
    throw new ApiError(400, "Invite has expired", "INVITE_EXPIRED");
  }

  const email = clientInvite.email.toLowerCase().trim();
  const passwordHash = input.password ? await bcrypt.hash(input.password, 10) : undefined;

  const result = await prisma.$transaction(async (tx) => {
    let user = await tx.user.findUnique({ where: { email } });
    if (!user) {
      user = await tx.user.create({
        data: {
          email,
          name: input.name.trim(),
          passwordHash: passwordHash ?? null,
        },
      });
    } else if (passwordHash && !user.passwordHash) {
      user = await tx.user.update({
        where: { id: user.id },
        data: { passwordHash, name: user.name || input.name.trim() },
      });
    }

    let contact = await tx.clientContact.findFirst({
      where: {
        agencyId: clientInvite.agencyId,
        clientId: clientInvite.clientId,
        email,
      },
    });

    if (contact) {
      contact = await tx.clientContact.update({
        where: { id: contact.id },
        data: { userId: user.id, name: contact.name || input.name.trim() },
      });
    } else {
      contact = await tx.clientContact.create({
        data: {
          agencyId: clientInvite.agencyId,
          clientId: clientInvite.clientId,
          userId: user.id,
          name: input.name.trim(),
          email,
        },
      });
    }

    await tx.clientInvite.update({
      where: { id: clientInvite.id },
      data: { acceptedAt: new Date() },
    });

    return { kind: "client" as const, user, contact };
  });

  await recordBusinessEvent({
    agencyId: clientInvite.agencyId,
    entityType: "ClientContact",
    entityId: result.contact.id,
    eventType: "CLIENT_INVITE_ACCEPTED",
    actorId: result.user.id,
    metadata: { email, clientId: clientInvite.clientId },
  });

  return result;
}
