"use client";

import React, { useEffect, useState, use } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Plus,
  Loader2,
  ArrowRightCircle,
  FileCheck2,
  Send,
  Upload,
  Link2,
  Paperclip,
} from "lucide-react";
import { ClientWorkspaceTabs, type WorkspaceTabItem } from "@/components/agency/ClientWorkspaceTabs";
import { WhatsAppLogPanel, type CommunicationLogItem } from "@/components/agency/WhatsAppLogPanel";
import { VoiceRecapPanel } from "@/components/agency/VoiceRecapPanel";
import { TimelineFeed, type TimelineEventItem } from "@/components/agency/TimelineFeed";
import { StatusBadge } from "@/components/agency/StatusBadge";
import {
  ProjectChangeOrdersPanel,
  ProjectApprovalsInputsPanel,
  ProjectOnboardingPanel,
  ProjectDecisionsPanel,
  ProjectDeliveryControlsPanel,
  type ChangeOrderItem,
  type InputRequestItem,
  type DecisionRecordItem,
  type ProjectOnboardingData,
  type ClientContactOption,
  type DeliverableGovernanceItem,
} from "@/components/agency/ProjectGovernancePanels";
import {
  apiFetch,
  formatDate,
  formatEnumLabel,
  unwrapEntity,
} from "@/components/agency/agency-utils";

interface DeliverableVersionSummary {
  id: string;
  versionNumber: number;
  fileKey: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  notes?: string | null;
}

type ProjectDeliverableItem = DeliverableGovernanceItem & {
  versions?: DeliverableVersionSummary[];
};

interface PresignUploadResponse {
  upload: {
    mode?: "s3" | "local";
    url?: string;
    uploadUrl?: string;
    key: string;
  };
}

function uploadFileWithProgress(params: {
  url: string;
  file: File;
  contentType: string;
  withCredentials: boolean;
  onProgress: (percent: number) => void;
}): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", params.url);
    xhr.withCredentials = params.withCredentials;
    xhr.setRequestHeader("Content-Type", params.contentType);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        params.onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        params.onProgress(100);
        resolve();
      } else {
        reject(new Error(`File upload failed with status ${xhr.status}.`));
      }
    };

    xhr.onerror = () => {
      reject(new Error("Network error while uploading file."));
    };

    xhr.send(params.file);
  });
}

interface ProjectDetail {
  id: string;
  name: string;
  description?: string | null;
  currency?: string;
  internalStatus: string;
  clientVisibleStatus: string;
  clientStatusSummary?: string | null;
  waitingOnClientReason?: string;
  paymentGatePolicy?: string;
  deliveryHoldStatus?: string;
  deliveryHoldReason?: string | null;
  client?: { id: string; companyName: string; name: string; phone?: string | null };
  milestones?: Array<{
    id: string;
    title: string;
    status: string;
    dueDate?: string | null;
  }>;
  tasks?: Array<{
    id: string;
    title: string;
    status: string;
    priority: string;
  }>;
  clientRequests?: Array<{
    id: string;
    title: string;
    description: string;
    classification: string;
    status: string;
  }>;
  deliverables?: ProjectDeliverableItem[];
  communicationLogs?: CommunicationLogItem[];
  activityEvents?: TimelineEventItem[];
}

