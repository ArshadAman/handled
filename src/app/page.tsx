import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  FolderKanban,
  Layers,
  Lock,
  MessageSquareText,
  Mic,
  ReceiptIndianRupee,
  ShieldCheck,
  Video,
} from "lucide-react";
import { RevealOnScroll } from "@/components/motion/RevealOnScroll";
import { MotionPress } from "@/components/motion/MotionPress";
import { Badge } from "@/components/ui/Badge";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { ProductScreenshotShowcase } from "@/components/landing/ProductScreenshotShowcase";

const WORKFLOW_PILLARS = [
  {
    icon: FolderKanban,
    eyebrow: "Client Portal",
    title: "One calm link for every client project",
    description:
      "Give clients a dedicated portal to check project progress, review files, and view invoices—without exposing internal team tasks or Slack-style noise.",
    badge: "Client-Visible Only",
    variant: "emerald" as const,
  },
  {
    icon: FileCheck2,
    eyebrow: "Deliverable Approvals",
    title: "Versioned v1, v2 sign-offs with an immutable trail",
    description:
      "Share versioned deliverables, collect one-click approvals or structured change requests, and keep every client decision logged with timestamps.",
    badge: "v2 · Approved",
    variant: "brand" as const,
  },
  {
    icon: Layers,
    eyebrow: "Scope & Request Triage",
    title: "Stop free scope creep before delivery starts",
    description:
      "Classify every incoming client request as In-Scope, Additional Work, or Pricing Required, then convert approved items into tracked tasks in one click.",
    badge: "In-Scope · Pricing Required",
    variant: "rose" as const,
  },
  {
    icon: Video,
    eyebrow: "Agora Meetings + Gemini AI",
    title: "Consent-recorded calls with AI drafts you review first",
    description:
      "Run Agora video calls with an explicit consent banner. Gemini AI extracts summaries and action items into a private Draft until your team publishes them.",
    badge: "Draft — Awaiting Review",
    variant: "amber" as const,
  },
  {
    icon: MessageSquareText,
    eyebrow: "WhatsApp & Voice Recaps",
    title: "Capture off-platform client decisions in seconds",
    description:
      "Log important WhatsApp threads to the project timeline or record a 30-second voice recap for AI structuring—so verbal promises never get lost.",
    badge: "Timeline Logged",
    variant: "neutral" as const,
  },
  {
    icon: ReceiptIndianRupee,
    eyebrow: "INR & Global Invoicing",
    title: "Close the loop from approved work to paid invoice",
    description:
      "Issue clean, GST-ready INR invoices by default—or bill global retainers in USD, EUR, or GBP—with live payment status visible inside the Client Portal.",
    badge: "INR · USD · EUR · GBP",
    variant: "emerald" as const,
  },
];

const AGENCY_SIDE = [
  "Role-based access for Owner, Admin, PM, Team, and Finance",
  "Internal task boards, blockers, and scope-creep triage",
  "Private Gemini AI meeting drafts and voice recaps before publishing",
  "Append-only activity log across every project and client",
];

const CLIENT_SIDE = [
  "Clean project status without internal team chatter",
  "One-click deliverable approvals and structured revision notes",
  "Guided request submission with transparent scope classification",
  "Published meeting summaries, action items, and live invoices",
];

const AGENCY_FAQS = [
  {
    question: "Will our clients actually log into a portal instead of texting us?",
    answer:
      "Yes, because the Client Portal removes friction. Clients get a single clean space for deliverable sign-offs, published meeting notes, and invoices—no complex project management boards to learn.",
  },
  {
    question: "Our clients already message us on WhatsApp. Does this replace it?",
    answer:
      "No—it works alongside WhatsApp. Keep chatting where clients are comfortable, then log key WhatsApp decisions or record a quick voice recap into Handled so scope, approvals, and billing stay accurate.",
  },
  {
    question: "What happens if a client declines recording on an Agora video call?",
    answer:
      "The meeting continues without interruption. Recording is strictly consent-gated: if anyone declines, recording stays off and the call is never blocked.",
  },
  {
    question: "Can AI summaries or internal notes accidentally reach a client?",
    answer:
      "Never. Gemini AI meeting summaries and action items always land in a private Draft state inside your Agency Workspace. Clients only see what a team member explicitly publishes.",
  },
  {
    question: "We are an Indian agency with overseas clients. How does billing work?",
    answer:
      "Every workspace defaults to INR (₹) for domestic retainers and projects, while letting you create and track client-visible invoices in USD, EUR, or GBP whenever you bill globally.",
  },
  {
    question: "Is our agency data isolated from other agencies on the platform?",
    answer:
      "Yes. Handled by Cenvora is built with strict multi-tenant isolation—each agency's projects, deliverables, AI drafts, and client contacts are completely separated.",
  },
];

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
};

