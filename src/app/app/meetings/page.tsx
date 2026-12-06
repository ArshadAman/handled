"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Video, Plus, Calendar, ArrowRight, Loader2 } from "lucide-react";
import { apiFetch, formatDateTime, unwrapEntity } from "@/components/agency/agency-utils";
import { StatusBadge } from "@/components/agency/StatusBadge";

interface MeetingItem {
  id: string;
  title: string;
  channelName: string;
  status: string;
  scheduledAt: string;
  project?: {
    id: string;
    name: string;
    client?: { companyName?: string };
  };
}

interface ProjectOption {
  id: string;
  name: string;
  client?: { companyName?: string };
}

export default function MeetingsPage() {
  const router = useRouter();
  const [meetings, setMeetings] = useState<MeetingItem[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [projectId, setProjectId] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      apiFetch<MeetingItem[] | { meetings: MeetingItem[] }>("/api/meetings"),
      apiFetch<ProjectOption[] | { projects: ProjectOption[] }>("/api/projects"),
    ])
      .then(([mRes, pRes]) => {
        if (!active) return;
        if (mRes.status === "fulfilled") {
          setMeetings(Array.isArray(mRes.value) ? mRes.value : mRes.value?.meetings ?? []);
        }
        if (pRes.status === "fulfilled") {
          const list = Array.isArray(pRes.value) ? pRes.value : pRes.value?.projects ?? [];
          setProjects(list);
          if (list[0]) setProjectId(list[0].id);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load meetings.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleCreateMeeting(instant: boolean) {
    if (isSubmitting || !projectId) return;
    setError(null);
    setIsSubmitting(true);
    try {
      const res = await apiFetch<MeetingItem | { meeting: MeetingItem }>("/api/meetings", {
        method: "POST",
        body: JSON.stringify({
          projectId,
          title: title.trim() || (instant ? "Instant Sync" : "Client Review Call"),
          instant,
          scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : new Date().toISOString(),
        }),
      });
      const created = unwrapEntity(res, "meeting");
      setMeetings((prev) => [created, ...prev]);
      setTitle("");
      setShowForm(false);
      if (instant) {
        router.push(`/app/meetings/${created.id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create meeting.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Meetings</h1>
          <p className="text-sm text-muted">
            Host consent-gated Agora calls, review AI summaries, and convert action items to tasks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-subtle bg-surface px-4 py-2 text-sm font-semibold text-ink hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <Plus className="h-4 w-4" aria-hidden={true} />
            <span>{showForm ? "Cancel" : "New Meeting"}</span>
          </button>

          <button
            type="button"
            disabled={isSubmitting || !projectId}
            onClick={() => handleCreateMeeting(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden={true} />
            ) : (
              <Video className="h-4 w-4" aria-hidden={true} />
            )}
            <span>Start Instant Meeting</span>
          </button>
        </div>
      </header>

      {showForm ? (
        <section className="rounded-xl border border-subtle bg-surface p-5 shadow-xs space-y-4">
          <h2 className="text-base font-semibold text-ink">Schedule Meeting</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleCreateMeeting(false);
            }}
            className="grid grid-cols-1 gap-4 sm:grid-cols-3"
          >
            <div>
              <label htmlFor="meeting-project" className="block text-xs font-medium text-muted mb-1">
                Project <span className="text-rose-text">*</span>
              </label>
              <select
                id="meeting-project"
                required
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="meeting-title" className="block text-xs font-medium text-muted mb-1">
                Title <span className="text-rose-text">*</span>
              </label>
              <input
                id="meeting-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Weekly Design & Scope Sync"
                className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              />
            </div>

            <div>
              <label htmlFor="meeting-time" className="block text-xs font-medium text-muted mb-1">
                Date &amp; Time
              </label>
              <input
                id="meeting-time"
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              />
            </div>

            <div className="sm:col-span-3 flex justify-end">
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-brand-primary px-5 py-2 text-sm font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden={true} /> : null}
                <span>Schedule Meeting</span>
              </button>
            </div>
          </form>
        </section>
      ) : null}

      {error ? (
        <div role="alert" className="rounded-xl border border-rose-border bg-rose-bg p-4 text-sm text-rose-text">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-20 animate-pulse rounded-xl border border-subtle bg-surface" />
          ))}
        </div>
      ) : meetings.length === 0 ? (
        <div className="rounded-xl border border-subtle bg-surface p-8 text-center">
          <Calendar className="mx-auto h-8 w-8 text-ink-subtle" aria-hidden={true} />
          <p className="mt-2 text-sm font-medium text-ink">No meetings scheduled</p>
          <p className="mt-1 text-xs text-muted">
            Start an instant meeting or schedule one for a client project.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {meetings.map((m) => (
              <li key={m.id}>
                <Link
                  href={`/app/meetings/${m.id}`}
                  className="flex flex-col gap-3 rounded-xl border border-subtle bg-surface p-4 shadow-xs hover:border-brand-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-ink">{m.title}</h2>
                      <StatusBadge status={m.status} />
                    </div>
                    <p className="text-xs text-muted">
                      {m.project?.name || "Project"} · {formatDateTime(m.scheduledAt)}
                    </p>
                  </div>

                  <span className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-brand-primary">
                    <span>Open Room &amp; Review</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden={true} />
                  </span>
                </Link>
              </li>
          ))}
        </ul>
      )}
    </div>
  );
}
