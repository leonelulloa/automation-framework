import express from "express";
import { v4 as uuid } from "uuid";
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import puppeteer from "puppeteer-core";
import { RenderQueue, type Job } from "./queue.js";
import { renderVideo, renderImage } from "./renderer.js";
import { uploadToR2FromBuffer } from "./r2.js";
import { getIconRegistry, warmIconCache } from "./iconCache.js";
import { registerVideoComposeEndpoint } from "./video-compose.js";
import { registerAudioMasterEndpoint } from "./audio-master.js";
import { registerMusicGenerateEndpoint } from "./music-generate.js";
import { registerVoiceGenerateEndpoint } from "./voice-generate.js";
import { registerYouTubeUploadEndpoint } from "./youtube-upload.js";
import { registerKlingEndpoint } from "./kling.js";
import { registerRunwayEndpoint } from "./runway.js";
import { registerFluxPulidEndpoint } from "./flux-pulid.js";
import { registerBrollEndpoints } from "./broll.js";
import { registerEpisodeEndpoints } from "./episode.js";
import { registerVoiceBatchEndpoint } from "./voice-batch.js";
import { renderFfmpegVideo } from "./ffmpeg-video.js";

const app = express();
app.use(express.json({ limit: "50mb" }));

// API key authentication (skip health check)
const RENDERER_API_KEY = process.env.RENDERER_API_KEY;
if (RENDERER_API_KEY) {
  app.use((req, res, next) => {
    if (req.path === '/health') return next();
    const key = req.headers['x-api-key'];
    if (key !== RENDERER_API_KEY) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    next();
  });
}

const PORT = Number(process.env.PORT) || 3100;

// --- Job queue ---

const VIDEO_COMPOSITIONS = ["ShortFormVideo", "CarouselVideoSlide", "MotionVideo"];
const IMAGE_COMPOSITIONS = ["CarouselSlide", "CarouselSlideV2", "PostImage", "TemplateSlide", "TutorialSlide", "AdOverlay"];

// Compositions that use the dynamic icon registry
const ICON_COMPOSITIONS = ["TemplateSlide"];

const queue = new RenderQueue(async (job: Job) => {
  if (VIDEO_COMPOSITIONS.includes(job.compositionId)) {
    await renderVideo(job);
  } else if (IMAGE_COMPOSITIONS.includes(job.compositionId)) {
    await renderImage(job);
  } else {
    throw new Error(`Unknown composition: ${job.compositionId}`);
  }
});

// --- Routes ---

/** Health check */
app.get("/health", (_req, res) => {
  res.json({ status: "ok", uptime: process.uptime() });
});

/** Queue a video render */
app.post("/render/video", (req, res) => {
  const { compositionId = "ShortFormVideo", props = {}, webhookUrl } = req.body;

  if (!VIDEO_COMPOSITIONS.includes(compositionId)) {
    res.status(400).json({ error: `Invalid video composition: ${compositionId}` });
    return;
  }

  const job: Job = {
    id: uuid(),
    status: "queued",
    progress: 0,
    compositionId,
    props,
    webhookUrl,
    createdAt: Date.now(),
  };

  queue.add(job);
  console.log(`[api] Queued video render ${job.id} (${compositionId})`);
  res.status(202).json({ jobId: job.id, status: job.status });
});

/** Queue an image render (carousel slide or post image) */
app.post("/render/image", async (req, res) => {
  const { compositionId = "CarouselSlide", props = {}, webhookUrl } = req.body;

  if (!IMAGE_COMPOSITIONS.includes(compositionId)) {
    res.status(400).json({ error: `Invalid image composition: ${compositionId}` });
    return;
  }

  // Inject dynamic icon registry for compositions that use icons
  let finalProps = props;
  if (ICON_COMPOSITIONS.includes(compositionId)) {
    try {
      const iconRegistry = await getIconRegistry();
      finalProps = { ...props, _iconRegistry: iconRegistry };
    } catch (err) {
      // Non-fatal — static icons still work as fallback
      console.error(`[api] Icon registry fetch failed, using static fallback`);
    }
  }

  const job: Job = {
    id: uuid(),
    status: "queued",
    progress: 0,
    compositionId,
    props: finalProps,
    webhookUrl,
    createdAt: Date.now(),
  };

  queue.add(job);
  console.log(`[api] Queued image render ${job.id} (${compositionId})`);
  res.status(202).json({ jobId: job.id, status: job.status });
});

