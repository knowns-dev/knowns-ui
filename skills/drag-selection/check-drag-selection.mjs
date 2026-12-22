#!/usr/bin/env node
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export function analyzeSource(file, source) {
  const issues = [];
  const lines = source.split(/\r?\n/);
  const isMarquee =
    /marquee|lasso|selection.?box|drag.?select|rubber.?band|dragToSelect|selectionRect/i.test(source) ||
    (/pointermove|mousemove/i.test(source) && /selection/i.test(source));

  lines.forEach((line, index) => {
    if (/^\s*(?:\/\/|\/\*|\*)/.test(line)) return;
    if (/querySelectorAll/.test(line) && /getBoundingClientRect/.test(lines.slice(index, index + 3).join("\n"))) {
      issues.push({
        file,
        line: index + 1,
        rule: "layout-read-per-move",
        message: "Measure item rects once at drag start and hit-test from the index; never read layout for every item on each move.",
      });
    }
    if (/(?:items|children|tiles)\.(?:forEach|map)\s*\([^)]*=>[^;]*getBoundingClientRect/.test(line)) {
      issues.push({
        file,
        line: index + 1,
        rule: "layout-read-per-move",
        message: "Measure item rects once at drag start and hit-test from the index; never read layout for every item on each move.",
      });
    }
  });

  if (isMarquee) {
    const pointerLine = lines.findIndex((line) => /(?:onPointerMove|onMouseMove|pointermove|mousemove)/i.test(line));
    if (!/(?:scrollTop|scrollLeft|scrollBy|autoscroll|autoScroll)/.test(source)) {
      issues.push({
        file,
        line: pointerLine >= 0 ? pointerLine + 1 : 1,
        rule: "no-autoscroll",
        message: "Add edge autoscroll from a frame loop so the view keeps scrolling while the pointer holds still near an edge.",
      });
    }
    if (!/(?:threshold|THRESHOLD|Math\.hypot|startX.*startY|distance)/.test(source)) {
      issues.push({
        file,
        line: pointerLine >= 0 ? pointerLine + 1 : 1,
        rule: "no-threshold",
        message: "Start the marquee only after the pointer moves 4 px so a plain click never draws a box.",
      });
    }
    if (!/(?:shiftKey|metaKey|ctrlKey)/.test(source)) {
      issues.push({
        file,
        line: pointerLine >= 0 ? pointerLine + 1 : 1,
        rule: "no-modifiers",
        message: "Support Shift to add, Cmd/Ctrl to toggle, and Alt to switch between intersect and contain.",
      });
    }
    if (/(?:onPointerDown|pointerdown)/.test(source) && !/(?:preventDefault|user-select\s*:\s*none|userSelect)/.test(source)) {
      const line = lines.findIndex((l) => /(?:onPointerDown|pointerdown)/.test(l));
      issues.push({
        file,
        line: line + 1,
        rule: "text-selection",
        message: "Prevent text selection and native drag during a marquee (preventDefault on pointerdown and user-select: none).",
      });
    }
  }
  return issues;
}

function scan(file) {
  if (!statSync(file).isDirectory()) return analyzeSource(file, readFileSync(file, "utf8"));
  return readdirSync(file, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isSymbolicLink() || /^(?:\.|node_modules$|dist$|build$|coverage$)/.test(entry.name)) return [];
    if (!entry.isDirectory() && !/\.(?:[cm]?[jt]sx?|astro|vue|svelte|html)$/.test(entry.name)) return [];
    const path = join(file, entry.name);
    return pathToFileURL(path).href === import.meta.url ? [] : scan(path);
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    console.log("Usage: node check-drag-selection.mjs [file-or-directory] [--strict]");
    console.log("Review marquee selection code for missing autoscroll, per-move layout reads, missing thresholds, and missing modifiers.");
    console.log("With --strict, exit 1 if any issues are found.");
    process.exit(0);
  }
  const issues = scan(resolve(args.find((arg) => !arg.startsWith("--")) ?? "."));
  for (const { file, line, rule, message } of issues) console.log(file + ":" + line + " [" + rule + "] " + message);
  console.log(issues.length + " potential selection issue(s)");
  if (args.includes("--strict") && issues.length) process.exitCode = 1;
}
