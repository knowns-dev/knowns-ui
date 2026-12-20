/** @registry part-of="dither-gradient" */

export type DitherGradientPattern = "bayer8" | "bayer4" | "bayer2" | "halftone";

export type Rgb01 = [number, number, number];

export const DEFAULT_DITHER_GRADIENT_COLORS: readonly string[] = [
  "#0f1535",
  "#2747c9",
  "#21b5a8",
  "#c8ec6e",
  "#f8f6e3",
];

export const DITHER_GRADIENT_PATTERNS: readonly DitherGradientPattern[] = [
  "bayer8",
  "bayer4",
  "bayer2",
  "halftone",
];

export const DITHER_GRADIENT_DEFAULTS = {
  colors: DEFAULT_DITHER_GRADIENT_COLORS,
  pixelSize: 3,
  scale: 1,
  warp: 1,
  angle: 90,
  sweep: 0.6,
  speed: 1,
  seed: 0,
  pattern: "bayer8" as DitherGradientPattern,
  animate: true,
  interactive: true,
  radius: 180,
  follow: 0.6,
} as const;

export interface NormalizedDitherGradientConfig {
  colors: Rgb01[];
  colorCount: number;
  baseHex: string;
  pixelSize: number;
  scale: number;
  warp: number;
  angle: number;
  sweep: number;
  speed: number;
  seed: number;
  pattern: DitherGradientPattern;
  patternIndex: number;
  animate: boolean;
  interactive: boolean;
  radius: number;
  follow: number;
}

/** Clamps a finite number to [min, max], falling back to `fallback` when non-finite. */
export function clampNumber(value: number | undefined, min: number, max: number, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

export const clampPixelSize = (v?: number) => clampNumber(v, 1, 12, DITHER_GRADIENT_DEFAULTS.pixelSize);
export const clampScale = (v?: number) => clampNumber(v, 0.25, 3, DITHER_GRADIENT_DEFAULTS.scale);
export const clampWarp = (v?: number) => clampNumber(v, 0, 2.5, DITHER_GRADIENT_DEFAULTS.warp);
export const clampAngle = (v?: number) => {
  if (typeof v !== "number" || !Number.isFinite(v)) return DITHER_GRADIENT_DEFAULTS.angle;
  const wrapped = ((v % 360) + 360) % 360;
  return v === 360 ? 360 : wrapped;
};
export const clampSweep = (v?: number) => clampNumber(v, 0, 1.5, DITHER_GRADIENT_DEFAULTS.sweep);
export const clampSpeed = (v?: number) => clampNumber(v, 0, 3, DITHER_GRADIENT_DEFAULTS.speed);
export const clampSeed = (v?: number) => Math.round(clampNumber(v, 0, 99, DITHER_GRADIENT_DEFAULTS.seed));
export const clampRadius = (v?: number) => clampNumber(v, 60, 400, DITHER_GRADIENT_DEFAULTS.radius);
export const clampFollow = (v?: number) => clampNumber(v, 0, 1.5, DITHER_GRADIENT_DEFAULTS.follow);

export function patternIndex(pattern?: DitherGradientPattern): number {
  switch (pattern) {
    case "bayer4":
      return 1;
    case "bayer2":
      return 2;
    case "halftone":
      return 3;
    case "bayer8":
    default:
      return 0;
  }
}

/**
 * Parses a CSS hex (#RGB, #RGBA, #RRGGBB, #RRGGBBAA) or rgb()/rgba() string into normalized [r, g, b] in [0, 1].
 * Returns null if the format is not recognized.
 */
export function parseColorToRgb01(raw: string): Rgb01 | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim();
  if (s.startsWith("#")) {
    const hex = s.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      if (!/^[0-9a-fA-F]+$/.test(hex)) return null;
      const r = parseInt(hex[0] + hex[0], 16) / 255;
      const g = parseInt(hex[1] + hex[1], 16) / 255;
      const b = parseInt(hex[2] + hex[2], 16) / 255;
      return [r, g, b];
    }
    if (hex.length === 6 || hex.length === 8) {
      if (!/^[0-9a-fA-F]+$/.test(hex)) return null;
      const r = parseInt(hex.slice(0, 2), 16) / 255;
      const g = parseInt(hex.slice(2, 4), 16) / 255;
      const b = parseInt(hex.slice(4, 6), 16) / 255;
      return [r, g, b];
    }
    return null;
  }

  const rgbMatch = s.match(/^rgba?\(\s*([0-9.]+%?)\s*[,\s]\s*([0-9.]+%?)\s*[,\s]\s*([0-9.]+%?)/i);
  if (rgbMatch) {
    const parseChannel = (token: string): number => {
      if (token.endsWith("%")) return Math.max(0, Math.min(1, parseFloat(token) / 100));
      return Math.max(0, Math.min(1, parseFloat(token) / 255));
    };
    const r = parseChannel(rgbMatch[1]);
    const g = parseChannel(rgbMatch[2]);
    const b = parseChannel(rgbMatch[3]);
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) return [r, g, b];
  }
  return null;
}

