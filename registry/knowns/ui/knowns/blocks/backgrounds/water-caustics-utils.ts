/** @registry part-of="water-caustics" */
import { intensityScale, speedScale } from "./bg-utils";

/** Curated optical surface variants for WaterCaustics. */
export type WaterCausticsVariant = "shallow" | "pool" | "onsen" | "paper";

export const WATER_CAUSTICS_VARIANTS: readonly WaterCausticsVariant[] = [
  "shallow",
  "pool",
  "onsen",
  "paper",
] as const;

/** Edge framing mode: full-bleed or organic feathered print margin. */
export type WaterCausticsEdge = "none" | "organic";

export const WATER_CAUSTICS_EDGES: readonly WaterCausticsEdge[] = ["none", "organic"] as const;

/** Maximum concurrent interactive surface ripples passed to the shader. */
export const MAX_WATER_RIPPLES = 6;

/** Active ripple lifetime in seconds before full decay back to stillness. */
export const WATER_RIPPLE_LIFETIME = 3.4;

export type Rgb = [number, number, number];

export interface WaterCausticsPalette {
  /** Deepest trough colour of the submerged bed. */
  bedDeep: Rgb;
  /** Mid-tone sunlit bed colour (limestone, azure plaster, basalt, cotton paper). */
  bedMid: Rgb;
  /** Subtle warm/cool mineral variation across the bed. */
  bedWarm: Rgb;
  /** Primary luminous caustic filament glow. */
  causticCore: Rgb;
  /** Secondary soft pool halo around caustic filaments. */
  causticHalo: Rgb;
  /** Warm long-wavelength dispersion fringe (red/gold side of prism). */
  fringeWarm: Rgb;
  /** Cool short-wavelength dispersion fringe (aqua/cyan side of prism). */
  fringeCool: Rgb;
  /** Subtle water depth tint & contrast weight (0..1). */
  depthTint: number;
  /** Base dispersion multiplier calibrated per surface (restraint on paper/onsen). */
  dispersionGain: number;
  /** Tactile bed micro-grain strength (0..1). */
  grainStrength: number;
}

export interface WaterRipple {
  /** Normalized origin x in [0, 1]. */
  x: number;
  /** Normalized origin y in [0, 1]. */
  y: number;
  /** Clock timestamp (seconds) when spawned. */
  startTime: number;
  /** Peak impulse amplitude (0..1). */
  strength: number;
}

export interface WaterPointerState {
  /** Normalized x, y in [0, 1]. */
  x: number;
  y: number;
  /** Smoothed active wake intensity (0..1). */
  energy: number;
  /** Smoothed pointer velocity in normalized units per second. */
  vx: number;
  vy: number;
}

/** Safe finite clamp helper. */
export function clamp(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return v < lo ? lo : v > hi ? hi : v;
}

/** Clamp spatial scale multiplier (0.5 to 2.0, default 1). */
export function clampScale(scale = 1): number {
  return clamp(scale, 0.5, 2.0);
}

/** Clamp filament crispness (0 to 1, default 0.62). */
export function clampClarity(clarity = 0.62): number {
  return clamp(clarity, 0, 1);
}

/** Clamp chromatic dispersion strength (0 to 1, default 0.45). */
export function clampDispersion(dispersion = 0.45): number {
  return clamp(dispersion, 0, 1);
}

/** Clamp speed multiplier (0 to 4, default 1). */
export function clampSpeed(speed = 1): number {
  return speedScale(speed);
}

/** Clamp overall caustic intensity (0 to 1.5, default 1). */
export function clampIntensity(intensity = 1): number {
  return intensityScale(intensity);
}

/** Stable integer variant index for shader uniforms. */
export function variantIndex(variant: WaterCausticsVariant): number {
  switch (variant) {
    case "shallow":
      return 0;
    case "pool":
      return 1;
    case "onsen":
      return 2;
    case "paper":
      return 3;
  }
}

/** Stable integer edge index for shader uniforms. */
export function edgeIndex(edge: WaterCausticsEdge): number {
  return edge === "organic" ? 1 : 0;
}

/** Convert 0..255 sRGB triplet to normalized [0..1] vec3 for WebGL uniforms. */
export function rgbToVec3(c: Rgb): [number, number, number] {
  return [c[0] / 255, c[1] / 255, c[2] / 255];
}

/** Linearly blend two RGB triplets. */
export function mixRgb(a: Rgb, b: Rgb, t: number): Rgb {
  const u = clamp(t, 0, 1);
  return [
    Math.round(a[0] + (b[0] - a[0]) * u),
    Math.round(a[1] + (b[1] - a[1]) * u),
    Math.round(a[2] + (b[2] - a[2]) * u),
  ];
}

/**
 * Curated Light-mode optical palettes.
 * Calibrated for luminous, natural daylight caustics over tactile physical beds
 * with restrained chromatic prism fringes and calm reading legibility.
 */
