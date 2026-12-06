"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  Radio,
  Square,
  PhoneOff,
  Users,
  Loader2,
  AlertCircle,
} from "lucide-react";
import type { MeetingParticipantItem } from "./ConsentBanner";
import { formatEnumLabel } from "../agency/agency-utils";

export interface AgoraJoinCredentials {
  mode: "agora" | "simulation";
  appId: string;
  channelName: string;
  uid: number;
  token: string;
}

export interface AgoraRoomProps {
  meetingId: string;
  meetingTitle: string;
  channelName: string;
  meetingStatus: string;
  recordingStatus: string;
  canStartRecording: boolean;
  participants: MeetingParticipantItem[];
  credentials: AgoraJoinCredentials | null;
  onStartRecording: () => Promise<void>;
  onStopRecording: () => Promise<void>;
  onEndMeeting: () => Promise<void>;
}

export function AgoraRoom({
  meetingTitle,
  channelName,
  meetingStatus,
  recordingStatus,
  canStartRecording,
  participants,
  credentials,
  onStartRecording,
  onStopRecording,
  onEndMeeting,
}: AgoraRoomProps) {
  const [micEnabled, setMicEnabled] = useState(true);
  const [camEnabled, setCamEnabled] = useState(true);
  const [joined, setJoined] = useState(false);
  const [remoteUids, setRemoteUids] = useState<string[]>([]);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<"rec-start" | "rec-stop" | "end" | null>(null);
  const localVideoRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!credentials || meetingStatus === "PROCESSED" || meetingStatus === "CANCELLED") {
      return;
    }

    if (credentials.mode === "simulation") {
      setJoined(true);
      setMediaNotice("Running in local preview mode (Agora credentials not configured).");
      return;
    }

    let cancelled = false;
    let client: {
      join: (appId: string, ch: string, token: string | null, uid: number) => Promise<unknown>;
      publish: (tracks: unknown[]) => Promise<void>;
      leave: () => Promise<void>;
      on: (event: string, cb: (...args: unknown[]) => void) => void;
    } | null = null;
    const localTracks: Array<{ close?: () => void; setEnabled?: (enabled: boolean) => Promise<void> }> = [];

    async function connectAgora() {
      try {
        const AgoraRTC = (await import("agora-rtc-sdk-ng")).default;
        if (cancelled) return;

        const rtcClient = AgoraRTC.createClient({ mode: "rtc", codec: "vp8" });
        client = rtcClient as unknown as typeof client;

        rtcClient.on("user-published", async (user, mediaType) => {
          await rtcClient.subscribe(user, mediaType);
          const uidStr = String(user.uid);
          setRemoteUids((prev) => (prev.includes(uidStr) ? prev : [...prev, uidStr]));
          if (mediaType === "audio") {
            user.audioTrack?.play();
          }
        });

        rtcClient.on("user-left", (user) => {
          const uidStr = String(user.uid);
          setRemoteUids((prev) => prev.filter((id) => id !== uidStr));
        });

        await rtcClient.join(
          credentials!.appId,
          credentials!.channelName,
          credentials!.token || null,
          credentials!.uid
        );

        try {
          const [audioTrack, videoTrack] = await AgoraRTC.createMicrophoneAndCameraTracks();
          localTracks.push(audioTrack, videoTrack);
          if (localVideoRef.current) {
            videoTrack.play(localVideoRef.current);
          }
          await rtcClient.publish([audioTrack, videoTrack]);
        } catch {
          setMediaNotice("Camera or microphone unavailable; joined in listen-only mode.");
        }

        if (!cancelled) {
          setJoined(true);
        }
      } catch {
        if (!cancelled) {
          setJoined(true);
          setMediaNotice("Agora RTC connection unavailable; running in fallback room mode.");
        }
      }
    }

    connectAgora();

    return () => {
      cancelled = true;
      for (const track of localTracks) {
        try {
          track.close?.();
        } catch {
          // ignore cleanup errors
        }
      }
      if (client) {
        client.leave().catch(() => {});
      }
    };
  }, [credentials, meetingStatus]);

  async function handleRecStart() {
    if (busyAction) return;
    setBusyAction("rec-start");
    try {
      await onStartRecording();
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRecStop() {
    if (busyAction) return;
    setBusyAction("rec-stop");
    try {
      await onStopRecording();
    } finally {
      setBusyAction(null);
    }
  }

  async function handleEnd() {
    if (busyAction) return;
    setBusyAction("end");
    try {
      await onEndMeeting();
    } finally {
      setBusyAction(null);
    }
  }

  const isRecording = recordingStatus === "RECORDING";

  return (
    <section
      aria-label="Agora meeting room"
      className="rounded-2xl border border-subtle bg-surface shadow-sm overflow-hidden"
    >
      {/* Room Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-subtle px-5 py-3.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="truncate text-base font-semibold text-ink">{meetingTitle}</h2>
            <span className="rounded-full border border-subtle bg-subtle px-2.5 py-0.5 text-xs font-mono text-muted">
              {channelName}
            </span>
          </div>
          <p className="text-xs text-muted">
            {joined ? "Connected to room" : "Connecting..."} · {participants.length} participant
            {participants.length === 1 ? "" : "s"}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isRecording ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-border bg-rose-bg px-3 py-1 text-xs font-semibold text-rose-text">
              <Radio className="h-3.5 w-3.5" aria-hidden={true} />
              Recording Live
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-subtle bg-subtle px-3 py-1 text-xs font-medium text-muted">
              <Users className="h-3.5 w-3.5" aria-hidden={true} />
              {formatEnumLabel(recordingStatus)}
            </span>
          )}
        </div>
      </div>

      {mediaNotice ? (
        <div className="flex items-center gap-2 border-b border-subtle bg-subtle px-5 py-2 text-xs text-muted">
          <AlertCircle className="h-4 w-4 shrink-0 text-brand-primary" aria-hidden={true} />
          <span>{mediaNotice}</span>
        </div>
      ) : null}

      {/* Video Stage */}
      <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3 bg-canvas">
        <div className="relative aspect-video overflow-hidden rounded-xl border border-subtle bg-subtle flex items-center justify-center">
          <div ref={localVideoRef} className="h-full w-full" />
          <div className="absolute inset-x-3 bottom-3 flex items-center justify-between rounded-lg bg-surface/90 px-3 py-1.5 text-xs font-medium text-ink shadow-xs">
            <span>You (Host)</span>
            <span className="text-muted">
              {micEnabled ? "Mic On" : "Muted"} · {camEnabled ? "Cam On" : "Cam Off"}
            </span>
          </div>
        </div>

        {participants.slice(0, 5).map((p) => (
          <div
            key={p.id}
            className="relative aspect-video overflow-hidden rounded-xl border border-subtle bg-surface flex flex-col items-center justify-center p-4 text-center"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-subtle text-sm font-bold text-brand-primary">
              {p.displayName.slice(0, 2).toUpperCase()}
            </div>
            <p className="mt-2 text-sm font-medium text-ink truncate max-w-full">
              {p.displayName}
            </p>
            <p className="text-xs text-muted">{p.role}</p>
          </div>
        ))}

        {remoteUids.map((uid) => (
          <div
            key={uid}
            className="relative aspect-video overflow-hidden rounded-xl border border-subtle bg-surface flex flex-col items-center justify-center p-4"
          >
            <p className="text-xs font-mono text-muted">Remote UID {uid}</p>
          </div>
        ))}
      </div>

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-subtle bg-surface px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMicEnabled((prev) => !prev)}
            aria-pressed={!micEnabled}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
              micEnabled
                ? "border-subtle bg-surface text-ink hover:bg-subtle"
                : "border-rose-border bg-rose-bg text-rose-text"
            }`}
          >
            {micEnabled ? (
              <Mic className="h-4 w-4" aria-hidden={true} />
            ) : (
              <MicOff className="h-4 w-4" aria-hidden={true} />
            )}
            <span>{micEnabled ? "Mute" : "Unmute"}</span>
          </button>

          <button
            type="button"
            onClick={() => setCamEnabled((prev) => !prev)}
            aria-pressed={!camEnabled}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
              camEnabled
                ? "border-subtle bg-surface text-ink hover:bg-subtle"
                : "border-rose-border bg-rose-bg text-rose-text"
            }`}
          >
            {camEnabled ? (
              <Video className="h-4 w-4" aria-hidden={true} />
            ) : (
              <VideoOff className="h-4 w-4" aria-hidden={true} />
            )}
            <span>{camEnabled ? "Stop Video" : "Start Video"}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isRecording ? (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleRecStop}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-rose-border bg-rose-bg px-3.5 py-2 text-xs font-semibold text-rose-text hover:opacity-90 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              {busyAction === "rec-stop" ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden={true} />
              ) : (
                <Square className="h-4 w-4" aria-hidden={true} />
              )}
              <span>Stop Recording</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={!canStartRecording || busyAction !== null}
              onClick={handleRecStart}
              title={
                canStartRecording
                  ? "Start cloud recording"
                  : "All participants must grant consent before recording"
              }
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-subtle bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:bg-subtle disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              {busyAction === "rec-start" ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden={true} />
              ) : (
                <Radio className="h-4 w-4 text-rose-solid" aria-hidden={true} />
              )}
              <span>Start Recording</span>
            </button>
          )}

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={handleEnd}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-rose-solid px-4 py-2 text-xs font-semibold text-on-brand hover:opacity-90 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            {busyAction === "end" ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden={true} />
            ) : (
              <PhoneOff className="h-4 w-4" aria-hidden={true} />
            )}
            <span>End Meeting</span>
          </button>
        </div>
      </div>
    </section>
  );
}