/**
 * Resolves a palette of 2 to 8 colors into normalized [r, g, b] stops.
 * Falls back to the default 5-stop editorial palette when fewer than 2 valid colors are provided.
 */
export function resolveColorStops(colors?: readonly string[]): { stops: Rgb01[]; baseHex: string } {
  const input = Array.isArray(colors) ? colors : DEFAULT_DITHER_GRADIENT_COLORS;
  const parsed: { rgb: Rgb01; raw: string }[] = [];
  for (const c of input) {
    if (parsed.length >= 8) break;
    const rgb = parseColorToRgb01(c);
    if (rgb) parsed.push({ rgb, raw: c.trim() });
  }
  if (parsed.length < 2) {
    const fallback = DEFAULT_DITHER_GRADIENT_COLORS.map((hex) => parseColorToRgb01(hex)!);
    return { stops: fallback, baseHex: DEFAULT_DITHER_GRADIENT_COLORS[0] };
  }
  return {
    stops: parsed.map((p) => p.rgb),
    baseHex: parsed[0].raw,
  };
}

/** Builds a recursive power-of-two Bayer threshold matrix (2, 4, or 8) normalized to (k + 0.5) / (n * n). */
export function buildBayerMatrix(size: 2 | 4 | 8): Float32Array {
  let mat = [0];
  let n = 1;
  while (n < size) {
    const next = new Array<number>(n * 2 * (n * 2));
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const v = mat[y * n + x] * 4;
        next[y * (n * 2) + x] = v;
        next[y * (n * 2) + (x + n)] = v + 2;
        next[(y + n) * (n * 2) + x] = v + 3;
        next[(y + n) * (n * 2) + (x + n)] = v + 1;
      }
    }
    mat = next;
    n *= 2;
  }
  const denom = size * size;
  const out = new Float32Array(denom);
  for (let i = 0; i < denom; i++) {
    out[i] = (mat[i] + 0.5) / denom;
  }
  return out;
}

/**
 * Builds an 8x8 clustered-dot halftone threshold matrix ranked strictly by radial distance from cell center.
 * Every cell receives a unique rank in (0.5..63.5)/64 so tone ramps smoothly from 0% to 100% fill.
 */
export function buildHalftoneMatrix(): Float32Array {
  const entries: { idx: number; dist: number }[] = [];
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const dx = x - 3.5;
      const dy = y - 3.5;
      // Subtle angular tie-breaker creates crisp print-screen dot growth.
      const angleTie = (Math.atan2(dy, dx) + Math.PI) * 0.0001;
      entries.push({ idx: y * 8 + x, dist: dx * dx + dy * dy + angleTie });
    }
  }
  entries.sort((a, b) => a.dist - b.dist);
  const out = new Float32Array(64);
  for (let rank = 0; rank < 64; rank++) {
    out[entries[rank].idx] = (rank + 0.5) / 64;
  }
  return out;
}

export const BAYER_2 = buildBayerMatrix(2);
export const BAYER_4 = buildBayerMatrix(4);
export const BAYER_8 = buildBayerMatrix(8);
export const HALFTONE_8 = buildHalftoneMatrix();

/**
 * Packs all 4 threshold matrices (R = bayer8, G = bayer4, B = bayer2, A = halftone)
 * into an 8x8 RGBA Uint8Array for single-lookup GPU sampling in WebGL2 and WebGL1.
 */
