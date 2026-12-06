"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";

export default function ResetPasswordPage() {
  const params = useParams<{ token: string }>();
  const token = typeof params?.token === "string" ? params.token : "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isSubmitting) return;

    setError(null);

    if (!token) {
      setError("Missing reset token. Please request a new reset link.");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data?.error ?? "Unable to reset password right now.");
        return;
      }

      setSuccess(true);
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
            <CardTitle>Set a new password</CardTitle>
            <CardDescription>
              Choose a strong password of at least 8 characters for your account.
            </CardDescription>
          </CardHeader>

          <CardContent>
            {success ? (
              <div className="space-y-4">
                <div
                  role="status"
                  className="rounded-xl border border-emerald-border bg-emerald-bg p-4 text-sm text-emerald-text"
                >
                  <div className="flex items-center gap-2 font-semibold">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>Password updated</span>
                  </div>
                  <p className="mt-1">
                    Your password has been reset. You can now sign in with your new
                    password.
                  </p>
                </div>

                <Link
                  href="/login"
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-brand-primary px-4 py-2.5 text-sm font-medium text-on-brand shadow-xs transition-colors duration-150 hover:bg-brand-hover focus-visible:outline-none focus-visible:shadow-focus focus-visible:ring-2 focus-visible:ring-brand-primary/30 motion-reduce:transition-none"
                >
                  Continue to sign in
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                {error ? (
                  <div
                    role="alert"
                    className="rounded-lg border border-rose-border bg-rose-bg px-3.5 py-2.5 text-sm text-rose-text"
                  >
                    <p>{error}</p>
                    <Link
                      href="/forgot-password"
                      className="mt-1 inline-flex min-h-[44px] items-center text-xs font-medium underline focus-visible:outline-none focus-visible:shadow-focus"
                    >
                      Request a new reset link
                    </Link>
                  </div>
                ) : null}

                <Input
                  label="New password"
                  type="password"
                  name="password"
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={8}
                  required
                />

                <Input
                  label="Confirm new password"
                  type="password"
                  name="confirmPassword"
                  autoComplete="new-password"
                  placeholder="Re-enter your new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  minLength={8}
                  required
                />

                <Button
                  type="submit"
                  className="w-full"
                  isLoading={isSubmitting}
                  loadingText="Updating password..."
                >
                  Reset password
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
