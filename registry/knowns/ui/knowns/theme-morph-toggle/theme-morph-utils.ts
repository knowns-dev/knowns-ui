/** @registry part-of="theme-morph-toggle" */
/**
 * Pure geometry and state helpers for Theme Morph Toggle:
 * computes orbital ray positions, eclipse mask coordinates, view-transition option mapping,
 * and accessible labels. No React or DOM.
 */
import type { RevealVariant, Theme } from "../theme-toggle";

export type ThemeMorphVariant = "pill" | "button" | "labeled";
export type ThemeMorphSize = "sm" | "md" | "lg";
export type ThemeMorphReveal = "radial" | "wipe" | "fade" | "none";

/** Maps ThemeMorphReveal to ThemeToggle's View Transitions reveal variant (or null when disabled). */
export function toRevealVariant(reveal: ThemeMorphReveal): RevealVariant | null {
  if (reveal === "none") return null;
  if (reveal === "radial") return "circle";
  return reveal;
}

/** Accessible label describing the upcoming theme transition. */
export function morphAriaLabel(isDark: boolean): string {
  return isDark ? "Switch to light theme" : "Switch to dark theme";
}

/** Resolves next light/dark theme from current resolved theme. */
export function flipResolvedTheme(theme: Theme, systemDark: boolean): "light" | "dark" {
  const currentlyDark = theme === "dark" || (theme === "system" && systemDark);
  return currentlyDark ? "light" : "dark";
}

export interface OrbitalRay {
  angle: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/**
 * Generates `count` evenly spaced radial sun rays around (cx, cy) between inner radius `r1` and outer radius `r2`.
 * Pure deterministic coordinates rounded to 2 decimals for clean SSR markup.
 */
export function orbitalRays(count = 8, cx = 12, cy = 12, r1 = 7.4, r2 = 9.5): OrbitalRay[] {
  const n = Math.max(4, Math.min(12, Math.round(count)));
  const round = (v: number) => Math.round(v * 100) / 100;
  return Array.from({ length: n }, (_, i) => {
    const deg = (i * 360) / n;
    const rad = (deg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    return {
      angle: deg,
      x1: round(cx + cos * r1),
      y1: round(cy + sin * r1),
      x2: round(cx + cos * r2),
      y2: round(cy + sin * r2),
    };
  });
}

/** Geometry dimensions per size for the pill track and sliding medallion so thumb travel is exact. */
export const MORPH_TRACK: Record<ThemeMorphSize, { trackH: number; trackW: number; knob: number; pad: number; travel: number }> = {
  sm: { trackH: 28, trackW: 52, knob: 22, pad: 3, travel: 24 },
  md: { trackH: 32, trackW: 60, knob: 26, pad: 3, travel: 28 },
  lg: { trackH: 36, trackW: 68, knob: 30, pad: 3, travel: 32 },
};
