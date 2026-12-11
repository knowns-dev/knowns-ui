/** @registry part-of="window-blinds" */
import { mulberry32 } from "./bg-utils";

/** Curated light-and-dark architectural moods for WindowBlinds. */
export type WindowBlindsVariant = "golden" | "morning" | "dusk" | "paper";

export const WINDOW_BLINDS_VARIANTS: readonly WindowBlindsVariant[] = [
  "golden",
  "morning",
  "dusk",
  "paper",
] as const;

/** Edge framing style for WindowBlinds. */
export type WindowBlindsEdge = "none" | "organic";

export const WINDOW_BLINDS_EDGES: readonly WindowBlindsEdge[] = ["none", "organic"] as const;

export type Rgb = [number, number, number];

export interface WindowBlindsPalette {
  /** Brightest sunlit highlight near the window-entry edge. */
  litCore: Rgb;
  /** Warm directional sunlight across the limewash wall. */
  litBase: Rgb;
  /** Optical penumbra transition band between sun and shade. */
  penumbra: Rgb;
  /** Luminous indirect sky-bounce shadow fill (never muddy grey). */
  shadeBase: Rgb;
  /** Deepest umbra shadow trough. */
  shadeDeep: Rgb;
  /** Warm highlight colour for sunlit dust motes. */
  moteColor: Rgb;
  /** Subtle warm/cool atmospheric bloom cast from the window side. */
  bloom: Rgb;
  /** Atmospheric bloom intensity (0..0.35). */
  bloomAlpha: number;
}

export interface DustMote {
  /** Base normalized horizontal position in [0..1]. */
  x: number;
  /** Base normalized vertical position in [0..1]. */
  y: number;
  /** Slow drift velocity along x (normalized units / sec). */
  vx: number;
  /** Slow drift velocity along y (normalized units / sec, slight upward convection). */
  vy: number;
  /** Curl swirl phase in radians. */
  phase: number;
  /** Curl swirl frequency multiplier. */
  freq: number;
  /** Radius in CSS px at 1x DPR (1.1..3.8). */
  radius: number;
  /** Depth plane 0 (sharp far) to 1 (soft near bokeh). */
  depth: number;
  /** Intrinsic reflectance 0.55..1. */
  bright: number;
}

export interface BlindPointerState {
  /** Smoothed normalized x in [0..1]. */
  x: number;
  /** Smoothed normalized y in [0..1]. */
  y: number;
  /** Smoothed presence weight in [0..1]. */
  energy: number;
  /** Damped openness delta (-0.24..0.24). */
  openOffset: number;
  /** Damped openness spring velocity. */
  openVel: number;
  /** Damped angle delta in degrees (-10..10). */
  angleOffset: number;
  /** Damped angle spring velocity. */
  angleVel: number;
}

export interface BlindRipple {
  /** Normalized x origin in [0..1]. */
  x: number;
  /** Normalized y origin in [0..1] (where the breeze impulse hits the slats). */
  y: number;
  /** Clock timestamp (seconds) when triggered. */
  startTime: number;
  /** Initial impulse strength (0..1). */
  strength: number;
}

export const RIPPLE_LIFETIME = 2.8;

/** Clamp helper that guards NaN / Infinity safely. */
export function clamp(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return v < lo ? lo : v > hi ? hi : v;
}

export function clampOpenness(openness = 0.58): number {
  return clamp(openness, 0.15, 0.9);
}

export function clampAngle(angle = 24): number {
  return clamp(angle, -45, 45);
}

export function clampSlats(slats = 9): number {
  return Math.round(clamp(slats, 5, 16));
}

export function clampSoftness(softness = 0.55): number {
  return clamp(softness, 0, 1);
}

export function clampWind(wind = 0.45): number {
  return clamp(wind, 0, 1);
}

export function variantIndex(variant: WindowBlindsVariant): number {
  switch (variant) {
    case "golden":
      return 0;
    case "morning":
      return 1;
    case "dusk":
      return 2;
    case "paper":
      return 3;
  }
}

