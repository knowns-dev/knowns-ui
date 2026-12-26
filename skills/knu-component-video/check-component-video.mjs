#!/usr/bin/env node
/**
 *   node check-component-video.mjs film.mjs          the script: a hand that rushes, clicks before it lands, never goes home
 *   node check-component-video.mjs videos/film.mp4   the video: flashes, the loop seam, and a contact sheet at phone size
 *
 * With --strict, exit 1 if anything is found. A video needs ffmpeg and ffprobe on the path.
 */
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const PRESS = 0.11;
const RESET = 0.75;

/** What is wrong with the way the hand moves. */
export function checkScript(film) {
  const issues = [];
  const add = (at, rule, message) => issues.push({ at, rule, message });
  const beats = [...(film.beats ?? [])].sort((a, b) => a.at - b.at);
  const size = film.size ?? 1080;
  if (film.length < 5 || film.length > 20) add(0, "length", "Tell one thing in 8 to 15 seconds.");
  if ((film.width ?? 460) * (film.scale ?? 2) < size * 0.7) add(0, "small", "The component fills less than 70% of the width: its text will be hard to read on a phone.");
  let lands = 0;
  let free = 0;
  let away = false;
  for (const beat of beats) {
    const legs = beat.move ? beat.for : beat.rest;
    if (legs) {
      if (beat.move && legs < 0.45) add(beat.at, "fast-move", "Give a move 0.6 to 0.95 s.");
      if (beat.at < free + 0.4 && free) add(beat.at, "rushed", "Rest 0.5 s or more after a click, longer when something new must be read.");
      lands = beat.at + legs;
      away = Boolean(beat.move);
    } else if (beat.click) {
      if (beat.at < lands + 0.05) add(beat.at, "early-click", "Click 0.1 to 0.2 s after the hand has landed.");
      free = beat.at + (beat.hold ?? PRESS);
    }
    const end = beat.at + (legs ?? (beat.click ? (beat.hold ?? PRESS) : (beat.for ?? 0)));
    if (end > film.length - RESET) add(beat.at, "late", `This is still going on when the component fades out, ${RESET} s before the end.`);
  }
  if (away) add(film.length, "no-rest", "End with { rest: 1 } so the hand is back where the loop starts.");
  return issues;
}

const run = (cmd, args, input) => {
  const r = spawnSync(cmd, args, { input, maxBuffer: 2 ** 31 });
  if (r.status !== 0) throw new Error(`${cmd}: ${r.error?.message ?? r.stderr}`);
  return r.stdout;
};

/**
 * Patches that differ from the frames before and after while those two agree: a flash, a missing layer, a frame drawn too
 * early. `frames` are RGB buffers of a loop. Returns how many pixels do that in each frame.
 */
export function oddPixels(frames, spans = [1, 2, 3]) {
  const n = frames.length;
  return frames.map((f, i) => Math.max(...spans.map((k) => {
    const [a, b] = [frames[(i - k + n) % n], frames[(i + k) % n]];
    let odd = 0;
    for (let p = 0; p < f.length; p += 3) {
      let [toA, toB, ab] = [0, 0, 0];
      for (let c = p; c < p + 3; c++) {
        toA = Math.max(toA, Math.abs(f[c] - a[c]));
        toB = Math.max(toB, Math.abs(f[c] - b[c]));
        ab = Math.max(ab, Math.abs(a[c] - b[c]));
      }
      if (toA > 45 && toB > 45 && ab < 28) odd++;
    }
    return odd;
  })));
}

function checkVideo(file) {
  const [w, h, rate] = String(run("ffprobe", ["-v", "error", "-select_streams", "v", "-show_entries", "stream=width,height,r_frame_rate", "-of", "csv=p=0", file])).trim().split(",");
  const [W, H] = [320, Math.round((320 * h) / w / 2) * 2];
  const [top, bottom] = rate.split("/").map(Number);
  const fps = top / bottom;
  const raw = run("ffmpeg", ["-v", "error", "-i", file, "-vf", `scale=${W}:${H}:flags=area`, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]);
  const size = W * H * 3;
  const frames = Array.from({ length: raw.length / size }, (_, i) => raw.subarray(i * size, (i + 1) * size));
  const n = frames.length;
  const issues = [];
  const odd = oddPixels(frames);
  // Fast motion scores for many frames on end; a flash stands alone.
  odd.forEach((score, i) => {
    const around = Math.max(...[-8, -7, -6, -5, 5, 6, 7, 8].map((k) => odd[(i + k + n) % n]));
    if (score >= 40 && score > 2 * around) issues.push({ at: i / fps, rule: "flash", message: `${score} px change and change back within three frames. Look at this moment.` });
  });
  const last = frames[n - 1];
  const seam = frames[0].reduce((sum, v, i) => sum + Math.abs(v - last[i]), 0) / size;
  if (seam > 1) issues.push({ at: n / fps, rule: "seam", message: `The last frame is ${seam.toFixed(2)} away from the first (0 to 255). Under 1 is no seam.` });
  const sheet = file.replace(/\.\w+$/, "-sheet.png");
  run("ffmpeg", ["-v", "error", "-y", "-i", file, "-vf", `fps=2,scale=390:-2,tile=6x${Math.ceil(((n / fps) * 2) / 6)}:padding=6:color=gray`, "-frames:v", "1", sheet]);
  console.log(`${w}x${h}, ${fps} fps, ${(n / fps).toFixed(2)} s, seam ${seam.toFixed(2)}. Read every word on ${sheet}`);
  return issues;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const args = process.argv.slice(2);
  const files = args.filter((arg) => !arg.startsWith("-"));
  if (!files.length) {
    console.log("Usage: node check-component-video.mjs <film.mjs | video.mp4> [--strict]");
    process.exit(0);
  }
  let count = 0;
  for (const file of files) {
    const issues = /\.(?:mp4|webm|mov)$/.test(file) ? checkVideo(resolve(file)) : checkScript((await import(pathToFileURL(resolve(file)).href)).default);
    for (const { at, rule, message } of issues) console.log(`${file} ${at.toFixed(2)}s [${rule}] ${message}`);
    count += issues.length;
  }
  console.log(`${count} thing(s) to look at`);
  if (args.includes("--strict") && count) process.exitCode = 1;
}
