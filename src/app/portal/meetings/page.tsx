"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Calendar, RefreshCw, Video } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { SkeletonCard } from "@/components/ui/Skeleton";
import { formatDate, type PortalMeeting } from "../_lib/portal-types";

export default function PortalMeetingsPage() {
  const [meetings, setMeetings] = useState<PortalMeeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMeetings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/portal/meetings");
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error ?? "Unable to load meetings.");
      }
      const json = await res.json();
      const list = Array.isArray(json.meetings) ? json.meetings : json;
      setMeetings(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load meetings."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMeetings();
  }, [loadMeetings]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          Meetings &amp; Summaries
        </h1>
        <p className="mt-1 text-sm text-muted">
          Join scheduled calls and review published meeting summaries from your agency.
        </p>
      </div>

      {loading ? (
        <div className="space-y-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : error ? (
        <Card>
          <CardContent className="py-10 text-center">
            <p className="text-base font-semibold text-ink">
              Couldn&apos;t load meetings
            </p>
            <p className="mt-1 text-sm text-muted">{error}</p>
            <div className="mt-5">
              <Button
                onClick={loadMeetings}
                leftIcon={<RefreshCw className="h-4 w-4" />}
              >
                Retry
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : meetings.length === 0 ? (
        <EmptyState
          icon={<Video className="h-6 w-6" />}
          title="No meetings scheduled yet"
          description="Upcoming project calls and published meeting recaps will appear here."
        />
      ) : (
        <div className="space-y-4">
          {meetings.map((meeting) => {
            const isJoinable =
              meeting.status === "SCHEDULED" || meeting.status === "LIVE";
            return (
              <Card key={meeting.id}>
                <CardHeader>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle>{meeting.title}</CardTitle>
                        <Badge
                          variant={
                            meeting.status === "LIVE"
                              ? "emerald"
                              : meeting.status === "PROCESSED"
                              ? "brand"
                              : "neutral"
                          }
                          dot={meeting.status === "LIVE"}
                        >
                          {meeting.status}
                        </Badge>
                      </div>
                      <CardDescription className="mt-1 inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {meeting.projectName ? `${meeting.projectName} · ` : ""}
                          {formatDate(meeting.scheduledAt)}
                        </span>
                      </CardDescription>
                    </div>

                    {isJoinable ? (
                      <Link
                        href={`/app/meetings/${meeting.id}`}
                        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 text-sm font-medium text-on-brand hover:bg-brand-hover focus-visible:outline-none focus-visible:shadow-focus"
                      >
                        <Video className="h-4 w-4" aria-hidden="true" />
                        <span>
                          {meeting.status === "LIVE" ? "Join live room" : "Open room"}
                        </span>
                      </Link>
                    ) : null}
                  </div>
                </CardHeader>

                <CardContent className="space-y-3">
                  {meeting.description ? (
                    <p className="text-sm text-muted">{meeting.description}</p>
                  ) : null}

                  {meeting.publishedSummary?.clientVisibleSummary ? (
                    <div className="rounded-xl border border-subtle bg-canvas p-4 space-y-2">
                      <p className="font-mono text-xs uppercase tracking-wider text-brand-primary">
                        Published Summary
                      </p>
                      <p className="text-sm text-ink whitespace-pre-line">
                        {meeting.publishedSummary.clientVisibleSummary}
                      </p>
                      {Array.isArray(meeting.publishedSummary.keyDecisions) &&
                      meeting.publishedSummary.keyDecisions.length > 0 ? (
                        <div className="pt-2">
                          <p className="text-xs font-semibold text-ink">
                            Key decisions
                          </p>
                          <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-muted">
                            {meeting.publishedSummary.keyDecisions.map(
                              (decision, idx) => (
                                <li key={idx}>{decision}</li>
                              )
                            )}
                          </ul>
                        </div>
                      ) : null}
                    </div>
                  ) : meeting.status === "PROCESSED" ||
                    meeting.status === "PROCESSING" ? (
                    <p className="text-xs text-muted">
                      Meeting recap is being reviewed by your agency before publishing.
                    </p>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