const LIGHT_PALETTES: Record<WaterCausticsVariant, WaterCausticsPalette> = {
  shallow: {
    bedDeep: [88, 152, 154],
    bedMid: [152, 206, 202],
    bedWarm: [216, 224, 206],
    causticCore: [251, 255, 248],
    causticHalo: [204, 240, 232],
    fringeWarm: [255, 224, 162],
    fringeCool: [132, 230, 236],
    depthTint: 0.52,
    dispersionGain: 1.0,
    grainStrength: 0.62,
  },
  pool: {
    bedDeep: [46, 134, 198],
    bedMid: [98, 184, 232],
    bedWarm: [148, 212, 244],
    causticCore: [248, 253, 255],
    causticHalo: [182, 232, 252],
    fringeWarm: [255, 232, 184],
    fringeCool: [122, 226, 255],
    depthTint: 0.65,
    dispersionGain: 1.08,
    grainStrength: 0.34,
  },
  onsen: {
    bedDeep: [92, 102, 92],
    bedMid: [146, 156, 140],
    bedWarm: [188, 184, 164],
    causticCore: [250, 244, 224],
    causticHalo: [214, 216, 194],
    fringeWarm: [242, 212, 156],
    fringeCool: [168, 208, 194],
    depthTint: 0.44,
    dispersionGain: 0.65,
    grainStrength: 0.85,
  },
  paper: {
    bedDeep: [198, 194, 184],
    bedMid: [232, 228, 218],
    bedWarm: [244, 241, 233],
    causticCore: [255, 254, 250],
    causticHalo: [247, 245, 238],
    fringeWarm: [252, 236, 206],
    fringeCool: [210, 232, 238],
    depthTint: 0.24,
    dispersionGain: 0.48,
    grainStrength: 0.78,
  },
};

/**
 * Curated Dark-mode optical palettes.
 * Tranquil nocturnal / moonlit / lantern-lit water surfaces with deep slate, midnight azure,
 * river basalt, and archival charcoal beds.
 */
const DARK_PALETTES: Record<WaterCausticsVariant, WaterCausticsPalette> = {
  shallow: {
    bedDeep: [7, 22, 29],
    bedMid: [16, 46, 58],
    bedWarm: [26, 68, 76],
    causticCore: [168, 236, 228],
    causticHalo: [58, 134, 140],
    fringeWarm: [230, 198, 136],
    fringeCool: [104, 218, 232],
    depthTint: 0.62,
    dispersionGain: 0.92,
    grainStrength: 0.56,
  },
  pool: {
    bedDeep: [6, 20, 40],
    bedMid: [14, 48, 86],
    bedWarm: [24, 72, 118],
    causticCore: [176, 232, 255],
    causticHalo: [52, 138, 202],
    fringeWarm: [232, 206, 152],
    fringeCool: [102, 214, 255],
    depthTint: 0.72,
    dispersionGain: 1.0,
    grainStrength: 0.32,
  },
  onsen: {
    bedDeep: [13, 18, 15],
    bedMid: [28, 38, 32],
    bedWarm: [48, 56, 46],
    causticCore: [226, 208, 162],
    causticHalo: [106, 112, 88],
    fringeWarm: [236, 192, 126],
    fringeCool: [136, 176, 158],
    depthTint: 0.5,
    dispersionGain: 0.62,
    grainStrength: 0.82,
  },
  paper: {
    bedDeep: [12, 15, 20],
    bedMid: [26, 32, 41],
    bedWarm: [38, 46, 58],
    causticCore: [198, 210, 226],
    causticHalo: [82, 96, 116],
    fringeWarm: [218, 204, 180],
    fringeCool: [152, 188, 214],
    depthTint: 0.3,
    dispersionGain: 0.44,
    grainStrength: 0.72,
  },
};

/** Resolve the complete optical palette for a variant and light/dark mode. */
export function resolveWaterPalette(variant: WaterCausticsVariant, dark: boolean): WaterCausticsPalette {
  return dark ? DARK_PALETTES[variant] : LIGHT_PALETTES[variant];
}

/**
 * Push a new interactive ripple into a bounded ring buffer (at most MAX_WATER_RIPPLES active entries),
 * pruning expired ripples first so older ripples never stall new touches or clicks.
 */
export function pushRipple(
  ripples: readonly WaterRipple[],
  x: number,
  y: number,
  now: number,
  strength = 1,
  maxCount = MAX_WATER_RIPPLES,
): WaterRipple[] {
  const nx = clamp(x, 0, 1);
  const ny = clamp(y, 0, 1);
  const amp = clamp(strength, 0, 1);
  const active = ripples.filter((r) => now - r.startTime >= 0 && now - r.startTime < WATER_RIPPLE_LIFETIME);
  const next = active.concat({ x: nx, y: ny, startTime: now, strength: amp });
  const cap = Math.max(1, Math.floor(maxCount));
  return next.length > cap ? next.slice(next.length - cap) : next;
}

