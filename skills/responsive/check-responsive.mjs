#!/usr/bin/env node
/**
 * check-responsive.mjs (knu-responsive)
 * Zero-dependency CLI auditor for adaptive workspace & mobile layout pitfalls.
 *
 * Usage:
 *   node check-responsive.mjs [targetDirOrFile] [--strict] [--json] [--help]
 */
import fs from "node:fs";
import path from "node:path";

const EXTS = new Set([".css", ".scss", ".tsx", ".jsx", ".astro", ".html", ".vue", ".svelte"]);
const IGNORE_DIRS = new Set(["node_modules", ".git", "dist", ".next", ".astro", ".wrangler", "coverage"]);

function printHelp() {
  console.log(`check-responsive.mjs - Audit layouts against Knowns UI knu-responsive rules

Usage:
  node check-responsive.mjs [path] [options]

Options:
  --strict   Exit with status code 1 if any findings are reported
  --json     Output machine-readable JSON findings
  --help     Show this help message

Checks:
  sticky-overflow-hidden   overflow-x-hidden used alongside sticky (breaks position: sticky; use overflow-x-clip)
  uncapped-fixed-width     Hardcoded w-[>=360px] without max-w-full causes mobile horizontal overflow
  vh-without-dvh           100vh used without 100dvh or 100svh companion
  ios-input-zoom           input/textarea/select font-size below 16px triggers iOS focus zoom
  unguarded-hover-reveal   :hover reveal in CSS not wrapped in @media (hover: hover)`);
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
  // Strip CSS block comments while preserving line numbers so comments never trigger false positives
  const scanSrc = isStyle ? src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " ")) : src;

  // 1. overflow-x-hidden alongside sticky breaks position: sticky
  const hasSticky = /\bsticky\b|position\s*:\s*sticky/.test(scanSrc);
  if (hasSticky) {
    const oxHidden = /\boverflow-x-hidden\b|overflow-x\s*:\s*hidden/.exec(scanSrc);
    if (oxHidden) {
      findings.push({
        rule: "sticky-overflow-hidden",
        severity: "error",
        file: filePath,
        line: lineAt(scanSrc, oxHidden.index),
        message: "overflow-x-hidden disables position: sticky on descendants. Use overflow-x-clip (overflow-x: clip).",
      });
    }
  }

  // 2. Hardcoded fixed width >= 360px without max-w-full in JSX/HTML class strings
  const classRe = /class(?:Name)?\s*=\s*["']([^"']+)["']/g;
  for (const m of scanSrc.matchAll(classRe)) {
    const cls = m[1];
    const wMatch = /\bw-\[(\d+)px\]/.exec(cls);
    if (wMatch && Number(wMatch[1]) >= 360 && !/\bmax-w-full\b/.test(cls)) {
      findings.push({
        rule: "uncapped-fixed-width",
        severity: "warn",
        file: filePath,
        line: lineAt(scanSrc, m.index),
        message: `Fixed width ${wMatch[0]} without max-w-full overflows narrow mobile viewports.`,
      });
    }
  }

  // 3. 100vh without dvh/svh
  if (/\b100vh\b/.test(scanSrc) && !/\b100(?:d|s|l)vh\b/.test(scanSrc)) {
    const m = /\b100vh\b/.exec(scanSrc);
    findings.push({
      rule: "vh-without-dvh",
      severity: "warn",
      file: filePath,
      line: lineAt(scanSrc, m.index),
      message: "Found 100vh without 100dvh or 100svh. Mobile toolbars and keyboards will clip pinned UI.",
    });
  }

  // 4. Touch input font-size < 16px
  const jsxInputRe = /<(?:input|textarea|select)\b[^>]*class(?:Name)?\s*=\s*["'][^"']*\btext-(?:xs|\[(?:1[0-5]|[1-9])px\])\b/gi;
  for (const m of scanSrc.matchAll(jsxInputRe)) {
    findings.push({
      rule: "ios-input-zoom",
      severity: "warn",
      file: filePath,
      line: lineAt(scanSrc, m.index),
      message: "Input uses font size below 16px on mobile (use text-base / text-[16px] sm:text-sm to avoid iOS zoom).",
    });
  }

  // 5. CSS hover-only reveal without @media (hover: hover)
  if (isStyle && !/@media[^{]*hover\s*:\s*hover/.test(scanSrc)) {
    const hoverRevealRe = /:hover[^{]*\{[^}]*\b(?:opacity\s*:\s*1|visibility\s*:\s*visible)/g;
    for (const m of scanSrc.matchAll(hoverRevealRe)) {
      findings.push({
        rule: "unguarded-hover-reveal",
        severity: "warn",
        file: filePath,
        line: lineAt(scanSrc, m.index),
        message: "Hover-only reveal is missing @media (hover: hover) and (pointer: fine) guard.",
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
    console.log(`knu-responsive check: scanned ${report.filesScanned} file(s), found ${report.findings.length} issue(s).`);
    for (const f of report.findings) {
      console.log(`  [${f.severity.toUpperCase()}] ${f.file}:${f.line} (${f.rule}) ${f.message}`);
    }
  }
  if (strict && report.findings.length > 0) process.exit(1);
}
