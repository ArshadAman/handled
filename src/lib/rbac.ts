import { NextResponse } from "next/server";
import type { AgencyRole } from "@prisma/client";
import { ZodError } from "zod";
import { auth, type SessionClientContact, type SessionMembership } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export type Permission =
  | "agency:read"
  | "agency:write"
  | "team:read"
  | "team:manage"
  | "client:read"
  | "client:write"
  | "project:read"
  | "project:write"
  | "milestone:read"
  | "milestone:write"
  | "task:read"
  | "task:write"
  | "request:read"
  | "request:triage"
  | "request:convert"
  | "deliverable:read"
  | "deliverable:write"
  | "deliverable:share"
  | "meeting:read"
  | "meeting:write"
  | "meeting:review"
  | "communication:read"
  | "communication:write"
  | "communication:review"
  | "invoice:read"
  | "invoice:write"
  | "invoice:send"
  | "timeline:read";

const ROLE_PERMISSIONS: Record<AgencyRole, readonly Permission[]> = {
  OWNER: [
    "agency:read",
    "agency:write",
    "team:read",
    "team:manage",
    "client:read",
    "client:write",
    "project:read",
    "project:write",
    "milestone:read",
    "milestone:write",
    "task:read",
    "task:write",
    "request:read",
    "request:triage",
    "request:convert",
    "deliverable:read",
    "deliverable:write",
    "deliverable:share",
    "meeting:read",
    "meeting:write",
    "meeting:review",
    "communication:read",
    "communication:write",
    "communication:review",
    "invoice:read",
    "invoice:write",
    "invoice:send",
    "timeline:read",
  ],
  ADMIN: [
    "agency:read",
    "agency:write",
    "team:read",
    "team:manage",
    "client:read",
    "client:write",
    "project:read",
    "project:write",
    "milestone:read",
    "milestone:write",
    "task:read",
    "task:write",
    "request:read",
    "request:triage",
    "request:convert",
    "deliverable:read",
    "deliverable:write",
    "deliverable:share",
    "meeting:read",
    "meeting:write",
    "meeting:review",
    "communication:read",
    "communication:write",
    "communication:review",
    "invoice:read",
    "invoice:write",
    "invoice:send",
    "timeline:read",
  ],
  PROJECT_MANAGER: [
    "agency:read",
    "team:read",
    "client:read",
    "client:write",
    "project:read",
    "project:write",
    "milestone:read",
    "milestone:write",
    "task:read",
    "task:write",
    "request:read",
    "request:triage",
    "request:convert",
    "deliverable:read",
    "deliverable:write",
    "deliverable:share",
    "meeting:read",
    "meeting:write",
    "meeting:review",
    "communication:read",
    "communication:write",
    "communication:review",
    "invoice:read",
    "timeline:read",
  ],
  TEAM_MEMBER: [
    "agency:read",
    "team:read",
    "client:read",
    "project:read",
    "milestone:read",
    "task:read",
    "task:write",
    "request:read",
    "deliverable:read",
    "deliverable:write",
    "meeting:read",
    "meeting:write",
    "communication:read",
    "communication:write",
    "timeline:read",
  ],
  FINANCE: [
    "agency:read",
    "team:read",
    "client:read",
    "project:read",
    "invoice:read",
    "invoice:write",
    "invoice:send",
    "timeline:read",
  ],
};

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, message: string, code = "API_ERROR") {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export function resolvePermissions(roles: AgencyRole[]): Set<Permission> {
  const granted = new Set<Permission>();
  for (const role of roles) {
    const perms = ROLE_PERMISSIONS[role];
    if (perms) {
      for (const perm of perms) {
        granted.add(perm);
      }
    }
  }
  return granted;
}

export function hasPermission(roles: AgencyRole[], permission: Permission): boolean {
  return resolvePermissions(roles).has(permission);
}

export interface AgencyContext {
  userId: string;
  email: string;
  name: string | null;
  agencyId: string;
  membershipId: string;
  roles: AgencyRole[];
  permissions: Set<Permission>;
}

export interface ClientPortalContext {
  userId: string;
  email: string;
  name: string | null;
  agencyId: string;
  clientId: string;
  contactId: string;
  contactName: string;
}

export async function requireSession() {
  const session = await auth();
  if (!session?.user?.id) {
    throw new ApiError(401, "Authentication required", "UNAUTHORIZED");
  }
  return session;
}

export function resolveAgencyMembership(
  memberships: SessionMembership[],
  requestedAgencyId?: string | null
): SessionMembership {
  const active = memberships.filter((m) => m.isActive);
  if (active.length === 0) {
    throw new ApiError(403, "No active agency membership found", "FORBIDDEN");
  }

  if (requestedAgencyId) {
    const match = active.find((m) => m.agencyId === requestedAgencyId);
    if (!match) {
      throw new ApiError(403, "Access denied for this agency", "TENANT_FORBIDDEN");
    }
    return match;
  }

  return active[0];
}

export async function requireAgencyContext(options?: {
  agencyId?: string | null;
  permission?: Permission;
  roles?: AgencyRole[];
}): Promise<AgencyContext> {
  const session = await requireSession();
  let memberships = session.user.memberships ?? [];

  if (memberships.length === 0) {
    const dbMemberships = await prisma.agencyMembership.findMany({
      where: { userId: session.user.id, isActive: true },
      include: { agency: { select: { id: true, name: true, slug: true } } },
    });
    memberships = dbMemberships.map((m) => ({
      id: m.id,
      agencyId: m.agencyId,
      agencyName: m.agency.name,
      agencySlug: m.agency.slug,
      roles: m.roles,
      isActive: m.isActive,
    }));
  }

  const membership = resolveAgencyMembership(memberships, options?.agencyId);
  const permissions = resolvePermissions(membership.roles);

  if (options?.permission && !permissions.has(options.permission)) {
    throw new ApiError(
      403,
      `Missing required permission: ${options.permission}`,
      "INSUFFICIENT_PERMISSIONS"
    );
  }

  if (
    options?.roles &&
    options.roles.length > 0 &&
    !options.roles.some((r) => membership.roles.includes(r))
  ) {
    throw new ApiError(403, "Insufficient role privileges", "INSUFFICIENT_ROLE");
  }

  return {
    userId: session.user.id,
    email: session.user.email ?? "",
    name: session.user.name ?? null,
    agencyId: membership.agencyId,
    membershipId: membership.id,
    roles: membership.roles,
    permissions,
  };
}

export function resolveClientContact(
  contacts: SessionClientContact[],
  options?: { agencyId?: string | null; clientId?: string | null }
): SessionClientContact {
  if (contacts.length === 0) {
    throw new ApiError(403, "Client portal access required", "PORTAL_FORBIDDEN");
  }

  const match = contacts.find((c) => {
    if (options?.agencyId && c.agencyId !== options.agencyId) return false;
    if (options?.clientId && c.clientId !== options.clientId) return false;
    return true;
  });

  if (!match) {
    throw new ApiError(403, "Access denied for this client portal", "PORTAL_FORBIDDEN");
  }

  return match;
}

export async function requireClientPortalContext(options?: {
  agencyId?: string | null;
  clientId?: string | null;
}): Promise<ClientPortalContext> {
  const session = await requireSession();
  let contacts = session.user.clientContacts ?? [];

  if (contacts.length === 0) {
    const dbContacts = await prisma.clientContact.findMany({
      where: { userId: session.user.id },
      include: { client: { select: { id: true, name: true, companyName: true } } },
    });
    contacts = dbContacts.map((c) => ({
      id: c.id,
      agencyId: c.agencyId,
      clientId: c.clientId,
      clientName: c.client.companyName || c.client.name,
      name: c.name,
      email: c.email,
      isPrimary: c.isPrimary,
    }));
  }

  const contact = resolveClientContact(contacts, options);

  return {
    userId: session.user.id,
    email: session.user.email ?? contact.email,
    name: session.user.name ?? contact.name,
    agencyId: contact.agencyId,
    clientId: contact.clientId,
    contactId: contact.id,
    contactName: contact.name,
  };
}

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof ApiError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.status }
    );
  }

  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: "Validation failed",
        code: "VALIDATION_ERROR",
        issues: error.issues,
      },
      { status: 400 }
    );
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof (error as { code: unknown }).code === "string"
  ) {
    const prismaCode = (error as { code: string }).code;
    if (prismaCode === "P2002") {
      return NextResponse.json(
        { error: "Resource already exists", code: "CONFLICT" },
        { status: 409 }
      );
    }
    if (prismaCode === "P2025") {
      return NextResponse.json(
        { error: "Resource not found", code: "NOT_FOUND" },
        { status: 404 }
      );
    }
  }

  console.error("[api:error]", error);
  return NextResponse.json(
    { error: "Internal server error", code: "INTERNAL_ERROR" },
    { status: 500 }
  );
}
