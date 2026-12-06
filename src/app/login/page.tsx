"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import {
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { ClientPortalIllustration } from "@/components/brand/BrandIllustrations";

const TRUST_SIGNALS = [
  {
    icon: ShieldCheck,
    text: "Automatic routing to your agency workspace or client portal",
  },
  {
    icon: Sparkles,
    text: "Sign in with your password or a one-time magic link",
  },
  {
    icon: CheckCircle2,
    text: "Role-based permissions keep every client engagement isolated",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"password" | "magic">("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [magicSent, setMagicSent] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isSubmitting) return;

    setError(null);
    setMagicSent(false);

    if (!email.trim()) {
      setError("Please enter your work email.");
      return;
    }

    if (mode === "password" && !password) {
      setError("Please enter your password.");
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === "magic") {
        const res = await signIn("email", {
          email: email.trim(),
          redirect: false,
          callbackUrl: "/app",
        });

        if (res?.error) {
          setError(
            "Unable to send magic link. Please check your email or use password sign-in."
          );
        } else {
          setMagicSent(true);
        }
        return;
      }

      const res = await signIn("credentials", {
        email: email.trim(),
        password,
        redirect: false,
      });

      if (res?.error) {
        setError("Invalid email or password. Please try again.");
        return;
      }

      // Check session to route agency users to /app and client contacts to /portal
      const sessionRes = await fetch("/api/auth/session");
      if (sessionRes.ok) {
        const session = await sessionRes.json();
        const hasAgency =
          Array.isArray(session?.user?.memberships) &&
          session.user.memberships.length > 0;
        const hasClient =
          Array.isArray(session?.user?.clientContacts) &&
          session.user.clientContacts.length > 0;
        if (!hasAgency && hasClient) {
          router.push("/portal");
          router.refresh();
          return;
        }
      }

      router.push("/app");
      router.refresh();
    } catch {
      setError("Something went wrong while signing in. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-canvas lg:grid lg:grid-cols-12">
      {/* Left Studio Ink Brand Panel */}
      <aside className="flex flex-col justify-between bg-ink px-5 py-6 text-canvas sm:px-8 lg:col-span-5 lg:px-10 lg:py-10">
        <div>
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center rounded-lg px-1 focus-visible:outline-none focus-visible:shadow-focus"
          >
            <BrandLogo
              variant="compact"
              className="[&_span>span:first-child]:text-canvas [&_span>span:last-child]:text-ink-soft [&_svg_path:first-child]:fill-brand-border [&_svg_path:last-child]:fill-brand-soft"
            />
          </Link>

          <div className="mt-5 lg:mt-10">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-border">
              Welcome Back
            </p>
            <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-canvas lg:text-3xl">
              Step back into calm client delivery.
            </h1>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-soft">
              Review pending scope approvals, track deliverables, and stay aligned
              with your clients in one focused workspace.
            </p>
          </div>

          {/* Architectural Client Portal Illustration Card (Desktop) */}
          <div className="mt-8 hidden rounded-2xl border border-ink-soft/15 bg-surface/95 p-3 shadow-lg lg:block">
            <ClientPortalIllustration className="h-auto w-full" />
          </div>
        </div>

        {/* Trust Signals (Desktop) */}
        <ul className="mt-8 hidden space-y-3.5 border-t border-ink-soft/15 pt-6 lg:block">
          {TRUST_SIGNALS.map(({ icon: Icon, text }) => (
            <li
              key={text}
              className="flex items-center gap-3 text-sm text-ink-soft"
            >
              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-primary/25 text-brand-border">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>{text}</span>
            </li>
          ))}
        </ul>
      </aside>

      {/* Right Calm Form Surface */}
      <main className="flex flex-col justify-between bg-canvas px-4 py-8 sm:px-8 lg:col-span-7 lg:px-12 lg:py-12">
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center">
          <Card elevated>
            <CardHeader>
              <CardTitle className="text-xl font-bold">
                Sign in to Handled
              </CardTitle>
              <CardDescription>
                Access your agency workspace or client portal—we route you to the
                right view automatically.
              </CardDescription>
            </CardHeader>

            <CardContent>
              <div
                role="tablist"
                aria-label="Sign-in method"
                className="mb-5 grid grid-cols-2 gap-1.5 rounded-xl bg-subtle p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "password"}
                  onClick={() => {
                    setMode("password");
                    setError(null);
                    setMagicSent(false);
                  }}
                  className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:shadow-focus ${
                    mode === "password"
                      ? "bg-surface text-ink shadow-xs"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  <KeyRound className="h-4 w-4" aria-hidden="true" />
                  Password
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "magic"}
                  onClick={() => {
                    setMode("magic");
                    setError(null);
                    setMagicSent(false);
                  }}
                  className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:shadow-focus ${
                    mode === "magic"
                      ? "bg-surface text-ink shadow-xs"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  Magic Link
                </button>
              </div>

              {error ? (
                <div
                  role="alert"
                  className="mb-4 rounded-lg border border-rose-border bg-rose-bg px-3.5 py-2.5 text-sm text-rose-text"
                >
                  {error}
                </div>
              ) : null}

              {magicSent ? (
                <div
                  role="status"
                  className="mb-4 rounded-lg border border-emerald-border bg-emerald-bg px-3.5 py-3 text-sm text-emerald-text"
                >
                  Check your inbox! We sent a sign-in link to{" "}
                  <span className="font-semibold">{email}</span>.
                </div>
              ) : null}

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <Input
                  label="Work email"
                  type="email"
                  name="email"
                  autoComplete="email"
                  placeholder="you@agency.com"
                  helperText={
                    mode === "magic"
                      ? "We will email a one-time sign-in link—no password needed."
                      : undefined
                  }
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError(null);
                  }}
                  required
                />

                {mode === "password" ? (
                  <div className="space-y-1">
                    <Input
                      label="Password"
                      type="password"
                      name="password"
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (error) setError(null);
                      }}
                      required
                    />
                    <div className="flex justify-end">
                      <Link
                        href="/forgot-password"
                        className="inline-flex min-h-[44px] items-center rounded-md px-1.5 text-xs font-medium text-brand-primary hover:underline focus-visible:outline-none focus-visible:shadow-focus"
                      >
                        Forgot password?
                      </Link>
                    </div>
                  </div>
                ) : null}

                <Button
                  type="submit"
                  className="w-full"
                  isLoading={isSubmitting}
                  loadingText={
                    mode === "magic" ? "Sending link..." : "Signing in..."
                  }
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                >
                  {mode === "magic" ? "Email me a sign-in link" : "Sign in"}
                </Button>
              </form>

              <p className="mt-6 border-t border-subtle pt-4 text-center text-sm text-muted">
                New agency on Cenvora?{" "}
                <Link
                  href="/register"
                  className="inline-flex min-h-[44px] items-center rounded-md px-1 font-medium text-brand-primary hover:underline focus-visible:outline-none focus-visible:shadow-focus"
                >
                  Start your agency workspace
                </Link>
              </p>
            </CardContent>
          </Card>
        </div>

        <p className="mt-8 text-center text-xs text-muted">
          Handled by Cenvora · Part of the{" "}
          <a
            href="https://cenvora.co.in"
            target="_blank"
            rel="noreferrer"
            className="underline-offset-4 hover:text-ink hover:underline"
          >
            Cenvora
          </a>{" "}
          ecosystem
        </p>
      </main>
    </div>
  );
}
