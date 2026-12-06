"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Lock,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input, Select } from "@/components/ui/Input";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { HeroWorkflowIllustration } from "@/components/brand/BrandIllustrations";
import { MOTION_DURATION, MOTION_EASING } from "@/lib/motion";

type WizardStep = 1 | 2 | 3;

const STEP_META: Record<
  WizardStep,
  { title: string; subtitle: string; label: string }
> = {
  1: {
    label: "About you",
    title: "Let’s start with you",
    subtitle: "Tell us who is setting up the studio workspace.",
  },
  2: {
    label: "Your agency",
    title: "Name your agency",
    subtitle: "Shown to your team and on every client-facing invoice.",
  },
  3: {
    label: "Security & launch",
    title: "Secure and launch",
    subtitle: "Set a password to protect your workspace and client portals.",
  },
};

const CURRENCY_LABELS: Record<string, string> = {
  INR: "INR ₹",
  USD: "USD $",
  EUR: "EUR €",
  GBP: "GBP £",
};

const TRUST_SIGNALS = [
  {
    icon: ShieldCheck,
    text: "Strict agency & client tenant isolation from day one",
  },
  {
    icon: Sparkles,
    text: "Scope changes, approvals, and invoices in one calm flow",
  },
  {
    icon: Building2,
    text: "Built for 3–30 person creative & digital agencies",
  },
];

