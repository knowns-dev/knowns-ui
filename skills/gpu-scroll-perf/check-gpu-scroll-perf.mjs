#!/usr/bin/env node
/**
 * check-gpu-scroll-perf.mjs
 * Zero-dependency CLI auditor for 60-120fps scroll and GPU compositor rules.
 *
 * Usage:
 *   node check-gpu-scroll-perf.mjs [targetDirOrFile] [--strict] [--json] [--help]
 */
import fs from "node:fs";
import path from "node:path";

const EXTS = new Set([".css", ".scss", ".tsx", ".jsx", ".ts", ".js", ".mjs", ".astro", ".html", ".vue", ".svelte"]);
const IGNORE_DIRS = new Set(["node_modules", ".git", "dist", ".next", ".astro", ".wrangler", "coverage"]);

function printHelp() {
  console.log(`check-gpu-scroll-perf.mjs - Audit code against Knowns UI gpu-scroll-perf rules

Usage:
  node check-gpu-scroll-perf.mjs [path] [options]

Options:
  --strict   Exit with status code 1 if any findings are reported
  --json     Output machine-readable JSON findings
  --help     Show this help message

Checks:
  bg-attachment-fixed      background-attachment: fixed causes per-frame scroll repaints
  non-composited-keyframe  @keyframes animating background-position, width, height, top, or left
  eager-video-autoplay     <video autoPlay> without IntersectionObserver or viewport gating
  massive-barrel-file      index barrel re-exporting >= 20 modules eagerly`);
}

function collectFiles(target, out = []) {
  const stat = fs.statSync(target);
  if (stat.isFile()) {
    if (EXTS.has(path.extname(target))) out.push(target);
    return out;
  }
  for (const entry of fs.readdirSync(target, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!IGNORE_DIRS.has(entry.name)) collectFiles(path.join(target, entry.name), out);
    } else if (EXTS.has(path.extname(entry.name))) {
      out.push(path.join(target, entry.name));
    }
  }
  return out;
}

function lineAt(src, index) {
  return src.slice(0, index).split("\n").length;
}

export function analyzeSource(filePath, src) {
  const findings = [];
  const ext = path.extname(filePath);
  const base = path.basename(filePath);

  // 1. background-attachment: fixed
  for (const m of src.matchAll(/background-attachment\s*:\s*fixed/gi)) {
    findings.push({
      rule: "bg-attachment-fixed",
      severity: "error",
      file: filePath,
      line: lineAt(src, m.index),
      message: "background-attachment: fixed forces full-viewport repaints on scroll. Use a composited layer instead.",
    });
  }

  // 2. Non-composited @keyframes (background-position, width, height, top, left)
  if (ext === ".css" || ext === ".scss" || ext === ".astro" || ext === ".html") {
    const kfStartRe = /@keyframes\s+([\w-]+)\s*\{/g;
    for (const m of src.matchAll(kfStartRe)) {
      const kfName = m[1];
      let depth = 1;
      let i = m.index + m[0].length;
      while (i < src.length && depth > 0) {
        if (src[i] === "{") depth++;
        else if (src[i] === "}") depth--;
        i++;
      }
      const body = src.slice(m.index + m[0].length, Math.max(m.index + m[0].length, i - 1));
      const badProp = /\b(background-position|width|height|top|left)\s*:/i.exec(body);
      if (badProp) {
        findings.push({
          rule: "non-composited-keyframe",
          severity: "error",
          file: filePath,
          line: lineAt(src, m.index + m[0].length + badProp.index),
          message: `@keyframes ${kfName} animates "${badProp[1]}". Animate transform/opacity on the GPU compositor instead.`,
        });
      }
    }
  }

  // 3. Eager <video autoPlay> without viewport gating
  if (ext === ".tsx" || ext === ".jsx" || ext === ".astro" || ext === ".html" || ext === ".vue" || ext === ".svelte") {
    const hasGating = /IntersectionObserver|createCenterBandMedia|data-playing|inView/i.test(src);
    if (!hasGating) {
      const videoRe = /<video\b[^>]*\bautoPlay\b/gi;
      for (const m of src.matchAll(videoRe)) {
        findings.push({
          rule: "eager-video-autoplay",
          severity: "warn",
          file: filePath,
          line: lineAt(src, m.index),
          message: "Eager <video autoPlay> found without IntersectionObserver / center-band playback gating.",
        });
      }
    }
  }

  // 4. Massive barrel re-export file
  if (/^index\.(?:ts|tsx|js|mjs)$/.test(base)) {
    const reExports = [...src.matchAll(/^\s*export\s+(?:\*|\{[^}]*\})\s+from\s+["']/gm)];
    if (reExports.length >= 20) {
      findings.push({
        rule: "massive-barrel-file",
        severity: "warn",
        file: filePath,
        line: 1,
        message: `Barrel file re-exports ${reExports.length} modules eagerly. Split into per-slug dynamic imports.`,
      });
    }
  }

  return findings;
}

export function scanPath(targetPath) {
  const abs = path.resolve(targetPath);
  const files = collectFiles(abs);
  const findings = [];
  for (const file of files) {
    const src = fs.readFileSync(file, "utf8");
    findings.push(...analyzeSource(path.relative(process.cwd(), file) || file, src));
  }
  return { filesScanned: files.length, findings };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);
if (isMain) {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    printHelp();
    process.exit(0);
  }
  const strict = args.includes("--strict");
  const json = args.includes("--json");
  const target = args.find((a) => !a.startsWith("-")) ?? ".";

  if (!fs.existsSync(target)) {
    console.error(`Target path not found: ${target}`);
    process.exit(2);
  }

  const report = scanPath(target);
  if (json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`gpu-scroll-perf check: scanned ${report.filesScanned} file(s), found ${report.findings.length} issue(s).`);
    for (const f of report.findings) {
      console.log(`  [${f.severity.toUpperCase()}] ${f.file}:${f.line} (${f.rule}) ${f.message}`);
    }
  }
  if (strict && report.findings.length > 0) process.exit(1);
}