export default function LandingPage() {
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": "https://cenvora.co.in/#organization",
        name: "Cenvora",
        url: "https://cenvora.co.in",
        brand: {
          "@type": "Brand",
          name: "Handled by Cenvora",
        },
      },
      {
        "@type": "SoftwareApplication",
        "@id": "https://cenvora.co.in/#software",
        name: "Handled by Cenvora",
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        url: "https://cenvora.co.in",
        description:
          "Multi-tenant agency operations platform and client portal for 3–30 person digital and software agencies, uniting scope triage, versioned deliverable approvals, consent-recorded Agora meetings with Gemini AI summaries, WhatsApp logs, and INR/global invoicing.",
        publisher: {
          "@id": "https://cenvora.co.in/#organization",
        },
        featureList: WORKFLOW_PILLARS.map((pillar) => `${pillar.eyebrow}: ${pillar.title}`),
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "INR",
          availability: "https://schema.org/InStock",
          url: "https://cenvora.co.in/register",
        },
      },
      {
        "@type": "FAQPage",
        "@id": "https://cenvora.co.in/#faq",
        mainEntity: AGENCY_FAQS.map((faq) => ({
          "@type": "Question",
          name: faq.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: faq.answer,
          },
        })),
      },
    ],
  };

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-subtle bg-canvas/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center rounded-lg px-1 focus-visible:outline-none focus-visible:shadow-focus"
          >
            <BrandLogo variant="compact" />
          </Link>

          <nav aria-label="Primary navigation" className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/portal"
              className="hidden min-h-[44px] items-center rounded-lg px-3 text-sm font-medium text-muted transition-colors hover:bg-subtle hover:text-ink focus-visible:outline-none focus-visible:shadow-focus sm:inline-flex"
            >
              Client Portal
            </Link>
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center rounded-lg px-3.5 text-sm font-medium text-ink transition-colors hover:bg-subtle focus-visible:outline-none focus-visible:shadow-focus"
            >
              Sign in
            </Link>
            <MotionPress>
              <Link
                href="/register"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-brand-primary px-4 text-sm font-medium text-on-brand shadow-xs transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:shadow-focus"
              >
                <span>Start free</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </MotionPress>
          </nav>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section
          aria-labelledby="hero-heading"
          className="mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 sm:pb-24 sm:pt-20 lg:px-8"
        >
          <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-7">
              <h1
                id="hero-heading"
                className="text-3xl font-bold tracking-tight text-ink sm:text-4xl lg:text-[2.85rem] lg:leading-[1.12]"
              >
                Turn scattered client messages into approved deliverables and paid invoices
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
                The client portal and operations workspace for 3–30 person digital agencies—uniting
                scope triage, versioned sign-offs, consent-recorded AI calls, WhatsApp logs, and INR billing.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <MotionPress>
                  <Link
                    href="/register"
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-lg bg-brand-primary px-6 text-base font-medium text-on-brand shadow-sm transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:shadow-focus"
                  >
                    <span>Start your agency workspace</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </MotionPress>
                <Link
                  href="/login"
                  className="inline-flex min-h-[48px] items-center rounded-lg border border-strong bg-surface px-5 text-base font-medium text-ink shadow-xs transition-colors hover:bg-subtle focus-visible:outline-none focus-visible:shadow-focus"
                >
                  Sign in
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-text" aria-hidden="true" />
                  Strict agency &amp; client isolation
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                  Consent-gated AI recording
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ReceiptIndianRupee className="h-4 w-4 text-muted" aria-hidden="true" />
                  INR &amp; multi-currency ready
                </span>
              </div>
            </div>

            {/* Live Product Screenshot Preview */}
            <div className="lg:col-span-5">
              <div
                role="region"
                aria-label="Live Handled by Cenvora agency dashboard screenshot"
                className="overflow-hidden rounded-2xl border border-subtle bg-surface shadow-md"
              >
                <div className="flex items-center justify-between border-b border-subtle bg-subtle/50 px-4 py-2.5">
                  <span className="font-mono text-[11px] text-muted">
                    cenvora.co.in/app
                  </span>
                  <Badge variant="emerald" dot>
                    Live Workspace
                  </Badge>
                </div>
                <Image
                  src="/screenshots/dashboard.png"
                  alt="Handled by Cenvora live agency dashboard showing active clients, projects, open requests, and INR receivables"
                  width={2880}
                  height={1800}
                  quality={100}
                  unoptimized
                  priority
                  className="h-auto w-full object-cover object-top"
                />
              </div>
            </div>
          </div>

          <RevealOnScroll delay={0.12}>
            <div className="mt-14">
              <ProductScreenshotShowcase />
            </div>
          </RevealOnScroll>
        </section>

        {/* Workflow Pillars */}
        <section
          id="features"
          aria-labelledby="features-heading"
          className="border-t border-subtle bg-surface py-16 sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <RevealOnScroll>
              <div className="max-w-2xl">
                <p className="font-mono text-xs uppercase tracking-wider text-brand-primary">
                  The Operating System
                </p>
                <h2
                  id="features-heading"
                  className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl"
                >
                  Every client interaction, structured from first brief to paid invoice
                </h2>
                <p className="mt-3 text-base text-muted">
                  Designed so account managers stay calm, delivery teams know what is
                  in-scope, and clients always know where things stand.
                </p>
              </div>
            </RevealOnScroll>

            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {WORKFLOW_PILLARS.map((pillar, index) => {
                const Icon = pillar.icon;
                return (
                  <RevealOnScroll key={pillar.eyebrow} delay={index * 0.06}>
                    <article className="flex h-full flex-col justify-between rounded-2xl border border-subtle bg-canvas p-6 transition-colors hover:border-strong">
                      <div>
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-subtle bg-surface text-brand-primary">
                            <Icon className="h-5 w-5" aria-hidden="true" />
                          </div>
                          <Badge variant={pillar.variant}>{pillar.badge}</Badge>
                        </div>
                        <p className="mt-5 font-mono text-xs uppercase tracking-wider text-muted">
                          {pillar.eyebrow}
                        </p>
                        <h3 className="mt-1.5 text-lg font-semibold tracking-tight text-ink">
                          {pillar.title}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-muted">
                          {pillar.description}
                        </p>
                      </div>
                    </article>
                  </RevealOnScroll>
                );
              })}
            </div>

            <RevealOnScroll delay={0.12}>
              <div className="mt-10 grid items-center gap-6 rounded-2xl border border-subtle bg-canvas p-6 sm:p-8 lg:grid-cols-12">
                <div className="lg:col-span-5">
                  <Badge variant="amber">Consent-Gated AI</Badge>
                  <h3 className="mt-3 text-xl font-semibold tracking-tight text-ink">
                    Meeting intelligence that stays private until you publish
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">
                    Every Agora call starts with an explicit recording consent banner. Gemini AI
                    turns approved transcripts into structured summaries and action items in a
                    private Draft—never visible to clients until your team reviews and publishes.
                  </p>
                </div>
                <div className="lg:col-span-7 overflow-hidden rounded-xl border border-subtle bg-canvas">
                  <Image
                    src="/screenshots/meeting-room.png"
                    alt="Handled by Cenvora Agora meeting room with recording consent banner and Gemini AI summary review panel"
                    width={2880}
                    height={1800}
                    quality={100}
                    unoptimized
                    className="h-auto w-full object-cover object-top"
                  />
                </div>
              </div>
            </RevealOnScroll>
          </div>
        </section>

        {/* Agency vs Client Portal Split */}
        <section
          id="workspaces"
          aria-labelledby="workspaces-heading"
          className="border-t border-subtle bg-canvas py-16 sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <RevealOnScroll>
              <div className="text-center">
                <p className="font-mono text-xs uppercase tracking-wider text-brand-primary">
                  Clear Boundaries
                </p>
                <h2
                  id="workspaces-heading"
                  className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl"
                >
                  Two purpose-built surfaces, one source of truth
                </h2>
                <p className="mx-auto mt-3 max-w-2xl text-base text-muted">
                  Your internal debates, task assignments, and AI draft notes never leak
                  to the client. Clients see only what is published and ready for their
                  decision.
                </p>
              </div>
            </RevealOnScroll>

            <div className="mt-12 grid gap-6 md:grid-cols-2">
              <RevealOnScroll delay={0.05}>
                <div className="h-full rounded-2xl border border-subtle bg-surface p-6 sm:p-8 shadow-xs">
                  <Badge variant="brand">Agency Workspace (/app)</Badge>
                  <h3 className="mt-4 text-xl font-semibold text-ink">
                    Built for delivery &amp; account teams
                  </h3>
                  <ul className="mt-5 space-y-3">
                    {AGENCY_SIDE.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-sm text-ink">
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </RevealOnScroll>

              <RevealOnScroll delay={0.12}>
                <div className="h-full rounded-2xl border border-subtle bg-surface p-6 sm:p-8 shadow-xs">
                  <Badge variant="emerald">Client Portal (/portal)</Badge>
                  <h3 className="mt-4 text-xl font-semibold text-ink">
                    Built for calm client clarity
                  </h3>
                  <ul className="mt-5 space-y-3">
                    {CLIENT_SIDE.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-sm text-ink">
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-emerald-solid"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </RevealOnScroll>
            </div>
          </div>
        </section>

        {/* Built for Agencies / FAQ */}
        <section
          id="faq"
          aria-labelledby="faq-heading"
          className="border-t border-subtle bg-surface py-16 sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <RevealOnScroll>
              <div className="max-w-2xl">
                <p className="font-mono text-xs uppercase tracking-wider text-brand-primary">
                  Built for Agencies
                </p>
                <h2
                  id="faq-heading"
                  className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl"
                >
                  Answers for agency founders and delivery leads
                </h2>
                <p className="mt-3 text-base text-muted">
                  How Handled by Cenvora fits real 3–30 person agency workflows—from WhatsApp
                  clients to consent-first AI and India-first billing.
                </p>
              </div>
            </RevealOnScroll>

            <div className="mt-12 grid gap-6 md:grid-cols-2">
              {AGENCY_FAQS.map((faq, index) => (
                <RevealOnScroll key={faq.question} delay={index * 0.04}>
                  <article className="h-full rounded-2xl border border-subtle bg-canvas p-6">
                    <h3 className="text-base font-semibold tracking-tight text-ink">
                      {faq.question}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-muted">
                      {faq.answer}
                    </p>
                  </article>
                </RevealOnScroll>
              ))}
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <section
          aria-labelledby="cta-heading"
          className="border-t border-subtle bg-canvas py-16 sm:py-20"
        >
          <div className="mx-auto max-w-3xl px-4 text-center sm:px-6 lg:px-8">
            <RevealOnScroll>
              <h2
                id="cta-heading"
                className="text-2xl font-bold tracking-tight text-ink sm:text-3xl"
              >
                Run every client engagement with clarity from brief to payout
              </h2>
              <p className="mt-3 text-base text-muted">
                Launch your multi-tenant agency workspace in under two minutes, default to INR or
                global currencies, and invite your first client today.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <MotionPress>
                  <Link
                    href="/register"
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-lg bg-brand-primary px-6 text-base font-medium text-on-brand shadow-sm transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:shadow-focus"
                  >
                    <span>Start your agency workspace</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </MotionPress>
                <Link
                  href="/login"
                  className="inline-flex min-h-[48px] items-center rounded-lg border border-strong bg-surface px-5 text-base font-medium text-ink transition-colors hover:bg-subtle focus-visible:outline-none focus-visible:shadow-focus"
                >
                  Sign in
                </Link>
              </div>
            </RevealOnScroll>
          </div>
        </section>
      </main>

      <footer className="border-t border-subtle bg-canvas py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-sm text-muted sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center rounded-lg px-1 focus-visible:outline-none focus-visible:shadow-focus"
            >
              <BrandLogo variant="compact" />
            </Link>
            <span aria-hidden="true">·</span>
            <span className="text-xs text-muted">
              Part of the{" "}
              <a
                href="https://cenvora.co.in"
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[44px] items-center font-medium text-ink underline-offset-4 hover:underline focus-visible:outline-none focus-visible:shadow-focus"
              >
                Cenvora
              </a>{" "}
              ecosystem
            </span>
          </div>
          <nav aria-label="Footer navigation" className="flex items-center gap-2">
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center rounded-md px-2.5 hover:text-ink focus-visible:outline-none focus-visible:shadow-focus"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="inline-flex min-h-[44px] items-center rounded-md px-2.5 hover:text-ink focus-visible:outline-none focus-visible:shadow-focus"
            >
              Register
            </Link>
            <Link
              href="/portal"
              className="inline-flex min-h-[44px] items-center rounded-md px-2.5 hover:text-ink focus-visible:outline-none focus-visible:shadow-focus"
            >
              Client Portal
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