/** Drop expired ripples from a ripple list at current clock time `now`. */
export function pruneRipples(ripples: readonly WaterRipple[], now: number): WaterRipple[] {
  return ripples.filter((r) => now - r.startTime >= 0 && now - r.startTime < WATER_RIPPLE_LIFETIME);
}

/**
 * Pack up to MAX_WATER_RIPPLES into fixed vec4 tuples `[x, y, age, strength]` for GLSL uniforms.
 * Unused or expired slots carry `[0, 0, 99, 0]` so the shader skips them cleanly.
 */
export function packRippleUniforms(
  ripples: readonly WaterRipple[],
  now: number,
): Float32Array {
  const out = new Float32Array(MAX_WATER_RIPPLES * 4);
  let written = 0;
  for (let i = 0; i < ripples.length && written < MAX_WATER_RIPPLES; i++) {
    const r = ripples[i]!;
    const age = now - r.startTime;
    if (age < 0 || age >= WATER_RIPPLE_LIFETIME || r.strength <= 0.001) continue;
    const base = written * 4;
    out[base] = r.x;
    out[base + 1] = r.y;
    out[base + 2] = age;
    out[base + 3] = r.strength;
    written++;
  }
  for (let i = written; i < MAX_WATER_RIPPLES; i++) {
    const base = i * 4;
    out[base] = 0;
    out[base + 1] = 0;
    out[base + 2] = 99;
    out[base + 3] = 0;
  }
  return out;
}

/**
 * Evaluates the radial surface displacement and optical lens crest for a single expanding water ripple
 * at normalized point `(ux, uy)` and aspect ratio `aspect`.
 * Returns `[dx, dy, crest]` where `[dx, dy]` refracts caustic UVs and `crest` adds subtle bright wave focus.
 */
export function evalRippleDisplacement(
  ux: number,
  uy: number,
  ripple: WaterRipple,
  now: number,
  aspect = 1,
): [number, number, number] {
  const age = now - ripple.startTime;
  if (age < 0 || age >= WATER_RIPPLE_LIFETIME || ripple.strength <= 0.001) return [0, 0, 0];
  const dx = (ux - ripple.x) * aspect;
  const dy = uy - ripple.y;
  const dist = Math.hypot(dx, dy);
  const radius = 0.015 + age * 0.34;
  const width = 0.052 + age * 0.036;
  const band = (dist - radius) / width;
  const rise = clamp(age / 0.08, 0, 1);
  const decay = Math.exp(-age * 0.92);
  const env = Math.exp(-band * band) * ripple.strength * decay * rise;
  if (env <= 0.0008) return [0, 0, 0];
  const phase = band * 4.4;
  const slope = Math.sin(phase) * env;
  const crest = Math.cos(phase) * env;
  const nx = dist > 1e-4 ? dx / dist : 0;
  const ny = dist > 1e-4 ? dy / dist : 0;
  return [nx * slope * 0.055, ny * slope * 0.055, crest];
}

/** Deterministic 2D hash returning [0, 1) for Canvas 2D fallback caustic cell generation. */
function hash2(ix: number, iy: number, seed: number): [number, number] {
  const n1 = Math.sin(ix * 127.1 + iy * 311.7 + seed * 19.19) * 43758.5453;
  const n2 = Math.sin(ix * 269.5 + iy * 183.3 + seed * 47.73) * 43758.5453;
  return [n1 - Math.floor(n1), n2 - Math.floor(n2)];
}

/**
 * Evaluates a single cellular optical caustic filament ridge in pure TypeScript (for Canvas 2D fallback
 * and deterministic unit testing). Returns intensity in [0, 1] peaking sharply along Voronoi edges.
 */
export function sampleCausticRidge(x: number, y: number, t: number, clarity: number, seed = 19): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;

  let d1 = 8;
  let d2 = 8;
  for (let oy = -1; oy <= 1; oy++) {
    for (let ox = -1; ox <= 1; ox++) {
      const [rx, ry] = hash2(ix + ox, iy + oy, seed);
      const px = ox + 0.5 + 0.36 * Math.sin(t * 0.65 + rx * Math.PI * 2);
      const py = oy + 0.5 + 0.36 * Math.cos(t * 0.58 + ry * Math.PI * 2);
      const d = Math.hypot(px - fx, py - fy);
      if (d < d1) {
        d2 = d1;
        d1 = d;
      } else if (d < d2) {
        d2 = d;
      }
    }
  }
  const edge = Math.max(0, d2 - d1);
  const sharpness = 5.5 + clampClarity(clarity) * 14.0;
  return Math.exp(-edge * sharpness);
}

/** Compute compact offscreen buffer dimensions for the Canvas 2D fallback renderer. */
export function fallbackBufferSize(w: number, h: number, maxDim = 220): { bw: number; bh: number } {
  const cw = Math.max(1, w);
  const ch = Math.max(1, h);
  const k = Math.min(1, maxDim / Math.max(cw, ch));
  return {
    bw: Math.max(48, Math.round(cw * k)),
    bh: Math.max(36, Math.round(ch * k)),
  };
}
