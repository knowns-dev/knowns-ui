#!/usr/bin/env node
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

function durationMs(token) {
  if (token.endsWith("ms")) return parseFloat(token);
  if (token.endsWith("s")) return parseFloat(token) * 1000;
  return 0;
}

export function analyzeSource(file, source) {
  const issues = [];
  const lines = source.split(/\r?\n/);
  const isCss = /\.(?:css|scss|less)$/.test(file);

  lines.forEach((line, index) => {
    if (/^\s*(?:\/\/|\/\*|\*)/.test(line)) return;
    // Static shared names on mapped items create duplicates.
    if (/viewTransitionName\s*[:=]\s*["'][^"']+["']/.test(line) && /\.map\s*\(|v-for|\{#each|items|rows|people/.test(source)) {
      issues.push({
        file,
        line: index + 1,
        rule: "duplicate-transition-name",
        message: "Name only the one opened item just before the transition; a static name on every row aborts the transition.",
      });
    }
    // Transitions longer than 300 ms feel like a slideshow.
    if (/::view-transition/.test(line)) {
      const rule = lines.slice(index, index + 8).join("\n");
      const tokens = [...rule.matchAll(/animation(?:-duration)?\s*:[^;]*?(\d+(?:\.\d+)?(?:ms|s))/g)].map((m) => durationMs(m[1]));
      if (tokens.some((ms) => ms > 300)) {
        issues.push({
          file,
          line: index + 1,
          rule: "slow-transition",
          message: "Keep route transitions between 200 and 300 ms; navigation is the most repeated motion in an app.",
        });
      }
    }
  });

  if (isCss) {
    let selector = "";
    lines.forEach((line, index) => {
      if (line.includes("{")) selector = line.slice(0, line.indexOf("{"));
      if (/view-transition-name\s*:/.test(line) && /(?:^|[\s,>])(?:li|\.row|\.item|\.card|\.list)\b/i.test(selector)) {
        issues.push({
          file,
          line: index + 1,
          rule: "duplicate-transition-name",
          message: "Do not give a list item a static view-transition-name; every row would share the same name.",
        });
      }
    });
  }

  const usesTransition = /startViewTransition|@view-transition|::view-transition/.test(source);
  if (usesTransition && !/prefers-reduced-motion/.test(source)) {
    const line = lines.findIndex((l) => /startViewTransition|@view-transition|::view-transition/.test(l));
    issues.push({
      file,
      line: line + 1,
      rule: "missing-reduced-motion",
      message: "Add a prefers-reduced-motion fallback that crossfades in place in about 150 ms.",
    });
  }

  if (/startViewTransition/.test(source)) {
    lines.forEach((line, index) => {
      if (!/startViewTransition/.test(line)) return;
      const window = lines.slice(index, index + 8).join("\n");
      if (/await\s+(?:fetch|api\.|axios|loadPage|getPage|request)\s*\(/.test(window)) {
        issues.push({
          file,
          line: index + 1,
          rule: "network-inside-transition",
          message: "Load data before starting the transition. Awaiting the network inside the update callback freezes the page.",
        });
      }
    });
  }
  return issues;
}

function scan(file) {
  if (!statSync(file).isDirectory()) return analyzeSource(file, readFileSync(file, "utf8"));
  return readdirSync(file, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isSymbolicLink() || /^(?:\.|node_modules$|dist$|build$|coverage$)/.test(entry.name)) return [];
    if (!entry.isDirectory() && !/\.(?:[cm]?[jt]sx?|astro|vue|svelte|css|scss|less|html)$/.test(entry.name)) return [];
    const path = join(file, entry.name);
    return pathToFileURL(path).href === import.meta.url ? [] : scan(path);
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    console.log("Usage: node check-route-motion.mjs [file-or-directory] [--strict]");
    console.log("Review route transitions for duplicate names, slow durations, missing reduced-motion fallbacks, and network calls inside updates.");
    console.log("With --strict, exit 1 if any issues are found.");
    process.exit(0);
  }
  const issues = scan(resolve(args.find((arg) => !arg.startsWith("--")) ?? "."));
  for (const { file, line, rule, message } of issues) console.log(file + ":" + line + " [" + rule + "] " + message);
  console.log(issues.length + " potential route motion issue(s)");
  if (args.includes("--strict") && issues.length) process.exitCode = 1;
}
