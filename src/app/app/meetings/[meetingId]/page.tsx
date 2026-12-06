"use client";

import React, { useEffect, useState, use } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import {
  ConsentBanner,
  type MeetingParticipantItem,
} from "@/components/meetings/ConsentBanner";
import { AgoraRoom, type AgoraJoinCredentials } from "@/components/meetings/AgoraRoom";
import {
  MeetingReviewPanel,
  type MeetingSummaryData,
  type MeetingActionItemData,
} from "@/components/meetings/MeetingReviewPanel";
import { apiFetch, unwrapEntity } from "@/components/agency/agency-utils";

interface MeetingDetail {
  id: string;
  title: string;
  channelName: string;
  status: string;
  participants: MeetingParticipantItem[];
  recordings?: Array<{ id: string; status: string }>;
  summary: MeetingSummaryData | null;
  actionItems: MeetingActionItemData[];
  transcript?: {
    fullText: string;
  } | null;
}

export default function MeetingDetailPage({
  params,
}: {
  params: Promise<{ meetingId: string }>;
}) {
  const { meetingId } = use(params);
  const [meeting, setMeeting] = useState<MeetingDetail | null>(null);
  const [credentials, setCredentials] = useState<AgoraJoinCredentials | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadMeeting() {
    try {
      const data = await apiFetch<MeetingDetail | { meeting: MeetingDetail }>(
        `/api/meetings/${meetingId}`
      );
      setMeeting(unwrapEntity(data, "meeting"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load meeting.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMeeting();
    apiFetch<AgoraJoinCredentials>(`/api/meetings/${meetingId}/token`, {
      method: "POST",
    })
      .then((tok) => setCredentials(tok))
      .catch(() => {});
  }, [meetingId]);

  async function handleConsentSubmit(decision: "GRANTED" | "DECLINED") {
    await apiFetch(`/api/meetings/${meetingId}/consent`, {
      method: "POST",
      body: JSON.stringify({ decision }),
    });
    await loadMeeting();
  }

  async function handleStartRecording() {
    await apiFetch(`/api/meetings/${meetingId}/recording/start`, {
      method: "POST",
    });
    await loadMeeting();
  }

  async function handleStopRecording() {
    await apiFetch(`/api/meetings/${meetingId}/recording/stop`, {
      method: "POST",
    });
    await loadMeeting();
  }

  async function handleEndMeeting() {
    try {
      await apiFetch(`/api/meetings/${meetingId}/recording/stop`, {
        method: "POST",
      });
    } catch {
      // Meeting continues or ends cleanly even if no active recording exists
    }
    await loadMeeting();
  }

  async function handleSaveReview(payload: {
    executiveSummary: string;
    keyDecisions?: string[];
    followUpDraft?: string | null;
    clientVisibleSummary: string;
    isPublishedToClient: boolean;
  }) {
    await apiFetch(`/api/meetings/${meetingId}/review`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
    await loadMeeting();
  }

  async function handleConvertActionItem(actionItemId: string) {
    await apiFetch(`/api/meetings/${meetingId}/action-items/${actionItemId}/convert`, {
      method: "POST",
    });
    await loadMeeting();
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-48 animate-pulse rounded-lg bg-subtle" />
        <div className="h-80 animate-pulse rounded-2xl border border-subtle bg-surface" />
      </div>
    );
  }

  if (error || !meeting) {
    return (
      <div className="space-y-4">
        <Link
          href="/app/meetings"
          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-brand-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden={true} />
          Back to Meetings
        </Link>
        <div role="alert" className="rounded-xl border border-rose-border bg-rose-bg p-4 text-sm text-rose-text">
          {error || "Meeting not found."}
        </div>
      </div>
    );
  }

  const participants = meeting.participants ?? [];
  const canStartRecording =
    participants.length > 0 && participants.every((p) => p.consentStatus === "GRANTED");
  const recordingStatus = meeting.recordings?.[0]?.status ?? "IDLE";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/app/meetings"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md px-1 text-xs font-medium text-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden={true} />
          All Meetings
        </Link>
      </div>

      <ConsentBanner
        meetingId={meeting.id}
        participants={participants}
        onConsentSubmit={handleConsentSubmit}
      />

      <AgoraRoom
        meetingId={meeting.id}
        meetingTitle={meeting.title}
        channelName={meeting.channelName}
        meetingStatus={meeting.status}
        recordingStatus={recordingStatus}
        canStartRecording={canStartRecording}
        participants={participants}
        credentials={credentials}
        onStartRecording={handleStartRecording}
        onStopRecording={handleStopRecording}
        onEndMeeting={handleEndMeeting}
      />

      <MeetingReviewPanel
        meetingId={meeting.id}
        summary={meeting.summary}
        actionItems={meeting.actionItems ?? []}
        onSaveReview={handleSaveReview}
        onConvertActionItem={handleConvertActionItem}
        onRefresh={loadMeeting}
      />

      {meeting.transcript?.fullText ? (
        <section
          aria-labelledby="transcript-heading"
          className="rounded-xl border border-subtle bg-surface p-5 shadow-xs"
        >
          <details>
            <summary className="flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-md text-base font-semibold text-ink hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary">
              <span id="transcript-heading">Meeting Transcript</span>
              <span className="text-xs font-normal text-muted">
                {meeting.transcript.fullText.length.toLocaleString()} chars · Click to expand
              </span>
            </summary>
            <p className="mt-3 border-t border-subtle pt-3 text-sm text-muted whitespace-pre-wrap break-words">
              {meeting.transcript.fullText}
            </p>
          </details>
        </section>
      ) : null}
    </div>
  );
}
