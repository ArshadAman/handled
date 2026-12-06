"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { ArrowRight, CheckCircle2, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";

interface InviteDetails {
  valid: boolean;
  type: "agency" | "client";
  email: string;
  agencyName: string;
  clientName?: string;
  roles?: string[];
  expiresAt?: string;
}

export default function AcceptInvitePage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const token = params?.token ?? "";

  const [invite, setInvite] = useState<InviteDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function fetchInvite() {
      if (!token) {
        setLoadError("Invalid invitation link.");
        setLoading(false);
        return;
      }

      try {
        const res = await fetch(`/api/invites/${encodeURIComponent(token)}`);
        const data = await res.json().catch(() => ({}));
        if (!active) return;

        if (!res.ok || !data?.valid) {
          setLoadError(data?.error ?? "This invitation has expired or is no longer valid.");
        } else {
          setInvite(data);
        }
      } catch {
        if (active) {
          setLoadError("Unable to verify invitation right now. Please try again.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchInvite();
    return () => {
      active = false;
    };
  }, [token]);

  async function handleAccept(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isSubmitting || !invite) return;

    setSubmitError(null);
    if (!name.trim()) {
      setSubmitError("Please enter your full name.");
      return;
    }
    if (password.length < 8) {
      setSubmitError("Please choose a password of at least 8 characters.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/invites/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          password,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSubmitError(data?.error ?? "Could not accept invitation. Please try again.");
        return;
      }

      const signInRes = await signIn("credentials", {
        email: invite.email,
        password,
        redirect: false,
      });

      if (signInRes?.error) {
        router.push("/login");
        return;
      }

      router.push(invite.type === "client" ? "/portal" : "/app");
      router.refresh();
    } catch {
      setSubmitError("Network error while accepting invitation.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-between bg-canvas px-4 py-8 sm:px-6">
      <div className="mx-auto w-full max-w-md">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center gap-2.5 rounded-lg px-1 focus-visible:outline-none focus-visible:shadow-focus"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-primary text-sm font-bold text-on-brand">
            C
          </span>
          <span className="text-base font-semibold tracking-tight text-ink">
            Handled <span className="font-normal text-muted">by Cenvora</span>
          </span>
        </Link>

        <Card className="mt-6" elevated>
          {loading ? (
            <CardContent className="space-y-4 pt-6">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-11 w-full" />
            </CardContent>
          ) : loadError || !invite ? (
            <CardContent className="pt-6 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-rose-bg text-rose-text">
                <ShieldAlert className="h-6 w-6" aria-hidden="true" />
              </div>
              <h1 className="text-lg font-semibold text-ink">Invitation unavailable</h1>
              <p className="mt-1.5 text-sm text-muted">
                {loadError ?? "This invite link is invalid or expired."}
              </p>
              <div className="mt-6">
                <Link
                  href="/login"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-brand-primary px-5 text-sm font-medium text-on-brand hover:bg-brand-hover focus-visible:outline-none focus-visible:shadow-focus"
                >
                  Go to Sign in
                </Link>
              </div>
            </CardContent>
          ) : (
            <>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={invite.type === "client" ? "emerald" : "brand"}>
                    {invite.type === "client" ? "Client Portal Invite" : "Agency Team Invite"}
                  </Badge>
                  <CheckCircle2 className="h-4 w-4 text-emerald-solid" aria-hidden="true" />
                </div>
                <CardTitle className="mt-2">
                  Join {invite.agencyName}
                </CardTitle>
                <CardDescription>
                  {invite.type === "client"
                    ? `You've been invited to the ${invite.clientName ?? "client"} portal as ${invite.email}.`
                    : `You've been invited to collaborate on ${invite.agencyName} as ${invite.email}.`}
                </CardDescription>
              </CardHeader>

              <CardContent>
                {submitError ? (
                  <div
                    role="alert"
                    className="mb-4 rounded-lg border border-rose-border bg-rose-bg px-3.5 py-2.5 text-sm text-rose-text"
                  >
                    {submitError}
                  </div>
                ) : null}

                <form onSubmit={handleAccept} className="space-y-4" noValidate>
                  <Input
                    label="Email address"
                    type="email"
                    value={invite.email}
                    disabled
                  />

                  <Input
                    label="Your full name"
                    type="text"
                    name="name"
                    autoComplete="name"
                    placeholder="Priya Menon"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />

                  <Input
                    label="Set a password"
                    type="password"
                    name="password"
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    helperText="Minimum 8 characters."
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (submitError) setSubmitError(null);
                    }}
                    required
                  />

                  <Button
                    type="submit"
                    className="w-full"
                    isLoading={isSubmitting}
                    loadingText="Joining workspace..."
                    rightIcon={<ArrowRight className="h-4 w-4" />}
                  >
                    Accept &amp; continue
                  </Button>
                </form>
              </CardContent>
            </>
          )}
        </Card>
      </div>

      <p className="mt-8 text-center text-xs text-muted">
        Handled by Cenvora · Client &amp; Agency Operations
      </p>
    </div>
  );
}