export default function ProjectDetailPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = use(params);
  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [activeTab, setActiveTab] = useState("tasks");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [creatingTask, setCreatingTask] = useState(false);
  const [togglingTaskId, setTogglingTaskId] = useState<string | null>(null);

  const [newDeliverableTitle, setNewDeliverableTitle] = useState("");
  const [newDeliverableMode, setNewDeliverableMode] = useState<"file" | "url">("file");
  const [newDeliverableFile, setNewDeliverableFile] = useState<File | null>(null);
  const [newDeliverableUrl, setNewDeliverableUrl] = useState("");
  const [newDeliverableNotes, setNewDeliverableNotes] = useState("");
  const [creatingDeliverable, setCreatingDeliverable] = useState(false);

  const [uploadingForDeliverableId, setUploadingForDeliverableId] = useState<string | null>(null);
  const [versionUploadMode, setVersionUploadMode] = useState<"file" | "url">("file");
  const [versionUploadFile, setVersionUploadFile] = useState<File | null>(null);
  const [versionUploadUrl, setVersionUploadUrl] = useState("");
  const [versionUploadNotes, setVersionUploadNotes] = useState("");
  const [uploadingVersion, setUploadingVersion] = useState(false);

  const [deliverableUploadStage, setDeliverableUploadStage] = useState<string | null>(null);
  const [deliverableUploadProgress, setDeliverableUploadProgress] = useState<number | null>(null);
  const [sharingDeliverableId, setSharingDeliverableId] = useState<string | null>(null);

  const [convertingRequestId, setConvertingRequestId] = useState<string | null>(null);
  const [classifyingRequestId, setClassifyingRequestId] = useState<string | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [changeOrders, setChangeOrders] = useState<ChangeOrderItem[]>([]);
  const [inputRequests, setInputRequests] = useState<InputRequestItem[]>([]);
  const [decisions, setDecisions] = useState<DecisionRecordItem[]>([]);
  const [onboarding, setOnboarding] = useState<ProjectOnboardingData | null>(null);
  const [contacts, setContacts] = useState<ClientContactOption[]>([]);

  async function loadGovernanceData(proj: ProjectDetail) {
    const [coRes, inpRes, decRes, onbRes, clientRes] = await Promise.allSettled([
      apiFetch<{ changeOrders: ChangeOrderItem[] }>(`/api/change-orders?projectId=${projectId}`),
      apiFetch<{ inputRequests: InputRequestItem[] }>(`/api/input-requests?projectId=${projectId}`),
      apiFetch<{ decisions: DecisionRecordItem[] }>(`/api/decisions?projectId=${projectId}`),
      apiFetch<{ onboarding: ProjectOnboardingData }>(`/api/projects/${projectId}/onboarding`),
      proj.client?.id
        ? apiFetch<{ client?: { contacts?: ClientContactOption[] }; contacts?: ClientContactOption[] }>(
            `/api/clients/${proj.client.id}`
          )
        : Promise.resolve(null),
    ]);

    if (coRes.status === "fulfilled") setChangeOrders(coRes.value.changeOrders ?? []);
    if (inpRes.status === "fulfilled") setInputRequests(inpRes.value.inputRequests ?? []);
    if (decRes.status === "fulfilled") setDecisions(decRes.value.decisions ?? []);
    if (onbRes.status === "fulfilled") setOnboarding(onbRes.value.onboarding ?? null);
    if (clientRes.status === "fulfilled" && clientRes.value) {
      const c = clientRes.value.client ?? clientRes.value;
      setContacts(c.contacts ?? []);
    }
  }

  async function refreshAll() {
    const data = await apiFetch<ProjectDetail | { project: ProjectDetail }>(`/api/projects/${projectId}`);
    const proj = unwrapEntity(data, "project");
    setProject(proj);
    await loadGovernanceData(proj);
  }

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    apiFetch<ProjectDetail | { project: ProjectDetail }>(`/api/projects/${projectId}`)
      .then((data) => {
        if (!active) return;
        const proj = unwrapEntity(data, "project");
        setProject(proj);
        return loadGovernanceData(proj);
      })
      .catch((err) => {
        if (active) setLoadError(err instanceof Error ? err.message : "Failed to load project.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [projectId]);

  async function handleStatusUpdate(internalStatus: string, clientVisibleStatus: string) {
    if (updatingStatus || !project) return;
    setActionError(null);
    setUpdatingStatus(true);
    try {
      const res = await apiFetch<ProjectDetail | { project: ProjectDetail }>(
        `/api/projects/${projectId}`,
        {
          method: "PATCH",
          body: JSON.stringify({ internalStatus, clientVisibleStatus }),
        }
      );
      const updated = unwrapEntity(res, "project");
      setProject((prev) => (prev ? { ...prev, ...updated } : prev));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to update status.");
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    if (creatingTask || !newTaskTitle.trim()) return;
    setActionError(null);
    setCreatingTask(true);
    try {
      type TaskItem = NonNullable<ProjectDetail["tasks"]>[number];
      const res = await apiFetch<TaskItem | { task: TaskItem }>("/api/tasks", {
        method: "POST",
        body: JSON.stringify({
          projectId,
          title: newTaskTitle.trim(),
        }),
      });
      const created = unwrapEntity(res, "task");
      setProject((prev) =>
        prev ? { ...prev, tasks: [created, ...(prev.tasks ?? [])] } : prev
      );
      setNewTaskTitle("");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to create task.");
    } finally {
      setCreatingTask(false);
    }
  }

  async function handleToggleTaskDone(task: NonNullable<ProjectDetail["tasks"]>[number]) {
    if (togglingTaskId) return;
    setActionError(null);
    setTogglingTaskId(task.id);
    const nextStatus = task.status === "DONE" ? "TODO" : "DONE";
    try {
      type TaskItem = NonNullable<ProjectDetail["tasks"]>[number];
      const res = await apiFetch<TaskItem | { task: TaskItem }>(
        `/api/tasks/${task.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      const updated = unwrapEntity(res, "task");
      setProject((prev) =>
        prev
          ? {
              ...prev,
              tasks: (prev.tasks ?? []).map((t) => (t.id === task.id ? updated : t)),
            }
          : prev
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to update task.");
    } finally {
      setTogglingTaskId(null);
    }
  }

  async function handleClassifyRequest(requestId: string, classification: string) {
    if (classifyingRequestId) return;
    setActionError(null);
    setClassifyingRequestId(requestId);
    try {
      type RequestItem = NonNullable<ProjectDetail["clientRequests"]>[number];
      const res = await apiFetch<RequestItem | { request: RequestItem }>(
        `/api/requests/${requestId}`,
        {
          method: "PATCH",
          body: JSON.stringify({ classification }),
        }
      );
      const updated = unwrapEntity(res, "request");
      setProject((prev) =>
        prev
          ? {
              ...prev,
              clientRequests: (prev.clientRequests ?? []).map((r) =>
                r.id === requestId ? updated : r
              ),
            }
          : prev
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to classify request.");
    } finally {
      setClassifyingRequestId(null);
    }
  }

  async function handleConvertRequestToTask(requestId: string) {
    if (convertingRequestId) return;
    setActionError(null);
    setConvertingRequestId(requestId);
    try {
      const result = await apiFetch<{
        task?: NonNullable<ProjectDetail["tasks"]>[number];
        request?: NonNullable<ProjectDetail["clientRequests"]>[number];
      }>(`/api/requests/${requestId}/convert`, {
        method: "POST",
      });
      setProject((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          tasks: result.task ? [result.task, ...(prev.tasks ?? [])] : prev.tasks,
          clientRequests: (prev.clientRequests ?? []).map((r) =>
            r.id === requestId ? result.request ?? { ...r, status: "APPROVED" } : r
          ),
        };
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to convert request to task.");
    } finally {
      setConvertingRequestId(null);
    }
  }

  async function uploadAndCommitDeliverableVersion(
    deliverableId: string,
    options: {
      mode: "file" | "url";
      file: File | null;
      externalUrl: string;
      notes: string;
    }
  ): Promise<ProjectDeliverableItem> {
    if (options.mode === "file") {
      const file = options.file;
      if (!file) {
        throw new Error("Select a file to upload.");
      }

      const contentType = file.type || "application/octet-stream";
      setDeliverableUploadStage("Preparing file upload...");
      const presign = await apiFetch<PresignUploadResponse>(
        `/api/deliverables/${deliverableId}/versions`,
        {
          method: "POST",
          body: JSON.stringify({
            action: "presign",
            fileName: file.name,
            contentType,
          }),
        }
      );

      const uploadUrl = presign.upload.uploadUrl ?? presign.upload.url;
      if (!uploadUrl) {
        throw new Error("Server did not return an upload URL.");
      }

      const isLocalUpload =
        presign.upload.mode === "local" || uploadUrl.includes("/api/uploads/local");

      setDeliverableUploadStage("Uploading file...");
      setDeliverableUploadProgress(0);
      await uploadFileWithProgress({
        url: uploadUrl,
        file,
        contentType,
        withCredentials: isLocalUpload,
        onProgress: (percent) => setDeliverableUploadProgress(percent),
      });

      setDeliverableUploadStage("Saving deliverable version...");
      const commitRes = await apiFetch<{ deliverable: ProjectDeliverableItem }>(
        `/api/deliverables/${deliverableId}/versions`,
        {
          method: "POST",
          body: JSON.stringify({
            action: "commit",
            fileKey: presign.upload.key,
            fileName: file.name,
            fileSize: file.size,
            mimeType: contentType,
            notes: options.notes.trim() || null,
          }),
        }
      );
      return unwrapEntity(commitRes, "deliverable");
    }

    const trimmedUrl = options.externalUrl.trim();
    if (!trimmedUrl) {
      throw new Error("Enter an external URL.");
    }
    try {
      new URL(trimmedUrl);
    } catch {
      throw new Error("Enter a valid external URL (including https://).");
    }

    setDeliverableUploadStage("Attaching external URL...");
    const commitRes = await apiFetch<{ deliverable: ProjectDeliverableItem }>(
      `/api/deliverables/${deliverableId}/versions`,
      {
        method: "POST",
        body: JSON.stringify({
          action: "commit",
          fileKey: trimmedUrl,
          fileName: trimmedUrl,
          fileSize: 0,
          mimeType: "text/uri-list",
          notes: options.notes.trim() || null,
        }),
      }
    );
    return unwrapEntity(commitRes, "deliverable");
  }

  async function handleCreateDeliverable(e: React.FormEvent) {
    e.preventDefault();
    if (creatingDeliverable || !newDeliverableTitle.trim()) return;
    setActionError(null);

    const hasAttachment =
      (newDeliverableMode === "file" && newDeliverableFile !== null) ||
      (newDeliverableMode === "url" && newDeliverableUrl.trim().length > 0);

    if (newDeliverableMode === "url" && newDeliverableUrl.trim()) {
      try {
        new URL(newDeliverableUrl.trim());
      } catch {
        setActionError("Enter a valid external URL (including https://).");
        return;
      }
    }

    setCreatingDeliverable(true);
    setDeliverableUploadStage(null);
    setDeliverableUploadProgress(null);

    try {
      const res = await apiFetch<ProjectDeliverableItem | { deliverable: ProjectDeliverableItem }>(
        "/api/deliverables",
        {
          method: "POST",
          body: JSON.stringify({
            projectId,
            title: newDeliverableTitle.trim(),
          }),
        }
      );
      let created = unwrapEntity(res, "deliverable");

      if (hasAttachment) {
        created = await uploadAndCommitDeliverableVersion(created.id, {
          mode: newDeliverableMode,
          file: newDeliverableFile,
          externalUrl: newDeliverableUrl,
          notes: newDeliverableNotes,
        });
      }

      setProject((prev) =>
        prev ? { ...prev, deliverables: [created, ...(prev.deliverables ?? [])] } : prev
      );
      setNewDeliverableTitle("");
      setNewDeliverableFile(null);
      setNewDeliverableUrl("");
      setNewDeliverableNotes("");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to create deliverable.");
    } finally {
      setCreatingDeliverable(false);
      setDeliverableUploadStage(null);
      setDeliverableUploadProgress(null);
    }
  }

  async function handleUploadDeliverableVersion(e: React.FormEvent, deliverableId: string) {
    e.preventDefault();
    if (uploadingVersion) return;
    setActionError(null);
    setUploadingVersion(true);
    setDeliverableUploadStage(null);
    setDeliverableUploadProgress(null);

    try {
      const updated = await uploadAndCommitDeliverableVersion(deliverableId, {
        mode: versionUploadMode,
        file: versionUploadFile,
        externalUrl: versionUploadUrl,
        notes: versionUploadNotes,
      });

      setProject((prev) =>
        prev
          ? {
              ...prev,
              deliverables: (prev.deliverables ?? []).map((d) =>
                d.id === deliverableId ? updated : d
              ),
            }
          : prev
      );
      setUploadingForDeliverableId(null);
      setVersionUploadFile(null);
      setVersionUploadUrl("");
      setVersionUploadNotes("");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to upload deliverable version.");
    } finally {
      setUploadingVersion(false);
      setDeliverableUploadStage(null);
      setDeliverableUploadProgress(null);
    }
  }

  async function handleShareDeliverable(deliverableId: string) {
    if (sharingDeliverableId) return;
    setActionError(null);
    setSharingDeliverableId(deliverableId);
    try {
      type DeliverableItem = NonNullable<ProjectDetail["deliverables"]>[number];
      const res = await apiFetch<DeliverableItem | { deliverable: DeliverableItem }>(
        `/api/deliverables/${deliverableId}/share`,
        { method: "POST" }
      );
      const updated = unwrapEntity(res, "deliverable");
      setProject((prev) =>
        prev
          ? {
              ...prev,
              deliverables: (prev.deliverables ?? []).map((d) =>
                d.id === deliverableId ? updated : d
              ),
            }
          : prev
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to share deliverable.");
    } finally {
      setSharingDeliverableId(null);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-64 animate-pulse rounded-lg bg-subtle" />
        <div className="h-40 animate-pulse rounded-xl border border-subtle bg-surface" />
      </div>
    );
  }

  if (loadError || !project) {
    return (
      <div className="space-y-4">
        <Link
          href="/app/clients"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-md px-1 text-sm font-medium text-brand-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden={true} />
          Back to Clients
        </Link>
        <div role="alert" className="rounded-xl border border-rose-border bg-rose-bg p-4 text-sm text-rose-text">
          {loadError || "Project not found."}
        </div>
      </div>
    );
  }

  const milestones = project.milestones ?? [];
  const tasks = project.tasks ?? [];
  const requests = project.clientRequests ?? [];
  const deliverables = project.deliverables ?? [];
  const commLogs = project.communicationLogs ?? [];
  const events = project.activityEvents ?? [];

  const doneTasks = tasks.filter((t) => t.status === "DONE").length;
  const taskPercent = tasks.length > 0 ? Math.round((doneTasks / tasks.length) * 100) : 0;

  const doneMilestones = milestones.filter((m) => m.status === "COMPLETED").length;
  const milestonePercent =
    milestones.length > 0 ? Math.round((doneMilestones / milestones.length) * 100) : 0;

  const tabs: WorkspaceTabItem[] = [
    { id: "tasks", label: "Tasks & Milestones", count: tasks.length },
    { id: "requests", label: "Scope Requests", count: requests.length },
    { id: "change-orders", label: "Change Orders", count: changeOrders.length },
    { id: "deliverables", label: "Deliverables", count: deliverables.length },
    { id: "approvals", label: "Approvals & Inputs", count: inputRequests.length },
    { id: "onboarding", label: "Onboarding" },
    { id: "decisions", label: "Decisions", count: decisions.length },
    { id: "delivery-controls", label: "Delivery Hold" },
    { id: "comms", label: "WhatsApp & Calls", count: commLogs.filter((l) => l.channel !== "VOICE_RECAP").length },
    { id: "voice", label: "Voice Recaps", count: commLogs.filter((l) => l.channel === "VOICE_RECAP").length },
    { id: "timeline", label: "Timeline", count: events.length },
  ];

  const convertibleRequests = requests.filter(
    (r) =>
      (r.classification === "ADDITIONAL_WORK" || r.classification === "PRICING_REQUIRED") &&
      r.status !== "APPROVED" &&
      !changeOrders.some((co) => co.clientRequestId === r.id)
  );

  return (
    <div className="space-y-6">
      <header className="space-y-3">
        {project.client ? (
          <Link
            href={`/app/clients/${project.client.id}`}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md px-1 text-xs font-medium text-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden={true} />
            {project.client.companyName}
          </Link>
        ) : null}

        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-ink">{project.name}</h1>
            {project.description ? (
              <p className="mt-1 text-sm text-muted">{project.description}</p>
            ) : null}
          </div>

          {/* Dual Internal vs Client-Visible Status */}
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label htmlFor="internal-status" className="block text-[11px] font-medium text-muted mb-1">
                Internal Status
              </label>
              <select
                id="internal-status"
                disabled={updatingStatus}
                value={project.internalStatus}
                onChange={(e) => handleStatusUpdate(e.target.value, project.clientVisibleStatus)}
                className="min-h-[44px] rounded-lg border border-subtle bg-surface px-3 py-1.5 text-xs font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                <option value="DISCOVERY">Discovery</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="BLOCKED">Blocked</option>
                <option value="IN_REVIEW">In Review</option>
                <option value="COMPLETED">Completed</option>
                <option value="ON_HOLD">On Hold</option>
              </select>
            </div>

            <div>
              <label htmlFor="client-status" className="block text-[11px] font-medium text-muted mb-1">
                Client Portal Status
              </label>
              <select
                id="client-status"
                disabled={updatingStatus}
                value={project.clientVisibleStatus}
                onChange={(e) => handleStatusUpdate(project.internalStatus, e.target.value)}
                className="min-h-[44px] rounded-lg border border-subtle bg-surface px-3 py-1.5 text-xs font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                <option value="ON_TRACK">On Track</option>
                <option value="NEEDS_INPUT">Needs Input</option>
                <option value="AT_RISK">At Risk</option>
                <option value="COMPLETED">Completed</option>
                <option value="PAUSED">Paused</option>
              </select>
            </div>
          </div>
        </div>
      </header>

      {project.deliveryHoldStatus === "PAUSED_FOR_PAYMENT" ? (
        <div role="status" className="rounded-xl border border-rose-border bg-rose-bg p-4 text-sm font-medium text-rose-text">
          Delivery Paused for Payment{project.deliveryHoldReason ? `: ${project.deliveryHoldReason}` : "."}
        </div>
      ) : null}

      {project.waitingOnClientReason && project.waitingOnClientReason !== "NONE" ? (
        <div role="status" className="rounded-xl border border-amber-border bg-amber-bg p-4 text-sm font-medium text-amber-text">
          Waiting on Client: {formatEnumLabel(project.waitingOnClientReason)}
        </div>
      ) : null}

      {actionError ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-rose-border bg-rose-bg p-4 text-sm text-rose-text"
        >
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="min-h-[44px] rounded-md px-2 text-xs font-semibold underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Meaningful Progression Bars */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-subtle bg-surface p-4 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-ink">Task Completion</span>
            <span className="font-mono text-muted">
              {doneTasks}/{tasks.length} ({taskPercent}%)
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={taskPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Project task completion"
            className="h-2 w-full overflow-hidden rounded-full bg-subtle"
          >
            <div
              className="h-full rounded-full bg-brand-primary transition-all duration-300"
              style={{ width: `${taskPercent}%` }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-subtle bg-surface p-4 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-ink">Milestone Progress</span>
            <span className="font-mono text-muted">
              {doneMilestones}/{milestones.length} ({milestonePercent}%)
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={milestonePercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Project milestone completion"
            className="h-2 w-full overflow-hidden rounded-full bg-subtle"
          >
            <div
              className="h-full rounded-full bg-emerald-solid transition-all duration-300"
              style={{ width: `${milestonePercent}%` }}
            />
          </div>
        </div>
      </section>

      <ClientWorkspaceTabs tabs={tabs} activeTab={activeTab} onTabChange={setActiveTab}>
        {activeTab === "tasks" ? (
          <div className="space-y-5">
            <form onSubmit={handleCreateTask} className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                required
                aria-label="New task title"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Add a project task..."
                className="flex-1 min-h-[44px] rounded-lg border border-subtle bg-surface px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              />
              <button
                type="submit"
                disabled={creatingTask}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                {creatingTask ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden={true} />
                ) : (
                  <Plus className="h-4 w-4" aria-hidden={true} />
                )}
                <span>Add Task</span>
              </button>
            </form>

            {tasks.length === 0 ? (
              <div className="rounded-xl border border-subtle bg-surface p-6 text-center text-sm text-muted">
                No tasks yet. Add your first task above or convert a client request.
              </div>
            ) : (
              <ul className="divide-y divide-subtle rounded-xl border border-subtle bg-surface">
                {tasks.map((task) => {
                  const isDone = task.status === "DONE";
                  return (
                    <li key={task.id} className="flex items-center justify-between gap-3 px-4 py-3">
                      <button
                        type="button"
                        disabled={togglingTaskId === task.id}
                        onClick={() => handleToggleTaskDone(task)}
                        className="flex min-h-[44px] flex-1 items-center gap-3 text-left disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary rounded-md px-1"
                      >
                        <CheckCircle2
                          className={`h-5 w-5 shrink-0 ${
                            isDone ? "text-emerald-solid" : "text-ink-subtle"
                          }`}
                          aria-hidden={true}
                        />
                        <span
                          className={`text-sm font-medium ${
                            isDone ? "text-muted line-through" : "text-ink"
                          }`}
                        >
                          {task.title}
                        </span>
                      </button>
                      <StatusBadge status={task.status} />
                    </li>
                  );
                })}
              </ul>
            )}

            {milestones.length > 0 ? (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-ink">Milestones</h3>
                <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {milestones.map((m) => (
                    <li
                      key={m.id}
                      className="rounded-xl border border-subtle bg-surface p-4 flex items-center justify-between gap-2"
                    >
                      <div>
                        <p className="text-sm font-medium text-ink">{m.title}</p>
                        {m.dueDate ? (
                          <p className="text-xs text-muted">Due {formatDate(m.dueDate)}</p>
                        ) : null}
                      </div>
                      <StatusBadge status={m.status} />
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}

        {activeTab === "requests" ? (
          <div className="space-y-4">
            {requests.length === 0 ? (
              <div className="rounded-xl border border-subtle bg-surface p-6 text-center text-sm text-muted">
                No client requests logged for this project yet.
              </div>
            ) : (
              <ul className="space-y-3">
                {requests.map((req) => (
                  <li
                    key={req.id}
                    className="rounded-xl border border-subtle bg-surface p-4 shadow-xs space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-ink">{req.title}</h3>
                        <p className="mt-1 text-xs text-muted">{req.description}</p>
                      </div>
                      <StatusBadge status={req.classification} />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-subtle pt-3">
                      <select
                        aria-label={`Scope classification for ${req.title}`}
                        disabled={classifyingRequestId === req.id}
                        value={req.classification}
                        onChange={(e) => handleClassifyRequest(req.id, e.target.value)}
                        className="min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-1.5 text-xs font-medium text-ink disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                      >
                        <option value="IN_SCOPE">In Scope</option>
                        <option value="ADDITIONAL_WORK">Additional Work</option>
                        <option value="PRICING_REQUIRED">Pricing Required</option>
                        <option value="REJECTED_OR_DEFERRED">Rejected / Deferred</option>
                      </select>

                      <button
                        type="button"
                        disabled={convertingRequestId !== null || req.status === "APPROVED"}
                        onClick={() => handleConvertRequestToTask(req.id)}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-subtle bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:bg-subtle disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                      >
                        {convertingRequestId === req.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden={true} />
                        ) : (
                          <ArrowRightCircle className="h-3.5 w-3.5 text-brand-primary" aria-hidden={true} />
                        )}
                        <span>
                          {req.status === "APPROVED" ? "Converted to Task" : "Convert to Task"}
                        </span>
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}

        {activeTab === "change-orders" ? (
          <ProjectChangeOrdersPanel
            projectId={project.id}
            currency={project.currency || "INR"}
            changeOrders={changeOrders}
            convertibleRequests={convertibleRequests}
            onRefresh={refreshAll}
          />
        ) : null}

        {activeTab === "approvals" ? (
          <ProjectApprovalsInputsPanel
            projectId={project.id}
            clientId={project.client?.id ?? ""}
            waitingOnClientReason={project.waitingOnClientReason ?? "NONE"}
            contacts={contacts}
            deliverables={deliverables}
            inputRequests={inputRequests}
            onRefresh={refreshAll}
          />
        ) : null}

        {activeTab === "onboarding" ? (
          <ProjectOnboardingPanel
            projectId={project.id}
            onboarding={onboarding}
            contacts={contacts}
            onRefresh={refreshAll}
          />
        ) : null}

        {activeTab === "decisions" ? (
          <ProjectDecisionsPanel
            projectId={project.id}
            clientId={project.client?.id ?? ""}
            decisions={decisions}
            onRefresh={refreshAll}
          />
        ) : null}

        {activeTab === "delivery-controls" ? (
          <ProjectDeliveryControlsPanel
            projectId={project.id}
            paymentGatePolicy={project.paymentGatePolicy ?? "NONE"}
            deliveryHoldStatus={project.deliveryHoldStatus ?? "ACTIVE"}
            deliveryHoldReason={project.deliveryHoldReason}
            onRefresh={refreshAll}
          />
        ) : null}

        {activeTab === "deliverables" ? (
          <div className="space-y-5">
            <form
              onSubmit={handleCreateDeliverable}
              className="rounded-xl border border-subtle bg-surface p-4 space-y-3"
            >
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  required
                  aria-label="New deliverable title"
                  value={newDeliverableTitle}
                  onChange={(e) => setNewDeliverableTitle(e.target.value)}
                  placeholder="Create a deliverable (e.g. Homepage Figma v1)..."
                  className="flex-1 min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                />
                <button
                  type="submit"
                  disabled={creatingDeliverable || uploadingVersion}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                >
                  {creatingDeliverable ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden={true} />
                  ) : (
                    <FileCheck2 className="h-4 w-4" aria-hidden={true} />
                  )}
                  <span>{creatingDeliverable ? "Creating..." : "Create Deliverable"}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-muted">Initial Version (optional):</span>
                <button
                  type="button"
                  onClick={() => setNewDeliverableMode("file")}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
                    newDeliverableMode === "file"
                      ? "border-brand-border bg-brand-subtle text-brand-primary"
                      : "border-subtle bg-canvas text-muted hover:text-ink"
                  }`}
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden={true} />
                  <span>Upload File</span>
                </button>
                <button
                  type="button"
                  onClick={() => setNewDeliverableMode("url")}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
                    newDeliverableMode === "url"
                      ? "border-brand-border bg-brand-subtle text-brand-primary"
                      : "border-subtle bg-canvas text-muted hover:text-ink"
                  }`}
                >
                  <Link2 className="h-3.5 w-3.5" aria-hidden={true} />
                  <span>External URL</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {newDeliverableMode === "file" ? (
                  <label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-subtle bg-canvas px-3 py-2 text-xs text-ink hover:bg-subtle focus-within:outline-none focus-within:ring-2 focus-within:ring-brand-primary">
                    <Paperclip className="h-4 w-4 shrink-0 text-brand-primary" aria-hidden={true} />
                    <span className="truncate">
                      {newDeliverableFile ? newDeliverableFile.name : "Choose file to upload..."}
                    </span>
                    <input
                      type="file"
                      aria-label="Deliverable file"
                      disabled={creatingDeliverable}
                      onChange={(e) => setNewDeliverableFile(e.target.files?.[0] ?? null)}
                      className="sr-only"
                    />
                  </label>
                ) : (
                  <input
                    type="url"
                    aria-label="Deliverable external URL"
                    value={newDeliverableUrl}
                    onChange={(e) => setNewDeliverableUrl(e.target.value)}
                    placeholder="https://figma.com/file/..."
                    className="min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                  />
                )}

                <input
                  type="text"
                  aria-label="Initial version notes"
                  value={newDeliverableNotes}
                  onChange={(e) => setNewDeliverableNotes(e.target.value)}
                  placeholder="Version notes (optional)..."
                  className="min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                />
              </div>

              {creatingDeliverable && deliverableUploadStage ? (
                <div className="space-y-1.5 rounded-lg border border-brand-border bg-brand-subtle p-3">
                  <div className="flex items-center justify-between text-xs font-medium text-brand-primary">
                    <span>{deliverableUploadStage}</span>
                    {deliverableUploadProgress !== null ? (
                      <span className="font-mono">{deliverableUploadProgress}%</span>
                    ) : null}
                  </div>
                  {deliverableUploadProgress !== null ? (
                    <div
                      role="progressbar"
                      aria-valuenow={deliverableUploadProgress}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label="Deliverable upload progress"
                      className="h-2 w-full overflow-hidden rounded-full bg-subtle"
                    >
                      <div
                        className="h-full rounded-full bg-brand-primary transition-all duration-150"
                        style={{ width: `${deliverableUploadProgress}%` }}
                      />
                    </div>
                  ) : null}
                </div>
              ) : null}
            </form>

            {deliverables.length === 0 ? (
              <div className="rounded-xl border border-subtle bg-surface p-6 text-center text-sm text-muted">
                No deliverables created yet.
              </div>
            ) : (
              <ul className="space-y-3">
                {deliverables.map((del) => {
                  const latestVersion = del.versions?.[0];
                  const isUploadOpen = uploadingForDeliverableId === del.id;

                  return (
                    <li
                      key={del.id}
                      className="rounded-xl border border-subtle bg-surface p-4 space-y-3"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-ink">{del.title}</p>
                          <p className="text-xs font-mono text-muted">
                            Version {del.currentVersionNumber}
                            {latestVersion ? ` • ${latestVersion.fileName}` : " • No file attached yet"}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge status={del.status} />
                          <button
                            type="button"
                            disabled={uploadingVersion || creatingDeliverable}
                            onClick={() => {
                              if (isUploadOpen) {
                                setUploadingForDeliverableId(null);
                              } else {
                                setUploadingForDeliverableId(del.id);
                                setVersionUploadMode("file");
                                setVersionUploadFile(null);
                                setVersionUploadUrl("");
                                setVersionUploadNotes("");
                              }
                            }}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-subtle bg-canvas px-3 py-2 text-xs font-semibold text-ink hover:bg-subtle disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                          >
                            <Upload className="h-3.5 w-3.5 text-brand-primary" aria-hidden={true} />
                            <span>{isUploadOpen ? "Close Upload" : "Upload Version"}</span>
                          </button>
                          {del.status === "DRAFT" ? (
                            <button
                              type="button"
                              disabled={sharingDeliverableId !== null}
                              onClick={() => handleShareDeliverable(del.id)}
                              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-subtle bg-surface px-3 py-2 text-xs font-semibold text-ink hover:bg-subtle disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                            >
                              {sharingDeliverableId === del.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-primary" aria-hidden={true} />
                              ) : (
                                <Send className="h-3.5 w-3.5 text-brand-primary" aria-hidden={true} />
                              )}
                              <span>
                                {sharingDeliverableId === del.id ? "Sharing..." : "Share for Approval"}
                              </span>
                            </button>
                          ) : null}
                        </div>
                      </div>

                      {isUploadOpen ? (
                        <form
                          onSubmit={(e) => handleUploadDeliverableVersion(e, del.id)}
                          className="rounded-lg border border-subtle bg-canvas p-3.5 space-y-3"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setVersionUploadMode("file")}
                              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
                                versionUploadMode === "file"
                                  ? "border-brand-border bg-brand-subtle text-brand-primary"
                                  : "border-subtle bg-surface text-muted hover:text-ink"
                              }`}
                            >
                              <Upload className="h-3.5 w-3.5" aria-hidden={true} />
                              <span>Upload File</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setVersionUploadMode("url")}
                              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
                                versionUploadMode === "url"
                                  ? "border-brand-border bg-brand-subtle text-brand-primary"
                                  : "border-subtle bg-surface text-muted hover:text-ink"
                              }`}
                            >
                              <Link2 className="h-3.5 w-3.5" aria-hidden={true} />
                              <span>External URL</span>
                            </button>
                          </div>

                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {versionUploadMode === "file" ? (
                              <label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-subtle bg-surface px-3 py-2 text-xs text-ink hover:bg-subtle focus-within:outline-none focus-within:ring-2 focus-within:ring-brand-primary">
                                <Paperclip className="h-4 w-4 shrink-0 text-brand-primary" aria-hidden={true} />
                                <span className="truncate">
                                  {versionUploadFile ? versionUploadFile.name : "Select file for new version..."}
                                </span>
                                <input
                                  type="file"
                                  aria-label={`Upload file for ${del.title}`}
                                  disabled={uploadingVersion}
                                  onChange={(e) => setVersionUploadFile(e.target.files?.[0] ?? null)}
                                  className="sr-only"
                                />
                              </label>
                            ) : (
                              <input
                                type="url"
                                required
                                aria-label={`External URL for ${del.title}`}
                                value={versionUploadUrl}
                                onChange={(e) => setVersionUploadUrl(e.target.value)}
                                placeholder="https://figma.com/file/..."
                                className="min-h-[44px] rounded-lg border border-subtle bg-surface px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                              />
                            )}

                            <input
                              type="text"
                              aria-label="Version notes"
                              value={versionUploadNotes}
                              onChange={(e) => setVersionUploadNotes(e.target.value)}
                              placeholder="What changed in this version? (optional)"
                              className="min-h-[44px] rounded-lg border border-subtle bg-surface px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                            />
                          </div>

                          {uploadingVersion && deliverableUploadStage ? (
                            <div className="space-y-1.5 rounded-lg border border-brand-border bg-brand-subtle p-3">
                              <div className="flex items-center justify-between text-xs font-medium text-brand-primary">
                                <span>{deliverableUploadStage}</span>
                                {deliverableUploadProgress !== null ? (
                                  <span className="font-mono">{deliverableUploadProgress}%</span>
                                ) : null}
                              </div>
                              {deliverableUploadProgress !== null ? (
                                <div
                                  role="progressbar"
                                  aria-valuenow={deliverableUploadProgress}
                                  aria-valuemin={0}
                                  aria-valuemax={100}
                                  aria-label="Deliverable version upload progress"
                                  className="h-2 w-full overflow-hidden rounded-full bg-subtle"
                                >
                                  <div
                                    className="h-full rounded-full bg-brand-primary transition-all duration-150"
                                    style={{ width: `${deliverableUploadProgress}%` }}
                                  />
                                </div>
                              ) : null}
                            </div>
                          ) : null}

                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <button
                              type="button"
                              disabled={uploadingVersion}
                              onClick={() => setUploadingForDeliverableId(null)}
                              className="inline-flex min-h-[44px] items-center rounded-lg border border-subtle bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:bg-subtle disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={uploadingVersion}
                              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-brand-primary px-4 py-2 text-xs font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                            >
                              {uploadingVersion ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden={true} />
                              ) : (
                                <Upload className="h-3.5 w-3.5" aria-hidden={true} />
                              )}
                              <span>
                                {uploadingVersion ? "Uploading..." : "Save Version"}
                              </span>
                            </button>
                          </div>
                        </form>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ) : null}

        {activeTab === "comms" ? (
          <WhatsAppLogPanel
            projectId={project.id}
            clientId={project.client?.id}
            defaultPhone={project.client?.phone}
            clientName={project.client?.name}
            logs={commLogs}
            onLogCreated={(log) =>
              setProject((prev) =>
                prev
                  ? { ...prev, communicationLogs: [log, ...(prev.communicationLogs ?? [])] }
                  : prev
              )
            }
          />
        ) : null}

        {activeTab === "voice" ? (
          <VoiceRecapPanel
            projectId={project.id}
            clientId={project.client?.id}
            logs={commLogs}
            onRecapCreated={(log) =>
              setProject((prev) =>
                prev
                  ? { ...prev, communicationLogs: [log, ...(prev.communicationLogs ?? [])] }
                  : prev
              )
            }
            onRecapReviewed={(updated) =>
              setProject((prev) =>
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
        ) : null}

        {activeTab === "timeline" ? <TimelineFeed events={events} /> : null}
      </ClientWorkspaceTabs>
    </div>
  );
}