export default function RegisterPage() {
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();

  const [step, setStep] = useState<WizardStep>(1);
  const [direction, setDirection] = useState<1 | -1>(1);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [agencyName, setAgencyName] = useState("");
  const [defaultCurrency, setDefaultCurrency] = useState("INR");
  const [password, setPassword] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasMinPasswordLength = password.length >= 8;

  function validateStep(targetStep: WizardStep): string | null {
    if (targetStep === 1) {
      if (!name.trim()) {
        return "Please enter your full name.";
      }
      if (!email.trim()) {
        return "Please enter your work email.";
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        return "Please enter a valid work email address.";
      }
    }

    if (targetStep === 2) {
      if (!agencyName.trim()) {
        return "Please enter your agency name.";
      }
    }

    if (targetStep === 3) {
      if (!password) {
        return "Please create a password.";
      }
      if (password.length < 8) {
        return "Password must be at least 8 characters.";
      }
    }

    return null;
  }

  function handleNext() {
    if (isSubmitting) return;
    const validationError = validateStep(step);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    if (step < 3) {
      setDirection(1);
      setStep((prev) => (prev + 1) as WizardStep);
    }
  }

  function handleBack() {
    if (isSubmitting || step === 1) return;
    setError(null);
    setDirection(-1);
    setStep((prev) => (prev - 1) as WizardStep);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isSubmitting) return;

    if (step < 3) {
      handleNext();
      return;
    }

    const validationError = validateStep(3);
    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
          agencyName: agencyName.trim(),
          defaultCurrency,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error ?? "Unable to create workspace. Please try again.");
        return;
      }

      const signInRes = await signIn("credentials", {
        email: email.trim(),
        password,
        redirect: false,
      });

      if (signInRes?.error) {
        router.push("/login");
        return;
      }

      router.push("/app");
      router.refresh();
    } catch {
      setError("Network error while creating your workspace. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const currentMeta = STEP_META[step];
  const progressPercent = (step / 3) * 100;

  const stepVariants = shouldReduceMotion
    ? {
        initial: { opacity: 1, x: 0 },
        animate: { opacity: 1, x: 0 },
        exit: { opacity: 1, x: 0 },
      }
    : {
        initial: { opacity: 0, x: direction * 14 },
        animate: {
          opacity: 1,
          x: 0,
          transition: {
            duration: MOTION_DURATION.normal,
            ease: MOTION_EASING.enter,
          },
        },
        exit: {
          opacity: 0,
          x: direction * -14,
          transition: {
            duration: MOTION_DURATION.fast,
            ease: MOTION_EASING.exit,
          },
        },
      };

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
              Agency Workspace Setup
            </p>
            <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-canvas lg:text-3xl">
              Client operations, handled with quiet precision.
            </h1>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-soft">
              Give your team one calm place to scope deliverables, capture client
              approvals, and get paid on time—without spreadsheet chaos.
            </p>
          </div>

          {/* Architectural Illustration Card (Desktop) */}
          <div className="mt-8 hidden rounded-2xl border border-ink-soft/15 bg-surface/95 p-3 shadow-lg lg:block">
            <HeroWorkflowIllustration className="h-auto w-full" />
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
          <Card elevated className="overflow-hidden">
            {/* Step Progress Header */}
            <div className="border-b border-subtle bg-surface px-5 pt-5 pb-4 sm:px-6 sm:pt-6">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold uppercase tracking-[0.1em] text-brand-primary">
                  Step {step} of 3 · {currentMeta.label}
                </span>
                <span className="text-xs font-medium text-muted">
                  Under 2 minutes
                </span>
              </div>

              {/* 3-Segment Visual Progress Bar */}
              <div
                className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-subtle"
                role="progressbar"
                aria-valuenow={step}
                aria-valuemin={1}
                aria-valuemax={3}
                aria-label={`Registration progress: step ${step} of 3`}
              >
                <div
                  className="h-full rounded-full bg-brand-primary transition-all duration-250 motion-reduce:transition-none"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              <h2 className="mt-4 text-xl font-bold tracking-tight text-ink">
                {currentMeta.title}
              </h2>
              <p className="mt-1 text-sm text-muted">{currentMeta.subtitle}</p>
            </div>

            <CardContent className="pt-5 sm:pt-6">
              {error ? (
                <div
                  role="alert"
                  className="mb-4 rounded-lg border border-rose-border bg-rose-bg px-3.5 py-2.5 text-sm text-rose-text"
                >
                  {error}
                </div>
              ) : null}

              <form onSubmit={handleSubmit} noValidate>
                <AnimatePresence mode="wait" initial={false}>
                  {step === 1 ? (
                    <motion.div
                      key="step-1"
                      variants={stepVariants}
                      initial="initial"
                      animate="animate"
                      exit="exit"
                      className="space-y-4"
                    >
                      <Input
                        label="Your full name"
                        type="text"
                        name="name"
                        autoComplete="name"
                        autoFocus
                        placeholder="Aarav Sharma"
                        value={name}
                        onChange={(e) => {
                          setName(e.target.value);
                          if (error) setError(null);
                        }}
                        required
                      />

                      <Input
                        label="Work email"
                        type="email"
                        name="email"
                        autoComplete="email"
                        placeholder="aarav@apexdigital.in"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (error) setError(null);
                        }}
                        required
                      />

                      <div className="pt-2">
                        <Button
                          type="button"
                          onClick={handleNext}
                          className="w-full"
                          rightIcon={<ArrowRight className="h-4 w-4" />}
                        >
                          Next
                        </Button>
                      </div>
                    </motion.div>
                  ) : null}

                  {step === 2 ? (
                    <motion.div
                      key="step-2"
                      variants={stepVariants}
                      initial="initial"
                      animate="animate"
                      exit="exit"
                      className="space-y-4"
                    >
                      <Input
                        label="Agency name"
                        type="text"
                        name="agencyName"
                        autoFocus
                        placeholder="Apex Digital Studio"
                        helperText="You can update your studio name and branding anytime."
                        value={agencyName}
                        onChange={(e) => {
                          setAgencyName(e.target.value);
                          if (error) setError(null);
                        }}
                        required
                      />

                      <Select
                        label="Default currency"
                        name="defaultCurrency"
                        helperText="INR is default; bill global clients in USD, EUR, or GBP anytime."
                        value={defaultCurrency}
                        onChange={(e) => setDefaultCurrency(e.target.value)}
                      >
                        <option value="INR">INR — Indian Rupee (₹)</option>
                        <option value="USD">USD — US Dollar ($)</option>
                        <option value="EUR">EUR — Euro (€)</option>
                        <option value="GBP">GBP — British Pound (£)</option>
                      </Select>

                      <div className="flex items-center gap-3 pt-2">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={handleBack}
                          leftIcon={<ArrowLeft className="h-4 w-4" />}
                          className="shrink-0"
                        >
                          Back
                        </Button>
                        <Button
                          type="button"
                          onClick={handleNext}
                          className="flex-1"
                          rightIcon={<ArrowRight className="h-4 w-4" />}
                        >
                          Next
                        </Button>
                      </div>
                    </motion.div>
                  ) : null}

                  {step === 3 ? (
                    <motion.div
                      key="step-3"
                      variants={stepVariants}
                      initial="initial"
                      animate="animate"
                      exit="exit"
                      className="space-y-4"
                    >
                      {/* Compact Workspace Summary Pill */}
                      <div className="rounded-xl border border-brand-border bg-brand-subtle/60 px-3.5 py-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-ink">
                              {agencyName.trim()}
                            </p>
                            <p className="truncate text-xs text-muted">
                              {email.trim()}
                            </p>
                          </div>
                          <span className="inline-flex shrink-0 items-center rounded-full border border-brand-border bg-surface px-2.5 py-0.5 text-xs font-semibold text-brand-primary">
                            {CURRENCY_LABELS[defaultCurrency] ?? defaultCurrency}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Input
                          label="Password"
                          type="password"
                          name="password"
                          autoComplete="new-password"
                          autoFocus
                          placeholder="Create a strong password"
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            if (error) setError(null);
                          }}
                          required
                        />

                        {/* Live Visual Length Check */}
                        <div className="flex items-center gap-2 text-xs">
                          <span
                            className={`inline-flex h-4 w-4 items-center justify-center rounded-full transition-colors ${
                              hasMinPasswordLength
                                ? "bg-emerald-solid text-on-brand"
                                : "bg-subtle text-muted"
                            }`}
                            aria-hidden="true"
                          >
                            {hasMinPasswordLength ? (
                              <Check className="h-2.5 w-2.5" />
                            ) : (
                              <Lock className="h-2.5 w-2.5" />
                            )}
                          </span>
                          <span
                            className={
                              hasMinPasswordLength
                                ? "font-medium text-emerald-text"
                                : "text-muted"
                            }
                          >
                            At least 8 characters{" "}
                            {password.length > 0 && !hasMinPasswordLength
                              ? `(${password.length}/8)`
                              : ""}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 pt-2">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={handleBack}
                          disabled={isSubmitting}
                          leftIcon={<ArrowLeft className="h-4 w-4" />}
                          className="shrink-0"
                        >
                          Back
                        </Button>
                        <Button
                          type="submit"
                          className="flex-1"
                          isLoading={isSubmitting}
                          loadingText="Launching workspace..."
                          rightIcon={<ArrowRight className="h-4 w-4" />}
                        >
                          Launch workspace
                        </Button>
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </form>

              <p className="mt-6 border-t border-subtle pt-4 text-center text-sm text-muted">
                Already have an account?{" "}
                <Link
                  href="/login"
                  className="inline-flex min-h-[44px] items-center rounded-md px-1 font-medium text-brand-primary hover:underline focus-visible:outline-none focus-visible:shadow-focus"
                >
                  Sign in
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