export function edgeIndex(edge: WindowBlindsEdge): number {
  return edge === "organic" ? 1 : 0;
}

/** Convert 0..255 sRGB triplet into 0..1 normalized vec3 for WebGL uniforms. */
export function rgbToVec3(c: Rgb): [number, number, number] {
  return [c[0] / 255, c[1] / 255, c[2] / 255];
}

/** Linearly blend two sRGB triplets by t in [0, 1]. */
export function mixRgb(a: Rgb, b: Rgb, t: number): Rgb {
  const u = clamp(t, 0, 1);
  return [
    Math.round(a[0] + (b[0] - a[0]) * u),
    Math.round(a[1] + (b[1] - a[1]) * u),
    Math.round(a[2] + (b[2] - a[2]) * u),
  ];
}

/** Format RGB with optional alpha for Canvas 2D fillStyle/strokeStyle. */
export function rgbCss(c: Rgb, alpha = 1): string {
  if (alpha >= 0.999) return `rgb(${c[0]} ${c[1]} ${c[2]})`;
  return `rgb(${c[0]} ${c[1]} ${c[2]} / ${clamp(alpha, 0, 1).toFixed(3)})`;
}

/**
 * Curated architectural sunlight & shadow palettes across Light and Dark modes.
 * Warm directional light bands paired with luminous cool sky-bounce shadow troughs.
 */
const LIGHT_PALETTES: Record<WindowBlindsVariant, WindowBlindsPalette> = {
  golden: {
    litCore: [255, 246, 218],
    litBase: [250, 228, 178],
    penumbra: [220, 192, 152],
    shadeBase: [148, 150, 158],
    shadeDeep: [106, 112, 124],
    moteColor: [255, 250, 226],
    bloom: [255, 224, 150],
    bloomAlpha: 0.22,
  },
  morning: {
    litCore: [254, 253, 248],
    litBase: [243, 242, 234],
    penumbra: [204, 214, 226],
    shadeBase: [142, 162, 186],
    shadeDeep: [98, 118, 146],
    moteColor: [255, 255, 246],
    bloom: [242, 248, 255],
    bloomAlpha: 0.18,
  },
  dusk: {
    litCore: [255, 234, 216],
    litBase: [244, 202, 184],
    penumbra: [204, 160, 166],
    shadeBase: [138, 120, 146],
    shadeDeep: [92, 78, 108],
    moteColor: [255, 238, 220],
    bloom: [252, 188, 160],
    bloomAlpha: 0.22,
  },
  paper: {
    litCore: [253, 252, 248],
    litBase: [242, 240, 234],
    penumbra: [202, 200, 193],
    shadeBase: [148, 148, 145],
    shadeDeep: [102, 103, 101],
    moteColor: [255, 254, 249],
    bloom: [255, 252, 244],
    bloomAlpha: 0.14,
  },
};

const DARK_PALETTES: Record<WindowBlindsVariant, WindowBlindsPalette> = {
  golden: {
    litCore: [232, 174, 102],
    litBase: [182, 126, 68],
    penumbra: [102, 74, 56],
    shadeBase: [30, 29, 35],
    shadeDeep: [16, 16, 21],
    moteColor: [255, 226, 172],
    bloom: [222, 152, 78],
    bloomAlpha: 0.2,
  },
  morning: {
    litCore: [176, 202, 228],
    litBase: [118, 144, 174],
    penumbra: [58, 75, 98],
    shadeBase: [21, 27, 38],
    shadeDeep: [11, 15, 23],
    moteColor: [228, 242, 255],
    bloom: [158, 192, 228],
    bloomAlpha: 0.18,
  },
  dusk: {
    litCore: [226, 150, 130],
    litBase: [172, 106, 102],
    penumbra: [96, 62, 78],
    shadeBase: [29, 22, 38],
    shadeDeep: [15, 11, 22],
    moteColor: [255, 216, 198],
    bloom: [220, 136, 120],
    bloomAlpha: 0.2,
  },
  paper: {
    litCore: [164, 164, 158],
    litBase: [114, 115, 111],
    penumbra: [62, 63, 63],
    shadeBase: [24, 25, 26],
    shadeDeep: [12, 13, 14],
    moteColor: [234, 234, 226],
    bloom: [186, 186, 178],
    bloomAlpha: 0.14,
  },
};

