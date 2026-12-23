#!/usr/bin/env node
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const rules = [
  [/\.toLocale(?:Date|Time)?String\(\s*\)/, "Pass the same locale on the server and client."],
  [/["'‘]\s*[$€£¥₫]\s*["'’]\s*\+|\+\s*["']\s*[$€£¥₫]\s*["']/, "Format money with the record's currency code."],
  [/\.toFixed\(\d+\)\s*\+\s*["']%["']/, "Format the source ratio with Intl percent."],
  [/\b(?:amount|revenue|count|price|total|balance)\s*\|\|\s*["'][^"']+["']/, "Use ?? so a zero value survives."],
  [/\/\s*(?:1024|1048576)\b.*["']\s*(?:KB|MB|GB)["']/, "Use decimal units or label binary units explicitly."],
];

export function analyzeSource(file, source) {
  const issues = [];
  source.split(/\r?\n/).forEach((line, index) => {
    if (/^\s*(?:\/\/|\*)/.test(line)) return;
    for (const [pattern, message] of rules) {
      if (pattern.test(line)) issues.push({ file, line: index + 1, message });
    }
  });
  return issues;
}

function scan(file) {
  if (!statSync(file).isDirectory()) return analyzeSource(file, readFileSync(file, "utf8"));
  return readdirSync(file, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isSymbolicLink() || /^(?:\.|node_modules$|dist$|build$|coverage$)/.test(entry.name)) return [];
    if (!entry.isDirectory() && !/\.(?:[cm]?[jt]sx?|astro|vue|svelte)$/.test(entry.name)) return [];
    const path = join(file, entry.name);
    return pathToFileURL(path).href === import.meta.url ? [] : scan(path);
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    console.log("Usage: node check-data-presentation.mjs [file-or-directory] [--strict]");
    console.log("Review formatting patterns. With --strict, exit 1 if any issues are found.");
    process.exit(0);
  }
  const issues = scan(resolve(args.find((arg) => !arg.startsWith("--")) ?? "."));
  for (const { file, line, message } of issues) console.log(file + ":" + line + " " + message);
  console.log(issues.length + " potential display issues");
  if (args.includes("--strict") && issues.length) process.exitCode = 1;
}
