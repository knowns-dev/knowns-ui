/** @registry part-of="window-blinds" */
import { mulberry32, speedScale } from "./bg-utils";

/** Time-of-day lighting mode for WindowBlinds. "auto" follows Light ("day") and Dark ("night"). */
export type WindowBlindsTime = "auto" | "day" | "sunset" | "night";

/** Concrete resolved lighting state. */
export type ResolvedBlindsTime = "day" | "sunset" | "night";

export const WINDOW_BLINDS_TIMES: readonly ResolvedBlindsTime[] = ["day", "sunset", "night"] as const;

/** Edge framing style for WindowBlinds. */
export type WindowBlindsEdge = "none" | "organic";

export const WINDOW_BLINDS_EDGES: readonly WindowBlindsEdge[] = ["none", "organic"] as const;

export type SweepDirection = "to-night" | "to-day" | null;

export interface BlindsMoodSpec {
  /** Wall atmospheric gradient backdrop. */
  wallGradient: string;
  /** Subtle warm/cool window glow from upper-right light entry. */
  entryGlow: string;
  /** Suggested foreground text polarity for AA+ contrast. */
  ink: "dark" | "light";
}

/** Curated lighting moods calibrated directly for airy sunlit plaster, golden sunset, and moonlit night. */
export const BLINDS_MOODS: Record<ResolvedBlindsTime, BlindsMoodSpec> = {
  day: {
    wallGradient:
      "radial-gradient(ellipse 96% 88% at 14% 12%, #FAF7F1 0%, #F5EFE3 42%, #ECE0CC 76%, #E4D2B5 100%)",
    entryGlow:
      "radial-gradient(ellipse 68% 64% at 86% 10%, rgb(255 251 240 / 0.42) 0%, rgb(250 236 206 / 0.14) 54%, transparent 100%)",
    ink: "dark",
  },
  sunset: {
    wallGradient:
      "radial-gradient(ellipse 92% 90% at 14% 16%, #CE8643 0%, #B4703A 34%, #7E5942 70%, #503D35 100%)",
    entryGlow:
      "radial-gradient(ellipse 66% 62% at 88% 18%, rgb(248 186 106 / 0.34) 0%, rgb(214 134 66 / 0.14) 55%, transparent 100%)",
    ink: "light",
  },
  night: {
    wallGradient:
      "radial-gradient(ellipse 96% 92% at 16% 18%, #0B1420 0%, #0E1929 48%, #132236 82%, #172A42 100%)",
    entryGlow:
      "radial-gradient(ellipse 62% 58% at 88% 20%, rgb(118 164 218 / 0.14) 0%, rgb(64 102 152 / 0.06) 56%, transparent 100%)",
    ink: "light",
  },
};

/** Clamp helper guarding NaN and Infinity safely. */
export function clamp(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return v < lo ? lo : v > hi ? hi : v;
}

export function clampOpenness(openness = 0.58): number {
  return clamp(openness, 0.15, 0.9);
}

export function clampSlats(slats = 12): number {
  return Math.round(clamp(slats, 6, 20));
}

export function clampSoftness(softness = 0.55): number {
  return clamp(softness, 0, 1);
}

export function clampWind(wind = 0.5): number {
  return clamp(wind, 0, 1);
}

/** Resolve "auto" to "day" in light mode and "night" in dark mode; explicit values pass through. */
export function resolveBlindsTime(time: WindowBlindsTime = "auto", dark = false): ResolvedBlindsTime {
  if (time === "day" || time === "sunset" || time === "night") return time;
  return dark ? "night" : "day";
}

/** Returns whether a transition between two lighting states should play the amber sunset or dawn sweep. */
export function resolveSweepDirection(from: ResolvedBlindsTime, to: ResolvedBlindsTime): SweepDirection {
  if (from === "day" && to === "night") return "to-night";
  if (from === "night" && to === "day") return "to-day";
  return null;
}

/** Optical penumbra blur radii (in px) for the blinds slats and 3 layered botanical branch silhouettes. */
export function blindsBlurPx(softness = 0.55): {
  slats: number;
  leafNear: number;
  leafMid: number;
  leafFar: number;
} {
  const s = clampSoftness(softness);
  return {
    slats: Number((1.4 + s * 4.2).toFixed(2)),
    leafNear: Number((2.2 + s * 4.6).toFixed(2)),
    leafMid: Number((3.4 + s * 5.6).toFixed(2)),
    leafFar: Number((5.5 + s * 7.0).toFixed(2)),
  };
}

