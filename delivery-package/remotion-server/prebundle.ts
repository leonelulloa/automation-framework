/**
 * Pre-bundles the Remotion project during Docker build.
 * Saves ~30-60s per render at runtime.
 */
import path from "node:path";
import { bundle } from "@remotion/bundler";

const ENTRY_POINT = path.resolve("src/index.ts");
const OUTPUT_DIR = path.resolve("bundle");

async function prebundle() {
  console.log("[prebundle] Bundling Remotion project...");
  const start = Date.now();

  await bundle({
    entryPoint: ENTRY_POINT,
    outDir: OUTPUT_DIR,
    onProgress: (p) => {
      if (p % 10 === 0) console.log(`[prebundle] ${p}%`);
    },
  });

  const elapsed = ((Date.now() - start) / 1000).toFixed(1);
  console.log(`[prebundle] Done in ${elapsed}s → ${OUTPUT_DIR}`);
}

prebundle().catch((err) => {
  console.error("[prebundle] Failed:", err);
  process.exit(1);
});
