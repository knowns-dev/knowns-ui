#!/usr/bin/env node
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export function analyzeSource(file, source) {
  const issues = [];
  const lines = source.split(/\r?\n/);

  lines.forEach((line, index) => {
    if (/^\s*(?:\/\/|\/\*|\*)/.test(line)) return;
    if (/(?:toolbar|Toolbar)/.test(line) && /\b(?:clientX|clientY|pageX|pageY)\b/.test(line)) {
      issues.push({
        file,
        line: index + 1,
        rule: "toolbar-mouse-anchored",
        message: "Anchor the toolbar to the selection range rectangle, not to the mouse position.",
      });
    }
    if (/selectionchange/.test(line)) {
      const window = lines.slice(index, index + 4).join("\n");
      if (/(?:setState|set[A-Z]\w*\s*\(|showToolbar\s*\(|setToolbar\s*\()/.test(window)) {
        issues.push({
          file,
          line: index + 1,
          rule: "toolbar-on-selectionchange",
          message: "Show the toolbar on pointerup or after a keyboard idle delay; glide it on selectionchange only when already open.",
        });
      }
    }
    if (/clipboardData[\s\S]{0,80}text\/html|insertHTML/i.test(line) && !/sanitize|DOMPurify|sanitizeHtml/i.test(source)) {
      issues.push({
        file,
        line: index + 1,
        rule: "unsanitized-paste",
        message: "Sanitize pasted HTML and keep only the marks and blocks the editor supports.",
      });
    }
    if (/<[^>]*contentEditable[^>]*\bplaceholder\s*=/i.test(line) || /<[^>]*\bplaceholder\s*=[^>]*contentEditable/i.test(line)) {
      issues.push({
        file,
        line: index + 1,
        rule: "placeholder-attribute",
        message: "The placeholder attribute does nothing on contenteditable. Draw it from data-placeholder with aria-placeholder for screen readers.",
      });
    }
  });

  const looksLikeMenu = /(?:slash|mention).{0,40}(?:menu|list)|(?:menu).{0,40}(?:slash|mention)/i.test(source);
  const hasOptions = /<(?:li|div|button)\b[^>]*(?:onClick|role\s*=\s*["']option["'])/i.test(source);
  const hasListbox = /role\s*=\s*["']listbox["']/.test(source) && /role\s*=\s*["']option["']/.test(source);
  if (looksLikeMenu && hasOptions && !hasListbox) {
    const line = lines.findIndex((l) => /<(?:li|div|button)\b[^>]*(?:onClick|role)/i.test(l));
    issues.push({
      file,
      line: line + 1,
      rule: "menu-missing-listbox",
      message: "Render slash and mention menus as role=\"listbox\" with role=\"option\" rows and aria-activedescendant on the editor.",
    });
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
    console.log("Usage: node check-editor-interactions.mjs [file-or-directory] [--strict]");
    console.log("Review editor interactions for mouse-anchored toolbars, selectionchange mounts, unsafe paste, and placeholder attributes.");
    console.log("With --strict, exit 1 if any issues are found.");
    process.exit(0);
  }
  const issues = scan(resolve(args.find((arg) => !arg.startsWith("--")) ?? "."));
  for (const { file, line, rule, message } of issues) console.log(file + ":" + line + " [" + rule + "] " + message);
  console.log(issues.length + " potential editor issue(s)");
  if (args.includes("--strict") && issues.length) process.exitCode = 1;
}