/** Resolve the full architectural palette for a mood variant and theme. */
export function resolveBlindsPalette(variant: WindowBlindsVariant, dark: boolean): WindowBlindsPalette {
  return dark ? DARK_PALETTES[variant] : LIGHT_PALETTES[variant];
}

/** Deterministic list of drifting dust motes shared by WebGL and Canvas 2D renderers. */
export function createDustMotes(count = 44, seed = 19): DustMote[] {
  const n = Math.max(0, Math.min(64, Math.round(count)));
  const rng = mulberry32(seed * 97 + 131);
  const motes: DustMote[] = [];
  for (let i = 0; i < n; i++) {
    const depth = rng();
    const speedK = 0.55 + depth * 0.7;
    motes.push({
      x: rng(),
      y: rng(),
      vx: (0.0045 + rng() * 0.0085) * speedK * (rng() > 0.25 ? 1 : -0.4),
      vy: -(0.003 + rng() * 0.0075) * speedK,
      phase: rng() * Math.PI * 2,
      freq: 0.35 + rng() * 0.55,
      radius: 1.05 + depth * 2.15 + rng() * 0.55,
      depth,
      bright: 0.55 + rng() * 0.45,
    });
  }
  return motes;
}

/** Evaluates a dust mote's wrapped position in [0..1]^2 along a slow curled convection path. */
export function evalMotePosition(m: DustMote, t: number, wind: number): [number, number] {
  const w = clampWind(wind);
  const driftT = t * (0.65 + w * 0.65);
  const curlX = Math.sin(t * m.freq * 0.62 + m.phase) * 0.022 + Math.cos(t * m.freq * 0.31 + m.phase * 1.7) * 0.012;
  const curlY = Math.cos(t * m.freq * 0.54 + m.phase * 1.3) * 0.018 + Math.sin(t * m.freq * 0.27 + m.phase) * 0.009;
  const rawX = m.x + m.vx * driftT + curlX;
  const rawY = m.y + m.vy * driftT + curlY;
  const x = ((rawX % 1) + 1) % 1;
  const y = ((rawY % 1) + 1) % 1;
  return [x, y];
}

/**
 * Evaluates the damped traveling breeze ripple along the blinds at normalized vertical coordinate `v`
 * and horizontal travel `u`. Returns [slatShift, opennessPulse].
 */
export function evalBlindRipple(
  u: number,
  v: number,
  ripple: BlindRipple,
  t: number,
): [number, number] {
  const age = t - ripple.startTime;
  if (age < 0 || age > RIPPLE_LIFETIME || ripple.strength <= 0.001) return [0, 0];
  const distV = Math.abs(v - ripple.y);
  const distU = Math.abs(u - ripple.x);
  const front = age * 0.62;
  const delta = distV - front;
  const bandW = 0.14 + age * 0.08;
  const attack = clamp(age / 0.07, 0, 1);
  const decay = Math.exp(-age * 1.28) * Math.exp(-distU * 0.65);
  const env = Math.exp(-(delta * delta) / (bandW * bandW)) * ripple.strength * decay * attack;
  if (env <= 0.0008) return [0, 0];
  const wave = Math.sin(delta * 17.0 - age * 8.5);
  return [wave * 0.22 * env, Math.cos(delta * 13.0 - age * 6.5) * 0.14 * env];
}

/**
 * Steps the damped interactive pointer spring for slat openness and light angle.
 * Mutates `state` in place (zero per-frame allocations).
 */
