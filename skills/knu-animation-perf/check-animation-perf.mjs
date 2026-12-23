#!/usr/bin/env node
/**
 * check-animation-perf.mjs
 * Zero-dependency CLI auditor for animation frame-budget rules.
 *
 * Usage:
 *   node check-animation-perf.mjs [targetDirOrFile] [--strict] [--json] [--help]
 */
import fs from "node:fs";
import path from "node:path";

const EXTS = new Set([".css", ".scss", ".tsx", ".jsx", ".astro", ".html", ".vue", ".svelte"]);
const IGNORE_DIRS = new Set(["node_modules", ".git", "dist", ".next", ".astro", ".wrangler", "coverage"]);

const LAYOUT_PROPS = "width|height|top|right|bottom|left|margin(?:-[a-z]+)?|padding(?:-[a-z]+)?|border-width|font-size|line-height|flex-grow|flex-basis";

function printHelp() {
  console.log(`check-animation-perf.mjs - Audit animations against Knowns UI frame-budget rules

Usage:
  node check-animation-perf.mjs [path] [options]

Options:
  --strict   Exit with status code 1 if any findings are reported
  --json     Output machine-readable JSON findings
  --help     Show this help message

Checks:
  layout-property-animation   Transition or keyframe animates a layout property
  transition-all              transition: all or Tailwind transition-all
  large-blur-animation        Animated blur radius exceeds 12px
  animated-backdrop-filter    Backdrop filter is animated instead of opacity
  permanent-will-change       will-change is set on a resting selector or static style
  animated-box-shadow         box-shadow is animated instead of a pre-rendered layer
  raf-set-state               React state setter is called inside a requestAnimationFrame loop`);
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

function selectorAt(src, index) {
  const start = src.lastIndexOf("}", index);
  const slice = src.slice(start + 1, index);
  const brace = slice.lastIndexOf("{");
  return (brace >= 0 ? slice.slice(0, brace) : slice).trim().replace(/\s+/g, " ");
}

export function analyzeSource(filePath, src) {
  const findings = [];
  const isStyle = /\.(?:css|scss)$/.test(filePath);
  const code = src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " ")).replace(/^\s*\/\/.*$/gm, "");

  // 1. transition-all
  for (const m of code.matchAll(/\btransition\s*:\s*all\b|\btransition-all\b/g)) {
    findings.push({
      rule: "transition-all",
      severity: "error",
      file: filePath,
      line: lineAt(code, m.index),
      message: "Avoid transition: all. Name compositor properties (transform, opacity).",
    });
  }

  // 2. Layout properties in transitions
  for (const m of code.matchAll(new RegExp(`\\btransition(?:-property)?\\s*:[^;}\\n]*\\b(?:${LAYOUT_PROPS})\\b`, "g"))) {
    findings.push({
      rule: "layout-property-animation",
      severity: "error",
      file: filePath,
      line: lineAt(code, m.index),
      message: "Animating a layout property forces layout and paint every frame. Use transform, opacity or grid-template-rows.",
    });
  }
  for (const m of code.matchAll(new RegExp(`\\btransition-(?:${LAYOUT_PROPS})\\b`, "g"))) {
    findings.push({
      rule: "layout-property-animation",
      severity: "error",
      file: filePath,
      line: lineAt(code, m.index),
      message: `Tailwind class "${m[0]}" animates a layout property. Use a transform instead.`,
    });
  }

  // 3. Layout properties inside keyframes
  if (isStyle) {
    for (const m of code.matchAll(/@keyframes\s+[\w-]+\s*\{/g)) {
      let depth = 1;
      let i = m.index + m[0].length;
      const start = i;
      while (i < code.length && depth > 0) {
        if (code[i] === "{") depth++;
        else if (code[i] === "}") depth--;
        i++;
      }
      const block = code.slice(start, i);
      const layout = new RegExp(`\\b(?:${LAYOUT_PROPS})\\s*:`, "g");
      for (const hit of block.matchAll(layout)) {
        findings.push({
          rule: "layout-property-animation",
          severity: "error",
          file: filePath,
          line: lineAt(code, start + hit.index),
          message: `Keyframe animates "${hit[0].replace(/\s*:$/, "")}", which forces layout each frame.`,
        });
      }
      if (/\bbox-shadow\s*:/.test(block)) {
        findings.push({
          rule: "animated-box-shadow",
          severity: "warn",
          file: filePath,
          line: lineAt(code, start),
          message: "Keyframe animates box-shadow. Fade opacity on a pseudo-element instead.",
        });
      }
      if (/\bbackdrop-filter\s*:/.test(block)) {
        findings.push({
          rule: "animated-backdrop-filter",
          severity: "warn",
          file: filePath,
          line: lineAt(code, start),
          message: "Keyframe animates backdrop-filter. Fade the layer opacity instead.",
        });
      }
    }
  }

  // 4. Animated box-shadow and backdrop-filter in transitions
  for (const m of code.matchAll(/\btransition\s*:[^;}\n]*\bbox-shadow\b/g)) {
    findings.push({
      rule: "animated-box-shadow",
      severity: "warn",
      file: filePath,
      line: lineAt(code, m.index),
      message: "Animating box-shadow repaints the element every frame. Fade opacity on a pseudo-element.",
    });
  }
  for (const m of code.matchAll(/\btransition\s*:[^;}\n]*\bbackdrop-filter\b/g)) {
    findings.push({
      rule: "animated-backdrop-filter",
      severity: "warn",
      file: filePath,
      line: lineAt(code, m.index),
      message: "Animating backdrop-filter is expensive. Fade the layer opacity instead.",
    });
  }

  // 5. Large blur
  for (const m of code.matchAll(/\bblur\(\s*(\d+(?:\.\d+)?)px\s*\)/g)) {
    if (Number(m[1]) > 12) {
      findings.push({
        rule: "large-blur-animation",
        severity: "warn",
        file: filePath,
        line: lineAt(code, m.index),
        message: `blur(${m[1]}px) exceeds the 12px animated blur ceiling. Confine or reduce the blur.`,
      });
    }
  }

  // 6. Permanent will-change
  if (isStyle) {
    for (const m of code.matchAll(/\bwill-change\s*:\s*([^;}\n]+)/g)) {
      const selector = selectorAt(code, m.index);
      const scoped = /\[data-|:active|:hover|\.is-|\.running|\.knu-ap-promote\[/.test(selector);
      if (!scoped) {
        findings.push({
          rule: "permanent-will-change",
          severity: "warn",
          file: filePath,
          line: lineAt(code, m.index),
          message: `will-change on "${selector || "root"}" is permanent. Scope it to a running state and remove it at rest.`,
        });
      }
    }
  } else {
    for (const m of code.matchAll(/\bwillChange\s*:\s*["'][^"']+["']/g)) {
      findings.push({
        rule: "permanent-will-change",
        severity: "warn",
        file: filePath,
        line: lineAt(code, m.index),
        message: "Static inline willChange holds a layer for the whole session. Apply it only while animating.",
      });
    }
  }

  // 7. React state setter inside rAF
  const lines = code.split("\n");
  lines.forEach((line, index) => {
    if (!/requestAnimationFrame\s*\(/.test(line)) return;
    const window = lines.slice(index, index + 6).join("\n");
    if (/\bset[A-Z]\w*\s*\(/.test(window)) {
      findings.push({
        rule: "raf-set-state",
        severity: "error",
        file: filePath,
        line: index + 1,
        message: "Do not call a React state setter inside requestAnimationFrame. Write to a ref or the DOM directly.",
      });
    }
  });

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
    console.log(`animation-perf check: scanned ${report.filesScanned} file(s), found ${report.findings.length} issue(s).`);
    for (const f of report.findings) {
      console.log(`  [${f.severity.toUpperCase()}] ${f.file}:${f.line} (${f.rule}) ${f.message}`);
    }
  }
  if (strict && report.findings.length > 0) process.exit(1);
}
