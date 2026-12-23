#!/usr/bin/env node
/**
 * check-surface-theming.mjs
 * Zero-dependency CLI auditor for semantic OKLCH surface & theming hygiene.
 *
 * Usage:
 *   node check-surface-theming.mjs [targetDirOrFile] [--strict] [--json] [--help]
 */
import fs from "node:fs";
import path from "node:path";

const EXTS = new Set([".css", ".scss", ".tsx", ".jsx", ".astro", ".vue", ".svelte"]);
const IGNORE_DIRS = new Set(["node_modules", ".git", "dist", ".next", ".astro", ".wrangler", "coverage"]);

function printHelp() {
  console.log(`check-surface-theming.mjs - Audit UI components and stylesheets against Knowns UI surface-theming rules

Usage:
  node check-surface-theming.mjs [path] [options]

Options:
  --strict   Exit with status code 1 if any findings are reported
  --json     Output machine-readable JSON findings
  --help     Show this help message

Checks:
  hardcoded-hex-color      Hardcoded hex utility (bg-[#...], text-[#...], border-[#...]) in component markup
  pure-black-surface       Stark #000000 / #000 background instead of calibrated dark surface token
  unpaired-light-utility   Light-only gray/slate/zinc utility (e.g. bg-gray-100) without a dark: counterpart
  missing-color-scheme     .dark stylesheet block missing color-scheme: dark`);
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
  const isMarkup = ext === ".tsx" || ext === ".jsx" || ext === ".astro" || ext === ".vue" || ext === ".svelte";

  // 1. Hardcoded hex utility classes in component markup
  if (isMarkup) {
    const hexUtilRe = /\b(?:bg|text|border|ring)-\[#[0-9a-fA-F]{3,8}\]/g;
    for (const m of src.matchAll(hexUtilRe)) {
      findings.push({
        rule: "hardcoded-hex-color",
        severity: "warn",
        file: filePath,
        line: lineAt(src, m.index),
        message: `Hardcoded color utility "${m[0]}" bypasses semantic light/dark tokens. Use bg-card, text-foreground, or border-border.`,
      });
    }

    // 3. Unpaired light-only neutral utilities (bg-white, bg-gray-50, text-slate-700, etc.)
    const classAttrRe = /class(?:Name)?\s*=\s*["']([^"']+)["']/g;
    for (const m of src.matchAll(classAttrRe)) {
      const cls = m[1];
      const lightMatch = /\b(?:bg-(?:white|(?:slate|gray|zinc|neutral|stone)-(?:50|100|200))|text-(?:black|(?:slate|gray|zinc|neutral|stone)-(?:700|800|900)))\b/.exec(cls);
      if (lightMatch && !/\bdark:/.test(cls)) {
        findings.push({
          rule: "unpaired-light-utility",
          severity: "warn",
          file: filePath,
          line: lineAt(src, m.index),
          message: `Light-only utility "${lightMatch[0]}" has no dark: counterpart. Prefer semantic tokens (bg-background, text-foreground).`,
        });
      }
    }
  }

  // 2. Pure black #000 / #000000 backgrounds in CSS
  if (isStyle) {
    const pureBlackRe = /background(?:-color)?\s*:\s*#000(?:000)?(?:\s*;|\s*\})/gi;
    for (const m of src.matchAll(pureBlackRe)) {
      findings.push({
        rule: "pure-black-surface",
        severity: "warn",
        file: filePath,
        line: lineAt(src, m.index),
        message: "Pure #000000 background creates harsh halation. Use a calibrated dark OKLCH surface token (e.g. oklch(0.145 0 0)).",
      });
    }

    // 4. .dark block missing color-scheme: dark
    const darkBlock = /\.dark\s*\{/.exec(src);
    if (darkBlock && !/color-scheme\s*:\s*dark/i.test(src)) {
      findings.push({
        rule: "missing-color-scheme",
        severity: "error",
        file: filePath,
        line: lineAt(src, darkBlock.index),
        message: ".dark theme block is missing color-scheme: dark, causing light native scrollbars and form controls.",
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
    console.log(`surface-theming check: scanned ${report.filesScanned} file(s), found ${report.findings.length} issue(s).`);
    for (const f of report.findings) {
      console.log(`  [${f.severity.toUpperCase()}] ${f.file}:${f.line} (${f.rule}) ${f.message}`);
    }
  }
  if (strict && report.findings.length > 0) process.exit(1);
}
