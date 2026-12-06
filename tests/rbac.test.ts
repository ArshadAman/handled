import { describe, it, expect, vi, beforeEach } from "vitest";
import type { AgencyRole } from "@prisma/client";

const { mockAuth, mockPrisma } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockPrisma: {
    agencyMembership: {
      findMany: vi.fn(),
    },
    clientContact: {
      findMany: vi.fn(),
    },
  },
}));

vi.mock("@/lib/auth", () => ({
  auth: mockAuth,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: mockPrisma,
}));

import {
  ApiError,
  hasPermission,
  requireAgencyContext,
  requireClientPortalContext,
  resolveAgencyMembership,
  resolveClientContact,
  resolvePermissions,
} from "@/lib/rbac";

describe("RBAC: multi-role permission resolution, tenant isolation & client portal restriction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("merges permissions across multiple AgencyRoles (multi-role union)", () => {
    const roles: AgencyRole[] = ["TEAM_MEMBER", "FINANCE"];
    const perms = resolvePermissions(roles);

    // From TEAM_MEMBER
    expect(perms.has("task:write")).toBe(true);
    expect(perms.has("deliverable:write")).toBe(true);
    // From FINANCE
    expect(perms.has("invoice:write")).toBe(true);
    expect(perms.has("invoice:send")).toBe(true);
    // Not granted to either TEAM_MEMBER or FINANCE
    expect(perms.has("team:manage")).toBe(false);
    expect(perms.has("request:convert")).toBe(false);
    expect(hasPermission(["PROJECT_MANAGER"], "invoice:send")).toBe(false);
    expect(hasPermission(["PROJECT_MANAGER", "FINANCE"], "invoice:send")).toBe(true);
  });

  it("enforces tenant isolation when resolving agency membership", () => {
    const memberships = [
      {
        id: "mem-1",
        agencyId: "agency-a",
        agencyName: "Agency A",
        agencySlug: "agency-a",
        roles: ["OWNER"] as AgencyRole[],
        isActive: true,
      },
      {
        id: "mem-2",
        agencyId: "agency-b",
        agencyName: "Agency B",
        agencySlug: "agency-b",
        roles: ["TEAM_MEMBER"] as AgencyRole[],
        isActive: false,
      },
    ];

    expect(resolveAgencyMembership(memberships, "agency-a").id).toBe("mem-1");

    // Cross-tenant access to an unowned agency must fail with 403 TENANT_FORBIDDEN
    expect(() => resolveAgencyMembership(memberships, "agency-c")).toThrowError(ApiError);
    try {
      resolveAgencyMembership(memberships, "agency-c");
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).status).toBe(403);
      expect((err as ApiError).code).toBe("TENANT_FORBIDDEN");
    }

    // Inactive membership in agency-b cannot be accessed
    expect(() => resolveAgencyMembership(memberships, "agency-b")).toThrowError(
      /Access denied for this agency/
    );
  });

  it("blocks unauthenticated users and agency-less users from agency context", async () => {
    mockAuth.mockResolvedValueOnce(null);
    await expect(requireAgencyContext()).rejects.toMatchObject({
      status: 401,
      code: "UNAUTHORIZED",
    });

    mockAuth.mockResolvedValueOnce({
      user: { id: "user-client", email: "client@acme.com", memberships: [], clientContacts: [] },
    });
    mockPrisma.agencyMembership.findMany.mockResolvedValueOnce([]);
    await expect(requireAgencyContext()).rejects.toMatchObject({
      status: 403,
      code: "FORBIDDEN",
    });
  });

  it("enforces required permission on requireAgencyContext", async () => {
    mockAuth.mockResolvedValueOnce({
      user: {
        id: "user-1",
        email: "tm@apex.in",
        name: "Dev",
        memberships: [
          {
            id: "mem-1",
            agencyId: "agency-1",
            agencyName: "Apex",
            agencySlug: "apex",
            roles: ["TEAM_MEMBER"],
            isActive: true,
          },
        ],
        clientContacts: [],
      },
    });

    await expect(
      requireAgencyContext({ agencyId: "agency-1", permission: "team:manage" })
    ).rejects.toMatchObject({
      status: 403,
      code: "INSUFFICIENT_PERMISSIONS",
    });
  });

  it("restricts client portal context to matching client/agency contact and blocks agency-only users", async () => {
    const contacts = [
      {
        id: "contact-1",
        agencyId: "agency-1",
        clientId: "client-1",
        clientName: "Acme Corp",
        name: "Asha",
        email: "asha@acme.com",
        isPrimary: true,
      },
    ];

    expect(resolveClientContact(contacts, { agencyId: "agency-1", clientId: "client-1" }).id).toBe(
      "contact-1"
    );

    // Cross-client or cross-agency portal access must throw PORTAL_FORBIDDEN
    expect(() =>
      resolveClientContact(contacts, { agencyId: "agency-1", clientId: "client-other" })
    ).toThrowError(ApiError);
    expect(() =>
      resolveClientContact(contacts, { agencyId: "agency-other", clientId: "client-1" })
    ).toThrowError(ApiError);

    // Agency-only user with no clientContacts cannot access Client Portal
    mockAuth.mockResolvedValueOnce({
      user: {
        id: "agency-user",
        email: "owner@apex.in",
        memberships: [
          {
            id: "mem-1",
            agencyId: "agency-1",
            agencyName: "Apex",
            agencySlug: "apex",
            roles: ["OWNER"],
            isActive: true,
          },
        ],
        clientContacts: [],
      },
    });
    mockPrisma.clientContact.findMany.mockResolvedValueOnce([]);

    await expect(requireClientPortalContext()).rejects.toMatchObject({
      status: 403,
      code: "PORTAL_FORBIDDEN",
    });
  });
});
