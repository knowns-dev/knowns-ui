#!/usr/bin/env node
/**
 * check-accessibility.mjs
 * Zero-dependency CLI auditor for common accessibility failures.
 *
 * Usage:
 *   node check-accessibility.mjs [targetDirOrFile] [--strict] [--json] [--help]
 */
import fs from "node:fs";
import path from "node:path";

const EXTS = new Set([".tsx", ".jsx", ".astro", ".html", ".vue", ".svelte", ".css", ".scss"]);
const IGNORE_DIRS = new Set(["node_modules", ".git", "dist", ".next", ".astro", ".wrangler", "coverage"]);

function printHelp() {
  console.log(`check-accessibility.mjs - Audit common keyboard, focus and labelling failures

Usage:
  node check-accessibility.mjs [path] [options]

Options:
  --strict   Exit with status code 1 if any findings are reported
  --json     Output machine-readable JSON findings
  --help     Show this help message

Checks:
  img-without-alt                   Image tag has no alt attribute
  icon-button-without-label         Button with only an icon has no accessible name
  div-click-without-role            Click handler on a div or span without role and keyboard support
  positive-tabindex                 Positive tabindex value breaks focus order
  outline-none-without-focus-visible  Focus outline removed without a visible replacement
  autofocus-attribute               Focus moved on mount or page load
  empty-link                        Link has no accessible text`);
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

function hasLabel(attrs) {
  return /\baria-label(?:ledby)?\s*=|\btitle\s*=/.test(attrs);
}

export function analyzeSource(filePath, src) {
  const findings = [];
  const code = src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " ")).replace(/^\s*\/\/.*$/gm, "");

  // 1. Images without alt
  for (const m of code.matchAll(/<img\b([^>]*)>/g)) {
    const attrs = m[1];
    if (/\{\.\.\./.test(attrs)) continue;
    if (!/\balt\s*=/.test(attrs)) {
      findings.push({
        rule: "img-without-alt",
        severity: "error",
        file: filePath,
        line: lineAt(code, m.index),
        message: "Image is missing alt. Add a meaningful alt or alt=\"\" for a decorative image.",
      });
    }
  }

  // 2. Icon-only buttons without a name
  for (const m of code.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)) {
    const attrs = m[1];
    const inner = m[2];
    if (hasLabel(attrs)) continue;
    const hasIcon = /<(?:svg|Icon)\b/.test(inner);
    const text = inner.replace(/<[^>]*>/g, "").replace(/&[a-z]+;/gi, "").trim();
    if (hasIcon && !text) {
      findings.push({
        rule: "icon-button-without-label",
        severity: "error",
        file: filePath,
        line: lineAt(code, m.index),
        message: "Icon-only button has no accessible name. Add aria-label or a visually hidden label.",
      });
    }
  }

  // 3. Click handlers on non-interactive elements
  for (const m of code.matchAll(/<(div|span)\b([^>]*\bonClick\s*=[^>]*)>/g)) {
    const attrs = m[2];
    const hasRole = /\brole\s*=/.test(attrs);
    const hasKey = /\bonKey(?:Down|Up|Press)\s*=/.test(attrs);
    const hasTab = /\btabIndex\s*=/.test(attrs);
    if (!hasRole || !hasKey || !hasTab) {
      findings.push({
        rule: "div-click-without-role",
        severity: "error",
        file: filePath,
        line: lineAt(code, m.index),
        message: `Clickable <${m[1]}> needs role, tabIndex and Enter or Space handling, or use a native button.`,
      });
    }
  }

  // 4. Positive tabindex
  for (const m of code.matchAll(/\btab(?:I|i)ndex\s*=\s*(?:\{\s*)?["']?(\d+)["']?/g)) {
    if (Number(m[1]) > 0) {
      findings.push({
        rule: "positive-tabindex",
        severity: "error",
        file: filePath,
        line: lineAt(code, m.index),
        message: `tabindex ${m[1]} breaks natural focus order. Use 0 or -1 and reorder the DOM instead.`,
      });
    }
  }

  // 5. Outline removal without a focus-visible replacement
  const removesOutline = /\boutline\s*:\s*(?:none|0)\b|\boutline-none\b/.test(code);
  if (removesOutline && !/focus-visible/.test(code)) {
    const idx = code.search(/\boutline\s*:\s*(?:none|0)\b|\boutline-none\b/);
    findings.push({
      rule: "outline-none-without-focus-visible",
      severity: "error",
      file: filePath,
      line: lineAt(code, Math.max(0, idx)),
      message: "Focus outline is removed with no :focus-visible replacement.",
    });
  }

  // 6. Autofocus
  for (const m of code.matchAll(/\bautoFocus\b|\bautofocus\b/g)) {
    findings.push({
      rule: "autofocus-attribute",
      severity: "warn",
      file: filePath,
      line: lineAt(code, m.index),
      message: "Avoid autofocus on mount or page load; move focus only when the user opens a surface.",
    });
  }

  // 7. Empty links
  for (const m of code.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)) {
    const attrs = m[1];
    const inner = m[2];
    if (hasLabel(attrs)) continue;
    const hasImageAlt = /<img\b[^>]*\balt\s*=\s*["'][^"']+["']/.test(inner);
    const text = inner.replace(/<[^>]*>/g, "").replace(/&[a-z]+;/gi, "").trim();
    if (!text && !hasImageAlt) {
      findings.push({
        rule: "empty-link",
        severity: "error",
        file: filePath,
        line: lineAt(code, m.index),
        message: "Link has no accessible text. Add visible text, an image alt, or aria-label.",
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
    console.log(`accessibility check: scanned ${report.filesScanned} file(s), found ${report.findings.length} issue(s).`);
    for (const f of report.findings) {
      console.log(`  [${f.severity.toUpperCase()}] ${f.file}:${f.line} (${f.rule}) ${f.message}`);
    }
  }
  if (strict && report.findings.length > 0) process.exit(1);
}
