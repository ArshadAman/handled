"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  Mic,
  Square,
  Upload,
  Trash2,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  FileAudio,
} from "lucide-react";
import { apiFetch, formatDateTime, unwrapEntity } from "./agency-utils";
import type { CommunicationLogItem } from "./WhatsAppLogPanel";

export interface VoiceRecapPanelProps {
  projectId: string;
  clientId?: string;
  logs: CommunicationLogItem[];
  onRecapCreated?: (log: CommunicationLogItem) => void;
  onRecapReviewed?: (log: CommunicationLogItem) => void;
}

interface PresignUploadResponse {
  upload: {
    mode?: "s3" | "local";
    url?: string;
    uploadUrl?: string;
    key: string;
  };
}

interface SelectedAudio {
  blob: Blob;
  fileName: string;
  contentType: string;
  size: number;
  previewUrl: string;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function uploadBlobWithProgress(params: {
  url: string;
  blob: Blob;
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
        reject(new Error(`Audio upload failed with status ${xhr.status}.`));
      }
    };

    xhr.onerror = () => {
      reject(new Error("Network error while uploading audio file."));
    };

    xhr.send(params.blob);
  });
}

export function VoiceRecapPanel({
  projectId,
  clientId,
  logs,
  onRecapCreated,
  onRecapReviewed,
}: VoiceRecapPanelProps) {
  const [summary, setSummary] = useState("");
  const [transcriptText, setTranscriptText] = useState("");
  const [selectedAudio, setSelectedAudio] = useState<SelectedAudio | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [uploadStage, setUploadStage] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [editedSummaries, setEditedSummaries] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const voiceRecaps = useMemo(
    () => logs.filter((l) => l.channel === "VOICE_RECAP"),
    [logs]
  );

  function clearAudioSelection() {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setSelectedAudio(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function stopMediaTracks() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  }

  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
      stopMediaTracks();
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  async function handleStartRecording() {
    if (isRecording || isSubmitting) return;
    setError(null);
    setNotice(null);

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setError("Browser microphone recording is not supported in this browser. Upload an audio file instead.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      chunksRef.current = [];

      const preferredTypes = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
        "audio/ogg",
      ];
      const supportedType = preferredTypes.find((type) =>
        MediaRecorder.isTypeSupported(type)
      );
      const recorder = supportedType
        ? new MediaRecorder(stream, { mimeType: supportedType })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const mimeType = recorder.mimeType || "audio/webm";
        const ext = mimeType.includes("mp4")
          ? "m4a"
          : mimeType.includes("ogg")
            ? "ogg"
            : "webm";
        const blob = new Blob(chunksRef.current, { type: mimeType });
        chunksRef.current = [];
        stopMediaTracks();
        setIsRecording(false);

        if (blob.size === 0) {
          setError("No audio was captured. Please try recording again.");
          return;
        }

        clearAudioSelection();
        const url = URL.createObjectURL(blob);
        previewUrlRef.current = url;
        setSelectedAudio({
          blob,
          fileName: `voice-recap-${Date.now()}.${ext}`,
          contentType: mimeType,
          size: blob.size,
          previewUrl: url,
        });
      };

      recorder.onerror = () => {
        stopMediaTracks();
        setIsRecording(false);
        setError("Microphone recording failed. Please check permissions or upload an audio file.");
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordingSeconds(0);
      setIsRecording(true);
      timerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      stopMediaTracks();
      setIsRecording(false);
      setError(
        err instanceof Error
          ? `Microphone access error: ${err.message}`
          : "Could not access microphone. Allow permission or upload an audio file."
      );
    }
  }

  function handleStopRecording() {
    if (!isRecording || !mediaRecorderRef.current) return;
    if (mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
  }

  function handleAudioFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setNotice(null);

    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
    }
    const url = URL.createObjectURL(file);
    previewUrlRef.current = url;
    setSelectedAudio({
      blob: file,
      fileName: file.name,
      contentType: file.type || "audio/mpeg",
      size: file.size,
      previewUrl: url,
    });
  }

  async function handleCreateRecap(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting || isRecording) return;

    const combinedText = [summary.trim(), transcriptText.trim()]
      .filter(Boolean)
      .join("\n\n");

    if (!selectedAudio && !combinedText) {
      setError("Record audio, upload an audio file, or provide text notes for the voice recap.");
      return;
    }

    setError(null);
    setNotice(null);
    setIsSubmitting(true);
    setUploadProgress(null);
    setUploadStage(null);

    try {
      let audioFileKey = "manual/text-recap";

      if (selectedAudio) {
        setUploadStage("Preparing audio upload...");
        const presign = await apiFetch<PresignUploadResponse>(
          "/api/communications/voice-recap",
          {
            method: "POST",
            body: JSON.stringify({
              action: "presign",
              projectId,
              fileName: selectedAudio.fileName,
              contentType: selectedAudio.contentType,
            }),
          }
        );

        const uploadUrl = presign.upload.uploadUrl ?? presign.upload.url;
        if (!uploadUrl) {
          throw new Error("Server did not return an upload URL.");
        }

        const isLocalUpload =
          presign.upload.mode === "local" || uploadUrl.includes("/api/uploads/local");

        setUploadStage("Uploading audio...");
        setUploadProgress(0);
        await uploadBlobWithProgress({
          url: uploadUrl,
          blob: selectedAudio.blob,
          contentType: selectedAudio.contentType,
          withCredentials: isLocalUpload,
          onProgress: (percent) => setUploadProgress(percent),
        });

        audioFileKey = presign.upload.key;
      }

      setUploadStage(
        selectedAudio
          ? "Queueing Gemini transcription & draft..."
          : "Structuring draft..."
      );

      const res = await apiFetch<CommunicationLogItem | { log: CommunicationLogItem }>(
        "/api/communications/voice-recap",
        {
          method: "POST",
          body: JSON.stringify({
            action: "commit",
            projectId,
            clientId: clientId ?? null,
            audioFileKey,
            rawText: combinedText || undefined,
          }),
        }
      );

      const created = unwrapEntity(res, "log");
      setSummary("");
      setTranscriptText("");
      clearAudioSelection();
      setNotice(
        selectedAudio
          ? "Audio uploaded and queued for Gemini transcription. Draft is ready for your review."
          : "AI voice recap draft created and ready for your review."
      );
      onRecapCreated?.(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create voice recap.");
    } finally {
      setIsSubmitting(false);
      setUploadStage(null);
      setUploadProgress(null);
    }
  }

  async function handleApproveReview(recap: CommunicationLogItem) {
    if (reviewingId) return;
    setReviewingId(recap.id);
    setError(null);
    setNotice(null);
    try {
      const updatedSummary = (editedSummaries[recap.id] ?? recap.summary).trim();
      const res = await apiFetch<CommunicationLogItem | { log: CommunicationLogItem }>(
        `/api/communications/${recap.id}/review`,
        {
          method: "PATCH",
          body: JSON.stringify({
            summary: updatedSummary,
            isReviewed: true,
          }),
        }
      );
      const updated = unwrapEntity(res, "log");
      setNotice("Voice recap marked as reviewed.");
      onRecapReviewed?.(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to approve voice recap.");
    } finally {
      setReviewingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <section
        aria-labelledby="voice-recap-form-heading"
        className="rounded-xl border border-subtle bg-surface p-5 shadow-xs space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Mic className="h-4 w-4 text-brand-primary" aria-hidden={true} />
            <h3 id="voice-recap-form-heading" className="text-sm font-semibold text-ink">
              AI Voice Recap
            </h3>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-border bg-amber-bg px-2.5 py-0.5 text-xs font-medium text-amber-text">
            <Sparkles className="h-3 w-3" aria-hidden={true} />
            Human review required
          </span>
        </div>

        <form onSubmit={handleCreateRecap} className="space-y-4">
          <div className="rounded-lg border border-subtle bg-canvas p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-ink">
                Record or Upload Audio (optional)
              </span>
              {isRecording ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-border bg-rose-bg px-2.5 py-0.5 text-xs font-mono font-semibold text-rose-text">
                  <span className="h-2 w-2 rounded-full bg-rose-text animate-pulse" aria-hidden={true} />
                  Recording {formatDuration(recordingSeconds)}
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!isRecording ? (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleStartRecording}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-subtle bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:bg-subtle disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                >
                  <Mic className="h-4 w-4 text-brand-primary" aria-hidden={true} />
                  <span>Record Voice Recap</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStopRecording}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-rose-border bg-rose-bg px-3.5 py-2 text-xs font-semibold text-rose-text hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                >
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden={true} />
                  <span>Stop Recording</span>
                </button>
              )}

              <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-subtle bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:bg-subtle focus-within:outline-none focus-within:ring-2 focus-within:ring-brand-primary">
                <Upload className="h-4 w-4 text-brand-primary" aria-hidden={true} />
                <span>Upload Audio File</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="audio/*"
                  disabled={isRecording || isSubmitting}
                  onChange={handleAudioFileChange}
                  className="sr-only"
                />
              </label>
            </div>

            {selectedAudio ? (
              <div className="rounded-lg border border-subtle bg-surface p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileAudio className="h-4 w-4 shrink-0 text-brand-primary" aria-hidden={true} />
                    <span className="truncate text-xs font-medium text-ink">
                      {selectedAudio.fileName}
                    </span>
                    <span className="text-xs font-mono text-muted">
                      ({formatBytes(selectedAudio.size)})
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={clearAudioSelection}
                    aria-label="Remove selected audio"
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-md px-2.5 text-xs font-medium text-rose-text hover:bg-rose-bg disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden={true} />
                    <span>Clear</span>
                  </button>
                </div>
                <audio
                  controls
                  src={selectedAudio.previewUrl}
                  className="w-full h-10"
                />
              </div>
            ) : null}
          </div>

          <div>
            <label htmlFor="recap-title" className="block text-xs font-medium text-muted mb-1">
              Quick Context (optional)
            </label>
            <input
              id="recap-title"
              type="text"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="e.g. Post-call voice memo with founder"
              className="w-full min-h-[44px] rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink placeholder:text-ink-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            />
          </div>

          <div>
            <label htmlFor="recap-transcript" className="block text-xs font-medium text-muted mb-1">
              Voice Transcript / Dictated Notes{" "}
              {selectedAudio ? "(optional — audio will be transcribed)" : ""}
            </label>
            <textarea
              id="recap-transcript"
              rows={3}
              value={transcriptText}
              onChange={(e) => setTranscriptText(e.target.value)}
              placeholder="Paste or dictate the call recap, or attach/record audio above. Gemini will transcribe and structure decisions & next steps as a draft for your review..."
              className="w-full rounded-lg border border-subtle bg-canvas px-3 py-2 text-sm text-ink placeholder:text-ink-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            />
          </div>

          {uploadStage ? (
            <div className="space-y-1.5 rounded-lg border border-brand-border bg-brand-subtle p-3">
              <div className="flex items-center justify-between text-xs font-medium text-brand-primary">
                <span>{uploadStage}</span>
                {uploadProgress !== null ? (
                  <span className="font-mono">{uploadProgress}%</span>
                ) : null}
              </div>
              {uploadProgress !== null ? (
                <div
                  role="progressbar"
                  aria-valuenow={uploadProgress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Audio upload progress"
                  className="h-2 w-full overflow-hidden rounded-full bg-subtle"
                >
                  <div
                    className="h-full rounded-full bg-brand-primary transition-all duration-150"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              ) : null}
            </div>
          ) : null}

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
            disabled={isSubmitting || isRecording}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden={true} />
            ) : (
              <Sparkles className="h-4 w-4" aria-hidden={true} />
            )}
            <span>
              {isSubmitting
                ? uploadStage || "Structuring draft..."
                : selectedAudio
                  ? "Upload Audio & Generate Draft"
                  : "Generate AI Voice Recap Draft"}
            </span>
          </button>
        </form>
      </section>

      <section aria-label="Voice recap drafts and reviewed recaps" className="space-y-3">
        <h3 className="text-sm font-semibold text-ink">
          Voice Recaps ({voiceRecaps.length})
        </h3>

        {voiceRecaps.length === 0 ? (
          <div className="rounded-xl border border-subtle bg-surface p-6 text-center text-sm text-muted">
            No voice recaps recorded yet.
          </div>
        ) : (
          <ul className="space-y-4">
            {voiceRecaps.map((recap) => {
              const isDraft = !recap.isReviewed;
              const draftText = editedSummaries[recap.id] ?? recap.summary;
              const isBusy = reviewingId === recap.id;

              return (
                <li
                  key={recap.id}
                  className={`rounded-xl border p-4 shadow-xs space-y-3 ${
                    isDraft
                      ? "border-amber-border bg-amber-bg/40"
                      : "border-subtle bg-surface"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {isDraft ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-border bg-amber-bg px-3 py-1 text-xs font-semibold text-amber-text">
                        <AlertTriangle className="h-3.5 w-3.5" aria-hidden={true} />
                        Draft — awaiting your review
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-border bg-emerald-bg px-3 py-1 text-xs font-semibold text-emerald-text">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden={true} />
                        Reviewed &amp; Verified
                      </span>
                    )}
                    <time dateTime={recap.occurredAt} className="text-xs font-mono text-muted">
                      {formatDateTime(recap.occurredAt)}
                    </time>
                  </div>

                  {isDraft ? (
                    <div className="space-y-2">
                      <label
                        htmlFor={`recap-edit-${recap.id}`}
                        className="block text-xs font-medium text-ink"
                      >
                        Review &amp; edit summary before approving
                      </label>
                      <textarea
                        id={`recap-edit-${recap.id}`}
                        rows={2}
                        value={draftText}
                        onChange={(e) =>
                          setEditedSummaries((prev) => ({
                            ...prev,
                            [recap.id]: e.target.value,
                          }))
                        }
                        className="w-full rounded-lg border border-subtle bg-surface px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                      />
                    </div>
                  ) : (
                    <p className="text-sm font-medium text-ink">{recap.summary}</p>
                  )}

                  {recap.transcriptText ? (
                    <details className="rounded-lg border border-subtle bg-surface px-3 py-1">
                      <summary className="flex min-h-[44px] cursor-pointer items-center text-xs font-medium text-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary rounded-md">
                        View raw transcript
                      </summary>
                      <p className="pb-2 text-xs text-muted whitespace-pre-wrap break-words">
                        {recap.transcriptText}
                      </p>
                    </details>
                  ) : null}

                  {isDraft ? (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleApproveReview(recap)}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                      >
                        {isBusy ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden={true} />
                        ) : (
                          <CheckCircle2 className="h-4 w-4" aria-hidden={true} />
                        )}
                        <span>{isBusy ? "Approving..." : "Mark Reviewed"}</span>
                      </button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
