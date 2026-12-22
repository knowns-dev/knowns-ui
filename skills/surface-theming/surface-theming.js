/**
 * surface-theming.js
 * Zero-dependency ESM runtime for semantic OKLCH surface theming:
 * - WCAG 2.1 relative luminance & contrast ratio math
 * - Calibrated OKLCH accent scale derivation
 * - Complete light/dark CSS variable generation
 * - Synchronous pre-paint anti-FOUC boot script generator
 * - Transition-safe runtime theme switcher
 */

const round = (n, digits = 3) => {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
};

/**
 * Parses a 3-digit or 6-digit hex color string into `{ r, g, b }` (0-255).
 */
export function parseHex(hex) {
  const clean = String(hex).trim().replace(/^#/, "");
  if (!/^(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(clean)) {
    throw new RangeError(`parseHex: invalid hex color "${hex}"`);
  }
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

/**
 * Computes WCAG 2.1 relative luminance (0 to 1) for a hex color.
 */
export function relativeLuminance(hex) {
  const { r, g, b } = parseHex(hex);
  const linear = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

/**
 * Computes WCAG 2.1 contrast ratio between two hex colors (1 to 21).
 */
export function contrastRatio(hexA, hexB) {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return round((lighter + 0.05) / (darker + 0.05), 2);
}

/**
 * Evaluates a foreground/background hex pair against a WCAG contrast threshold (default 4.5 AA).
 */
export function ensureContrast(fgHex, bgHex, minRatio = 4.5) {
  const ratio = contrastRatio(fgHex, bgHex);
  const level = ratio >= 7 ? "AAA" : ratio >= 4.5 ? "AA" : ratio >= 3 ? "AA-large" : "FAIL";
  return {
    fg: fgHex,
    bg: bgHex,
    ratio,
    minRatio,
    passes: ratio >= minRatio,
    level,
  };
}

/**
 * Derives calibrated light and dark OKLCH accent tokens from a hue (0-360) and chroma (0-0.3).
 */
export function deriveAccentScale(hue, chroma = 0.14) {
  const h = ((Number(hue) % 360) + 360) % 360;
  const c = Math.max(0, Math.min(0.28, Number(chroma)));
  const isNeutral = c < 0.015;

  return {
    hue: round(h, 1),
    chroma: round(c, 3),
    light: {
      "--accent": isNeutral ? "oklch(0.205 0 0)" : `oklch(0.52 ${round(c, 3)} ${round(h, 1)})`,
      "--accent-foreground": "oklch(0.985 0 0)",
      "--accent-soft": isNeutral ? "oklch(0.955 0 0)" : `oklch(0.955 ${round(c * 0.22, 3)} ${round(h, 1)})`,
      "--ring": isNeutral ? "oklch(0.32 0 0)" : `oklch(0.56 ${round(c * 0.85, 3)} ${round(h, 1)})`,
    },
    dark: {
      "--accent": isNeutral ? "oklch(0.94 0 0)" : `oklch(0.68 ${round(c * 0.92, 3)} ${round(h, 1)})`,
      "--accent-foreground": isNeutral ? "oklch(0.145 0 0)" : "oklch(0.14 0.01 260)",
      "--accent-soft": isNeutral ? "oklch(0.24 0 0)" : `oklch(0.24 ${round(c * 0.35, 3)} ${round(h, 1)})`,
      "--ring": isNeutral ? "oklch(0.76 0 0)" : `oklch(0.72 ${round(c * 0.8, 3)} ${round(h, 1)})`,
    },
  };
}

const SURFACE_PRESETS = {
  neutral: { hue: 260, chroma: 0 },
  cobalt: { hue: 255, chroma: 0.17 },
  emerald: { hue: 158, chroma: 0.14 },
  amber: { hue: 68, chroma: 0.15 },
};

/**
 * Generates full light and dark CSS custom property maps for a named preset or custom `{ hue, chroma }`.
 */
export function buildThemeVars(preset = "neutral") {
  const cfg =
    typeof preset === "string"
      ? SURFACE_PRESETS[preset] ?? SURFACE_PRESETS.neutral
      : preset;
  const accent = deriveAccentScale(cfg.hue, cfg.chroma);

  return {
    light: {
      "--background": "oklch(0.994 0 0)",
      "--foreground": "oklch(0.165 0 0)",
      "--card": "oklch(1 0 0)",
      "--muted": "oklch(0.962 0 0)",
      "--muted-foreground": "oklch(0.47 0 0)",
      "--border": "oklch(0.905 0 0)",
      ...accent.light,
    },
    dark: {
      "--background": "oklch(0.145 0 0)",
      "--foreground": "oklch(0.965 0 0)",
      "--card": "oklch(0.18 0 0)",
      "--muted": "oklch(0.225 0 0)",
      "--muted-foreground": "oklch(0.70 0 0)",
      "--border": "oklch(0.275 0 0)",
      ...accent.dark,
    },
  };
}

/**
 * Returns a compact inline <head> boot script that prevents Flash of Unstyled / Wrong Theme (FOUC).
 */
export function createThemeBootScript(storageKey = "kn-theme") {
  const key = JSON.stringify(String(storageKey));
  return `(()=>{try{var t=localStorage.getItem(${key});var d=t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.classList.toggle("dark",d);r.style.colorScheme=d?"dark":"light";}catch(e){}})();`;
}

/**
 * Applies "light" or "dark" mode to a document root without triggering a global CSS transition flash.
 */
export function applyTheme(mode, { root = globalThis.document?.documentElement, storageKey = "kn-theme" } = {}) {
  const dark = mode === "dark";
  if (root && root.classList && root.style) {
    root.setAttribute("data-theme-switching", "");
    root.classList.toggle("dark", dark);
    root.style.colorScheme = dark ? "dark" : "light";
    if (typeof globalThis.requestAnimationFrame === "function") {
      globalThis.requestAnimationFrame(() => root.removeAttribute("data-theme-switching"));
    } else {
      root.removeAttribute("data-theme-switching");
    }
  }
  try {
    globalThis.localStorage?.setItem(storageKey, dark ? "dark" : "light");
  } catch {
    /* storage blocked */
  }
  return dark ? "dark" : "light";
}
