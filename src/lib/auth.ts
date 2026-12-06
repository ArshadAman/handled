import NextAuth, { type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Resend from "next-auth/providers/resend";
import { PrismaAdapter } from "@auth/prisma-adapter";
import bcrypt from "bcryptjs";
import { z } from "zod";
import type { AgencyRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";

export interface SessionMembership {
  id: string;
  agencyId: string;
  agencyName: string;
  agencySlug: string;
  roles: AgencyRole[];
  isActive: boolean;
}

export interface SessionClientContact {
  id: string;
  agencyId: string;
  clientId: string;
  clientName: string;
  name: string;
  email: string;
  isPrimary: boolean;
}

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      memberships: SessionMembership[];
      clientContacts: SessionClientContact[];
    } & DefaultSession["user"];
  }
}

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

async function loadUserContext(userId: string): Promise<{
  memberships: SessionMembership[];
  clientContacts: SessionClientContact[];
}> {
  const [memberships, clientContacts] = await Promise.all([
    prisma.agencyMembership.findMany({
      where: { userId, isActive: true },
      include: {
        agency: {
          select: { id: true, name: true, slug: true },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.clientContact.findMany({
      where: { userId },
      include: {
        client: {
          select: { id: true, name: true, companyName: true },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  return {
    memberships: memberships.map((m) => ({
      id: m.id,
      agencyId: m.agencyId,
      agencyName: m.agency.name,
      agencySlug: m.agency.slug,
      roles: m.roles,
      isActive: m.isActive,
    })),
    clientContacts: clientContacts.map((c) => ({
      id: c.id,
      agencyId: c.agencyId,
      clientId: c.clientId,
      clientName: c.client.companyName || c.client.name,
      name: c.name,
      email: c.email,
      isPrimary: c.isPrimary,
    })),
  };
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  adapter: PrismaAdapter(prisma),
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/login",
    verifyRequest: "/login?verify=1",
    error: "/login",
  },
  providers: [
    Credentials({
      name: "Email & Password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(rawCredentials) {
        const parsed = credentialsSchema.safeParse(rawCredentials);
        if (!parsed.success) return null;

        const email = parsed.data.email.toLowerCase().trim();
        const user = await prisma.user.findUnique({
          where: { email },
        });

        if (!user || !user.passwordHash) {
          return null;
        }

        const isValid = await bcrypt.compare(parsed.data.password, user.passwordHash);
        if (!isValid) {
          return null;
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
        };
      },
    }),
    Resend({
      apiKey: process.env.RESEND_API_KEY || "dev-console-fallback",
      from: process.env.EMAIL_FROM || "Handled by Cenvora <noreply@cenvora.co.in>",
      async sendVerificationRequest({ identifier, url }) {
        await sendEmail({
          to: identifier,
          subject: "Sign in to Handled by Cenvora",
          html: `
            <div style="font-family: sans-serif; max-width: 520px; margin: 0 auto;">
              <h2>Sign in to Handled by Cenvora</h2>
              <p>Click the link below to sign in to your workspace:</p>
              <p><a href="${url}" style="display:inline-block;padding:12px 20px;background:#111827;color:#ffffff;text-decoration:none;border-radius:8px;">Sign in</a></p>
              <p style="color:#6b7280;font-size:13px;">If you did not request this email, you can safely ignore it.</p>
            </div>
          `,
          text: `Sign in to Handled by Cenvora: ${url}`,
        });
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user?.id) {
        token.sub = user.id;
      }
      if (token.sub) {
        const context = await loadUserContext(token.sub);
        token.memberships = context.memberships;
        token.clientContacts = context.clientContacts;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;
        session.user.memberships =
          (token.memberships as SessionMembership[] | undefined) ?? [];
        session.user.clientContacts =
          (token.clientContacts as SessionClientContact[] | undefined) ?? [];
      }
      return session;
    },
  },
});