/**
 * Builds the feathered repeating Venetian blind gradient for a given slat count, openness, and lighting mode.
 * - "day": delicate warm-taupe shadow bars over sunlit cream wall
 * - "sunset": warm glowing honey-amber light slits over bronze twilight
 * - "night": whisper-faint cool moonlit slate-blue light slits over midnight navy
 */
export function slatGradientCss(
  slats = 12,
  openness = 0.58,
  mode: ResolvedBlindsTime = "day",
): string {
  const count = clampSlats(slats);
  const open = clampOpenness(openness);
  const period = 100 / count;
  const feather = period * 0.08;

  if (mode === "day") {
    // Shadow thickness is the closed portion (1 - openness)
    const shadePct = clamp(1 - open, 0.12, 0.82) * period;
    const s0 = feather.toFixed(2);
    const s1 = Math.max(feather + 0.1, shadePct - feather).toFixed(2);
    const s2 = (shadePct + feather).toFixed(2);
    const p = period.toFixed(3);
    return `repeating-linear-gradient(180deg, transparent 0%, rgb(92 74 52 / 0.19) ${s0}%, rgb(92 74 52 / 0.21) ${s1}%, transparent ${s2}%, transparent ${p}%)`;
  }

  // Sunset and Night cast luminous light slits (narrower & more oblique than high daylight)
  const slitRatio = mode === "sunset" ? clamp(open * 0.42, 0.08, 0.46) : clamp(open * 0.34, 0.07, 0.38);
  const slitPct = slitRatio * period;
  const slitColor = mode === "sunset" ? "rgb(252 198 128 / 0.36)" : "rgb(146 190 242 / 0.17)";
  const slitCore = mode === "sunset" ? "rgb(255 218 158 / 0.48)" : "rgb(174 212 252 / 0.23)";
  const s0 = feather.toFixed(2);
  const mid = (slitPct * 0.5).toFixed(2);
  const s1 = Math.max(feather + 0.1, slitPct - feather).toFixed(2);
  const s2 = (slitPct + feather).toFixed(2);
  const p = period.toFixed(3);
  return `repeating-linear-gradient(180deg, transparent 0%, ${slitColor} ${s0}%, ${slitCore} ${mid}%, ${slitColor} ${s1}%, transparent ${s2}%, transparent ${p}%)`;
}

/** GPU-composited perspective transform for the top-right blinds rig across Day, Sunset, and Night. */
export function blindsRigTransform(mode: ResolvedBlindsTime): string {
  switch (mode) {
    case "day":
      return "perspective(920px) rotate(-21deg) skewX(-24deg) translate3d(0%, 0%, 0)";
    case "sunset":
      return "perspective(920px) rotate(-11deg) skewX(-16deg) translate3d(2%, 5%, 0)";
    case "night":
      return "perspective(920px) rotate(-13deg) skewX(-18deg) translate3d(3%, 4%, 0)";
  }
}

/** Prime-numbered sway loop periods (13s, 17s, 23s) scaled by speed so layers never sync into a mechanical loop. */
export function swayDurations(speed = 1): { a: number; b: number; c: number } {
  const s = Math.max(0.15, speedScale(speed));
  return {
    a: Number((13 / s).toFixed(2)),
    b: Number((17 / s).toFixed(2)),
    c: Number((23 / s).toFixed(2)),
  };
}

/**
 * Generates deterministic torn cotton-paper deckle edge polygon points (0..1000 x 0..1000 viewBox)
 * for edge="organic" gallery framing.
 */
export function organicDecklePoints(seed = 19): string {
  const rng = mulberry32(seed * 73 + 193);
  const padX = 36;
  const padY = 44;
  const x0 = padX;
  const y0 = padY;
  const x1 = 1000 - padX;
  const y1 = 1000 - padY;
  const pts: string[] = [];
  const stepsH = 44;
  const stepsV = 30;
  const jitter = 7.5;

  for (let i = 0; i <= stepsH; i++) {
    const x = x0 + ((x1 - x0) * i) / stepsH;
    const y = y0 + (rng() - 0.5) * jitter;
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  for (let i = 1; i <= stepsV; i++) {
    const x = x1 + (rng() - 0.5) * jitter;
    const y = y0 + ((y1 - y0) * i) / stepsV;
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  for (let i = 1; i <= stepsH; i++) {
    const x = x1 - ((x1 - x0) * i) / stepsH;
    const y = y1 + (rng() - 0.5) * jitter;
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  for (let i = 1; i < stepsV; i++) {
    const x = x0 + (rng() - 0.5) * jitter;
    const y = y1 - ((y1 - y0) * i) / stepsV;
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts.join(" ");
}
