"use client";

import React, { useState } from "react";
import { ShieldAlert, ShieldCheck, Check, X, Loader2 } from "lucide-react";
import { StatusBadge } from "../agency/StatusBadge";
import { formatEnumLabel } from "../agency/agency-utils";

export interface MeetingParticipantItem {
  id: string;
  displayName: string;
  email?: string | null;
  role: string;
  consentStatus: "PENDING" | "GRANTED" | "DECLINED";
}

export interface ConsentBannerProps {
  meetingId: string;
  participants: MeetingParticipantItem[];
  currentParticipantId?: string;
  onConsentUpdated?: (participant: MeetingParticipantItem) => void;
  onConsentSubmit: (decision: "GRANTED" | "DECLINED") => Promise<void>;
}

export function ConsentBanner({
  participants,
  currentParticipantId,
  onConsentSubmit,
}: ConsentBannerProps) {
  const [submitting, setSubmitting] = useState<"GRANTED" | "DECLINED" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const grantedCount = participants.filter((p) => p.consentStatus === "GRANTED").length;
  const declinedCount = participants.filter((p) => p.consentStatus === "DECLINED").length;
  const allGranted = participants.length > 0 && grantedCount === participants.length;

  const currentParticipant = currentParticipantId
    ? participants.find((p) => p.id === currentParticipantId)
    : participants[0];

  async function handleDecision(decision: "GRANTED" | "DECLINED") {
    if (submitting) return;
    setError(null);
    setSubmitting(decision);
    try {
      await onConsentSubmit(decision);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record consent.");
    } finally {
      setSubmitting(null);
    }
  }

  return (
    <section
      aria-label="Recording consent status"
      className={`rounded-xl border p-4 shadow-xs space-y-3 ${
        allGranted
          ? "border-emerald-border bg-emerald-bg/60"
          : declinedCount > 0
            ? "border-rose-border bg-rose-bg/50"
            : "border-amber-border bg-amber-bg/60"
      }`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          {allGranted ? (
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-text" aria-hidden={true} />
          ) : (
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-text" aria-hidden={true} />
          )}
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-ink">
              {allGranted
                ? "All participants consented to recording"
                : declinedCount > 0
                  ? "Recording declined — meeting continues unrecorded"
                  : "Recording consent required before cloud recording starts"}
            </h2>
            <p className="text-xs text-muted">
              Cloud recording and AI transcription only start when all participants grant consent.
              Your live meeting continues normally even if recording is declined or unavailable.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={submitting !== null}
            onClick={() => handleDecision("GRANTED")}
            aria-pressed={currentParticipant?.consentStatus === "GRANTED"}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-brand-primary px-3.5 py-2 text-xs font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            {submitting === "GRANTED" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden={true} />
            ) : (
              <Check className="h-3.5 w-3.5" aria-hidden={true} />
            )}
            <span>Grant Consent</span>
          </button>

          <button
            type="button"
            disabled={submitting !== null}
            onClick={() => handleDecision("DECLINED")}
            aria-pressed={currentParticipant?.consentStatus === "DECLINED"}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-subtle bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:bg-subtle disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            {submitting === "DECLINED" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden={true} />
            ) : (
              <X className="h-3.5 w-3.5" aria-hidden={true} />
            )}
            <span>Decline Recording</span>
          </button>
        </div>
      </div>

      {error ? (
        <p role="alert" className="text-xs font-medium text-rose-text">
          {error}
        </p>
      ) : null}

      {participants.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {participants.map((p) => (
            <StatusBadge
              key={p.id}
              status={p.consentStatus}
              label={`${p.displayName} · ${formatEnumLabel(p.consentStatus)}`}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}
