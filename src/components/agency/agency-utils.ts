"use client";

/**
 * Shared formatting, API fetch, and status styling helpers for the Agency Workspace.
 * Uses only semantic Tailwind tokens from tailwind.config.ts.
 */

export function formatCurrencyMinor(amountMinor: number | null | undefined, currency = "INR"): string {
  if (amountMinor === null || amountMinor === undefined) return "—";
  const major = amountMinor / 100;
  try {
    return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(major);
  } catch {
    return `${currency} ${major.toFixed(2)}`;
  }
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
  }).format(date);
}

export type SemanticTone = "neutral" | "brand" | "emerald" | "amber" | "rose";

export const TONE_BADGE_CLASSES: Record<SemanticTone, string> = {
  neutral: "bg-subtle text-muted border-subtle",
  brand: "bg-brand-subtle text-brand-primary border-brand-border",
  emerald: "bg-emerald-bg text-emerald-text border-emerald-border",
  amber: "bg-amber-bg text-amber-text border-amber-border",
  rose: "bg-rose-bg text-rose-text border-rose-border",
};

export function getStatusTone(status: string): SemanticTone {
  switch (status) {
    case "ACTIVE":
    case "APPROVED":
    case "COMPLETED":
    case "CONFIRMED":
    case "DONE":
    case "PAID":
    case "ON_TRACK":
    case "GRANTED":
    case "PROCESSED":
    case "IN_SCOPE":
    case "OVERRIDE_CONTINUE":
      return "emerald";
    case "IN_PROGRESS":
    case "IN_REVIEW":
    case "LIVE":
    case "SENT":
    case "SUBMITTED":
    case "RECORDING":
    case "UNDER_REVIEW":
    case "PARTIALLY_PAID":
      return "brand";
    case "DISCOVERY":
    case "PLANNED":
    case "SCHEDULED":
    case "PENDING":
    case "PENDING_CLIENT_APPROVAL":
    case "UNCONFIRMED":
    case "PAUSED":
    case "ON_HOLD":
    case "NEEDS_INPUT":
    case "CHANGES_REQUESTED":
    case "ADDITIONAL_WORK":
    case "PROCESSING":
    case "PAYMENT_HOLD_REVIEW":
    case "WAITING_APPROVAL":
    case "WAITING_CONTENT":
    case "WAITING_CREDENTIALS":
    case "WAITING_FEEDBACK":
    case "WAITING_INFO":
      return "amber";
    case "BLOCKED":
    case "AT_RISK":
    case "OVERDUE":
    case "REJECTED":
    case "REJECTED_OR_DEFERRED":
    case "PRICING_REQUIRED":
    case "DECLINED":
    case "FAILED":
    case "CANCELLED":
    case "VOID":
    case "PAUSED_FOR_PAYMENT":
      return "rose";
    default:
      return "neutral";
  }
}

export function formatEnumLabel(value: string): string {
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  const text = await res.text();
  let parsed: Record<string, unknown> = {};
  if (text) {
    try {
      parsed = JSON.parse(text) as Record<string, unknown>;
    } catch {
      parsed = {};
    }
  }

  if (!res.ok) {
    const message =
      (typeof parsed.error === "string" && parsed.error) ||
      (typeof parsed.message === "string" && parsed.message) ||
      `Request failed (${res.status})`;
    throw new Error(message);
  }

  if (parsed && typeof parsed === "object") {
    if ("data" in parsed && parsed.data !== undefined) {
      return parsed.data as T;
    }
    const keys = Object.keys(parsed);
    const entityKeys = [
      "agency",
      "client",
      "project",
      "meeting",
      "task",
      "deliverable",
      "invoice",
      "communicationLog",
      "log",
      "request",
    ];
    if (keys.length === 1 && entityKeys.includes(keys[0]) && parsed[keys[0]] !== undefined) {
      return parsed[keys[0]] as T;
    }
  }
  return parsed as T;
}

/**
 * Safely unwraps `{ [key]: entity }` API responses while remaining compatible
 * with already-unwrapped entity payloads.
 */
export function unwrapEntity<T, K extends string>(
  res: T,
  key: K
): T extends Record<K, infer U> ? U : T {
  if (res && typeof res === "object" && key in res) {
    const nested = (res as Record<string, unknown>)[key];
    if (nested !== undefined && nested !== null) {
      return nested as T extends Record<K, infer U> ? U : T;
    }
  }
  return res as T extends Record<K, infer U> ? U : T;
}
