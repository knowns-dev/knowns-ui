#!/usr/bin/env node
/**
 * check-alignment.mjs
 * Zero-dependency CLI auditor for Knowns UI alignment rules.
 *
 * Usage:
 *   node check-alignment.mjs [targetDirOrFile] [--strict] [--json] [--help]
 */
import fs from "node:fs";
import path from "node:path";

const EXTS = new Set([".css", ".scss", ".tsx", ".jsx", ".astro", ".html", ".vue", ".svelte"]);
const IGNORE_DIRS = new Set(["node_modules", ".git", "dist", ".next", ".astro", ".wrangler", "coverage"]);

const SPACING_CLASS = /(?:^|[\s"'`])-?(?:p|px|py|pt|pr|pb|pl|m|mx|my|mt|mr|mb|ml|gap|gap-x|gap-y|space-x|space-y)-\[(\d+(?:\.\d+)?)px\]/g;
const SPACING_DECL = /\b(?:padding|margin|gap|row-gap|column-gap)(?:-[a-z]+)?\s*:\s*([^;}\n]+)/g;
const FRACTIONAL_PX = /-?\d+\.\d+px\b/g;
const CENTER_TRANSLATE = /translate\(\s*-50%/g;
const RADIUS_FLOOR = /border-radius\s*:\s*(?:0|1)(?:px)?\b|rounded-\[(?:0|1)px\]/g;

function printHelp() {
  console.log(`check-alignment.mjs - Audit spacing, pixel and radius alignment against Knowns UI alignment rules

Usage:
  node check-alignment.mjs [path] [options]

Options:
  --strict   Exit with status code 1 if any findings are reported
  --json     Output machine-readable JSON findings
  --help     Show this help message

Checks:
  off-scale-spacing   Spacing value is not on the 4px scale or the 2px optical trim
  fractional-pixel    A value lands on a fractional CSS pixel
  center-translate    translate(-50%, -50%) centring can land on a half pixel
  radius-under-floor  Nested radius below the 2px floor`);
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

function onScale(value) {
  const v = Math.abs(Number(value));
  if (!Number.isFinite(v)) return true;
  return v === 0 || v === 2 || v % 4 === 0;
}

export function analyzeSource(filePath, src) {
  const findings = [];
  const isStyle = /\.(?:css|scss)$/.test(filePath);
  const withoutComments = src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));

  for (const m of withoutComments.matchAll(SPACING_CLASS)) {
    const value = Number(m[1]);
    if (!onScale(value)) {
      findings.push({
        rule: "off-scale-spacing",
        severity: "warn",
        file: filePath,
        line: lineAt(withoutComments, m.index),
        message: `Spacing ${value}px is off the 4px scale (2px is allowed only as an optical trim).`,
      });
    }
  }

  if (isStyle) {
    for (const m of withoutComments.matchAll(SPACING_DECL)) {
      for (const px of m[1].matchAll(/(\d+(?:\.\d+)?)px/g)) {
        const value = Number(px[1]);
        if (!onScale(value)) {
          findings.push({
            rule: "off-scale-spacing",
            severity: "warn",
            file: filePath,
            line: lineAt(withoutComments, m.index),
            message: `Spacing ${value}px is off the 4px scale (2px is allowed only as an optical trim).`,
          });
        }
      }
    }
  }

  for (const m of withoutComments.matchAll(FRACTIONAL_PX)) {
    findings.push({
      rule: "fractional-pixel",
      severity: "warn",
      file: filePath,
      line: lineAt(withoutComments, m.index),
      message: `${m[0]} lands on a fractional CSS pixel and blurs 1px borders at 1x. Use a whole pixel.`,
    });
  }

  for (const m of withoutComments.matchAll(CENTER_TRANSLATE)) {
    findings.push({
      rule: "center-translate",
      severity: "warn",
      file: filePath,
      line: lineAt(withoutComments, m.index),
      message: "translate(-50%, -50%) centring can land on a half pixel on odd sizes. Use flex or grid centring.",
    });
  }
  if (
    /-translate-x-1\/2/.test(withoutComments) &&
    /-translate-y-1\/2/.test(withoutComments) &&
    !/translate\(\s*-50%/.test(withoutComments)
  ) {
    const idx = withoutComments.search(/-translate-x-1\/2/);
    findings.push({
      rule: "center-translate",
      severity: "warn",
      file: filePath,
      line: lineAt(withoutComments, Math.max(0, idx)),
      message: "Both-axis translate(-50%) centring can land on a half pixel on odd sizes. Use flex or grid centring.",
    });
  }

  for (const m of withoutComments.matchAll(RADIUS_FLOOR)) {
    findings.push({
      rule: "radius-under-floor",
      severity: "warn",
      file: filePath,
      line: lineAt(withoutComments, m.index),
      message: "Nested radius below 2px reads as a mistake. Hold the inner radius at 2px.",
    });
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
    console.log(`alignment check: scanned ${report.filesScanned} file(s), found ${report.findings.length} issue(s).`);
    for (const f of report.findings) {
      console.log(`  [${f.severity.toUpperCase()}] ${f.file}:${f.line} (${f.rule}) ${f.message}`);
    }
  }
  if (strict && report.findings.length > 0) process.exit(1);
}
