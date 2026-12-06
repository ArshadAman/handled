import type { BadgeVariant } from "@/components/ui/Badge";

export type WaitingOnClientReason =
  | "NONE"
  | "WAITING_APPROVAL"
  | "WAITING_CONTENT"
  | "WAITING_CREDENTIALS"
  | "WAITING_FEEDBACK"
  | "WAITING_INFO";

export interface PortalContactSummary {
  id: string;
  name: string;
  email?: string | null;
  roleTitle?: string | null;
}

export interface PortalProject {
  id: string;
  name: string;
  description?: string | null;
  clientVisibleStatus: "ON_TRACK" | "NEEDS_INPUT" | "AT_RISK" | "COMPLETED" | "PAUSED";
  clientStatusSummary?: string | null;
  targetDate?: string | null;
  currency: string;
  waitingOnClientReason?: WaitingOnClientReason;
  waitingSince?: string | null;
  milestones?: PortalMilestone[];
  milestoneStats?: {
    total: number;
    completed: number;
  };
}

export interface PortalMilestone {
  id: string;
  title: string;
  description?: string | null;
  status: "PLANNED" | "IN_PROGRESS" | "COMPLETED";
  dueDate?: string | null;
  orderIndex: number;
}

export interface PortalDeliverableVersion {
  id: string;
  versionNumber: number;
  fileName: string;
  fileSize: number;
  mimeType: string;
  notes?: string | null;
  downloadUrl?: string | null;
  createdAt: string;
}

export interface PortalDeliverable {
  id: string;
  projectId: string;
  projectName?: string;
  project?: { id: string; name: string };
  title: string;
  description?: string | null;
  status: "DRAFT" | "IN_REVIEW" | "CHANGES_REQUESTED" | "APPROVED";
  currentVersionNumber: number;
  revisionAllowance?: number | null;
  revisionCount?: number;
  revisionExceptionNote?: string | null;
  approverContactId?: string | null;
  approverContact?: PortalContactSummary | null;
  approvalDueAt?: string | null;
  slaHours?: number | null;
  waitingOnClientReason?: WaitingOnClientReason;
  updatedAt: string;
  versions?: PortalDeliverableVersion[];
  latestVersion?: PortalDeliverableVersion | null;
}

export interface PortalRequest {
  id: string;
  projectId: string;
  projectName?: string;
  project?: { id: string; name: string };
  title: string;
  description: string;
  classification: "IN_SCOPE" | "ADDITIONAL_WORK" | "PRICING_REQUIRED" | "REJECTED_OR_DEFERRED";
  status: "OPEN" | "UNDER_REVIEW" | "APPROVED" | "REJECTED" | "COMPLETED";
  estimatedMinor?: number | null;
  currency: string;
  createdAt: string;
}

export interface PortalChangeOrder {
  id: string;
  projectId: string;
  project?: { id: string; name: string };
  clientRequestId?: string | null;
  title: string;
  description: string;
  reason: string;
  additionalDeliverables: string;
  proposedPriceMinor: number;
  currency: string;
  deliveryImpact: string;
  additionalDurationDays?: number | null;
  revisionAllowance?: number | null;
  status: "DRAFT" | "PENDING_CLIENT_APPROVAL" | "APPROVED" | "REJECTED" | "WITHDRAWN";
  submittedAt?: string | null;
  decidedAt?: string | null;
  clientFeedback?: string | null;
  decidedByContact?: PortalContactSummary | null;
  createdAt: string;
}

export interface PortalInputRequest {
  id: string;
  projectId?: string | null;
  project?: { id: string; name: string } | null;
  title: string;
  description: string;
  requiredInfo: string;
  assignedContactId?: string | null;
  assignedContact?: PortalContactSummary | null;
  dueAt?: string | null;
  status: "PENDING" | "SUBMITTED" | "COMPLETED" | "CANCELLED";
  response?: string | null;
  submittedAt?: string | null;
  completedAt?: string | null;
  createdAt: string;
}

export interface PortalDecisionRecord {
  id: string;
  title: string;
  description: string;
  decisionDate: string;
  confirmationStatus: "PROPOSED" | "CONFIRMED" | "SUPERSEDED";
  supportingEvidence?: string | null;
  relatedEntityType?: string | null;
  relatedEntityId?: string | null;
}

export interface PortalCommunicationLog {
  id: string;
  channel: string;
  direction: string;
  summary: string;
  participants?: string | null;
  occurredAt: string;
  createdAt: string;
}

export interface PortalMeeting {
  id: string;
  projectId: string;
  projectName?: string;
  title: string;
  description?: string | null;
  status: "SCHEDULED" | "LIVE" | "PROCESSING" | "PROCESSED" | "FAILED" | "CANCELLED";
  scheduledAt: string;
  publishedSummary?: {
    clientVisibleSummary?: string | null;
    keyDecisions?: string[];
  } | null;
}

export interface PortalInvoiceLineItem {
  description: string;
  quantity?: number;
  unitAmountMinor?: number;
  amountMinor: number;
}

