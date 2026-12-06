import { RtcTokenBuilder, RtcRole } from "agora-token";

export interface AgoraTokenResult {
  mode: "agora" | "simulation";
  appId: string;
  channelName: string;
  uid: number;
  token: string;
  expiresAt: number;
}

export interface AgoraRecordingStartResult {
  mode: "agora" | "simulation";
  resourceId: string;
  sid: string;
}

export interface AgoraRecordingStopResult {
  mode: "agora" | "simulation";
  resourceId: string;
  sid: string;
  status: "STOPPED" | "UPLOADED";
  fileKey?: string;
}

function isAgoraConfigured(): boolean {
  return Boolean(process.env.AGORA_APP_ID && process.env.AGORA_APP_CERTIFICATE);
}

function getAgoraAuthHeader(): string {
  const customerId = process.env.AGORA_CUSTOMER_ID || "";
  const customerSecret = process.env.AGORA_CUSTOMER_SECRET || "";
  const encoded = Buffer.from(`${customerId}:${customerSecret}`).toString("base64");
  return `Basic ${encoded}`;
}

export function generateRtcToken(params: {
  channelName: string;
  uid: number;
  role?: "publisher" | "subscriber";
  expireSeconds?: number;
}): AgoraTokenResult {
  const expireSeconds = params.expireSeconds ?? 3600;
  const nowSeconds = Math.floor(Date.now() / 1000);
  const privilegeExpiredTs = nowSeconds + expireSeconds;

  if (!isAgoraConfigured()) {
    return {
      mode: "simulation",
      appId: "sim-agora-app-id",
      channelName: params.channelName,
      uid: params.uid,
      token: `sim-rtc-token-${params.channelName}-${params.uid}`,
      expiresAt: privilegeExpiredTs,
    };
  }

  const appId = process.env.AGORA_APP_ID!;
  const appCertificate = process.env.AGORA_APP_CERTIFICATE!;
  const rtcRole =
    params.role === "subscriber" ? RtcRole.SUBSCRIBER : RtcRole.PUBLISHER;

  const token = RtcTokenBuilder.buildTokenWithUid(
    appId,
    appCertificate,
    params.channelName,
    params.uid,
    rtcRole,
    privilegeExpiredTs,
    privilegeExpiredTs
  );

  return {
    mode: "agora",
    appId,
    channelName: params.channelName,
    uid: params.uid,
    token,
    expiresAt: privilegeExpiredTs,
  };
}

export async function startCloudRecording(params: {
  channelName: string;
  recordingUid: number;
}): Promise<AgoraRecordingStartResult> {
  if (
    !isAgoraConfigured() ||
    !process.env.AGORA_CUSTOMER_ID ||
    !process.env.AGORA_CUSTOMER_SECRET
  ) {
    return {
      mode: "simulation",
      resourceId: `sim-resource-${Date.now()}`,
      sid: `sim-sid-${Date.now()}`,
    };
  }

  const appId = process.env.AGORA_APP_ID!;
  const authHeader = getAgoraAuthHeader();
  const baseUrl = `https://api.agora.io/v1/apps/${appId}/cloud_recording`;

  // Step 1: Acquire resourceId
  const acquireRes = await fetch(`${baseUrl}/acquire`, {
    method: "POST",
    headers: {
      Authorization: authHeader,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      cname: params.channelName,
      uid: String(params.recordingUid),
      clientRequest: { resourceExpiredHour: 24 },
    }),
  });

  if (!acquireRes.ok) {
    throw new Error(`Agora acquire failed: ${acquireRes.status} ${await acquireRes.text()}`);
  }
  const { resourceId } = (await acquireRes.json()) as { resourceId: string };

  // Step 2: Start mix recording
  const tokenInfo = generateRtcToken({
    channelName: params.channelName,
    uid: params.recordingUid,
    role: "subscriber",
  });

  const startRes = await fetch(`${baseUrl}/resourceid/${resourceId}/mode/mix/start`, {
    method: "POST",
    headers: {
      Authorization: authHeader,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      cname: params.channelName,
      uid: String(params.recordingUid),
      clientRequest: {
        token: tokenInfo.token,
        recordingConfig: {
          maxIdleTime: 120,
          streamTypes: 2,
          audioProfile: 1,
          channelType: 0,
        },
        storageConfig: {
          vendor: 1,
          region: 0,
          bucket: process.env.S3_BUCKET || "cenvora-handled",
          accessKey: process.env.S3_ACCESS_KEY_ID || "",
          secretKey: process.env.S3_SECRET_ACCESS_KEY || "",
        },
      },
    }),
  });

  if (!startRes.ok) {
    throw new Error(`Agora start recording failed: ${startRes.status} ${await startRes.text()}`);
  }
  const { sid } = (await startRes.json()) as { sid: string };

  return {
    mode: "agora",
    resourceId,
    sid,
  };
}

export async function stopCloudRecording(params: {
  channelName: string;
  recordingUid: number;
  resourceId: string;
  sid: string;
}): Promise<AgoraRecordingStopResult> {
  if (
    !isAgoraConfigured() ||
    params.resourceId.startsWith("sim-") ||
    !process.env.AGORA_CUSTOMER_ID ||
    !process.env.AGORA_CUSTOMER_SECRET
  ) {
    return {
      mode: "simulation",
      resourceId: params.resourceId,
      sid: params.sid,
      status: "UPLOADED",
      fileKey: `meetings/${params.channelName}/recording-${params.sid}.mp4`,
    };
  }

  const appId = process.env.AGORA_APP_ID!;
  const authHeader = getAgoraAuthHeader();
  const stopUrl = `https://api.agora.io/v1/apps/${appId}/cloud_recording/resourceid/${params.resourceId}/sid/${params.sid}/mode/mix/stop`;

  const stopRes = await fetch(stopUrl, {
    method: "POST",
    headers: {
      Authorization: authHeader,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      cname: params.channelName,
      uid: String(params.recordingUid),
      clientRequest: {},
    }),
  });

  if (!stopRes.ok) {
    throw new Error(`Agora stop recording failed: ${stopRes.status} ${await stopRes.text()}`);
  }

  const payload = (await stopRes.json()) as {
    serverResponse?: { fileList?: Array<{ fileName?: string }> };
  };
  const firstFile = payload.serverResponse?.fileList?.[0]?.fileName;

  return {
    mode: "agora",
    resourceId: params.resourceId,
    sid: params.sid,
    status: firstFile ? "UPLOADED" : "STOPPED",
    fileKey: firstFile,
  };
}
