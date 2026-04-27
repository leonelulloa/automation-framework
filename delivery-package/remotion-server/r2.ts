import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { readFile } from "node:fs/promises";

const s3 = new S3Client({
  region: "auto",
  endpoint: process.env.R2_ENDPOINT!,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY!,
    secretAccessKey: process.env.R2_SECRET_KEY!,
  },
});

const BUCKET = process.env.R2_BUCKET || "content-media";

/**
 * Upload a rendered file to Cloudflare R2.
 * Returns the R2 object key.
 */
export async function uploadToR2(
  localPath: string,
  key: string,
  contentType: string
): Promise<string> {
  const body = await readFile(localPath);

  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: body,
      ContentType: contentType,
    })
  );

  return key;
}

/**
 * Upload a Buffer directly to R2 (no local file).
 * Used by the /upload endpoint for n8n WF10-media.
 */
export async function uploadToR2FromBuffer(
  buffer: Buffer,
  key: string,
  contentType: string
): Promise<string> {
  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: buffer,
      ContentType: contentType,
    })
  );

  return key;
}

/** Generate a date-prefixed R2 key */
export function makeR2Key(jobId: string, ext: string): string {
  const now = new Date();
  const date = now.toISOString().slice(0, 10).replace(/-/g, "/");
  return `renders/${date}/${jobId}.${ext}`;
}
