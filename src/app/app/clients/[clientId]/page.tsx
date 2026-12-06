"use client";

import React, { useEffect, useState, use } from "react";
import Link from "next/link";
import { ArrowLeft, Plus, UserPlus, Loader2, FolderKanban, ArrowRight, CheckCircle2 } from "lucide-react";
import { ClientWorkspaceTabs, type WorkspaceTabItem } from "@/components/agency/ClientWorkspaceTabs";
import { WhatsAppLogPanel, type CommunicationLogItem } from "@/components/agency/WhatsAppLogPanel";
import { VoiceRecapPanel } from "@/components/agency/VoiceRecapPanel";
import { TimelineFeed, type TimelineEventItem } from "@/components/agency/TimelineFeed";
import { StatusBadge } from "@/components/agency/StatusBadge";
import type {
  ChangeOrderItem,
  InputRequestItem,
  DecisionRecordItem,
} from "@/components/agency/ProjectGovernancePanels";
import {
  apiFetch,
  formatCurrencyMinor,
  formatDate,
  formatEnumLabel,
  unwrapEntity,
} from "@/components/agency/agency-utils";

interface ClientDetail {
  id: string;
  name: string;
  companyName: string;
  email: string;
  phone?: string | null;
  status: string;
  notes?: string | null;
  projects?: Array<{
    id: string;
    name: string;
    internalStatus: string;
    clientVisibleStatus: string;
    targetDate?: string | null;
    budgetMinor?: number | null;
    currency: string;
  }>;
  invoices?: Array<{
    id: string;
    invoiceNumber: string;
    status: string;
    totalMinor: number;
    currency: string;
    dueDate: string;
  }>;
  communicationLogs?: CommunicationLogItem[];
  activityEvents?: TimelineEventItem[];
}

