import { execSync } from "child_process";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import { v4 as uuid } from "uuid";
import { uploadToR2FromBuffer } from "./r2.js";

const R2_PUBLIC = process.env.R2_PUBLIC_URL || "https://pub-XXXXXXXX.r2.dev";
const CROSSFADE = 0.1;
const AUDIO_OVERLAP = 0.05;
const FPS = 30;
const FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";

export interface WordTimestamp {
  word: string;
  start: number;
  end: number;
}

export interface FfmpegScene {
  brollUrl?: string;
  imageUrl?: string;
  audioUrl?: string;
  audioDuration: number;
  text: string;
  accentWords?: string[];
  mood?: string;
  wordTimestamps?: WordTimestamp[];
}

export interface FfmpegVideoInput {
  scenes: FfmpegScene[];
  handle: string;
  lang: string;
  briefId: number | string;
}

const MOOD_ACCENT: Record<string, string> = {
  tech: "#22D3EE",
  growth: "#10B981",
  warning: "#F59E0B",
  fire: "#EF4444",
  premium: "#A78BFA",
  trust: "#3B82F6",
};

function hexToBGR(hex: string): string {
  const r = hex.slice(1, 3);
  const g = hex.slice(3, 5);
  const b = hex.slice(5, 7);
  return `${b}${g}${r}`;
}

