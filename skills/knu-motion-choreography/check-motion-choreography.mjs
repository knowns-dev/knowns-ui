#!/usr/bin/env node
/**
 * check-motion-choreography.mjs
 * Zero-dependency CLI auditor for Knowns UI motion-choreography rules.
 *
 * Usage:
 *   node check-motion-choreography.mjs [targetDirOrFile] [--strict] [--json] [--help]
 */
import fs from "node:fs";
import path from "node:path";

const EXTS = new Set([".css", ".scss", ".tsx", ".jsx", ".astro", ".html", ".vue", ".svelte"]);
const IGNORE_DIRS = new Set(["node_modules", ".git", "dist", ".next", ".astro", ".wrangler", "coverage"]);

function printHelp() {
  console.log(`check-motion-choreography.mjs - Audit transitions and keyframes against Knowns UI motion-choreography rules

Usage:
  node check-motion-choreography.mjs [path] [options]

Options:
  --strict   Exit with status code 1 if any findings are reported
  --json     Output machine-readable JSON findings
  --help     Show this help message

Checks:
  transition-all             transition: all or Tailwind transition-all causes unintended repaints
  linear-ui-transition       linear easing used on UI transition (reserve linear for continuous progress)
  slow-micro-interaction     UI transition duration > 600ms feels sluggish
  missing-reduced-motion     Stylesheet defines animations/transitions without prefers-reduced-motion override`);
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
  const isStyle = ext === ".css" || ext === ".scss";

  // 1. transition: all or Tailwind transition-all
  for (const m of src.matchAll(/\btransition\s*:\s*all\b|\btransition-all\b/g)) {
    findings.push({
      rule: "transition-all",
      severity: "error",
      file: filePath,
      line: lineAt(src, m.index),
      message: "Avoid transition: all. Name explicit compositor properties (transform, opacity, color).",
    });
  }

  // 2. linear easing on CSS transitions (ignore linear(...) CSS spring functions)
  for (const m of src.matchAll(/\btransition(?:-timing-function)?\s*:[^;\n}]*\blinear\b(?!\s*\()/g)) {
    findings.push({
      rule: "linear-ui-transition",
      severity: "warn",
      file: filePath,
      line: lineAt(src, m.index),
      message: "Avoid linear easing on UI entrances/exits. Use cubic-bezier(0.22, 1, 0.36, 1) or a spring preset.",
    });
  }

  // 3. >600ms micro-interaction transitions
  for (const m of src.matchAll(/\btransition(?:-duration)?\s*:[^;\n}]*?(\d+(?:\.\d+)?)(ms|s)\b/g)) {
    const raw = Number(m[1]);
    const ms = m[2] === "s" ? raw * 1000 : raw;
    if (ms > 600) {
      findings.push({
        rule: "slow-micro-interaction",
        severity: "warn",
        file: filePath,
        line: lineAt(src, m.index),
        message: `Transition duration ${ms}ms exceeds the 600ms micro-interaction ceiling (target 120ms to 420ms).`,
      });
    }
  }
  for (const m of src.matchAll(/\bduration-(700|750|1000|\[(?:[6-9]\d{2}|[1-9]\d{3})ms\])\b/g)) {
    findings.push({
      rule: "slow-micro-interaction",
      severity: "warn",
      file: filePath,
      line: lineAt(src, m.index),
      message: `Tailwind class "${m[0]}" exceeds 600ms. Keep UI transitions within 120ms to 420ms.`,
    });
  }

  // 4. Missing prefers-reduced-motion override in stylesheets with animations/transitions
  if (isStyle) {
    const hasMotion = /@keyframes\b|\btransition\s*:|\banimation\s*:/.test(src);
    const hasReduced = /prefers-reduced-motion\s*:\s*reduce/.test(src);
    if (hasMotion && !hasReduced) {
      findings.push({
        rule: "missing-reduced-motion",
        severity: "warn",
        file: filePath,
        line: 1,
        message: "Stylesheet defines transitions or keyframes without a @media (prefers-reduced-motion: reduce) guard.",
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
    console.log(`motion-choreography check: scanned ${report.filesScanned} file(s), found ${report.findings.length} issue(s).`);
    for (const f of report.findings) {
      console.log(`  [${f.severity.toUpperCase()}] ${f.file}:${f.line} (${f.rule}) ${f.message}`);
    }
  }
  if (strict && report.findings.length > 0) process.exit(1);
}