export interface PortalInvoicePayment {
  id: string;
  amountMinor: number;
  currency: string;
  paidAt: string;
  method?: string | null;
  reference?: string | null;
  notes?: string | null;
}

export interface PortalInvoice {
  id: string;
  projectId: string;
  projectName?: string;
  project?: { id: string; name: string };
  invoiceNumber: string;
  status: "DRAFT" | "SENT" | "PAID" | "OVERDUE" | "VOID";
  currency: string;
  amountMinor: number;
  taxMinor: number;
  totalMinor: number;
  paidAmountMinor?: number;
  outstandingMinor?: number;
  paymentStatus?: "UNPAID" | "PARTIALLY_PAID" | "PAID";
  payments?: PortalInvoicePayment[];
  issueDate: string;
  dueDate: string;
  paidAt?: string | null;
  lineItems: PortalInvoiceLineItem[];
  notes?: string | null;
}

export function formatMoney(minorAmount: number, currency = "INR"): string {
  const major = minorAmount / 100;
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

export function formatDate(dateIso?: string | null): string {
  if (!dateIso) return "—";
  const date = new Date(dateIso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function getProjectStatusBadge(
  status: PortalProject["clientVisibleStatus"]
): { label: string; variant: BadgeVariant } {
  switch (status) {
    case "ON_TRACK":
      return { label: "On Track", variant: "emerald" };
    case "NEEDS_INPUT":
      return { label: "Needs Input", variant: "amber" };
    case "AT_RISK":
      return { label: "At Risk", variant: "rose" };
    case "COMPLETED":
      return { label: "Completed", variant: "brand" };
    case "PAUSED":
      return { label: "Paused", variant: "neutral" };
  }
}

export function getDeliverableStatusBadge(
  status: PortalDeliverable["status"]
): { label: string; variant: BadgeVariant } {
  switch (status) {
    case "APPROVED":
      return { label: "Approved", variant: "emerald" };
    case "IN_REVIEW":
      return { label: "Awaiting Your Review", variant: "amber" };
    case "CHANGES_REQUESTED":
      return { label: "Changes Requested", variant: "rose" };
    case "DRAFT":
      return { label: "Draft", variant: "neutral" };
  }
}

export function getRequestClassificationBadge(
  classification: PortalRequest["classification"]
): { label: string; variant: BadgeVariant } {
  switch (classification) {
    case "IN_SCOPE":
      return { label: "In-Scope", variant: "emerald" };
    case "ADDITIONAL_WORK":
      return { label: "Additional Work", variant: "amber" };
    case "PRICING_REQUIRED":
      return { label: "Pricing Required", variant: "rose" };
    case "REJECTED_OR_DEFERRED":
      return { label: "Deferred", variant: "neutral" };
  }
}

export function getInvoiceStatusBadge(
  status: PortalInvoice["status"]
): { label: string; variant: BadgeVariant } {
  switch (status) {
    case "PAID":
      return { label: "Paid", variant: "emerald" };
    case "SENT":
      return { label: "Due", variant: "amber" };
    case "OVERDUE":
      return { label: "Overdue", variant: "rose" };
    default:
      return { label: status, variant: "neutral" };
  }
}

export function getChangeOrderStatusBadge(
  status: PortalChangeOrder["status"]
): { label: string; variant: BadgeVariant } {
  switch (status) {
    case "PENDING_CLIENT_APPROVAL":
      return { label: "Awaiting Your Decision", variant: "amber" };
    case "APPROVED":
      return { label: "Approved", variant: "emerald" };
    case "REJECTED":
      return { label: "Rejected", variant: "rose" };
    case "WITHDRAWN":
      return { label: "Withdrawn", variant: "neutral" };
    default:
      return { label: status, variant: "neutral" };
  }
}

export function getInputRequestStatusBadge(
  status: PortalInputRequest["status"]
): { label: string; variant: BadgeVariant } {
  switch (status) {
    case "PENDING":
      return { label: "Action Required", variant: "amber" };
    case "SUBMITTED":
      return { label: "Submitted", variant: "brand" };
    case "COMPLETED":
      return { label: "Completed", variant: "emerald" };
    case "CANCELLED":
      return { label: "Cancelled", variant: "neutral" };
  }
}

export function getWaitingOnClientLabel(reason?: WaitingOnClientReason | null): string | null {
  switch (reason) {
    case "WAITING_APPROVAL":
      return "Waiting on your deliverable approval";
    case "WAITING_CONTENT":
      return "Waiting on content or assets from your team";
    case "WAITING_CREDENTIALS":
      return "Waiting on access or credentials from your team";
    case "WAITING_FEEDBACK":
      return "Waiting on your review feedback";
    case "WAITING_INFO":
      return "Waiting on additional information from your team";
    default:
      return null;
  }
}

export function isDateOverdue(dateIso?: string | null): boolean {
  if (!dateIso) return false;
  const date = new Date(dateIso);
  if (Number.isNaN(date.getTime())) return false;
  return date.getTime() < Date.now();
}
