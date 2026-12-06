import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";

const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
});

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, name: true },
    });

    if (user) {
      const rawToken = crypto.randomBytes(32).toString("hex");
      const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
      const identifier = `reset:${user.email}`;
      const expires = new Date(Date.now() + RESET_TOKEN_TTL_MS);

      await prisma.$transaction([
        prisma.verificationToken.deleteMany({
          where: { identifier },
        }),
        prisma.verificationToken.create({
          data: {
            identifier,
            token: tokenHash,
            expires,
          },
        }),
      ]);

      const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(
        /\/$/,
        ""
      );
      const resetUrl = `${appUrl}/reset-password/${rawToken}`;

      await sendEmail({
        to: user.email,
        subject: "Reset your password — Handled by Cenvora",
        html: `
          <div style="font-family: sans-serif; max-width: 520px; margin: 0 auto;">
            <h2>Reset your password</h2>
            <p>Hi ${user.name ? user.name : "there"},</p>
            <p>We received a request to reset your password for Handled by Cenvora. Click the button below to choose a new password:</p>
            <p><a href="${resetUrl}" style="display:inline-block;padding:12px 20px;background:#111827;color:#ffffff;text-decoration:none;border-radius:8px;">Reset password</a></p>
            <p style="color:#6b7280;font-size:13px;">This link expires in 1 hour. If you did not request a password reset, you can safely ignore this email.</p>
          </div>
        `,
        text: `Reset your password for Handled by Cenvora (expires in 1 hour): ${resetUrl}`,
      });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[auth:forgot-password]", error);
    return NextResponse.json({ ok: true });
  }
}