export function stepBlindPointer(
  state: BlindPointerState,
  targetX: number,
  targetY: number,
  active: boolean,
  dt: number,
): void {
  const stepDt = clamp(dt, 0.001, 0.05);
  const ease = 1 - Math.exp(-stepDt * 7.0);
  state.x += (targetX - state.x) * ease;
  state.y += (targetY - state.y) * ease;
  const targetEnergy = active ? 1 : 0;
  state.energy += (targetEnergy - state.energy) * (1 - Math.exp(-stepDt * (active ? 5.5 : 3.2)));

  // Vertical pointer opens/closes blinds gently; horizontal nudges light tilt slightly.
  const goalOpen = active ? (0.5 - targetY) * 0.36 : 0;
  const goalAngle = active ? (targetX - 0.5) * 14.0 : 0;

  // Critically damped spring (zeta ~ 1.0) so slat tilt lands smoothly without rubbery bounce.
  const k = 42.0;
  const c = 13.0;
  const sub = 2;
  const h = stepDt / sub;
  for (let i = 0; i < sub; i++) {
    const aOpen = (goalOpen - state.openOffset) * k - state.openVel * c;
    state.openVel += aOpen * h;
    state.openOffset += state.openVel * h;

    const aAng = (goalAngle - state.angleOffset) * k - state.angleVel * c;
    state.angleVel += aAng * h;
    state.angleOffset += state.angleVel * h;
  }
  state.openOffset = clamp(state.openOffset, -0.26, 0.26);
  state.angleOffset = clamp(state.angleOffset, -12, 12);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const denom = edge1 - edge0;
  if (Math.abs(denom) < 1e-6) return x < edge0 ? 0 : 1;
  const t = clamp((x - edge0) / denom, 0, 1);
  return t * t * (3 - 2 * t);
}

function fract(x: number): number {
  return x - Math.floor(x);
}

function hash11(p: number): number {
  const k = fract(p * 0.1031);
  const m = k * (k + 33.33);
  return fract(m * (m + m));
}

export interface BlindLightSample {
  /** Final light transmittance 0 (deep shadow) to 1 (bright sunlit band). */
  light: number;
  /** Distance across the wall from the window light-entry side (0..1). */
  travel: number;
}

/**
 * Pure TypeScript mirror of the GLSL optical blinds transmittance function.
 * Computes trapezoidal perspective beams, distance-graded penumbra softness, subtle vertical
 * window mullion & ladder-cord shadows, per-slat breeze sway, and traveling click ripples.
 * Used by both the Canvas 2D fallback renderer and unit tests.
 */