export function buildPatternTextureData(): Uint8Array {
  const data = new Uint8Array(8 * 8 * 4);
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const i = (y * 8 + x) * 4;
      const b8 = BAYER_8[y * 8 + x];
      const b4 = BAYER_4[(y & 3) * 4 + (x & 3)];
      const b2 = BAYER_2[(y & 1) * 2 + (x & 1)];
      const ht = HALFTONE_8[y * 8 + x];
      data[i] = Math.round(b8 * 255);
      data[i + 1] = Math.round(b4 * 255);
      data[i + 2] = Math.round(b2 * 255);
      data[i + 3] = Math.round(ht * 255);
    }
  }
  return data;
}

/** Looks up the ordered dither threshold in [0, 1) at integer cell coordinate (cx, cy). */
export function ditherThresholdAt(pattern: DitherGradientPattern, cx: number, cy: number): number {
  const x = ((cx % 8) + 8) & 7;
  const y = ((cy % 8) + 8) & 7;
  switch (pattern) {
    case "bayer2":
      return BAYER_2[(y & 1) * 2 + (x & 1)];
    case "bayer4":
      return BAYER_4[(y & 3) * 4 + (x & 3)];
    case "halftone":
      return HALFTONE_8[y * 8 + x];
    case "bayer8":
    default:
      return BAYER_8[y * 8 + x];
  }
}

/**
 * Quantizes a scalar field value `t` in [0, 1] across `stops` using ordered threshold `threshold` in [0, 1).
 * Always picks one exact palette stop, producing crisp dithered stipple transitions with zero muddy blending.
 */
export function quantizeStopIndex(t: number, stopCount: number, threshold: number): number {
  const count = Math.max(2, stopCount);
  const clamped = Math.max(0, Math.min(1, Number.isFinite(t) ? t : 0));
  const scaled = clamped * (count - 1);
  const lo = Math.min(Math.floor(scaled), count - 2);
  const frac = scaled - lo;
  return frac > threshold ? lo + 1 : lo;
}

/** Smoothly maps a 2D seed into a deterministic phase offset. */
export function seedOffset(seed: number): [number, number] {
  const s = clampSeed(seed);
  const fx = Math.sin(s * 127.1 + 311.7) * 43758.5453123;
  const fy = Math.sin(s * 269.5 + 183.3) * 43758.5453123;
  return [(fx - Math.floor(fx)) * 16.0 - 8.0, (fy - Math.floor(fy)) * 16.0 - 8.0];
}

/* ── CPU 2D Gradient Noise + Domain-Warped FBM (for Canvas 2D fallback & unit testing) ── */

function fract(x: number): number {
  return x - Math.floor(x);
}