/** Check job status */
app.get("/job/:id", (req, res) => {
  const job = queue.get(req.params.id);
  if (!job) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  const R2_PUBLIC_BASE = process.env.R2_PUBLIC_URL || 'https://pub-6d2cb2e1eb2747bbbdfe232e94a7fac5.r2.dev';

  res.json({
    jobId: job.id,
    status: job.status,
    progress: job.progress,
    r2Key: job.r2Key,
    publicUrl: job.r2Key ? `${R2_PUBLIC_BASE}/${job.r2Key}` : undefined,
    imageBase64: job.imageBase64,
    error: job.error,
    createdAt: job.createdAt,
    completedAt: job.completedAt,
  });
});

/** Upload a file to R2 — used by n8n WF10-media to store stock photos / generated images */
app.post("/upload", async (req, res) => {
  const { key, data, contentType } = req.body;

  if (!key || !data) {
    res.status(400).json({ error: "Missing 'key' and/or 'data' (base64)" });
    return;
  }

  try {
    const buffer = Buffer.from(data, "base64");
    const r2Key = await uploadToR2FromBuffer(buffer, key, contentType || "image/jpeg");
    const publicUrl = `https://pub-6d2cb2e1eb2747bbbdfe232e94a7fac5.r2.dev/${r2Key}`;
    console.log(`[api] Uploaded ${buffer.length} bytes → ${r2Key}`);
    res.json({ r2Key, publicUrl, size: buffer.length });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[api] Upload failed: ${msg}`);
    res.status(500).json({ error: msg });
  }
});

// ──────────────────────────────────────────────────────────────
// POST /screen-record
// Connects to Browserless via Puppeteer WebSocket, navigates to
// a URL, performs actions, captures screenshots at `fps` rate,
// stitches into MP4 with ffmpeg, uploads to R2.
// ──────────────────────────────────────────────────────────────
app.post("/screen-record", async (req, res) => {
  const {
    url,
    viewport = { width: 1020, height: 900 },
    actions = [],
    fps = 15,
    taskId,
  } = req.body;

  if (!url) {
    res.status(400).json({ error: "url is required" });
    return;
  }

  const recordId = `rec-${taskId || Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const tempDir = `/tmp/${recordId}`;
  const wsUrl = `ws://browserless:3000?token=${process.env.BROWSERLESS_TOKEN}`;

  console.log(`[screen-record] Starting ${recordId}: ${url} (${actions.length} actions, ${fps}fps)`);

  let browser: any = null;

  try {
    fs.mkdirSync(tempDir, { recursive: true });

    browser = await puppeteer.connect({
      browserWSEndpoint: wsUrl,
      defaultViewport: viewport,
    });

    const page = await browser.newPage();
    await page.setViewport(viewport);
    await page.goto(url, { waitUntil: "networkidle2", timeout: 30000 });

    // Capture frames in background while executing actions
    const frames: Buffer[] = [];
    let capturing = true;
    const interval = Math.round(1000 / fps);

    const captureLoop = (async () => {
      while (capturing) {
        try {
          const buf = await page.screenshot({ type: "jpeg", quality: 75 });
          frames.push(buf);
        } catch {
          // page might be navigating, skip frame
        }
        await new Promise((r) => setTimeout(r, interval));
      }
    })();

    // Execute actions sequentially
    for (const action of actions) {
      try {
        switch (action.type) {
          case "wait":
            await new Promise((r) => setTimeout(r, action.ms || 1000));
            break;
          case "click":
            if (action.selector) await page.click(action.selector);
            break;
          case "type":
            if (action.selector && action.text) {
              await page.type(action.selector, action.text, {
                delay: action.delay || 50,
              });
            }
            break;
          case "scroll":
            await page.evaluate((y: number) => window.scrollBy(0, y), action.y || 300);
            break;
          case "hover":
            if (action.selector) await page.hover(action.selector);
            break;
          case "press":
            if (action.key) await page.keyboard.press(action.key);
            break;
          case "screenshot":
            // Extra explicit screenshot capture (always captured by loop anyway)
            break;
          default:
            console.log(`[screen-record] Unknown action type: ${action.type}`);
        }
      } catch (actionErr: any) {
        console.log(`[screen-record] Action failed (${action.type}): ${actionErr.message}`);
      }
    }

    // Stop capturing
    capturing = false;
    await captureLoop.catch(() => {});
    await browser.disconnect();
    browser = null;

    console.log(`[screen-record] Captured ${frames.length} frames`);

    if (frames.length === 0) {
      throw new Error("No frames captured");
    }

    // Write frames to disk
    for (let i = 0; i < frames.length; i++) {
      fs.writeFileSync(
        path.join(tempDir, `frame_${String(i).padStart(5, "0")}.jpg`),
        frames[i]
      );
    }

    // Stitch with ffmpeg
    const outputPath = path.join(tempDir, "output.mp4");
    const vw = viewport.width;
    const vh = viewport.height;

    execSync(
      `ffmpeg -y -framerate ${fps} -i "${tempDir}/frame_%05d.jpg" ` +
        `-c:v libx264 -pix_fmt yuv420p -preset fast ` +
        `-vf "scale=${vw}:${vh}" ` +
        `"${outputPath}"`,
      { timeout: 120000, stdio: "pipe" }
    );

    // Read and upload to R2
    const videoBuffer = fs.readFileSync(outputPath);
    const now = new Date();
    const week = Math.ceil(
      ((now.getTime() - new Date(now.getFullYear(), 0, 1).getTime()) / 86400000 + 1) / 7
    );
    const r2Key = `browser/${now.getFullYear()}/w${String(week).padStart(2, "0")}/recording-${recordId}.mp4`;

    await uploadToR2FromBuffer(videoBuffer, r2Key, "video/mp4");
    const publicUrl = `https://pub-6d2cb2e1eb2747bbbdfe232e94a7fac5.r2.dev/${r2Key}`;

    // Cleanup temp files
    fs.rmSync(tempDir, { recursive: true, force: true });

    const duration = (frames.length / fps).toFixed(1);
    console.log(`[screen-record] Done: ${frames.length} frames, ${duration}s → ${r2Key}`);

    res.json({
      success: true,
      recordId,
      r2Key,
      publicUrl,
      frameCount: frames.length,
      duration: parseFloat(duration),
      fps,
      fileSize: videoBuffer.length,
    });
  } catch (err: any) {
    // Cleanup on error
    if (browser) {
      try { await browser.disconnect(); } catch {}
    }
    try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch {}

    console.error(`[screen-record] Error: ${err.message}`);
    res.status(500).json({ error: err.message });
  }
});

// ──────────────────────────────────────────────────────────────
// POST /stitch
// Accepts base64 JPEG frames array + fps, stitches into MP4
// with ffmpeg, uploads to R2. Backup approach for when frames
// are captured externally (e.g., by Browserless /function).
// ──────────────────────────────────────────────────────────────
app.post("/stitch", async (req, res) => {
  const {
    frames,
    fps = 15,
    width = 1020,
    height = 900,
    taskId,
  } = req.body;

  if (!frames || !Array.isArray(frames) || frames.length === 0) {
    res.status(400).json({ error: "frames array (base64 strings) is required" });
    return;
  }

  const jobId = `stitch-${taskId || Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const tempDir = `/tmp/${jobId}`;

  console.log(`[stitch] Starting ${jobId}: ${frames.length} frames at ${fps}fps`);

  try {
    fs.mkdirSync(tempDir, { recursive: true });

    // Write frames to disk
    for (let i = 0; i < frames.length; i++) {
      const frameBuffer = Buffer.from(frames[i], "base64");
      fs.writeFileSync(
        path.join(tempDir, `frame_${String(i).padStart(5, "0")}.jpg`),
        frameBuffer
      );
    }

    // Stitch with ffmpeg
    const outputPath = path.join(tempDir, "output.mp4");
    execSync(
      `ffmpeg -y -framerate ${fps} -i "${tempDir}/frame_%05d.jpg" ` +
        `-c:v libx264 -pix_fmt yuv420p -preset fast ` +
        `-vf "scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:black" ` +
        `"${outputPath}"`,
      { timeout: 120000, stdio: "pipe" }
    );

    // Read and upload to R2
    const videoBuffer = fs.readFileSync(outputPath);
    const now = new Date();
    const week = Math.ceil(
      ((now.getTime() - new Date(now.getFullYear(), 0, 1).getTime()) / 86400000 + 1) / 7
    );
    const r2Key = `browser/${now.getFullYear()}/w${String(week).padStart(2, "0")}/stitched-${jobId}.mp4`;

    await uploadToR2FromBuffer(videoBuffer, r2Key, "video/mp4");
    const publicUrl = `https://pub-6d2cb2e1eb2747bbbdfe232e94a7fac5.r2.dev/${r2Key}`;

    // Cleanup
    fs.rmSync(tempDir, { recursive: true, force: true });

    const duration = (frames.length / fps).toFixed(1);
    console.log(`[stitch] Done: ${frames.length} frames, ${duration}s → ${r2Key}`);

    res.json({
      success: true,
      jobId,
      r2Key,
      publicUrl,
      frameCount: frames.length,
      duration: parseFloat(duration),
      fps,
      fileSize: videoBuffer.length,
    });
  } catch (err: any) {
    try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch {}
    console.error(`[stitch] Error: ${err.message}`);
    res.status(500).json({ error: err.message });
  }
});


// ──────────────────────────────────────────────────────────────
// POST /audio/deesser
// De-esser audio processing — accepts base64 audio, applies
// ffmpeg highpass + compand + EQ filter, uploads to R2.
// Used by WF-VOICE-GEN for YouTube pipeline TTS post-processing.
// ──────────────────────────────────────────────────────────────
app.post("/audio/deesser", async (req, res) => {
  const { data, r2Key, contentType } = req.body;

  if (!data || !r2Key) {
    res.status(400).json({ error: "Missing data (base64 audio) and/or r2Key" });
    return;
  }

  const tmpDir = "/tmp";
  const ts = Date.now();
  const inputPath = path.join(tmpDir, `deesser-in-${ts}.mp3`);
  const outputPath = path.join(tmpDir, `deesser-out-${ts}.mp3`);

  try {
    // Write base64 audio to temp file
    const inputBuffer = Buffer.from(data, "base64");
    fs.writeFileSync(inputPath, inputBuffer);
    console.log(`[deesser] Input: ${inputBuffer.length} bytes`);

    // Apply de-esser filter chain:
    // - highpass at 80Hz removes rumble
    // - compand tames dynamic range / sibilance peaks
    // - EQ cut at 8kHz reduces harsh sibilance
    const filter = "highpass=f=80,compand=attacks=0:points=-80/-80|-45/-45|-27/-25|-15/-10|0/-3,equalizer=f=8000:width_type=o:width=2:g=-4";
    const ffmpegCmd = `ffmpeg -y -i "${inputPath}" -af "${filter}" -c:a libmp3lame -b:a 192k "${outputPath}"`;

    console.log("[deesser] Running ffmpeg filter...");
    execSync(ffmpegCmd, { timeout: 60000, stdio: "pipe" });

    const outputBuffer = fs.readFileSync(outputPath);
    console.log(`[deesser] Output: ${outputBuffer.length} bytes (${inputBuffer.length} -> ${outputBuffer.length})`);

    // Upload to R2
    const finalKey = await uploadToR2FromBuffer(outputBuffer, r2Key, contentType || "audio/mpeg");
    const publicUrl = `https://pub-6d2cb2e1eb2747bbbdfe232e94a7fac5.r2.dev/${finalKey}`;

    console.log(`[deesser] Uploaded -> ${finalKey}`);
    res.json({ r2Key: finalKey, publicUrl, inputSize: inputBuffer.length, outputSize: outputBuffer.length });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[deesser] Failed: ${msg}`);
    res.status(500).json({ error: msg });
  } finally {
    try { fs.unlinkSync(inputPath); } catch {}
    try { fs.unlinkSync(outputPath); } catch {}
  }
});

// --- Start ---

// POST /r2/upload-from-url
// Downloads a file from a URL and uploads it directly to R2.
// Avoids base64 encoding in the caller (memory-efficient for large files).
app.post("/r2/upload-from-url", async (req, res) => {
  const { url, r2Key, contentType } = req.body;

  if (!url || !r2Key) {
    res.status(400).json({ error: "Missing url and/or r2Key" });
    return;
  }

  try {
    console.log(`[r2-upload] Fetching ${url.substring(0, 80)}...`);
    
    const response = await fetch(url, {
      headers: { "User-Agent": "l7ai-renderer/1.0" },
      signal: AbortSignal.timeout(120000) // 2 min timeout
    });

    if (!response.ok) {
      res.status(502).json({ error: `Fetch failed: ${response.status} ${response.statusText}` });
      return;
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    console.log(`[r2-upload] Downloaded ${buffer.length} bytes`);

    const ct = contentType || response.headers.get("content-type") || "application/octet-stream";
    const finalKey = await uploadToR2FromBuffer(buffer, r2Key, ct);

    console.log(`[r2-upload] Uploaded -> ${finalKey} (${ct})`);
    res.json({
      success: true,
      r2Key: finalKey,
      size: buffer.length,
      contentType: ct
    });
  } catch (err: any) {
    const msg = err?.message || String(err);
    console.error(`[r2-upload] Failed: ${msg}`);
    res.status(500).json({ error: msg });
  }
});

// Register video compose endpoint
registerVideoComposeEndpoint(app);
registerAudioMasterEndpoint(app);
registerMusicGenerateEndpoint(app);
registerVoiceGenerateEndpoint(app);
registerYouTubeUploadEndpoint(app);
registerKlingEndpoint(app);
registerRunwayEndpoint(app);
registerFluxPulidEndpoint(app);
registerBrollEndpoints(app);
registerEpisodeEndpoints(app);
registerVoiceBatchEndpoint(app);

// --- /render/ffmpeg-video endpoint ---
app.post("/render/ffmpeg-video", async (req, res) => {
  const { scenes, handle, lang, briefId } = req.body;
  if (!scenes || !Array.isArray(scenes) || scenes.length === 0) {
    return res.status(400).json({ error: "scenes array required" });
  }
  console.log(`[ffmpeg-video] Starting render for brief ${briefId}, ${scenes.length} scenes`);
  try {
    const result = await renderFfmpegVideo({ scenes, handle: handle || "@leonelulloa_ai", lang: lang || "en", briefId: briefId || "unknown" });
    console.log(`[ffmpeg-video] Done: ${result.publicUrl} (${result.renderTime}s)`);
    res.json(result);
  } catch (err: any) {
    console.error(`[ffmpeg-video] Error:`, err.message);
    res.status(500).json({ error: err.message });
  }
});

// --- /transcode endpoint ---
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
    // Download
    const resp = await fetch(videoUrl);
    if (!resp.ok) throw new Error(`Download failed: ${resp.status}`);
    const buffer = Buffer.from(await resp.arrayBuffer());
    fs.writeFileSync(inputPath, buffer);
    // Transcode to exact 1080x1920
    const cmd = `ffmpeg -y -i "${inputPath}" -vf "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920" -c:v libx264 -crf 23 -preset fast -an "${outputPath}"`;
    execSync(cmd, { timeout: 120000, stdio: "pipe" });
    const outBuffer = fs.readFileSync(outputPath);
    const uploadedKey = await uploadToR2FromBuffer(outBuffer, r2Key, "video/mp4");
    const publicUrl = `https://pub-6d2cb2e1eb2747bbbdfe232e94a7fac5.r2.dev/${uploadedKey}`;
    console.log(`[transcode] Done: ${publicUrl} (${(outBuffer.length / 1024 / 1024).toFixed(1)}MB)`);
    res.json({ r2Key, publicUrl, inputSize: buffer.length, outputSize: outBuffer.length });
  } catch (err: any) {
    console.error(`[transcode] Error:`, err.message);
    res.status(500).json({ error: err.message });
  } finally {
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {}
  }
});

// Warm the icon cache, then start listening
warmIconCache().then(() => {
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[l7ai-renderer] API server listening on port ${PORT}`);
    console.log(`[l7ai-renderer] R2 bucket: ${process.env.R2_BUCKET || "(not set)"}`);
  });
}).catch(() => {
  // Start even if icon cache fails — static fallback works
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[l7ai-renderer] API server listening on port ${PORT} (icon cache warm failed)`);
    console.log(`[l7ai-renderer] R2 bucket: ${process.env.R2_BUCKET || "(not set)"}`);
  });
});