export function evaluateBlindsLight(
  ux: number,
  uy: number,
  params: {
    openness: number;
    angle: number;
    slats: number;
    softness: number;
    wind: number;
    time: number;
    seed: number;
    ripples?: readonly BlindRipple[];
  },
): BlindLightSample {
  const open = clampOpenness(params.openness);
  const angleDeg = clampAngle(params.angle);
  const slatCount = clampSlats(params.slats);
  const soft = clampSoftness(params.softness);
  const w = clampWind(params.wind);
  const t = params.time;

  // Light enters from left when angle >= 0, from right when angle < 0.
  const lightDir = angleDeg >= 0 ? 1 : -1;
  const travel = clamp(lightDir > 0 ? ux : 1 - ux, 0, 1);
  const rad = (angleDeg * Math.PI) / 180;
  const slope = Math.tan(rad) * 0.72;

  // Trapezoidal perspective divergence: beams fan out subtly as they travel further across the wall.
  const persp = 1 + 0.26 * travel;
  const projectedY = (uy - 0.5 - (travel - 0.5) * slope) / persp + 0.5;

  // Map onto slat coordinate space
  const coord = projectedY * slatCount;
  const slatIdx = Math.floor(coord);
  const seedShift = (params.seed % 97) * 0.37;
  const slatRand = hash11(slatIdx + 17.3 + seedShift) - 0.5;
  const slatRand2 = hash11(slatIdx * 1.91 + 5.7 + seedShift) - 0.5;

  // Organic breeze micro-sway with per-slat phase offset
  let swayShift = 0;
  let swayOpen = 0;
  if (w > 0.001) {
    const ph = slatIdx * 0.62 + seedShift;
    const primary = Math.sin(t * 0.85 + ph);
    const secondary = Math.sin(t * 1.45 + ph * 1.37 + travel * 1.4);
    const breath = 0.78 + 0.22 * Math.sin(t * 0.24);
    swayShift = (primary * 0.68 + secondary * 0.32) * 0.065 * w * breath * (0.45 + 0.55 * travel);
    swayOpen = (primary * 0.55 - secondary * 0.45) * 0.042 * w * breath;
  }

  // Traveling click breeze ripples
  let ripShift = 0;
  let ripOpen = 0;
  if (params.ripples && params.ripples.length > 0) {
    for (let i = 0; i < params.ripples.length; i++) {
      const [rs, ro] = evalBlindRipple(ux, uy, params.ripples[i]!, t);
      ripShift += rs;
      ripOpen += ro;
    }
  }

  const localCoord = coord + swayShift + ripShift + slatRand * 0.035;
  const cell = fract(localCoord);
  const distCenter = Math.abs(cell - 0.5);

  const localOpen = clamp(open + slatRand2 * 0.035 + swayOpen + ripOpen, 0.08, 0.94);
  const halfLit = localOpen * 0.5;

  // Distance-dependent optical penumbra: crisper near the window, softly feathered across the wall.
  const penumbra = (0.025 + soft * 0.21) * (0.46 + 0.96 * travel);
  let light = 1 - smoothstep(halfLit - penumbra, halfLit + penumbra, distCenter);

  // Subtle architectural window mullion shadow at an offset (sells a real window frame)
  const mullionCenter = (lightDir > 0 ? 0.34 : 0.66) + (uy - 0.5) * Math.sin(rad) * 0.14;
  const mullionHalf = 0.015 + 0.008 * travel;
  const mullionSoft = 0.012 + soft * 0.048 * (0.55 + 0.85 * travel);
  const mullionMask = smoothstep(mullionHalf, mullionHalf + mullionSoft, Math.abs(ux - mullionCenter));
  light *= 0.42 + 0.58 * mullionMask;

  // Delicate vertical Venetian ladder-tape / pull-cord shadows
  const cordA = (lightDir > 0 ? 0.22 : 0.78) + Math.sin(t * 0.95 + uy * 2.4) * 0.0028 * w;
  const cordB = (lightDir > 0 ? 0.74 : 0.26) + Math.sin(t * 0.82 + uy * 2.1 + 1.8) * 0.0032 * w;
  const cordSoft = 0.004 + soft * 0.014 * (0.6 + 0.7 * travel);
  const cordMaskA = smoothstep(0.0022, 0.0022 + cordSoft, Math.abs(ux - cordA));
  const cordMaskB = smoothstep(0.0022, 0.0022 + cordSoft, Math.abs(ux - cordB));
  light *= (0.76 + 0.24 * cordMaskA) * (0.78 + 0.22 * cordMaskB);

  // Subtle hanging pull-cord on the far side of the blind
  const pullX = (lightDir > 0 ? 0.85 : 0.15) + Math.sin(t * 0.72 + 0.9) * 0.005 * w * clamp(uy / 0.7, 0, 1);
  if (uy < 0.74) {
    const pullSoft = 0.003 + soft * 0.012 * (0.6 + 0.6 * travel);
    const pullMask = smoothstep(0.0018, 0.0018 + pullSoft, Math.abs(ux - pullX));
    const endFade = smoothstep(0.74, 0.68, uy);
    light *= 1 - (1 - pullMask) * 0.22 * endFade;
  }

  // Soft window aperture envelope: gently softens top/bottom rails without hard dark framing
  const topRail = smoothstep(-0.08, 0.09 + soft * 0.06, projectedY);
  const botRail = smoothstep(1.08, 0.91 - soft * 0.06, projectedY);
  const windowFalloff = (0.76 + 0.24 * topRail * botRail) * (1 - travel * 0.18);

  return {
    light: clamp(light * windowFalloff, 0, 1),
    travel,
  };
}
