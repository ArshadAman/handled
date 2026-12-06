"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isSubmitting) return;

    setError(null);
    if (!email.trim()) {
      setError("Please enter your account email.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data?.error ?? "Unable to send reset instructions right now.");
        return;
      }

      setSent(true);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-between bg-canvas px-4 py-8 sm:px-6">
      <div className="mx-auto w-full max-w-md">
        <Link
          href="/login"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-1 text-sm font-medium text-muted hover:text-ink focus-visible:outline-none focus-visible:shadow-focus"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to sign in
        </Link>

        <Card className="mt-4" elevated>
          <CardHeader>
            <CardTitle>Reset your password</CardTitle>
            <CardDescription>
              Enter your email address and we&apos;ll send you a sign-in or password reset link.
            </CardDescription>
          </CardHeader>

          <CardContent>
            {sent ? (
              <div className="space-y-4">
                <div
                  role="status"
                  className="rounded-xl border border-emerald-border bg-emerald-bg p-4 text-sm text-emerald-text"
                >
                  <div className="flex items-center gap-2 font-semibold">
                    <MailCheck className="h-4 w-4" aria-hidden="true" />
                    <span>Check your inbox</span>
                  </div>
                  <p className="mt-1">
                    If an account exists for <span className="font-medium">{email}</span>,
                    we&apos;ve sent reset instructions.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSent(false);
                      setError(null);
                    }}
                  >
                    Try another email
                  </Button>
                  <Link
                    href="/login"
                    className="inline-flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-brand-primary hover:underline focus-visible:outline-none focus-visible:shadow-focus"
                  >
                    Return to sign in
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                {error ? (
                  <div
                    role="alert"
                    className="rounded-lg border border-rose-border bg-rose-bg px-3.5 py-2.5 text-sm text-rose-text"
                  >
                    {error}
                  </div>
                ) : null}

                <Input
                  label="Work email"
                  type="email"
                  name="email"
                  autoComplete="email"
                  placeholder="you@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />

                <Button
                  type="submit"
                  className="w-full"
                  isLoading={isSubmitting}
                  loadingText="Sending instructions..."
                >
                  Send reset link
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>

      <p className="mt-8 text-center text-xs text-muted">
        Handled by Cenvora · Client &amp; Agency Operations
      </p>
    </div>
  );
}
