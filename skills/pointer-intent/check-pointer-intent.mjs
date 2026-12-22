#!/usr/bin/env node
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export function analyzeSource(file, source) {
  const issues = [];
  const lines = source.split(/\r?\n/);
  lines.forEach((line, index) => {
    if (/^\s*(?:\/\/|\/\*|\*)/.test(line)) return;
    if (/<(?:button|a)\b[^>]*\btitle\s*=/i.test(line)) {
      issues.push({
        file,
        line: index + 1,
        rule: "title-tooltip",
        message: "Do not use the native title attribute as a tooltip. Use aria-label plus a grouped data-tooltip.",
      });
    }
    if (/(?:onMouseEnter|onPointerEnter)/.test(line) && /(?:setOpen|setSubmenu|openSubmenu|setActive|showSubmenu|show\()/.test(line)) {
      issues.push({
        file,
        line: index + 1,
        rule: "submenu-on-enter",
        message: "Open submenus on pointer intent (slowing down) with a safe triangle, not immediately on enter.",
      });
    }
    if (/onMouseLeave/.test(line) && /(?:setOpen\s*\(\s*false\s*\)|close\s*\(\s*\)|hide\s*\(\s*\))/.test(line) && !/setTimeout|grace|delay/.test(line)) {
      issues.push({
        file,
        line: index + 1,
        rule: "close-without-grace",
        message: "Give the menu a short close grace period so the pointer can cross the gap into the panel.",
      });
    }
    if (/(?:onMouseEnter|onPointerEnter)/.test(line) && /(?:setTooltip|showTooltip|setTip\s*\(|setHover\s*\()/.test(line) && !/setTimeout|delay|group|skip/i.test(line)) {
      issues.push({
        file,
        line: index + 1,
        rule: "tooltip-without-delay",
        message: "Wait about 500 ms for the first tooltip, then skip the delay for neighbors in the same group.",
      });
    }
    if (/opacity-0/.test(line) && /group-hover:opacity-100/.test(line) && !/focus-within|group-focus-within/.test(line)) {
      issues.push({
        file,
        line: index + 1,
        rule: "hover-only-reveal",
        message: "Give hover-revealed actions a focus-within twin and show them by default under (hover: none).",
      });
    }
  });
  return issues;
}

function scan(file) {
  if (!statSync(file).isDirectory()) return analyzeSource(file, readFileSync(file, "utf8"));
  return readdirSync(file, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isSymbolicLink() || /^(?:\.|node_modules$|dist$|build$|coverage$)/.test(entry.name)) return [];
    if (!entry.isDirectory() && !/\.(?:[cm]?[jt]sx?|astro|vue|svelte|css|html)$/.test(entry.name)) return [];
    const path = join(file, entry.name);
    return pathToFileURL(path).href === import.meta.url ? [] : scan(path);
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    console.log("Usage: node check-pointer-intent.mjs [file-or-directory] [--strict]");
    console.log("Review menus, tooltips, and hover cards for instant submenus, missing grace periods, title tooltips, and hover-only actions.");
    console.log("With --strict, exit 1 if any issues are found.");
    process.exit(0);
  }
  const issues = scan(resolve(args.find((arg) => !arg.startsWith("--")) ?? "."));
  for (const { file, line, rule, message } of issues) console.log(file + ":" + line + " [" + rule + "] " + message);
  console.log(issues.length + " potential pointer issue(s)");
  if (args.includes("--strict") && issues.length) process.exitCode = 1;
}
