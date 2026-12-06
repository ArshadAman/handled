import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockPrisma, mockSendEmail } = vi.hoisted(() => {
  type StoredToken = { identifier: string; token: string; expires: Date };
  let tokenStore: StoredToken[] = [];

  const tx = {
    user: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    verificationToken: {
      delete: vi.fn(async ({ where }: { where: { identifier_token: { identifier: string; token: string } } }) => {
        const { identifier, token } = where.identifier_token;
        const idx = tokenStore.findIndex((t) => t.identifier === identifier && t.token === token);
        if (idx === -1) throw new Error("Record not found");
        const [removed] = tokenStore.splice(idx, 1);
        return removed;
      }),
    },
  };

  return {
    mockPrisma: {
      user: {
        findUnique: vi.fn(),
      },
      verificationToken: {
        deleteMany: vi.fn(async ({ where }: { where: { identifier: string } }) => {
          const before = tokenStore.length;
          tokenStore = tokenStore.filter((t) => t.identifier !== where.identifier);
          return { count: before - tokenStore.length };
        }),
        create: vi.fn(async ({ data }: { data: StoredToken }) => {
          tokenStore.push(data);
          return data;
        }),
        findFirst: vi.fn(
          async ({
            where,
          }: {
            where: {
              token: string;
              identifier: { startsWith: string };
              expires: { gt: Date };
            };
          }) => {
            return (
              tokenStore.find(
                (t) =>
                  t.token === where.token &&
                  t.identifier.startsWith(where.identifier.startsWith) &&
                  t.expires.getTime() > where.expires.gt.getTime()
              ) ?? null
            );
          }
        ),
      },
      $transaction: vi.fn(async (arg: unknown) => {
        if (typeof arg === "function") {
          return (arg as (t: typeof tx) => Promise<unknown>)(tx);
        }
        if (Array.isArray(arg)) {
          return Promise.all(arg);
        }
        throw new Error("Unsupported $transaction argument");
      }),
      __tx: tx,
      __resetStore: () => {
        tokenStore = [];
      },
      __getStore: () => tokenStore,
    },
    mockSendEmail: vi.fn(),
  };
});

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }));
vi.mock("@/lib/email", () => ({ sendEmail: mockSendEmail }));

import { POST as forgotPasswordPOST } from "@/app/api/auth/forgot-password/route";
import { POST as resetPasswordPOST } from "@/app/api/auth/reset-password/route";