function fmtAssTime(s: number): string {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${h}:${String(m).padStart(2, "0")}:${sec.toFixed(2).padStart(5, "0")}`;
}

function exec(cmd: string, timeout = 120000): string {
  try {
    return execSync(cmd, {
      timeout,
      stdio: "pipe",
      maxBuffer: 50 * 1024 * 1024,
    }).toString();
  } catch (err: unknown) {
    const stderr =
      err && typeof err === "object" && "stderr" in err
        ? (err as { stderr: Buffer }).stderr?.toString().slice(-500)
        : "";
    throw new Error(`ffmpeg failed: ${stderr}`);
  }
}

async function download(url: string, dest: string): Promise<void> {
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`Download ${resp.status}: ${url.slice(0, 80)}`);
  fs.writeFileSync(dest, Buffer.from(await resp.arrayBuffer()));
}

function generateASS(
  scenes: FfmpegScene[],
  sceneStarts: number[],
  accentBGR: string,
): string {
  const WINDOW = 5; // Show ~5 words at a time (karaoke window)

  let ass = `[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Sub,DejaVu Sans,68,&H00FFFFFF,&H00FFFFFF,&H00000000,&HC0000000,1,0,0,0,100,100,2,0,1,4,3,2,80,80,280,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

  for (let i = 0; i < scenes.length; i++) {
    const s = scenes[i];
    const sceneOffset = sceneStarts[i];
    const wt = s.wordTimestamps;

    // Use real timestamps if available, otherwise fall back to equal distribution
    const hasRealTimestamps = wt && wt.length > 0;
    const words = hasRealTimestamps
      ? wt.map(w => w.word)
      : s.text.split(/\s+/).filter(Boolean);

    for (let w = 0; w < words.length; w++) {
      let ws: number, we: number;

      if (hasRealTimestamps) {
        // Precise timing from ElevenLabs alignment
        ws = sceneOffset + wt![w].start;
        we = sceneOffset + wt![w].end;
        // Extend end slightly to avoid gaps between words
        if (w < words.length - 1) {
          we = Math.max(we, sceneOffset + wt![w + 1].start);
        }
      } else {
        // Fallback: equal distribution
        const wordDur = s.audioDuration / words.length;
        ws = sceneOffset + w * wordDur;
        we = ws + wordDur;
      }

      // Sliding window: show WINDOW words centered on current word
      const windowStart = Math.max(0, w - Math.floor(WINDOW / 2));
      const windowEnd = Math.min(words.length, windowStart + WINDOW);
      const actualStart = Math.max(0, windowEnd - WINDOW);

      let line = "";
      for (let j = actualStart; j < windowEnd; j++) {
        if (j === w) {
          // Current word: accent color, bigger, scaled up
          line += `{\\c&H00${accentBGR}&\\fscx110\\fscy110\\b1}${words[j]}{\\c&H00FFFFFF&\\fscx100\\fscy100\\b1} `;
        } else {
          // Other words: dimmed white
          line += `{\\alpha&H40&}${words[j]}{\\alpha&H00&} `;
        }
      }
      ass += `Dialogue: 0,${fmtAssTime(ws)},${fmtAssTime(we)},Sub,,0,0,0,,${line.trim()}\n`;
    }
  }

  return ass;
}

export async function renderFfmpegVideo(input: FfmpegVideoInput): Promise<{
  r2Key: string;
  publicUrl: string;
  duration: number;
  fileSize: number;
  renderTime: number;
}> {
  const jobId = uuid();
  const tmp = path.join(os.tmpdir(), `ffv-${jobId}`);
  fs.mkdirSync(tmp, { recursive: true });
  const t0 = Date.now();

  const { scenes, handle, briefId } = input;
  const N = scenes.length;

  try {
    // --- 1. Download all media in parallel ---
    const dlTasks: Promise<void>[] = [];
    for (let i = 0; i < N; i++) {
      if (scenes[i].brollUrl)
        dlTasks.push(download(scenes[i].brollUrl!, path.join(tmp, `broll-${i}.mp4`)));
      else if (scenes[i].imageUrl)
        dlTasks.push(download(scenes[i].imageUrl!, path.join(tmp, `img-${i}.png`)));
      if (scenes[i].audioUrl)
        dlTasks.push(download(scenes[i].audioUrl!, path.join(tmp, `aud-${i}.mp3`)));
    }
    console.log(`[ffv] Downloading ${dlTasks.length} files...`);
    await Promise.all(dlTasks);
    console.log(`[ffv] Downloads complete`);

    // --- 2. Prepare video segments (loop/trim to audioDuration + CROSSFADE) ---
    for (let i = 0; i < N; i++) {
      const dur = scenes[i].audioDuration + CROSSFADE;
      const out = path.join(tmp, `seg-${i}.mp4`);

      if (scenes[i].brollUrl) {
        // B-roll already 1080x1920, loop if too short, trim to exact length
        exec(
          `ffmpeg -y -stream_loop -1 -i "${path.join(tmp, `broll-${i}.mp4`)}" ` +
          `-t ${dur.toFixed(3)} ` +
          `-vf "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1" ` +
          `-c:v libx264 -crf 23 -preset fast -an -r ${FPS} "${out}"`
        );
      } else if (scenes[i].imageUrl) {
        // Ken Burns slow zoom on still image
        const frames = Math.ceil(dur * FPS);
        exec(
          `ffmpeg -y -loop 1 -i "${path.join(tmp, `img-${i}.png`)}" ` +
          `-t ${dur.toFixed(3)} ` +
          `-vf "scale=1200:-1,zoompan=z='min(zoom+0.0008\\,1.08)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=1080x1920:fps=${FPS},setsar=1" ` +
          `-c:v libx264 -crf 23 -preset fast -an "${out}"`
        );
      } else {
        // Solid dark fallback
        exec(
          `ffmpeg -y -f lavfi -i "color=c=0x0A0A0A:s=1080x1920:d=${dur.toFixed(3)}:r=${FPS}" ` +
          `-c:v libx264 -crf 23 -preset fast "${out}"`
        );
      }
      console.log(`[ffv] Segment ${i + 1}/${N} ready`);
    }

    // --- 3. Compute scene timing in output ---
    // Scene start times: back-to-back, crossfade overlaps shorten total
    const sceneStarts: number[] = [];
    let t = 0;
    for (let i = 0; i < N; i++) {
      sceneStarts.push(t);
      t += scenes[i].audioDuration;
    }
    const totalDur = t;

    // --- 4. Generate ASS subtitle file ---
    const mood = scenes[0]?.mood || "tech";
    const accentHex = MOOD_ACCENT[mood] || "#22D3EE";
    const accentBGR = hexToBGR(accentHex);

    const assContent = generateASS(scenes, sceneStarts, accentBGR);
    const assPath = path.join(tmp, "subs.ass");
    fs.writeFileSync(assPath, assContent);

    // --- 5. Build filter graph ---
    // Input indices: 0..N-1 = video segments, N..N+M-1 = audio files
    const inputArgs: string[] = [];
    for (let i = 0; i < N; i++) {
      inputArgs.push(`-i "${path.join(tmp, `seg-${i}.mp4`)}"`);
    }

    // Track audio input indices
    const audioMap: { ffIdx: number; sceneIdx: number }[] = [];
    let nextIdx = N;
    for (let i = 0; i < N; i++) {
      const ap = path.join(tmp, `aud-${i}.mp3`);
      if (fs.existsSync(ap)) {
        inputArgs.push(`-i "${ap}"`);
        audioMap.push({ ffIdx: nextIdx++, sceneIdx: i });
      }
    }

    let filter = "";

    // -- Video: xfade chain --
    if (N === 1) {
      filter += `[0:v]null[vconcat];\n`;
    } else {
      let prevLabel = "0:v";
      for (let i = 1; i < N; i++) {
        // xfade offset = cumulative audio duration up to scene i
        // offset_i = sum(d[0]..d[i-1])
        const offset = sceneStarts[i];
        const outLabel = i < N - 1 ? `v${i}` : "vconcat";
        filter += `[${prevLabel}][${i}:v]xfade=transition=fade:duration=${CROSSFADE}:offset=${offset.toFixed(3)}[${outLabel}];\n`;
        prevLabel = outLabel;
      }
    }

    // -- Subtitles via ASS --
    // Escape the path for ffmpeg filter (colons → \:)
    const assEsc = assPath.replace(/\\/g, "/").replace(/:/g, "\\:");
    filter += `[vconcat]ass=${assEsc}[vsub];\n`;

    // -- Watermark: L7AI top-left --
    const fontEsc = FONT.replace(/:/g, "\\:");
    const brandText = (process.env.BRAND_NAME || "").replace(/:/g, "\\:");
    filter += `[vsub]drawtext=text='${brandText}':fontfile=${fontEsc}:fontsize=28:fontcolor=white@0.3:x=40:y=60[vwm];\n`;

    // -- Handle bottom-left --
    const handleText = (handle || "@handle").replace(/:/g, "\\:");
    filter += `[vwm]drawtext=text='${handleText}':fontfile=${fontEsc}:fontsize=24:fontcolor=white@0.6:x=40:y=h-80[vhandle];\n`;

    // -- Progress bar at bottom --
    const progressHex = accentHex.replace("#", "0x");
    filter += `[vhandle]drawbox=x=0:y=ih-6:w='iw*t/${totalDur.toFixed(2)}':h=6:color=${progressHex}@0.8:t=fill[vfinal];\n`;

    // -- Audio: delay each track to its scene start, then mix --
    const hasAudio = audioMap.length > 0;
    if (hasAudio) {
      for (let a = 0; a < audioMap.length; a++) {
        const { ffIdx, sceneIdx } = audioMap[a];
        // Audio overlap: start slightly before scene visual start (except first)
        const delayMs =
          sceneIdx === 0
            ? 0
            : Math.max(0, Math.round((sceneStarts[sceneIdx] - AUDIO_OVERLAP) * 1000));
        filter += `[${ffIdx}:a]adelay=${delayMs}|${delayMs},apad[a${a}];\n`;
      }
      filter += `${audioMap.map((_, a) => `[a${a}]`).join("")}amix=inputs=${audioMap.length}:duration=longest:dropout_transition=0[aout]`;
    }

    // Write filter to file (avoids command-line escaping issues)
    const filterPath = path.join(tmp, "filter.txt");
    fs.writeFileSync(filterPath, filter);
    console.log(`[ffv] Filter graph written (${filter.length} chars)`);

    // --- 6. Run final ffmpeg ---
    const outputPath = path.join(tmp, "output.mp4");

    const cmd = [
      "ffmpeg -y",
      inputArgs.join(" "),
      `-filter_complex_script "${filterPath}"`,
      `-map "[vfinal]"`,
      hasAudio ? `-map "[aout]"` : "",
      "-c:v libx264 -pix_fmt yuv420p -crf 18 -preset fast",
      hasAudio ? "-c:a aac -b:a 192k" : "",
      "-movflags +faststart",
      `-t ${totalDur.toFixed(3)}`,
      `"${outputPath}"`,
    ]
      .filter(Boolean)
      .join(" ");

    console.log(`[ffv] Rendering ~${totalDur.toFixed(1)}s video...`);
    exec(cmd, 300000);

    const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
    console.log(`[ffv] Render complete in ${elapsed}s`);

    // --- 7. Upload to R2 ---
    const outBuf = fs.readFileSync(outputPath);
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, "/");
    const r2Key = `renders/${date}/${jobId}.mp4`;
    await uploadToR2FromBuffer(outBuf, r2Key, "video/mp4");
    const publicUrl = `${R2_PUBLIC}/${r2Key}`;

    console.log(`[ffv] Uploaded ${outBuf.length} bytes → ${r2Key}`);
    return {
      r2Key,
      publicUrl,
      duration: totalDur,
      fileSize: outBuf.length,
      renderTime: parseFloat(elapsed),
    };
  } finally {
    try {
      fs.rmSync(tmp, { recursive: true, force: true });
      console.log(`[ffv] Cleaned up ${tmp}`);
    } catch {}
  }
}
