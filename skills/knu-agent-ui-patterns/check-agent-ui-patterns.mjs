#!/usr/bin/env node
/**
 * check-agent-ui-patterns.mjs
 * Zero-dependency CLI auditor for production AI agent UI patterns.
 *
 * Usage:
 *   node check-agent-ui-patterns.mjs [targetDirOrFile] [--strict] [--json] [--help]
 */
import fs from "node:fs";
import path from "node:path";

const EXTS = new Set([".tsx", ".jsx", ".ts", ".js", ".css", ".scss", ".astro", ".vue", ".svelte"]);
const IGNORE_DIRS = new Set(["node_modules", ".git", "dist", ".next", ".astro", ".wrangler", "coverage"]);

function printHelp() {
  console.log(`check-agent-ui-patterns.mjs - Audit AI agent UI code against Knowns UI agent-ui-patterns rules

Usage:
  node check-agent-ui-patterns.mjs [path] [options]

Options:
  --strict   Exit with status code 1 if any findings are reported
  --json     Output machine-readable JSON findings
  --help     Show this help message

Checks:
  unguarded-stream-scroll   scrollIntoView called inside streaming/message update without stick-to-bottom check
  missing-aria-live         Streaming output region missing aria-live="polite"
  raw-dangerous-html        dangerouslySetInnerHTML used without an explicit sanitizer (e.g. DOMPurify)
  unguarded-caret-blink     Streaming caret/cursor keyframe animation without prefers-reduced-motion fallback`);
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
  const isCode = ext === ".tsx" || ext === ".jsx" || ext === ".ts" || ext === ".js" || ext === ".astro" || ext === ".vue" || ext === ".svelte";
  const isStyle = ext === ".css" || ext === ".scss";

  if (isCode) {
    // 1. Unguarded scrollIntoView inside stream / message update context
    const hasStickGuard = /stickToBottom|isSticking|createStickToBottom|nearBottom|atBottom/i.test(src);
    const isStreamContext = /stream|token|chunk|messages|assistant/i.test(src);
    if (isStreamContext && !hasStickGuard) {
      for (const m of src.matchAll(/\.scrollIntoView\s*\(/g)) {
        findings.push({
          rule: "unguarded-stream-scroll",
          severity: "warn",
          file: filePath,
          line: lineAt(src, m.index),
          message: "scrollIntoView() inside a streaming/chat view without stick-to-bottom guard hijacks manual scrolling.",
        });
      }
    }

    // 2. Missing aria-live="polite" on streaming output regions
    const streamRegionMatch = /data-(?:streaming|stream|agent-output)\b|role\s*=\s*["']log["']/i.exec(src);
    if (streamRegionMatch && !/aria-live\s*=\s*["'](?:polite|assertive)["']/i.test(src)) {
      findings.push({
        rule: "missing-aria-live",
        severity: "warn",
        file: filePath,
        line: lineAt(src, streamRegionMatch.index),
        message: 'Streaming output region is missing aria-live="polite" for assistive technology announcements.',
      });
    }

    // 3. Raw dangerouslySetInnerHTML without explicit sanitizer
    const hasSanitizer = /DOMPurify|sanitizeHtml|sanitize\(/i.test(src);
    if (!hasSanitizer) {
      for (const m of src.matchAll(/dangerouslySetInnerHTML\s*=\s*\{\s*\{\s*__html\s*:/g)) {
        findings.push({
          rule: "raw-dangerous-html",
          severity: "error",
          file: filePath,
          line: lineAt(src, m.index),
          message: "dangerouslySetInnerHTML used without DOMPurify/sanitization. Sanitize or render structured AST.",
        });
      }
    }
  }

  // 4. Blinking cursor / caret animation without prefers-reduced-motion
  if (isStyle) {
    const caretMatch = /@keyframes\s+[\w-]*(?:caret|cursor|blink)[\w-]*/i.exec(src);
    if (caretMatch && !/prefers-reduced-motion\s*:\s*reduce/.test(src)) {
      findings.push({
        rule: "unguarded-caret-blink",
        severity: "warn",
        file: filePath,
        line: lineAt(src, caretMatch.index),
        message: "Blinking streaming caret/cursor animation lacks a @media (prefers-reduced-motion: reduce) steady fallback.",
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
    console.log(`agent-ui-patterns check: scanned ${report.filesScanned} file(s), found ${report.findings.length} issue(s).`);
    for (const f of report.findings) {
      console.log(`  [${f.severity.toUpperCase()}] ${f.file}:${f.line} (${f.rule}) ${f.message}`);
    }
  }
  if (strict && report.findings.length > 0) process.exit(1);
}
