import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import fs from "fs/promises";
import path from "path";

const LOCAL_UPLOADS_DIR = path.resolve(process.cwd(), ".uploads");

function isS3Configured(): boolean {
  return Boolean(
    process.env.S3_BUCKET &&
      process.env.S3_ACCESS_KEY_ID &&
      process.env.S3_SECRET_ACCESS_KEY
  );
}

function getS3Client(): S3Client {
  return new S3Client({
    region: process.env.S3_REGION || "ap-south-1",
    endpoint: process.env.S3_ENDPOINT || undefined,
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID!,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
    },
  });
}

function sanitizeKey(key: string): string {
  return key.replace(/^\/+/, "").replace(/\.\./g, "");
}

export async function getPresignedUploadUrl(params: {
  key: string;
  contentType: string;
  expiresInSeconds?: number;
}): Promise<{ mode: "s3" | "local"; url: string; key: string }> {
  const safeKey = sanitizeKey(params.key);

  if (!isS3Configured()) {
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    return {
      mode: "local",
      url: `${baseUrl}/api/uploads/local?key=${encodeURIComponent(safeKey)}`,
      key: safeKey,
    };
  }

  const client = getS3Client();
  const command = new PutObjectCommand({
    Bucket: process.env.S3_BUCKET!,
    Key: safeKey,
    ContentType: params.contentType,
  });

  const url = await getSignedUrl(client, command, {
    expiresIn: params.expiresInSeconds ?? 900,
  });

  return { mode: "s3", url, key: safeKey };
}

export async function getPresignedDownloadUrl(params: {
  key: string;
  expiresInSeconds?: number;
}): Promise<{ mode: "s3" | "local"; url: string; key: string }> {
  const safeKey = sanitizeKey(params.key);

  if (!isS3Configured()) {
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    return {
      mode: "local",
      url: `${baseUrl}/api/uploads/local?key=${encodeURIComponent(safeKey)}`,
      key: safeKey,
    };
  }

  const client = getS3Client();
  const command = new GetObjectCommand({
    Bucket: process.env.S3_BUCKET!,
    Key: safeKey,
  });

  const url = await getSignedUrl(client, command, {
    expiresIn: params.expiresInSeconds ?? 900,
  });

  return { mode: "s3", url, key: safeKey };
}

export async function putObjectBuffer(params: {
  key: string;
  body: Buffer;
  contentType: string;
}): Promise<{ mode: "s3" | "local"; key: string }> {
  const safeKey = sanitizeKey(params.key);

  if (!isS3Configured()) {
    const fullPath = path.join(LOCAL_UPLOADS_DIR, safeKey);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, params.body);
    return { mode: "local", key: safeKey };
  }

  const client = getS3Client();
  await client.send(
    new PutObjectCommand({
      Bucket: process.env.S3_BUCKET!,
      Key: safeKey,
      Body: params.body,
      ContentType: params.contentType,
    })
  );
  return { mode: "s3", key: safeKey };
}

export async function getObjectBuffer(key: string): Promise<Buffer> {
  const safeKey = sanitizeKey(key);

  if (!isS3Configured()) {
    const fullPath = path.join(LOCAL_UPLOADS_DIR, safeKey);
    return fs.readFile(fullPath);
  }

  const client = getS3Client();
  const response = await client.send(
    new GetObjectCommand({
      Bucket: process.env.S3_BUCKET!,
      Key: safeKey,
    })
  );

  if (!response.Body) {
    throw new Error(`Empty S3 object body for key: ${safeKey}`);
  }

  const byteArray = await response.Body.transformToByteArray();
  return Buffer.from(byteArray);
}

export async function deleteObject(key: string): Promise<void> {
  const safeKey = sanitizeKey(key);

  if (!isS3Configured()) {
    const fullPath = path.join(LOCAL_UPLOADS_DIR, safeKey);
    await fs.rm(fullPath, { force: true });
    return;
  }

  const client = getS3Client();
  await client.send(
    new DeleteObjectCommand({
      Bucket: process.env.S3_BUCKET!,
      Key: safeKey,
    })
  );
}
