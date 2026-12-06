"use client";

import React, { useState, useMemo } from "react";
import { MessageSquare, PhoneCall, ExternalLink, Send, Loader2, Mail, CheckCircle2 } from "lucide-react";
import { apiFetch, formatDateTime, formatEnumLabel, unwrapEntity } from "./agency-utils";

export interface CommunicationLogItem {
  id: string;
  projectId: string;
  clientId?: string | null;
  channel: string;
  direction: string;
  summary: string;
  rawText?: string | null;
  participants?: string | null;
  isClientVisible?: boolean;
  transcriptText?: string | null;
  structuredRecap?: Record<string, unknown> | null;
  isReviewed: boolean;
  occurredAt: string;
  loggedBy?: {
    id: string;
    name?: string | null;
    email?: string | null;
  } | null;
}

export interface WhatsAppLogPanelProps {
  projectId: string;
  clientId?: string;
  defaultPhone?: string | null;
  clientName?: string;
  logs: CommunicationLogItem[];
  onLogCreated?: (log: CommunicationLogItem) => void;
}

function sanitizePhoneForWa(raw: string): string {
  return raw.replace(/[^\d]/g, "");
}

export function WhatsAppLogPanel({
  projectId,
  clientId,
  defaultPhone,
  clientName,
  logs,
  onLogCreated,
}: WhatsAppLogPanelProps) {
  const [phone, setPhone] = useState(defaultPhone ?? "");
  const [prefillMessage, setPrefillMessage] = useState(
    clientName ? `Hi ${clientName}, quick update on your project:` : ""
  );
  const [channel, setChannel] = useState<"WHATSAPP" | "CALL" | "EMAIL" | "OTHER">("WHATSAPP");
  const [direction, setDirection] = useState<"OUTBOUND" | "INBOUND">("OUTBOUND");
  const [summary, setSummary] = useState("");
  const [rawText, setRawText] = useState("");
  const [participants, setParticipants] = useState("");
  const [isClientVisible, setIsClientVisible] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const waUrl = useMemo(() => {
    const digits = sanitizePhoneForWa(phone);
    if (!digits) return null;
    const encoded = encodeURIComponent(prefillMessage.trim());
    return `https://wa.me/${digits}${encoded ? `?text=${encoded}` : ""}`;
  }, [phone, prefillMessage]);

  const commLogs = useMemo(
    () => logs.filter((l) => l.channel !== "VOICE_RECAP"),
    [logs]
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;
    if (!summary.trim()) {
      setError("Please enter a brief summary of the conversation.");
      return;
    }

    setError(null);
    setNotice(null);
    setIsSubmitting(true);
    try {
      const res = await apiFetch<CommunicationLogItem | { log: CommunicationLogItem }>(
        "/api/communications",
        {
          method: "POST",
          body: JSON.stringify({
            projectId,
            clientId,
            channel,
            direction,
            summary: summary.trim(),
            rawText: rawText.trim() || undefined,
            participants: participants.trim() || undefined,
            isClientVisible,
          }),
        }
      );
      const created = unwrapEntity(res, "log");
      setSummary("");
      setRawText("");
      setParticipants("");
      setIsClientVisible(false);
      setNotice("Communication log saved to project history.");
      onLogCreated?.(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to log communication.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Quick WhatsApp Link Builder */}
      <section
        aria-labelledby="wa-builder-heading"
        className="rounded-xl border border-subtle bg-surface p-5 shadow-xs space-y-4"
      >
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-emerald-text" aria-hidden={true} />
          <h3 id="wa-builder-heading" className="text-sm font-semibold text-ink">
            WhatsApp Deep-Link Builder
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="wa-phone" className="block text-xs font-medium text-muted mb-1">
              Client Phone (with country code)
            </label>
            <input
              id="wa-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink placeholder:text-ink-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            />
          </div>

          <div>
            <label htmlFor="wa-msg" className="block text-xs font-medium text-muted mb-1">
              Prefilled Message
            </label>
            <input
              id="wa-msg"
              type="text"
              value={prefillMessage}
              onChange={(e) => setPrefillMessage(e.target.value)}
              placeholder="Hi, sharing an update on..."
              className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink placeholder:text-ink-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted">
            Opens WhatsApp with your message prefilled. Log the outcome below for the project record.
          </p>
          {waUrl ? (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-emerald-border bg-emerald-bg px-4 py-2 text-sm font-semibold text-emerald-text hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              <span>Open in WhatsApp</span>
              <ExternalLink className="h-4 w-4" aria-hidden={true} />
            </a>
          ) : (
            <span className="inline-flex min-h-[44px] items-center rounded-lg border border-subtle bg-subtle px-4 py-2 text-xs font-medium text-muted">
              Enter a phone number to generate link
            </span>
          )}
        </div>
      </section>

      {/* Manual Call / Chat Log Form */}
      <section
        aria-labelledby="comm-log-form-heading"
        className="rounded-xl border border-subtle bg-surface p-5 shadow-xs"
      >
        <div className="flex items-center gap-2 mb-4">
          <PhoneCall className="h-4 w-4 text-brand-primary" aria-hidden={true} />
          <h3 id="comm-log-form-heading" className="text-sm font-semibold text-ink">
            Log WhatsApp / Call / Email
          </h3>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="comm-channel" className="block text-xs font-medium text-muted mb-1">
                Channel
              </label>
              <select
                id="comm-channel"
                value={channel}
                onChange={(e) => setChannel(e.target.value as typeof channel)}
                className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                <option value="WHATSAPP">WhatsApp</option>
                <option value="CALL">Phone Call</option>
                <option value="EMAIL">Email</option>
                <option value="OTHER">Other</option>
              </select>
            </div>

            <div>
              <label htmlFor="comm-direction" className="block text-xs font-medium text-muted mb-1">
                Direction
              </label>
              <select
                id="comm-direction"
                value={direction}
                onChange={(e) => setDirection(e.target.value as typeof direction)}
                className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                <option value="OUTBOUND">Outbound (Agency to Client)</option>
                <option value="INBOUND">Inbound (Client to Agency)</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="comm-summary" className="block text-xs font-medium text-muted mb-1">
              Summary <span className="text-rose-text">*</span>
            </label>
            <input
              id="comm-summary"
              type="text"
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="e.g. Client confirmed hero copy changes and asked for Friday review"
              className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink placeholder:text-ink-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            />
          </div>

          <div>
            <label htmlFor="comm-participants" className="block text-xs font-medium text-muted mb-1">
              Participants (optional)
            </label>
            <input
              id="comm-participants"
              type="text"
              value={participants}
              onChange={(e) => setParticipants(e.target.value)}
              placeholder="e.g. Priya (Client), Arshad (PM)"
              className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink placeholder:text-ink-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            />
          </div>

          <div>
            <label htmlFor="comm-raw" className="block text-xs font-medium text-muted mb-1">
              Notes or pasted message snippet (optional)
            </label>
            <textarea
              id="comm-raw"
              rows={3}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Paste exact WhatsApp thread or call notes..."
              className="w-full rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink placeholder:text-ink-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            />
          </div>

          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-medium text-ink">
            <input
              type="checkbox"
              checked={isClientVisible}
              onChange={(e) => setIsClientVisible(e.target.checked)}
              className="h-4 w-4 rounded border-subtle text-brand-primary focus:ring-brand-primary"
            />
            <span>Share this communication log on the Client Portal (isClientVisible)</span>
          </label>

          {error ? (
            <p role="alert" className="rounded-lg border border-rose-border bg-rose-bg px-3 py-2 text-xs font-medium text-rose-text">
              {error}
            </p>
          ) : null}

          {notice ? (
            <p role="status" className="flex items-center gap-1.5 rounded-lg border border-emerald-border bg-emerald-bg px-3 py-2 text-xs font-medium text-emerald-text">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden={true} />
              <span>{notice}</span>
            </p>
          ) : null}

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden={true} />
            ) : (
              <Send className="h-4 w-4" aria-hidden={true} />
            )}
            <span>{isSubmitting ? "Saving log..." : "Save Communication Log"}</span>
          </button>
        </form>
      </section>

      {/* Logged Communications */}
      <section aria-label="Logged communications" className="space-y-3">
        <h3 className="text-sm font-semibold text-ink">
          Communication History ({commLogs.length})
        </h3>

        {commLogs.length === 0 ? (
          <div className="rounded-xl border border-subtle bg-surface p-6 text-center text-sm text-muted">
            No WhatsApp or call logs recorded yet.
          </div>
        ) : (
          <ul className="space-y-3">
            {commLogs.map((log) => (
              <li
                key={log.id}
                className="rounded-xl border border-subtle bg-surface p-4 shadow-xs space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full border border-brand-border bg-brand-subtle px-2.5 py-0.5 text-xs font-semibold text-brand-primary">
                      {log.channel === "CALL" ? (
                        <PhoneCall className="h-3 w-3" aria-hidden={true} />
                      ) : log.channel === "EMAIL" ? (
                        <Mail className="h-3 w-3" aria-hidden={true} />
                      ) : (
                        <MessageSquare className="h-3 w-3" aria-hidden={true} />
                      )}
                      {formatEnumLabel(log.channel)}
                    </span>
                    <span className="rounded-full border border-subtle bg-subtle px-2.5 py-0.5 text-xs font-medium text-muted">
                      {formatEnumLabel(log.direction)}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                        log.isClientVisible
                          ? "border-emerald-border bg-emerald-bg text-emerald-text"
                          : "border-subtle bg-subtle text-muted"
                      }`}
                    >
                      {log.isClientVisible ? "Client Visible" : "Internal Only"}
                    </span>
                  </div>
                  <time dateTime={log.occurredAt} className="text-xs font-mono text-muted">
                    {formatDateTime(log.occurredAt)}
                  </time>
                </div>
                <p className="text-sm font-medium text-ink">{log.summary}</p>
                {log.participants ? (
                  <p className="text-xs text-muted">Participants: {log.participants}</p>
                ) : null}
                {log.rawText ? (
                  log.rawText.length > 160 ? (
                    <details className="rounded-lg border border-subtle bg-subtle/60 px-3 py-1.5">
                      <summary className="flex min-h-[44px] cursor-pointer items-center text-xs font-medium text-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary rounded-md">
                        View message notes ({log.rawText.length} chars)
                      </summary>
                      <p className="pb-2 text-xs text-muted whitespace-pre-wrap break-words">
                        {log.rawText}
                      </p>
                    </details>
                  ) : (
                    <p className="rounded-lg bg-subtle p-2.5 text-xs text-muted whitespace-pre-wrap break-words">
                      {log.rawText}
                    </p>
                  )
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