function hash2(ix: number, iy: number): number {
  return fract(Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Smooth 2D value noise in [0, 1] matching the GPU shader math. */
export function valueNoise2D(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

/** 4-octave rotated FBM matching the WebGL fragment shader. */
export function fbm2D(x: number, y: number): number {
  let value = 0;
  let amp = 0.5;
  let px = x;
  let py = y;
  for (let i = 0; i < 4; i++) {
    value += amp * valueNoise2D(px, py);
    // 2D octave rotation avoids axis-aligned grid artifacts.
    const nx = 0.8 * px - 0.6 * py + 1.7;
    const ny = 0.6 * px + 0.8 * py + 9.2;
    px = nx * 2.02;
    py = ny * 2.02;
    amp *= 0.5;
  }
  return value;
}

export interface DitherFieldSampleParams {
  uvX: number;
  uvY: number;
  width: number;
  height: number;
  time: number;
  scale: number;
  warp: number;
  angle: number;
  sweep: number;
  seed: number;
  pointerX: number;
  pointerY: number;
  pointerStrength: number;
  radius: number;
  follow: number;
}

/** Evaluates the domain-warped scalar field + directional sweep at top-down UV (uvX, uvY) in [0, 1]. */
export function sampleDitherField(p: DitherFieldSampleParams): number {
  const aspect = p.height > 0 ? p.width / p.height : 1;
  let px = (p.uvX - 0.5) * aspect * 1.9 * p.scale;
  let py = (p.uvY - 0.5) * 1.9 * p.scale;

  let pointerLift = 0;
  if (p.pointerStrength > 0.001 && p.follow > 0.001) {
    const dxCss = (p.uvX - p.pointerX) * p.width;
    const dyCss = (p.uvY - p.pointerY) * p.height;
    const dist = Math.hypot(dxCss, dyCss) / Math.max(1, p.radius);
    if (dist < 1) {
      const falloff = (1 - dist) * (1 - dist);
      const force = falloff * p.pointerStrength * p.follow;
      const len = Math.max(1, Math.hypot(dxCss, dyCss));
      const nx = dxCss / len;
      const ny = dyCss / len;
      // Swirl tangentially and push radially outward from pointer.
      px += (-ny * 0.52 + nx * 0.34) * force;
      py += (nx * 0.52 + ny * 0.34) * force;
      pointerLift = force * 0.14;
    }
  }

  const [sox, soy] = seedOffset(p.seed);
  const t = p.time * 0.22;
  const sx = px + sox;
  const sy = py + soy;

  const qx = fbm2D(sx + t * 0.28, sy - t * 0.22);
  const qy = fbm2D(sx + 5.2 - t * 0.24, sy + 1.3 + t * 0.26);

  const w1 = 1.35 * p.warp;
  const rx = fbm2D(sx + w1 * qx + 1.7 + t * 0.22, sy + w1 * qy + 9.2 - t * 0.18);
  const ry = fbm2D(sx + w1 * qx + 8.3 - t * 0.19, sy + w1 * qy + 2.8 + t * 0.21);

  const w2 = 1.25 * p.warp;
  const n = fbm2D(sx + w2 * rx + t * 0.12, sy + w2 * ry - t * 0.1);
  const ridge = Math.hypot(rx - 0.5, ry - 0.5) * 0.26 * Math.min(1, p.warp);
  const organic = smoothstep(0.16, 0.84, n + ridge - 0.06);

  const rad = (p.angle * Math.PI) / 180;
  const dirX = Math.cos(rad);
  const dirY = Math.sin(rad);
  const dirTerm = -((p.uvX - 0.5) * dirX + (p.uvY - 0.5) * dirY);

  const mixed = 0.5 + (organic - 0.5) * 0.92 + dirTerm * p.sweep * 0.92 + pointerLift;
  return Math.max(0, Math.min(1, mixed));
}

/**
 * Renders one crisp ordered-dither frame on Canvas 2D (fallback when WebGL is unavailable).
 * Draws at 1 pixel per dither cell into an offscreen buffer and blits with nearest-neighbor scaling.
 */
export function renderDitherGradient2D(
  ctx: CanvasRenderingContext2D,
  cellCanvas: HTMLCanvasElement,
  cellCtx: CanvasRenderingContext2D,
  widthCss: number,
  heightCss: number,
  dpr: number,
  time: number,
  pointerX: number,
  pointerY: number,
  pointerStrength: number,
  config: NormalizedDitherGradientConfig,
): void {
  const widthPx = Math.max(1, Math.round(widthCss * dpr));
  const heightPx = Math.max(1, Math.round(heightCss * dpr));
  const cellPx = Math.max(1, Math.round(config.pixelSize * dpr));
  const cols = Math.max(1, Math.ceil(widthPx / cellPx));
  const rows = Math.max(1, Math.ceil(heightPx / cellPx));

  if (cellCanvas.width !== cols || cellCanvas.height !== rows) {
    cellCanvas.width = cols;
    cellCanvas.height = rows;
  }

  const img = cellCtx.createImageData(cols, rows);
  const data = img.data;
  const palette255 = config.colors.map(
    ([r, g, b]) => [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)] as const,
  );
  const stopCount = palette255.length;

  for (let cy = 0; cy < rows; cy++) {
    const uvY = ((cy + 0.5) * cellPx) / heightPx;
    for (let cx = 0; cx < cols; cx++) {
      const uvX = ((cx + 0.5) * cellPx) / widthPx;
      const v = sampleDitherField({
        uvX,
        uvY,
        width: widthCss,
        height: heightCss,
        time,
        scale: config.scale,
        warp: config.warp,
        angle: config.angle,
        sweep: config.sweep,
        seed: config.seed,
        pointerX,
        pointerY,
        pointerStrength,
        radius: config.radius,
        follow: config.follow,
      });
      const thr = ditherThresholdAt(config.pattern, cx, cy);
      const idx = quantizeStopIndex(v, stopCount, thr);
      const col = palette255[idx];
      const off = (cy * cols + cx) * 4;
      data[off] = col[0];
      data[off + 1] = col[1];
      data[off + 2] = col[2];
      data[off + 3] = 255;
    }
  }

  cellCtx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, widthPx, heightPx);
  ctx.drawImage(cellCanvas, 0, 0, cols, rows, 0, 0, cols * cellPx, rows * cellPx);
}
