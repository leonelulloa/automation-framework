/**
 * WF-ShortVideo — Remotion Renderer Server
 *
 * Standalone Express server that handles:
 * - /upload        — Upload base64 data to Cloudflare R2
 * - /transcode     — Download video, resize to 1080x1920, upload to R2
 * - /render/ffmpeg-video — Render short-form video with B-roll + audio + subtitles
 * - /health        — Health check
 *
 * Requires: ffmpeg 5+, Node.js 18+, libass (for subtitle rendering)
 */
import express from "express";
import { v4 as uuid } from "uuid";
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { uploadToR2FromBuffer } from "./r2.js";
import { renderFfmpegVideo } from "./ffmpeg-video.js";

const app = express();
app.use(express.json({ limit: "50mb" }));

// --- API key authentication ---
const RENDERER_API_KEY = process.env.RENDERER_API_KEY;
if (RENDERER_API_KEY) {
  app.use((req, res, next) => {
    if (req.path === "/health") return next();
    const key = req.headers["x-api-key"] as string;
    if (!key || key !== RENDERER_API_KEY) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    next();
  });
}

const PORT = parseInt(process.env.PORT || "3100");
const R2_PUBLIC_BASE =
  process.env.R2_PUBLIC_URL ||
  "https://pub-XXXXXXXX.r2.dev";

// --- Health check ---
app.get("/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// --- Upload binary to R2 ---
app.post("/upload", async (req, res) => {
  const { key, data, contentType } = req.body;
  if (!key || !data) {
    return res.status(400).json({ error: "key and data (base64) required" });
  }
  try {
    const buffer = Buffer.from(data, "base64");
    const r2Key = await uploadToR2FromBuffer(
      buffer,
      key,
      contentType || "application/octet-stream"
    );
    const publicUrl = `${R2_PUBLIC_BASE}/${r2Key}`;
    console.log(`[api] Uploaded ${buffer.length} bytes → ${r2Key}`);
    res.json({ r2Key, publicUrl, size: buffer.length });
  } catch (err: any) {
    console.error("[upload] Error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// --- Render short-form video (ffmpeg) ---
app.post("/render/ffmpeg-video", async (req, res) => {
  const { scenes, handle, lang, briefId } = req.body;
  if (!scenes || !Array.isArray(scenes) || scenes.length === 0) {
    return res.status(400).json({ error: "scenes array required" });
  }
  console.log(
    `[ffmpeg-video] Starting render for brief ${briefId}, ${scenes.length} scenes`
  );
  try {
    const result = await renderFfmpegVideo({
      scenes,
      handle: handle || "@handle",
      lang: lang || "en",
      briefId: briefId || "unknown",
    });
    console.log(`[ffmpeg-video] Done: ${result.publicUrl} (${result.renderTime}s)`);
    res.json(result);
  } catch (err: any) {
    console.error(`[ffmpeg-video] Error:`, err.message);
    res.status(500).json({ error: err.message });
  }
});

// --- Transcode video to 1080x1920 ---
app.post("/transcode", async (req, res) => {
  const { videoUrl, r2Key } = req.body;
  if (!videoUrl || !r2Key) {
    return res.status(400).json({ error: "videoUrl and r2Key required" });
  }
  console.log(`[transcode] ${videoUrl} -> ${r2Key}`);
  const tmp = path.join("/tmp", `transcode-${uuid()}`);
  fs.mkdirSync(tmp, { recursive: true });
  const inputPath = path.join(tmp, "input.mp4");
  const outputPath = path.join(tmp, "output.mp4");
  try {
    const resp = await fetch(videoUrl);
    if (!resp.ok) throw new Error(`Download failed: ${resp.status}`);
    const buffer = Buffer.from(await resp.arrayBuffer());
    fs.writeFileSync(inputPath, buffer);
    const cmd = `ffmpeg -y -i "${inputPath}" -vf "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920" -c:v libx264 -pix_fmt yuv420p -crf 23 -preset fast -an "${outputPath}"`;
    execSync(cmd, { timeout: 120000, stdio: "pipe" });
    const outBuffer = fs.readFileSync(outputPath);
    const uploadedKey = await uploadToR2FromBuffer(outBuffer, r2Key, "video/mp4");
    const publicUrl = `${R2_PUBLIC_BASE}/${uploadedKey}`;
    console.log(
      `[transcode] Done: ${publicUrl} (${(outBuffer.length / 1024 / 1024).toFixed(1)}MB)`
    );
    res.json({
      r2Key,
      publicUrl,
      inputSize: buffer.length,
      outputSize: outBuffer.length,
    });
  } catch (err: any) {
    console.error(`[transcode] Error:`, err.message);
    res.status(500).json({ error: err.message });
  } finally {
    try {
      fs.rmSync(tmp, { recursive: true, force: true });
    } catch {}
  }
});

// --- Start server ---
app.listen(PORT, "0.0.0.0", () => {
  console.log(`[renderer] API server listening on port ${PORT}`);
  console.log(`[renderer] R2 bucket: ${process.env.R2_BUCKET || "(not set)"}`);
});
