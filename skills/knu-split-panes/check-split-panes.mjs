#!/usr/bin/env node
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export function analyzeSource(file, source) {
  const issues = [];
  const lines = source.split(/\r?\n/);
  const isCss = /\.(?:css|scss|less)$/.test(file);

  lines.forEach((line, index) => {
    if (/^\s*(?:\/\/|\/\*|\*)/.test(line)) return;
    // A drag handle element should expose role="separator".
    if (/<(?:div|span|button)\b[^>]*(?:handle|divider|splitter|resizer)[^>]*>/i.test(line) && !/role\s*=\s*["']separator["']/.test(line)) {
      issues.push({
        file,
        line: index + 1,
        rule: "separator-without-role",
        message: "Give the divider role=\"separator\" and tabindex=\"0\" so it is reachable by assistive tech.",
      });
    }
    // Per-move state or layout writes inside pointer move handlers.
    if (/(?:onPointerMove|onMouseMove|pointermove|mousemove)/i.test(line) && !/requestAnimationFrame|raf\s*\(|schedule/i.test(line)) {
      const window = lines.slice(index, index + 5).join("\n");
      if (/(?:setState|set[A-Z]\w*\s*\(|style\.(?:width|height|flexBasis)|clientX.*clientX)/.test(window) && /(?:pointer|mouse)move/i.test(window)) {
        issues.push({
          file,
          line: index + 1,
          rule: "drag-state-per-move",
          message: "Store the pointer position and apply sizes once per requestAnimationFrame; do not set state or layout per move event.",
        });
      }
    }
    // Transitioning a size that is dragged trails the pointer.
    if (/(?:transition\s*:|transition-property\s*:)/i.test(line) && /\b(?:width|height|flex|flex-basis|grid-template-columns|grid-template-rows)\b/i.test(line)) {
      issues.push({
        file,
        line: index + 1,
        rule: "transition-on-size",
        message: "Remove transitions from dragged panel sizes; animate collapse and reset in the runtime instead.",
      });
    }
    if (/transition-all/.test(line)) {
      issues.push({
        file,
        line: index + 1,
        rule: "transition-on-size",
        message: "Never use transition-all on a resizable panel; it animates the dragged size.",
      });
    }
  });

  // A thin divider needs a wider invisible hit target.
  if (isCss) {
    const hasHitArea = /(?:handle|divider|splitter)[^{]*::(?:before|after)[\s\S]{0,160}(?:inset|width|height)/i.test(source);
    if (!hasHitArea) {
      lines.forEach((line, index) => {
        if (/(?:handle|divider|splitter)[^{]*\{[^}]*\bwidth\s*:\s*[1-4]px/i.test(line) || (/(?:handle|divider|splitter)[^{]*\{/.test(line) && /\bwidth\s*:\s*[1-4]px/i.test(line))) {
          issues.push({
            file,
            line: index + 1,
            rule: "thin-hit-target",
            message: "Keep the visible line thin but add a ::before hit area of at least 12px (24px on touch).",
          });
        }
      });
    }
  }

  // A pointer drag without pointer capture drops when the pointer leaves the handle.
  if (!isCss && /(?:onPointerDown|pointerdown)/.test(source) && /(?:onPointerMove|pointermove)/.test(source) && !/setPointerCapture/.test(source)) {
    const line = lines.findIndex((l) => /(?:onPointerDown|pointerdown)/.test(l));
    issues.push({
      file,
      line: line + 1,
      rule: "missing-pointer-capture",
      message: "Call setPointerCapture on pointerdown so the drag survives fast pointer movement and leaving the handle.",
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
    console.log("Usage: node check-split-panes.mjs [file-or-directory] [--strict]");
    console.log("Review split pane dividers for separator roles, per-frame drag updates, size transitions, and hit targets.");
    console.log("With --strict, exit 1 if any issues are found.");
    process.exit(0);
  }
  const issues = scan(resolve(args.find((arg) => !arg.startsWith("--")) ?? "."));
  for (const { file, line, rule, message } of issues) console.log(file + ":" + line + " [" + rule + "] " + message);
  console.log(issues.length + " potential pane issue(s)");
  if (args.includes("--strict") && issues.length) process.exitCode = 1;
}
