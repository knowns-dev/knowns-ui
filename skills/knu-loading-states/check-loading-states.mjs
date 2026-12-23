#!/usr/bin/env node
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const rules = [
  {
    rule: "unsized-image",
    test: (line) => /<img\b/i.test(line) && !/\b(?:width|height)\s*=/i.test(line) && !/aspect-|className=[^>]*\b(?:size-|aspect-)/i.test(line) && !/\bfill\b/i.test(line),
    message: "Reserve the image box with width and height, aspect-ratio, or fill.",
  },
  {
    rule: "instant-spinner",
    test: (line) => /\b(?:isLoading|loading|pending|isFetching)\s*(?:&&|\?)\s*<?/.test(line) && /<[A-Z]?\w*(?:Spinner|Loader)\b/.test(line),
    message: "Gate spinners behind a delayed flag (300 ms delay, 500 ms minimum) instead of the raw loading flag.",
  },
  {
    rule: "blank-fallback",
    test: (line) => /fallback\s*=\s*\{\s*(?:null|<[A-Z]?\w*(?:Spinner|Loader)\b)/.test(line),
    message: "Use a layout-matched skeleton fallback instead of null or a centered spinner.",
  },
  {
    rule: "full-screen-loader",
    test: (line) => /fixed\s+inset-0/.test(line) && /(?:animate-spin|spinner|loader|loading)/i.test(line),
    message: "Show loading in the region that is loading, never as a full-screen overlay.",
  },
  {
    rule: "missing-font-display",
    test: (line) => /fonts\.googleapis\.com/.test(line) && !/display=(?:swap|optional|fallback)/.test(line),
    message: "Add display=swap to the font stylesheet so text is visible while fonts load.",
  },
];

function scanFontFaces(source) {
  const issues = [];
  const pattern = /@font-face\s*\{([\s\S]*?)\}/g;
  let match;
  while ((match = pattern.exec(source))) {
    const before = source.slice(0, match.index);
    const line = before.split(/\r?\n/).length;
    if (!/font-display\s*:/.test(match[1])) {
      issues.push({
        rule: "missing-font-display",
        line,
        message: "Add font-display: swap to every @font-face rule.",
      });
    }
  }
  return issues;
}

export function analyzeSource(file, source) {
  const issues = [];
  source.split(/\r?\n/).forEach((line, index) => {
    if (/^\s*(?:\/\/|\/\*|\*)/.test(line)) return;
    for (const { rule, test, message } of rules) {
      if (test(line)) issues.push({ file, line: index + 1, rule, message });
    }
  });
  for (const issue of scanFontFaces(source)) issues.push({ file, ...issue });
  return issues;
}

function scan(file) {
  if (!statSync(file).isDirectory()) return analyzeSource(file, readFileSync(file, "utf8"));
  return readdirSync(file, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isSymbolicLink() || /^(?:\.|node_modules$|dist$|build$|coverage$)/.test(entry.name)) return [];
    if (!entry.isDirectory() && !/\.(?:[cm]?[jt]sx?|astro|vue|svelte|css|scss|html)$/.test(entry.name)) return [];
    const path = join(file, entry.name);
    return pathToFileURL(path).href === import.meta.url ? [] : scan(path);
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    console.log("Usage: node check-loading-states.mjs [file-or-directory] [--strict]");
    console.log("Review loading states for unsized media, flashing spinners, blank fallbacks, and font swaps.");
    console.log("With --strict, exit 1 if any issues are found.");
    process.exit(0);
  }
  const issues = scan(resolve(args.find((arg) => !arg.startsWith("--")) ?? "."));
  for (const { file, line, rule, message } of issues) console.log(file + ":" + line + " [" + rule + "] " + message);
  console.log(issues.length + " potential loading issue(s)");
  if (args.includes("--strict") && issues.length) process.exitCode = 1;
}
