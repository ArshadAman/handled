import { GoogleGenAI } from "@google/genai";

export interface TranscriptSegment {
  speaker: string;
  startSec: number;
  endSec: number;
  text: string;
}

export interface MeetingAnalysisResult {
  mode: "gemini" | "simulation";
  modelUsed: string;
  language: string;
  fullText: string;
  segments: TranscriptSegment[];
  executiveSummary: string;
  clientVisibleSummary: string;
  keyDecisions: string[];
  risks: string[];
  actionItems: Array<{
    title: string;
    assigneeName?: string;
    dueDaysFromNow?: number;
  }>;
}

export interface VoiceRecapResult {
  mode: "gemini" | "simulation";
  modelUsed: string;
  transcriptText: string;
  summary: string;
  decisions: string[];
  followUps: string[];
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
}

function getModelName(): string {
  return process.env.GEMINI_MODEL || "gemini-2.5-flash";
}

export async function analyzeMeetingAudio(params: {
  meetingTitle: string;
  audioBuffer?: Buffer;
  mimeType?: string;
  fallbackTranscript?: string;
}): Promise<MeetingAnalysisResult> {
  const modelUsed = getModelName();
  const client = getGeminiClient();

  if (!client || !params.audioBuffer) {
    const baseText =
      params.fallbackTranscript ||
      `Meeting "${params.meetingTitle}" completed. The team reviewed active deliverables, confirmed next milestone dates, and logged follow-up tasks for client review.`;

    return {
      mode: "simulation",
      modelUsed,
      language: "en",
      fullText: baseText,
      segments: [
        {
          speaker: "Host",
          startSec: 0,
          endSec: 25,
          text: baseText,
        },
      ],
      executiveSummary: `Summary for ${params.meetingTitle}: Aligned on current sprint scope, reviewed deliverable status, and assigned next actions.`,
      clientVisibleSummary: `We reviewed progress on ${params.meetingTitle} and confirmed the upcoming milestone deliverables.`,
      keyDecisions: ["Proceed with current milestone schedule", "Share updated deliverable for client approval"],
      risks: ["Pending client feedback could shift final sign-off by 2 days"],
      actionItems: [
        {
          title: "Publish updated deliverable version for client review",
          assigneeName: "Project Manager",
          dueDaysFromNow: 2,
        },
      ],
    };
  }

  const prompt = `You are an agency operations assistant. Transcribe this meeting audio for "${params.meetingTitle}" and return strict JSON with keys:
{
  "language": "en",
  "fullText": "string",
  "segments": [{ "speaker": "string", "startSec": 0, "endSec": 10, "text": "string" }],
  "executiveSummary": "string",
  "clientVisibleSummary": "string",
  "keyDecisions": ["string"],
  "risks": ["string"],
  "actionItems": [{ "title": "string", "assigneeName": "string", "dueDaysFromNow": 3 }]
}`;

  const response = await client.models.generateContent({
    model: modelUsed,
    contents: [
      {
        role: "user",
        parts: [
          {
            inlineData: {
              mimeType: params.mimeType || "audio/mp3",
              data: params.audioBuffer.toString("base64"),
            },
          },
          { text: prompt },
        ],
      },
    ],
    config: {
      responseMimeType: "application/json",
    },
  });

  const rawJson = response.text || "{}";
  const parsed = JSON.parse(rawJson) as Partial<MeetingAnalysisResult>;

  return {
    mode: "gemini",
    modelUsed,
    language: parsed.language || "en",
    fullText: parsed.fullText || "",
    segments: Array.isArray(parsed.segments) ? parsed.segments : [],
    executiveSummary: parsed.executiveSummary || "",
    clientVisibleSummary: parsed.clientVisibleSummary || parsed.executiveSummary || "",
    keyDecisions: Array.isArray(parsed.keyDecisions) ? parsed.keyDecisions : [],
    risks: Array.isArray(parsed.risks) ? parsed.risks : [],
    actionItems: Array.isArray(parsed.actionItems) ? parsed.actionItems : [],
  };
}

export async function analyzeVoiceRecap(params: {
  audioBuffer?: Buffer;
  mimeType?: string;
  rawText?: string;
}): Promise<VoiceRecapResult> {
  const modelUsed = getModelName();
  const client = getGeminiClient();

  if (!client || !params.audioBuffer) {
    const text =
      params.rawText ||
      "Client confirmed copy updates and requested an estimate for the additional integration.";
    return {
      mode: "simulation",
      modelUsed,
      transcriptText: text,
      summary: text,
      decisions: ["Copy updates approved for current sprint"],
      followUps: ["Send estimate for additional integration"],
    };
  }

  const prompt = `Transcribe this short agency voice recap and return strict JSON:
{
  "transcriptText": "string",
  "summary": "string",
  "decisions": ["string"],
  "followUps": ["string"]
}`;

  const response = await client.models.generateContent({
    model: modelUsed,
    contents: [
      {
        role: "user",
        parts: [
          {
            inlineData: {
              mimeType: params.mimeType || "audio/mp3",
              data: params.audioBuffer.toString("base64"),
            },
          },
          { text: prompt },
        ],
      },
    ],
    config: {
      responseMimeType: "application/json",
    },
  });

  const rawJson = response.text || "{}";
  const parsed = JSON.parse(rawJson) as Partial<VoiceRecapResult>;

  return {
    mode: "gemini",
    modelUsed,
    transcriptText: parsed.transcriptText || "",
    summary: parsed.summary || "",
    decisions: Array.isArray(parsed.decisions) ? parsed.decisions : [],
    followUps: Array.isArray(parsed.followUps) ? parsed.followUps : [],
  };
}