function makeJsonRequest(url: string, body: unknown): Request {
  return new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Password reset token hashing, expiry rejection, and single-use consumption", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.__resetStore();
  });

  it("stores SHA-256 hash in VerificationToken while sending raw token in email", async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: "user-1",
      email: "alice@example.com",
      name: "Alice",
    });
    mockSendEmail.mockResolvedValueOnce({ ok: true });

    const res = await forgotPasswordPOST(
      makeJsonRequest("http://localhost/api/auth/forgot-password", {
        email: "Alice@Example.com",
      })
    );

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true });

    expect(mockSendEmail).toHaveBeenCalledTimes(1);
    const emailArg = mockSendEmail.mock.calls[0][0] as { text: string; html: string; to: string };
    expect(emailArg.to).toBe("alice@example.com");

    const match = emailArg.text.match(/\/reset-password\/([a-f0-9]{64})/);
    expect(match).not.toBeNull();
    const rawToken = match![1];
    const expectedHash = crypto.createHash("sha256").update(rawToken).digest("hex");

    const stored = mockPrisma.__getStore();
    expect(stored).toHaveLength(1);
    expect(stored[0].identifier).toBe("reset:alice@example.com");
    expect(stored[0].token).toBe(expectedHash);
    expect(stored[0].token).not.toBe(rawToken);
    expect(stored[0].expires.getTime()).toBeGreaterThan(Date.now());
  });

  it("returns 200 { ok: true } without creating token or sending email when user does not exist", async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(null);

    const res = await forgotPasswordPOST(
      makeJsonRequest("http://localhost/api/auth/forgot-password", {
        email: "unknown@example.com",
      })
    );

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true });
    expect(mockSendEmail).not.toHaveBeenCalled();
    expect(mockPrisma.__getStore()).toHaveLength(0);
  });

  it("rejects expired reset tokens with 400 and does not update password", async () => {
    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");

    await mockPrisma.verificationToken.create({
      data: {
        identifier: "reset:alice@example.com",
        token: tokenHash,
        expires: new Date(Date.now() - 60_000),
      },
    });

    const res = await resetPasswordPOST(
      makeJsonRequest("http://localhost/api/auth/reset-password", {
        token: rawToken,
        password: "NewSecurePassword123!",
      })
    );

    expect(res.status).toBe(400);
    const json = (await res.json()) as { error: string };
    expect(json.error).toMatch(/invalid or has expired/i);
    expect(mockPrisma.__tx.user.update).not.toHaveBeenCalled();
    expect(mockPrisma.__tx.verificationToken.delete).not.toHaveBeenCalled();
  });

  it("rejects invalid or non-reset VerificationTokens with 400", async () => {
    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");

    // Token with a non-reset identifier should not be accepted
    await mockPrisma.verificationToken.create({
      data: {
        identifier: "verify:alice@example.com",
        token: tokenHash,
        expires: new Date(Date.now() + 60_000),
      },
    });

    const res = await resetPasswordPOST(
      makeJsonRequest("http://localhost/api/auth/reset-password", {
        token: rawToken,
        password: "NewSecurePassword123!",
      })
    );

    expect(res.status).toBe(400);
    expect(mockPrisma.__tx.user.update).not.toHaveBeenCalled();
  });

  it("updates passwordHash and consumes token on first use, rejecting replay on second use", async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: "user-1",
      email: "alice@example.com",
      name: "Alice",
    });
    mockSendEmail.mockResolvedValueOnce({ ok: true });

    await forgotPasswordPOST(
      makeJsonRequest("http://localhost/api/auth/forgot-password", {
        email: "alice@example.com",
      })
    );

    const emailArg = mockSendEmail.mock.calls[0][0] as { text: string };
    const rawToken = emailArg.text.match(/\/reset-password\/([a-f0-9]{64})/)![1];

    mockPrisma.__tx.user.findUnique.mockResolvedValueOnce({ id: "user-1" });
    mockPrisma.__tx.user.update.mockResolvedValueOnce({ id: "user-1" });

    // First use succeeds
    const firstRes = await resetPasswordPOST(
      makeJsonRequest("http://localhost/api/auth/reset-password", {
        token: rawToken,
        password: "BrandNewPassword123!",
      })
    );

    expect(firstRes.status).toBe(200);
    await expect(firstRes.json()).resolves.toEqual({ ok: true });

    expect(mockPrisma.__tx.user.update).toHaveBeenCalledTimes(1);
    const updateCall = mockPrisma.__tx.user.update.mock.calls[0][0] as {
      where: { id: string };
      data: { passwordHash: string };
    };
    expect(updateCall.where).toEqual({ id: "user-1" });
    await expect(
      bcrypt.compare("BrandNewPassword123!", updateCall.data.passwordHash)
    ).resolves.toBe(true);

    expect(mockPrisma.__tx.verificationToken.delete).toHaveBeenCalledTimes(1);
    expect(mockPrisma.__getStore()).toHaveLength(0);

    // Second use with the same token is rejected (single-use consumption)
    const replayRes = await resetPasswordPOST(
      makeJsonRequest("http://localhost/api/auth/reset-password", {
        token: rawToken,
        password: "AnotherPassword456!",
      })
    );

    expect(replayRes.status).toBe(400);
    expect(mockPrisma.__tx.user.update).toHaveBeenCalledTimes(1);
  });
});