export default function ClientDetailPage({
  params,
}: {
  params: Promise<{ clientId: string }>;
}) {
  const { clientId } = use(params);
  const [client, setClient] = useState<ClientDetail | null>(null);
  const [activeTab, setActiveTab] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviting, setInviting] = useState(false);
  const [inviteNotice, setInviteNotice] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);

  const [projectName, setProjectName] = useState("");
  const [creatingProject, setCreatingProject] = useState(false);

  const [changeOrders, setChangeOrders] = useState<ChangeOrderItem[]>([]);
  const [inputRequests, setInputRequests] = useState<InputRequestItem[]>([]);
  const [decisions, setDecisions] = useState<DecisionRecordItem[]>([]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.allSettled([
      apiFetch<ClientDetail | { client: ClientDetail }>(`/api/clients/${clientId}`),
      apiFetch<{ changeOrders: ChangeOrderItem[] }>(`/api/change-orders?clientId=${clientId}`),
      apiFetch<{ inputRequests: InputRequestItem[] }>(`/api/input-requests?clientId=${clientId}`),
      apiFetch<{ decisions: DecisionRecordItem[] }>(`/api/decisions?clientId=${clientId}`),
    ])
      .then(([clientRes, coRes, inpRes, decRes]) => {
        if (!active) return;
        if (clientRes.status === "fulfilled") {
          setClient(unwrapEntity(clientRes.value, "client"));
        } else {
          setError(
            clientRes.reason instanceof Error
              ? clientRes.reason.message
              : "Failed to load client."
          );
        }
        if (coRes.status === "fulfilled") setChangeOrders(coRes.value.changeOrders ?? []);
        if (inpRes.status === "fulfilled") setInputRequests(inpRes.value.inputRequests ?? []);
        if (decRes.status === "fulfilled") setDecisions(decRes.value.decisions ?? []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [clientId]);

  async function handleInviteClient(e: React.FormEvent) {
    e.preventDefault();
    if (inviting || !inviteEmail.trim()) return;
    setInviting(true);
    setInviteNotice(null);
    setInviteError(null);
    try {
      await apiFetch(`/api/clients/${clientId}/invites`, {
        method: "POST",
        body: JSON.stringify({ email: inviteEmail.trim() }),
      });
      setInviteNotice(`Portal invite sent to ${inviteEmail.trim()}.`);
      setInviteEmail("");
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : "Failed to send invite.");
    } finally {
      setInviting(false);
    }
  }

  async function handleCreateProject(e: React.FormEvent) {
    e.preventDefault();
    if (creatingProject || !projectName.trim()) return;
    setCreatingProject(true);
    try {
      const res = await apiFetch<
        | NonNullable<ClientDetail["projects"]>[number]
        | { project: NonNullable<ClientDetail["projects"]>[number] }
      >("/api/projects", {
        method: "POST",
        body: JSON.stringify({
          clientId,
          name: projectName.trim(),
        }),
      });
      const created = unwrapEntity(res, "project");
      setClient((prev) =>
        prev ? { ...prev, projects: [created, ...(prev.projects ?? [])] } : prev
      );
      setProjectName("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create project.");
    } finally {
      setCreatingProject(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-48 animate-pulse rounded-lg bg-subtle" />
        <div className="h-44 animate-pulse rounded-xl bg-surface border border-subtle" />
      </div>
    );
  }

  if (error || !client) {
    return (
      <div className="space-y-4">
        <Link
          href="/app/clients"
          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-brand-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden={true} />
          Back to Clients
        </Link>
        <div role="alert" className="rounded-xl border border-rose-border bg-rose-bg p-4 text-sm text-rose-text">
          {error || "Client not found."}
        </div>
      </div>
    );
  }

  const projects = client.projects ?? [];
  const invoices = client.invoices ?? [];
  const commLogs = client.communicationLogs ?? [];
  const events = client.activityEvents ?? [];
  const primaryProjectId = projects[0]?.id ?? "";

  const tabs: WorkspaceTabItem[] = [
    { id: "overview", label: "Overview" },
    { id: "projects", label: "Projects", count: projects.length },
    { id: "change-orders", label: "Change Orders", count: changeOrders.length },
    { id: "input-requests", label: "Input Requests", count: inputRequests.length },
    { id: "decisions", label: "Decisions", count: decisions.length },
    { id: "communications", label: "WhatsApp & Calls", count: commLogs.filter((l) => l.channel !== "VOICE_RECAP").length },
    { id: "voice", label: "Voice Recaps", count: commLogs.filter((l) => l.channel === "VOICE_RECAP").length },
    { id: "invoices", label: "Invoices", count: invoices.length },
    { id: "timeline", label: "Timeline", count: events.length },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/app/clients"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md px-1 text-xs font-medium text-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden={true} />
            All Clients
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-ink">{client.companyName}</h1>
            <StatusBadge status={client.status} />
          </div>
          <p className="text-sm text-muted">
            {client.name} · {client.email}
            {client.phone ? ` · ${client.phone}` : ""}
          </p>
        </div>
      </div>

      <ClientWorkspaceTabs tabs={tabs} activeTab={activeTab} onTabChange={setActiveTab}>
        {activeTab === "overview" ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="rounded-xl border border-subtle bg-surface p-5 shadow-xs space-y-4">
              <h2 className="text-base font-semibold text-ink">Invite Client to Portal</h2>
              <p className="text-xs text-muted">
                Send a secure invite link so your client can view deliverables, approve work, submit
                requests, and check invoices.
              </p>
              <form onSubmit={handleInviteClient} className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="email"
                  required
                  aria-label="Client contact email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder={client.email}
                  className="flex-1 min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                />
                <button
                  type="submit"
                  disabled={inviting}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                >
                  {inviting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden={true} />
                  ) : (
                    <UserPlus className="h-4 w-4" aria-hidden={true} />
                  )}
                  <span>Send Invite</span>
                </button>
              </form>
              {inviteError ? (
                <p role="alert" className="rounded-lg border border-rose-border bg-rose-bg px-3 py-2 text-xs font-medium text-rose-text">
                  {inviteError}
                </p>
              ) : null}
              {inviteNotice ? (
                <p role="status" className="flex items-center gap-1.5 rounded-lg border border-emerald-border bg-emerald-bg px-3 py-2 text-xs font-medium text-emerald-text">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden={true} />
                  <span>{inviteNotice}</span>
                </p>
              ) : null}
            </section>

            <section className="rounded-xl border border-subtle bg-surface p-5 shadow-xs space-y-4">
              <h2 className="text-base font-semibold text-ink">Quick Create Project</h2>
              <form onSubmit={handleCreateProject} className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  required
                  aria-label="New project name"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="e.g. Q2 Brand Refresh & Webflow Build"
                  className="flex-1 min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                />
                <button
                  type="submit"
                  disabled={creatingProject}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-subtle bg-surface px-4 py-2 text-sm font-semibold text-ink hover:bg-subtle disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                >
                  {creatingProject ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden={true} />
                  ) : (
                    <Plus className="h-4 w-4" aria-hidden={true} />
                  )}
                  <span>Create Project</span>
                </button>
              </form>
            </section>
          </div>
        ) : null}

        {activeTab === "projects" ? (
          <div className="space-y-4">
            {projects.length === 0 ? (
              <div className="rounded-xl border border-subtle bg-surface p-8 text-center">
                <FolderKanban className="mx-auto h-8 w-8 text-ink-subtle" aria-hidden={true} />
                <p className="mt-2 text-sm text-muted">No projects for this client yet.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {projects.map((p) => (
                  <Link
                    key={p.id}
                    href={`/app/projects/${p.id}`}
                    className="rounded-xl border border-subtle bg-surface p-5 shadow-xs hover:border-brand-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-semibold text-ink">{p.name}</h3>
                      <StatusBadge status={p.internalStatus} />
                    </div>
                    <div className="flex items-center justify-between text-xs text-muted">
                      <span>Client Status: {formatEnumLabel(p.clientVisibleStatus)}</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-brand-primary">
                        Open Project <ArrowRight className="h-3.5 w-3.5" aria-hidden={true} />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        ) : null}

        {activeTab === "change-orders" ? (
          <div className="space-y-3">
            {changeOrders.length === 0 ? (
              <div className="rounded-xl border border-subtle bg-surface p-6 text-center text-sm text-muted">
                No change orders for this client yet.
              </div>
            ) : (
              <ul className="space-y-3">
                {changeOrders.map((co) => (
                  <li
                    key={co.id}
                    className="rounded-xl border border-subtle bg-surface p-4 shadow-xs flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-semibold text-ink">{co.title}</p>
                      <p className="text-xs text-muted">{co.deliveryImpact}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-ink">
                        {formatCurrencyMinor(co.proposedPriceMinor, co.currency)}
                      </span>
                      <StatusBadge status={co.status} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}

        {activeTab === "input-requests" ? (
          <div className="space-y-3">
            {inputRequests.length === 0 ? (
              <div className="rounded-xl border border-subtle bg-surface p-6 text-center text-sm text-muted">
                No client input requests recorded yet.
              </div>
            ) : (
              <ul className="space-y-3">
                {inputRequests.map((ir) => (
                  <li
                    key={ir.id}
                    className="rounded-xl border border-subtle bg-surface p-4 shadow-xs space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-ink">{ir.title}</p>
                      <StatusBadge status={ir.status} />
                    </div>
                    <p className="text-xs text-muted">{ir.requiredInfo}</p>
                    {ir.dueAt ? (
                      <p className="text-xs text-muted">Due: {formatDate(ir.dueAt)}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}

        {activeTab === "decisions" ? (
          <div className="space-y-3">
            {decisions.length === 0 ? (
              <div className="rounded-xl border border-subtle bg-surface p-6 text-center text-sm text-muted">
                No decision records for this client yet.
              </div>
            ) : (
              <ul className="space-y-3">
                {decisions.map((dec) => (
                  <li
                    key={dec.id}
                    className="rounded-xl border border-subtle bg-surface p-4 shadow-xs space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-ink">{dec.title}</p>
                      <StatusBadge status={dec.confirmationStatus} />
                    </div>
                    <p className="text-xs text-muted">{dec.description}</p>
                    <p className="text-xs text-muted">Date: {formatDate(dec.decisionDate)}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}

        {activeTab === "communications" ? (
          primaryProjectId ? (
            <WhatsAppLogPanel
              projectId={primaryProjectId}
              clientId={client.id}
              defaultPhone={client.phone}
              clientName={client.name}
              logs={commLogs}
              onLogCreated={(log) =>
                setClient((prev) =>
                  prev
                    ? { ...prev, communicationLogs: [log, ...(prev.communicationLogs ?? [])] }
                    : prev
                )
              }
            />
          ) : (
            <div className="rounded-xl border border-subtle bg-surface p-6 text-center text-sm text-muted">
              Create a project for this client first to attach communication logs.
            </div>
          )
        ) : null}

        {activeTab === "voice" ? (
          primaryProjectId ? (
            <VoiceRecapPanel
              projectId={primaryProjectId}
              clientId={client.id}
              logs={commLogs}
              onRecapCreated={(log) =>
                setClient((prev) =>
                  prev
                    ? { ...prev, communicationLogs: [log, ...(prev.communicationLogs ?? [])] }
                    : prev
                )
              }
              onRecapReviewed={(updated) =>
                setClient((prev) =>
                  prev
                    ? {
                        ...prev,
                        communicationLogs: (prev.communicationLogs ?? []).map((l) =>
                          l.id === updated.id ? updated : l
                        ),
                      }
                    : prev
                )
              }
            />
          ) : (
            <div className="rounded-xl border border-subtle bg-surface p-6 text-center text-sm text-muted">
              Create a project for this client first to attach voice recaps.
            </div>
          )
        ) : null}

        {activeTab === "invoices" ? (
          <div className="rounded-xl border border-subtle bg-surface overflow-x-auto">
            {invoices.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted">No invoices for this client yet.</p>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="border-b border-subtle bg-subtle text-xs font-semibold text-muted">
                  <tr>
                    <th className="px-4 py-3">Invoice #</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Due Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-subtle">
                  {invoices.map((inv) => (
                    <tr key={inv.id}>
                      <td className="px-4 py-3 font-mono font-medium text-ink">
                        {inv.invoiceNumber}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={inv.status} />
                      </td>
                      <td className="px-4 py-3 font-mono text-ink">
                        {formatCurrencyMinor(inv.totalMinor, inv.currency)}
                      </td>
                      <td className="px-4 py-3 text-muted">{formatDate(inv.dueDate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        ) : null}

        {activeTab === "timeline" ? <TimelineFeed events={events} /> : null}
      </ClientWorkspaceTabs>
    </div>
  );
}
