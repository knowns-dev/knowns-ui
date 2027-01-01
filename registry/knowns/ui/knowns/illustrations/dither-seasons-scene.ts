/** @registry part-of="dither-seasons" */
/**
 * The place itself: a mill pond behind a stone dam, drawn once per season into a grid of dithered cells. Everything is
 * measured in picture heights (y 0 at the top to 1 at the bottom, x 0 in the middle), so a phone sees the middle of the
 * same view and a wide page sees more of the banks. No DOM here: the same code paints a canvas or a test buffer.
 */
import { bayerMatrix, mulberry32 } from "../blocks/backgrounds/bg-utils";
import { cellNoise, packInk } from "../blocks/backgrounds/dither-cells";

export const SEASONS = ["spring", "summer", "autumn", "winter"] as const;
export type Season = (typeof SEASONS)[number];

/** What a cell is made of. Each material has its own ramp of inks per season. `a` to `j` are for a place to fill. */
export const M = { sky: 0, cloud: 1, ridge: 2, hill: 3, crop: 4, bank: 5, water: 6, stone: 7, bark: 8, leaf: 9, plaster: 10, roof: 11, glass: 12, wood: 13, snow: 14, hollow: 15, bloom: 16, reed: 17, fir: 18, ice: 19, straw: 20, picture: 21 } as const;
export type Mat = (typeof M)[keyof typeof M];
export type Ramp = readonly string[];
export interface Spot {
  x: number;
  y: number;
}
/** Fixed points of the view that the moving parts share with the drawing. */
export const PLACE = {
  /** The view is centred a touch left of x 0, so a square crop holds both the crown and the lever. */
  centre: 0.045,
  /** Lever: its pivot on the dam, and the length of the arm. */
  pivot: { x: 0.205, y: 0.822 },
  arm: 0.25,
  /** The sluice opening in the dam. */
  gate: { x0: -0.135, x1: -0.03, top: 0.862 },
  dam: 0.838,
  chimney: { x: 0.272, y: 0.337 },
  crown: { x: -0.3, y: 0.39, r: 0.2 },
} as const;

const BAYER = bayerMatrix(8);
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const TAU = Math.PI * 2;

/** Smooth value noise, 0 to 1. */
function noise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const u = x - xi;
  const v = y - yi;
  const su = u * u * (3 - 2 * u);
  const sv = v * v * (3 - 2 * v);
  const a = cellNoise(xi, yi, seed);
  const b = cellNoise(xi + 1, yi, seed);
  const c = cellNoise(xi, yi + 1, seed);
  const d = cellNoise(xi + 1, yi + 1, seed);
  return a + (b - a) * su + (c - a + (a - b - c + d) * su) * sv;
}

/* ── Inks ── */

/** Light to dark. Anything a season leaves out keeps the ink in BASE, because the place itself does not change. */
const BASE: Partial<Record<Mat, Ramp>> = {
  [M.sky]: ["#e6f1ee", "#c3dfe4", "#9ccbd9"],
  [M.cloud]: ["#ffffff", "#e3edf0", "#c0d3dc"],
  [M.ridge]: ["#a8c9b4", "#7dab98", "#5c8b80"],
  [M.hill]: ["#c3d977", "#93b957", "#648e44"],
  [M.crop]: ["#a7c65c", "#8a6a48", "#64492f"],
  [M.bank]: ["#b4d160", "#7fae48", "#4d803a", "#2f5a30"],
  [M.water]: ["#d8ecea", "#8fc3cc", "#4d8fa3", "#2c6478"],
  [M.stone]: ["#dcd6c8", "#b3ab9d", "#807a72", "#4e4b4a"],
  [M.bark]: ["#94745a", "#5f4638", "#36292a"],
  [M.leaf]: ["#fff6f4", "#f9ccd3", "#e78fa3", "#b95f7b"],
  [M.plaster]: ["#f7f0e0", "#e2d3b8", "#b59f86"],
  [M.roof]: ["#c97a58", "#a2553f", "#6d3834"],
  [M.glass]: ["#8fb0b8", "#3d5560"],
  [M.wood]: ["#b08a64", "#7c5a42", "#4a3530"],
  [M.snow]: ["#ffffff", "#e3ebf5", "#b4c4db", "#8598b8"],
  [M.hollow]: ["#46505a", "#22282f"],
  [M.bloom]: ["#fff3b0", "#f4c531"],
  [M.reed]: ["#a9c95c", "#5f8f3e", "#5a3b2a"],
  [M.fir]: ["#5f8f78", "#3d6b5b", "#274a44"],
  [M.ice]: ["#f3f8fb", "#cfdfea", "#a3bccf", "#7c98b1"],
  [M.straw]: ["#f3d684", "#d3a04c", "#8f6433"],
};

const TURN: Record<Season, Partial<Record<Mat, Ramp>>> = {
  spring: {},
  summer: {
    [M.sky]: ["#c9e9f2", "#86cbe8", "#4aa8d8"],
    [M.cloud]: ["#ffffff", "#e8f2f6", "#b3d0de"],
    [M.ridge]: ["#7fb295", "#558f7b", "#3a6f66"],
    [M.hill]: ["#a3c24f", "#6f9c3a", "#43742f"],
    [M.crop]: ["#fbe07a", "#e8b53c", "#b27a24"],
    [M.bank]: ["#9cbf45", "#62933a", "#386b2f", "#1f4727"],
    [M.water]: ["#bfe3ea", "#5fb0cb", "#2b7f9f", "#1b566f"],
    [M.leaf]: ["#a5cb4c", "#5f9a37", "#2f6b31", "#173f2a"],
    [M.reed]: ["#8fb548", "#46783a", "#5b3626"],
    [M.fir]: ["#4c8268", "#2f5f4d", "#1f423b"],
  },
  autumn: {
    [M.sky]: ["#fbe9c9", "#f3cd9f", "#dfa585"],
    [M.cloud]: ["#fdf1dc", "#e9c4a4", "#c99a8c"],
    [M.ridge]: ["#c5a27c", "#a07a66", "#775a57"],
    [M.hill]: ["#d9bb62", "#b08f45", "#7d6536"],
    [M.crop]: ["#e2c27c", "#b98d54", "#83603e"],
    [M.bank]: ["#cfb054", "#9d8440", "#6a5d33", "#40402b"],
    [M.water]: ["#ecdcc4", "#a9aca8", "#66798a", "#3f5268"],
    [M.leaf]: ["#ffc24d", "#ee8630", "#c44a26", "#7d2a26"],
    [M.reed]: ["#dcb96b", "#a67c42", "#5b3a2a"],
    [M.fir]: ["#6d8a69", "#48675a", "#2e4745"],
  },
  winter: {
    [M.sky]: ["#eceef2", "#d0d7e2", "#adb9cc"],
    [M.cloud]: ["#f4f5f8", "#d6dce6", "#b6c0d1"],
    [M.ridge]: ["#dfe5ee", "#b7c3d5", "#8c9bb4"],
    [M.hill]: ["#ffffff", "#e9eef6", "#c3cfe1"],
    [M.crop]: ["#ffffff", "#dbe3ee", "#a9987f"],
    [M.bank]: ["#ffffff", "#e6ecf5", "#bccadf", "#93a5c2"],
    [M.leaf]: ["#ffffff", "#e3ebf5", "#b4c4db", "#8598b8"],
    [M.bark]: ["#7d6d68", "#4c4145", "#2b272f"],
    [M.reed]: ["#cdb48a", "#94795a", "#5e4b40"],
    [M.fir]: ["#6c8c88", "#456664", "#2b4549"],
  },
};

type Rgb = [number, number, number];
export const hex = (s: string): Rgb => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
/** An ink after dark: the same colour under moonlight, cooler and lower, with the whites held up a little. */
export function nightInk([r, g, b]: Rgb): Rgb {
  const l = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
  const k = 0.27 + 0.38 * l * l;
  const mix = (v: number, m: number, add: number) => Math.round(Math.min(255, (v * 0.98 + l * 255 * 0.02) * k * m + add));
  return [mix(r, 0.9, 8), mix(g, 1, 14), mix(b, 1.18, 30)];
}
const NIGHT_SKY: Record<Season, Ramp> = {
  spring: ["#2c4468", "#1f3252", "#16243e"],
  summer: ["#2a5070", "#1c3a5a", "#132845"],
  autumn: ["#4b3f5e", "#322d4c", "#1f1f3a"],
  winter: ["#3d4a66", "#2b3650", "#1e273e"],
};
const NIGHT_CLOUD: Record<Season, Ramp> = {
  spring: ["#4d6a90", "#3d587c", "#2e466a"],
  summer: ["#54789a", "#3f6283", "#2b4a6a"],
  autumn: ["#6d5a78", "#574866", "#423753"],
  winter: ["#4b5a78", "#3f4d6a", "#33405c"],
};
export const packHex = (s: string, night = false): number => {
  const c = night ? nightInk(hex(s)) : hex(s);
  return packInk(c[0], c[1], c[2], 255);
};

/** Every ramp of a season as packed pixels. */
export function seasonInks(season: Season, night: boolean): Uint32Array[] {
  return (Object.values(M) as Mat[]).map((m) => {
    if (night && m === M.sky) return Uint32Array.from(NIGHT_SKY[season], (s) => packHex(s));
    if (night && m === M.cloud) return Uint32Array.from(NIGHT_CLOUD[season], (s) => packHex(s));
    if (m === M.glass && (night || season === "winter")) return Uint32Array.from(["#ffdf8a", "#f2a93b"], (s) => packHex(s));
    return Uint32Array.from(TURN[season][m] ?? BASE[m] ?? ["#808080"], (s) => packHex(s, night));
  });
}

/* ── The view, in cells ── */

export interface View {
  cols: number;
  rows: number;
  /** How far right of the middle x 0 stands. Left out, it is the mill pond's. */
  centre?: number;
  /** Radius of the dial, in picture heights, when it is not the usual one. */
  dial?: number;
}
/** The column of x 0. */
export const midCol = (v: View) => v.cols / 2 + (v.centre ?? PLACE.centre) * v.rows;
export const toX = (v: View, c: number) => (c + 0.5 - midCol(v)) / v.rows;

export interface Plate {
  /** Material of each cell. */
  mat: Uint8Array;
  /** The dithered ink of each cell, packed. */
  px: Uint32Array;
}

/** Sun height and place per season: high in summer, low and to the side in winter. The moon runs the other way round. */
export const SUN: Record<Season, { x: number; y: number }> = {
  spring: { x: 0.04, y: 0.2 },
  summer: { x: 0.1, y: 0.115 },
  autumn: { x: 0.345, y: 0.25 },
  winter: { x: 0.395, y: 0.335 },
};
export const MOON: Record<Season, { x: number; y: number }> = {
  spring: { x: 0.08, y: 0.2 },
  summer: { x: 0.37, y: 0.3 },
  autumn: { x: 0.2, y: 0.17 },
  winter: { x: 0.08, y: 0.115 },
};

const ridgeY = (x: number) => 0.485 - 0.035 * Math.sin(x * 3.1 + 0.6) - 0.018 * Math.sin(x * 7.3 + 2) - 0.006 * Math.sin(x * 17);
const hillY = (x: number) => 0.6 - 0.105 * Math.exp(-(((x - 0.26) / 0.36) ** 2)) - 0.035 * Math.exp(-(((x + 0.75) / 0.3) ** 2));
const hedgeY = (x: number) => 0.65 + 0.012 * Math.sin(x * 5 + 1) - 0.03 * smooth(0.25, 0.9, x);
/** The far shore of the pond, and where the near bank starts on the right. */
export const shoreY = (x: number) => 0.71 + 0.007 * Math.sin(x * 9) + 0.127 * smooth(-0.03, 0.115, x) + 0.02 * smooth(-0.6, -1.1, x);

/* ── The brush ── */

/** A tone from 0, the lightest ink, to 1. Null leaves the cell as it is. */
type Tone = number | ((x: number, y: number, c: number, r: number) => number | null);

/** Everything a place is drawn with, in world units, into one grid of cells. */
function createBrush(view: View) {
  const { cols, rows } = view;
  const mat = new Uint8Array(cols * rows);
  const tone = new Float32Array(cols * rows);
  const u = 1 / rows;
  const mid = midCol(view);
  const col = (x: number) => mid + x * rows;
  const put = (c: number, r: number, m: Mat, t: number) => {
    if (c < 0 || r < 0 || c >= cols || r >= rows) return;
    const i = r * cols + c;
    mat[i] = m;
    tone[i] = t;
  };
  /** Runs `f` on each cell of a world box with the cell's middle in world units. */
  const box = (x0: number, y0: number, x1: number, y1: number, f: (x: number, y: number, c: number, r: number) => void) => {
    const c0 = Math.max(0, Math.floor(col(x0)));
    const c1 = Math.min(cols - 1, Math.ceil(col(x1)));
    const r0 = Math.max(0, Math.floor(y0 * rows));
    const r1 = Math.min(rows - 1, Math.ceil(y1 * rows));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) f((c + 0.5 - mid) * u, (r + 0.5) * u, c, r);
  };
  const line = (x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, f: (side: number, along: number, c: number, r: number) => void) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const l2 = dx * dx + dy * dy || 1e-9;
    const l = Math.sqrt(l2);
    const pad = Math.max(w0, w1) + u;
    box(Math.min(x0, x1) - pad, Math.min(y0, y1) - pad, Math.max(x0, x1) + pad, Math.max(y0, y1) + pad, (x, y, c, r) => {
      const t = clamp01(((x - x0) * dx + (y - y0) * dy) / l2);
      const ex = x - x0 - dx * t;
      const ey = y - y0 - dy * t;
      const w = Math.max(u * 0.55, w0 + (w1 - w0) * t);
      if (ex * ex + ey * ey > w * w) return;
      f(((x - x0) * dy - (y - y0) * dx) / l / w, t, c, r);
    });
  };
  const cell = (m: Mat, t: Tone, x: number, y: number, c: number, r: number) => {
    const v = typeof t === "number" ? t : t(x, y, c, r);
    if (v !== null) put(c, r, m, clamp01(v));
  };
  const rect = (x0: number, y0: number, x1: number, y1: number, m: Mat, t: Tone) =>
    box(x0, y0, x1, y1, (x, y, c, r) => {
      if (x >= x0 && x < x1 && y >= y0 && y < y1) cell(m, t, x, y, c, r);
    });
  const disc = (cx: number, cy: number, rx: number, ry: number, m: Mat, t: Tone) =>
    box(cx - rx, cy - ry, cx + rx, cy + ry, (x, y, c, r) => {
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) cell(m, t, x, y, c, r);
    });
  /** A filled shape through its corners. */
  const poly = (pts: readonly (readonly [number, number])[], m: Mat, t: Tone) => {
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    box(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), (x, y, c, r) => {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i]!;
        const [xj, yj] = pts[j]!;
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      }
      if (inside) cell(m, t, x, y, c, r);
    });
  };
  /** Snow lying on a level edge, thicker here and thinner there. */
  const drift = (x0: number, x1: number, y: number, deep: number, seed = 78) =>
    box(x0, y - deep * 1.4, x1, y + u, (x, py, c, r) => {
      if (x < x0 || x > x1 || py > y + u * 0.5) return;
      const h = deep * (0.55 + 0.75 * noise(x * 24, 3, seed));
      if (py > y - Math.max(u, h)) put(c, r, M.snow, py > y - u * 0.6 ? 0.45 : 0.05);
    });
  /** A small figure from rows of letters, `w` wide with its feet at (x, y). Below 0 it faces the other way. */
  const sprite = (rowsOf: readonly string[], x: number, y: number, w: number, key: Record<string, readonly [Mat, number]>) => {
    const wide = rowsOf[0]!.length;
    const size = Math.abs(w) / wide;
    const high = rowsOf.length * size;
    box(x - Math.abs(w) / 2, y - high, x + Math.abs(w) / 2, y, (px, py, c, r) => {
      const k = Math.floor((px - x) / size + wide / 2);
      const l = rowsOf[Math.floor((py - y + high) / size)];
      const hit = key[l?.[w < 0 ? wide - 1 - k : k] ?? "."];
      if (hit) put(c, r, hit[0], hit[1]);
    });
  };
  const develop = (inks: Uint32Array[]): Plate => {
    const px = new Uint32Array(cols * rows);
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        const ramp = inks[mat[i]!]!;
        px[i] = ramp[Math.min(ramp.length - 1, Math.floor(clamp01(tone[i]!) * (ramp.length - 1) + BAYER[(r & 7) * 8 + (c & 7)]!))]!;
      }
    return { mat, px };
  };
  return { cols, rows, u, mid, col, put, box, line, rect, disc, poly, drift, sprite, develop };
}
type Brush = ReturnType<typeof createBrush>;

/* ── The tree ── */

interface Limb {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  w0: number;
  w1: number;
  depth: number;
}
interface Tuft {
  x: number;
  y: number;
  r: number;
  k: number;
}

/** One skeleton for the whole year: the leaves change, the branches never do. */
function growTree(): { limbs: Limb[]; tufts: Tuft[] } {
  const rnd = mulberry32(41);
  const limbs: Limb[] = [];
  const tufts: Tuft[] = [];
  const grow = (x: number, y: number, a: number, len: number, w: number, depth: number) => {
    const x1 = x + Math.sin(a) * len;
    const y1 = y - Math.cos(a) * len;
    const w1 = w * 0.7;
    limbs.push({ x0: x, y0: y, x1, y1, w0: w, w1, depth });
    if (depth >= 2 && (depth > 2 || rnd() > 0.35)) tufts.push({ x: x1, y: y1, r: 0.036 + rnd() * 0.018, k: rnd() });
    if (depth >= 6) return;
    const n = depth === 0 ? 3 : depth < 3 ? 2 + (rnd() > 0.6 ? 1 : 0) : 2;
    for (let i = 0; i < n; i++) {
      const spread = depth === 0 ? 0.74 : 0.52;
      const turn = (i / (n - 1) - 0.5) * 2 * spread + (rnd() - 0.5) * 0.34;
      // Outer twigs reach for the light: every turn is pulled a little back toward straight up.
      grow(x1, y1, (a + turn) * 0.93, len * (0.7 + rnd() * 0.16), w1 * (0.78 + rnd() * 0.16), depth + 1);
    }
  };
  grow(-0.3, 0.721, -0.05, 0.142, 0.0205, 0);
  return { limbs, tufts };
}
let tree: ReturnType<typeof growTree> | null = null;
/** Where the tree by the pond stands. */
const ROOT = { x: -0.3, y: 0.721 };

/* ── Drawing one season ── */

interface Look {
  /** Crown: size of a tuft, share of holes in it, whether it has leaves at all. */
  tuft: number;
  holes: number;
  shadow: number;
}
const LOOK: Record<Season, Look> = {
  spring: { tuft: 0.82, holes: 0.54, shadow: 0.5 },
  summer: { tuft: 1.3, holes: 0.07, shadow: 0.28 },
  autumn: { tuft: 0.8, holes: 0.62, shadow: 0.85 },
  winter: { tuft: 0, holes: 1, shadow: 1.15 },
};

/** The sky of a season: air, stars, and its own kind of cloud. */
function drawSky(b: Brush, season: Season, night: boolean, light: Spot): void {
  const { cols, rows, u, mid, col, put, box } = b;
  const winter = season === "winter";
  // Sky: darker overhead, light at the horizon.
  for (let r = 0; r < rows; r++) {
    const y = (r + 0.5) * u;
    for (let c = 0; c < cols; c++) {
      const x = (c + 0.5 - mid) * u;
      put(c, r, M.sky, clamp01(1 - y / 0.5) * (winter ? 0.8 : 1) + (noise(x * 3, y * 9, 3) - 0.5) * (winter ? 0.3 : 0.1));
    }
  }
  if (night) {
    const rnd = mulberry32(9);
    for (let i = 0; i < (winter ? 26 : 90); i++) {
      const x = (rnd() - 0.5) * 3.4;
      const y = rnd() ** 1.4 * 0.44;
      put(Math.floor(col(x)), Math.floor(y * rows), M.plaster, 0);
    }
  }
  drawClouds();

  function drawClouds() {
    const puff = (x: number, y: number, list: readonly (readonly [number, number, number])[], flat: number) => {
      for (const [dx, dy, r0] of list)
        box(x + dx - r0, y + dy - r0, x + dx + r0, Math.min(flat, y + dy + r0), (px, py, c, r) => {
          const nx = (px - x - dx) / r0;
          const ny = (py - y - dy) / r0;
          const edge = 1 + (noise(px * 60, py * 60, 5) - 0.5) * 0.18;
          if (nx * nx + ny * ny > edge || py > flat) return;
          put(c, r, M.cloud, clamp01(0.3 + ny * 0.42 - nx * 0.16 * Math.sign(light.x - x || 1) + smooth(flat - 0.03, flat, py) * 0.4));
        });
    };
    if (season === "summer") {
      puff(0.56, 0.2, [[-0.13, 0.03, 0.05], [0.13, 0.035, 0.045], [-0.055, -0.01, 0.07], [0.05, -0.03, 0.085], [0, 0.04, 0.06]], 0.245);
      puff(-0.66, 0.2, [[-0.09, 0.02, 0.04], [0, -0.01, 0.062], [0.08, 0.02, 0.045]], 0.235);
      puff(0.93, 0.31, [[-0.07, 0.01, 0.035], [0, -0.01, 0.05], [0.07, 0.015, 0.035]], 0.335);
    } else if (season === "spring") {
      puff(0.36, 0.12, [[-0.06, 0.008, 0.022], [0, 0, 0.032], [0.055, 0.008, 0.024]], 0.136);
      puff(0.62, 0.27, [[-0.05, 0.004, 0.02], [0.01, 0, 0.028], [0.06, 0.006, 0.02]], 0.282);
      puff(-0.72, 0.16, [[-0.05, 0.004, 0.022], [0, 0, 0.03], [0.05, 0.006, 0.02]], 0.176);
    } else {
      if (night && winter) return; // a clear, cold night
      // Autumn: long bars of cloud along the horizon. Winter: one low ceiling with ragged lower edge.
      box(-9, 0, 9, 0.46, (x, y, c, r) => {
        if (season === "autumn") {
          const bar = noise(x * 2.4 + 4, y * 21, 12);
          if (bar > 0.66 + Math.abs(y - 0.27) * 1.1) put(c, r, M.cloud, clamp01((y - 0.1) * 1.2 + (0.9 - bar)));
        } else {
          const lid = 0.12 + 0.07 * noise(x * 2.2, 1, 8) + 0.03 * noise(x * 9, 2, 8);
          if (y < lid) put(c, r, M.cloud, clamp01(0.35 + (y / lid) * 0.5 + (noise(x * 5, y * 16, 6) - 0.5) * 0.7));
        }
      });
    }
  }
}

/** The tree in a season. */
function drawTree(b: Brush, season: Season, light: Spot): void {
  const look = LOOK[season];
  const { u, put, box, line } = b;
  const winter = season === "winter";
  tree ??= growTree();
  const { limbs, tufts } = tree;
  const crown = PLACE.crown;
  const dirX = light.x - crown.x;
  const dirY = light.y - crown.y;
  const dl = Math.hypot(dirX, dirY) || 1;
  const lx = dirX / dl;
  const ly = dirY / dl;
  const limb = (b: Limb) => {
    line(b.x0, b.y0, b.x1, b.y1, b.w0, b.w1, (side, along, c, r) => {
      const flat = Math.abs(b.x1 - b.x0) > Math.abs(b.y1 - b.y0) * 0.45;
      const lee = side * Math.sign(b.x1 - b.x0 || 1);
      if (winter && b.depth > 0 && flat && lee > (b.w0 > u * 1.4 ? 0.1 : -0.1)) return put(c, r, M.snow, 0.1);
      put(c, r, M.bark, clamp01(0.62 - side * 0.35 * Math.sign(lx) + (b.depth === 0 ? (noise(c * 0.6, along * 9, 51) - 0.5) * 0.7 : 0)));
    });
  };
  const clump = (t: Tuft, i: number, back: boolean) => {
    const rad = t.r * look.tuft * (back ? 1.12 : 1);
    const crownX = (t.x - crown.x) / crown.r;
    const crownY = (t.y - crown.y) / crown.r;
    box(t.x - rad * 1.25, t.y - rad * 1.25, t.x + rad * 1.25, t.y + rad * 1.25, (x, y, c, r) => {
      const nx = (x - t.x) / rad;
      const ny = (y - t.y) / rad;
      const d = nx * nx + ny * ny;
      if (d > 0.72 + 0.6 * noise(x * 95, y * 95, 60)) return;
      if (noise(x * 120 + i, y * 120, 61) < look.holes * (0.55 + d * 0.75)) return;
      const lit = (nx * lx + ny * ly) * 0.3 + (crownX * lx + crownY * ly) * 0.24;
      put(c, r, M.leaf, clamp01((back ? 0.78 : 0.44) - lit + (noise(x * 150, y * 150, 62) - 0.5) * 0.5 + (t.k - 0.5) * 0.16));
    });
  };
  if (look.tuft) tufts.forEach((t, i) => t.k < 0.45 && clump(t, i, true));
  // Roots spread into the bank.
  line(-0.3, 0.708, -0.336, 0.727, 0.013, 0.003, (_, __, c, r) => put(c, r, M.bark, 0.8));
  line(-0.3, 0.708, -0.266, 0.726, 0.013, 0.003, (_, __, c, r) => put(c, r, M.bark, 0.7));
  limbs.forEach(limb);
  if (look.tuft) tufts.forEach((t, i) => t.k >= 0.45 && clump(t, i, false));
  if (winter) box(ROOT.x - 0.06, 0.714, ROOT.x + 0.06, 0.736, (x, y, c, r) => ((x - ROOT.x) / (0.05)) ** 2 + ((y - 0.731) / (0.012)) ** 2 < 1 && put(c, r, M.snow, 0.3));
}

export function bakeSeason(season: Season, view: View, night: boolean, inks = seasonInks(season, night)): Plate {
  const b = createBrush(view);
  const { rows, u, col, put, box, line } = b;
  const s = SEASONS.indexOf(season);
  const winter = season === "winter";
  const look = LOOK[season];
  const light = night ? MOON[season] : SUN[season];
  drawSky(b, season, night, light);

  // The far ridge, with its firs. Firs keep their needles; winter only loads them.
  box(-9, 0.4, 9, 0.7, (x, y, c, r) => {
    const top = ridgeY(x);
    if (y > top) put(c, r, M.ridge, clamp01(0.75 - (y - top) * 7 + (noise(x * 30, y * 60, 2) - 0.5) * 0.5));
  });
  const firs = mulberry32(77);
  for (let i = 0; i < 46; i++) {
    const x = -1.6 + i * 0.07 + firs() * 0.05;
    const h = 0.032 + firs() * 0.034;
    if (firs() < 0.3) continue;
    const base = ridgeY(x) + 0.012;
    box(x - 0.02, base - h, x + 0.02, base, (px, py, c, r) => {
      const v = (py - base + h) / h;
      const w = 0.0035 + 0.0125 * v * (0.72 + 0.28 * ((v * 4) % 1));
      if (Math.abs(px - x) > w) return;
      const snowy = winter && (v * 4) % 1 < 0.55 && noise(px * 200, i, 4) > 0.25;
      put(c, r, snowy ? M.snow : M.fir, snowy ? 0.2 : clamp01(0.5 - ((px - x) / w) * 0.45 * Math.sign(light.x - x || 1)));
    });
  }

  // The hill, and the field on its slope.
  box(-9, 0.45, 9, 0.72, (x, y, c, r) => {
    const top = hillY(x);
    if (y < top) return;
    const d = y - top;
    put(c, r, M.hill, clamp01(0.12 + d * 3.2 + (noise(x * 14, y * 40, 11) - 0.5) * 0.55 - (light.x - x) * 0.1));
  });
  const fieldX = (y: number) => [-0.115 - (y - 0.55) * 0.55, 0.43 + (y - 0.55) * 1.3] as const;
  box(-0.3, 0.535, 0.7, 0.66, (x, y, c, r) => {
    const top = Math.max(hillY(x) + 0.008, 0.552 + 0.012 * Math.sin(x * 6 + 1));
    const bottom = hedgeY(x) - 0.004;
    const [l, rgt] = fieldX(y);
    if (y < top || y > bottom || x < l || x > rgt) return;
    const v = (y - top) / (bottom - top);
    // Furrows run up the slope to one point beyond the crest.
    const row = (x - 0.16) / (y - 0.36);
    const furrow = 0.5 + 0.5 * Math.cos(row * 46);
    let t: number;
    if (season === "spring") t = furrow > 0.55 && noise(x * 130, y * 150, 4) > 0.3 ? 0 : 0.62 + v * 0.3;
    else if (season === "summer") t = clamp01(0.12 + furrow * 0.3 + noise(x * 170, y * 46, 5) * 0.5);
    else if (season === "autumn") t = clamp01(0.42 + (furrow > 0.5 ? 0.42 : 0) + (noise(x * 90, y * 90, 6) - 0.5) * 0.35);
    else t = furrow > 0.86 && noise(x * 60, y * 60, 7) > 0.42 ? 0.95 : 0.12 + (1 - furrow) * 0.3;
    put(c, r, M.crop, t);
  });
  if (season === "autumn")
    for (const [bx, by, br] of [[0.005, 0.594, 0.0205], [0.335, 0.58, 0.0175], [0.43, 0.615, 0.0225]] as const) {
      box(bx - br * 2, by + br * 0.5, bx + br * 1.2, by + br * 1.25, (x, y, c, r) => {
        if (((x - bx + br * 0.4) / (br * 1.6)) ** 2 + ((y - by - br * 0.85) / (br * 0.4)) ** 2 < 1) put(c, r, M.crop, 1);
      });
      box(bx - br, by - br, bx + br, by + br, (x, y, c, r) => {
        const d = Math.hypot(x - bx, y - by) / br;
        if (d > 1) return;
        put(c, r, M.straw, d > 0.86 && y > by - br * 0.3 ? 1 : clamp01((0.5 + 0.5 * Math.sin(d * 15)) * 0.4 + 0.12 + (y - by) / br / 3));
      });
    }

  // The near bank: grass down to the pond, and to the dam on the right.
  const shadowDir = light.x > PLACE.crown.x ? -1 : 1;
  box(-9, 0.6, 9, 0.86, (x, y, c, r) => {
    const top = hedgeY(x);
    if (y < top) return;
    const d = (y - top) / 0.2;
    let t = 0.2 + d * 0.3 + (noise(x * 26, y * 70, 21) - 0.5) * 0.6;
    if (winter) t = 0.08 + d * 0.22 + (noise(x * 7, y * 26, 22) - 0.5) * 0.5;
    // The hedge, a darker lip along the top.
    const hedge = 0.011 + 0.01 * noise(x * 40, 1, 23);
    if (y < top + hedge) t = winter ? (y < top + hedge * 0.55 ? 0 : 0.95) : 0.9;
    const sx = (x - PLACE.crown.x - shadowDir * look.shadow * 0.16) / (0.12 + look.shadow * 0.14);
    const sy = (y - 0.712) / 0.02;
    const sh = 1 - (sx * sx + sy * sy) + (noise(x * 50, y * 70, 24) - 0.5) * 0.7;
    if (sh > 0) t += winter ? 0.42 : 0.5;
    put(c, r, M.bank, clamp01(t));
  });

  // Cottage.
  drawHouse();
  function drawHouse() {
    const x0 = 0.13;
    const x1 = 0.305;
    const y0 = 0.452;
    const y1 = 0.542;
    const peak = 0.372;
    const cx = PLACE.chimney.x;
    const lit = Math.sign(light.x - 0.22 || 1);
    box(cx - 0.012, PLACE.chimney.y, cx + 0.012, 0.42, (x, y, c, r) => {
      if (Math.abs(x - cx) > (y < PLACE.chimney.y + 0.01 ? 0.0125 : 0.0095)) return;
      const cap = winter && y < PLACE.chimney.y + 0.007;
      put(c, r, cap ? M.snow : M.stone, cap ? 0 : clamp01(0.55 - ((x - cx) / 0.01) * 0.3 * lit));
    });
    box(x0, y0, x1, y1 + 0.012, (x, y, c, r) => {
      if (y > hillY(x) + 0.043) return;
      put(c, r, y > y1 - 0.012 ? M.stone : M.plaster, y > y1 - 0.012 ? 0.6 : clamp01(0.22 + smooth(y0 + 0.016, y0, y) * 0.7 + (noise(x * 40, y * 40, 31) - 0.5) * 0.3 - ((x - 0.22) / 0.1) * 0.12 * lit));
    });
    // Roof: hipped, its lower edge carried past the walls.
    box(x0 - 0.02, peak, x1 + 0.02, y0 + 0.01, (x, y, c, r) => {
      const v = (y - peak) / (y0 + 0.008 - peak);
      const l = x0 + 0.042 - v * 0.058;
      const g = x1 - 0.042 + v * 0.058;
      if (v < 0 || v > 1 || x < l || x > g) return;
      const course = (v * 7) % 1;
      const slab = noise(Math.floor((x + Math.floor(v * 7) * 0.006) * 90), Math.floor(v * 7), 33);
      if (winter && (v < 0.8 + 0.12 * noise(x * 60, 1, 34) || course < 0.3)) put(c, r, M.snow, clamp01(0.1 + v * 0.35 - ((x - 0.22) / 0.1) * 0.2 * lit));
      else put(c, r, M.roof, clamp01(0.3 + (course > 0.72 ? 0.45 : 0) + (slab - 0.5) * 0.4 - ((x - 0.22) / 0.1) * 0.15 * lit));
    });
    const pane = (px: number, py: number, w: number, h: number) =>
      box(px - w - 0.006, py - h - 0.006, px + w + 0.006, py + h + 0.006, (x, y, c, r) => {
        const inX = Math.abs(x - px) < w;
        const inY = Math.abs(y - py) < h;
        const bar = Math.abs(x - px) < u * 0.6 || Math.abs(y - py) < u * 0.6;
        if (inX && inY) put(c, r, bar ? M.wood : M.glass, bar ? 0.9 : clamp01((y - py + h) / h / 3));
        else if (Math.abs(x - px) < w + 0.0045 && Math.abs(y - py) < h + 0.0045) put(c, r, winter && y > py + h ? M.snow : M.wood, winter && y > py + h ? 0 : 0.75);
      });
    pane(0.163, 0.489, 0.0125, 0.0135);
    pane(0.272, 0.489, 0.0125, 0.0135);
    box(0.206, 0.474, 0.232, y1, (x, y, c, r) => {
      const arch = y > 0.484 || (x - 0.219) ** 2 + (y - 0.485) ** 2 < 0.0125 ** 2;
      if (arch && Math.abs(x - 0.219) < 0.0125) put(c, r, M.wood, x > 0.2275 || x < 0.2105 ? 1 : 0.45);
    });
  }

  // The pond.
  box(-9, 0.7, 0.2, PLACE.dam + u, (x, y, c, r) => {
    const top = shoreY(x);
    if (y < top) return;
    const d = clamp01((y - top) / 0.11);
    if (y < top + 0.007) return put(c, r, winter ? M.snow : M.bank, winter ? 0.75 : 1);
    if (winter) {
      const drift = noise(x * 6, y * 34, 41);
      const crack = Math.abs(noise(x * 9 + y * 14, y * 30, 42) - 0.5) < 0.012 + 0.006 * d;
      if (drift > 0.68) put(c, r, M.snow, 0.15);
      else put(c, r, M.ice, clamp01(crack ? 1 : 0.62 - d * 0.35 + (noise(x * 5, y * 60, 43) - 0.5) * 0.5));
    } else put(c, r, M.water, clamp01(0.85 - d * 0.42));
  });
  if (season === "summer") {
    for (const [px, py, pr] of [[-0.44, 0.79, 0.024], [-0.385, 0.808, 0.019], [-0.5, 0.812, 0.017], [-0.2, 0.775, 0.014], [-0.62, 0.79, 0.02], [-0.75, 0.807, 0.022], [-0.235, 0.812, 0.02]] as const)
      box(px - pr, py - pr * 0.4, px + pr, py + pr * 0.4, (x, y, c, r) => {
        const a = (x - px) / pr;
        const b = (y - py) / (pr * 0.36);
        if (a * a + b * b > 1 || (a > 0.15 && Math.abs(b) < a * 0.35)) return;
        put(c, r, M.leaf, clamp01(0.32 + b * 0.35));
      });
    for (const [px, py] of [[-0.45, 0.779], [-0.228, 0.803], [-0.74, 0.797]] as const) box(px - 0.007, py - 0.006, px + 0.007, py + 0.005, (x, y, c, r) => Math.abs(x - px) / 0.007 + Math.abs(y - py) / 0.0055 < 1.1 && put(c, r, M.plaster, 0));
  }
  if (season === "autumn" || season === "spring") {
    const rnd = mulberry32(120 + s);
    for (let i = 0; i < (season === "autumn" ? 74 : 40); i++) {
      const x = -0.3 + (rnd() + rnd() - 1) * 0.52;
      const y = 0.742 + rnd() * 0.09;
      if (x > -0.02 || y < shoreY(x) + 0.012) continue;
      const c = Math.floor(col(x));
      const r = Math.floor(y * rows);
      const t = rnd();
      put(c, r, M.leaf, t * 0.8);
      if (season === "autumn") put(c + 1, r, M.leaf, t * 0.8);
    }
  }

  drawTree(b, season, light);

  // What grows on the near bank.
  const rnd = mulberry32(300);
  for (let i = 0; i < 150; i++) {
    const x = -0.85 + rnd() * 1.9;
    const v = rnd();
    const y = 0.7 + v * 0.135;
    const pick = rnd();
    const lean = (rnd() - 0.5) * 0.012;
    if (y > shoreY(x) - 0.006 || y < hedgeY(x) + 0.035) continue;
    if (season === "spring" && i % 2) {
      put(Math.floor(col(x)), Math.floor(y * rows), M.bloom, pick);
      if (pick > 0.4) put(Math.floor(col(x)) + 1, Math.floor(y * rows), M.bloom, 1);
      put(Math.floor(col(x)), Math.floor(y * rows) + 1, M.bank, 1);
    } else if (season === "summer" || (season === "autumn" && i % 3 === 0)) {
      const h = (season === "summer" ? 0.022 : 0.014) * (0.6 + v);
      line(x, y, x + lean, y - h, 0, 0, (_, a, c, r) => put(c, r, season === "summer" ? M.bank : M.reed, season === "summer" ? 0.95 - a * 0.95 : 0.4));
    }
    if (season === "autumn") {
      const near = Math.exp(-(((x + 0.2) / 0.32) ** 2));
      if (pick < 0.3 + near) {
        put(Math.floor(col(x)), Math.floor(y * rows), M.leaf, pick * 0.8);
        put(Math.floor(col(x)) + 1, Math.floor(y * rows), M.leaf, pick * 0.8);
      }
    }
  }
  if (season === "autumn") {
    const drop = mulberry32(310);
    for (let i = 0; i < 150; i++) {
      const x = -0.3 + (drop() + drop() + drop() - 1.5) * 0.24;
      const y = 0.7 + drop() * 0.024;
      put(Math.floor(col(x)), Math.floor(y * rows), M.leaf, drop() * 0.8);
      put(Math.floor(col(x)) + 1, Math.floor(y * rows), M.leaf, drop() * 0.8);
    }
  }

  drawDam();
  function drawDam() {
    const g = PLACE.gate;
    const top = PLACE.dam;
    box(-9, top, 9, 1, (x, y, c, r) => {
      const open = x > g.x0 && x < g.x1 && y > g.top;
      if (open) return put(c, r, M.hollow, clamp01(0.25 + (y - g.top) * 6 + (noise(x * 60, y * 30, 71) - 0.5) * 0.4));
      if (y < top + 0.026) {
        // Coping: long flat stones.
        const joint = Math.abs((((x + 5) * 7.2) % 1) - 0.5) > 0.5 - u * 5;
        return put(c, r, M.stone, y < top + u * 1.5 ? 0 : joint ? 0.95 : 0.2 + smooth(top + 0.014, top + 0.026, y) * 0.5 + (noise(x * 50, y * 90, 72) - 0.5) * 0.3);
      }
      const course = Math.floor((y - top - 0.026) / 0.031);
      const inC = ((y - top - 0.026) / 0.031) % 1;
      const wide = 11.5 + (course % 3) * 1.7;
      const pos = (x + 5) * wide + (course % 2) * 0.5 + course * 0.23;
      const inS = pos % 1;
      const block = cellNoise(Math.floor(pos), course, 73);
      const mortar = inC > 1 - 0.13 || inS > 1 - 0.0045 * wide;
      const damp = smooth(0.9, 1.01, y) * 0.34 + (Math.abs(x - (g.x0 + g.x1) / 2) < 0.12 ? 0.12 : 0);
      const moss = !winter && noise(x * 12, y * 12, 74) * 0.55 + noise(x * 110, y * 110, 80) * 0.45 > 0.86 - damp - (mortar ? 0.12 : 0);
      if (moss) return put(c, r, M.bank, clamp01(0.55 + block * 0.3 + (mortar ? 0.2 : 0)));
      put(c, r, M.stone, mortar ? 1 : clamp01(0.32 + block * 0.36 + (inC > 0.7 ? 0.18 : inC < 0.18 ? -0.16 : 0) + (noise(x * 70, y * 70, 75) - 0.5) * 0.35));
    });
    // Gate frame: two posts and a beam.
    const post = (x: number) => box(x - 0.0105, 0.735, x + 0.0105, 1, (px, py, c, r) => Math.abs(px - x) < 0.0095 && put(c, r, M.wood, clamp01(0.5 - ((px - x) / 0.0095) * 0.4 + (noise(px * 200, py * 22, 76) - 0.5) * 0.5)));
    post(g.x0 - 0.004);
    post(g.x1 + 0.004);
    box(g.x0 - 0.03, 0.73, g.x1 + 0.03, 0.752, (_, y, c, r) => put(c, r, M.wood, y > 0.746 ? 1 : 0.35 + (noise(c * 0.12, y * 200, 77) - 0.5) * 0.5));
    if (!winter) return;
    // Snow lies on whatever faces up: the coping, the beam, the ledges of the stones.
    box(-9, top - 0.03, 9, top + 0.03, (x, y, c, r) => {
      if (x > g.x0 - 0.014 && x < g.x1 + 0.014) return;
      const h = 0.016 + 0.014 * noise(x * 13, 3, 78);
      if (y > top - h && y < top + 0.01 + 0.016 * noise(x * 26, 4, 79)) put(c, r, M.snow, smooth(top + 0.002, top + 0.026, y) * 0.8);
    });
    box(g.x0 - 0.032, 0.714, g.x1 + 0.032, 0.735, (x, y, c, r) => {
      const at = (g.x0 + g.x1) / 2;
      if (y > 0.733 - 0.014 * Math.sqrt(clamp01(1 - ((x - at) / 0.084) ** 2))) put(c, r, M.snow, y > 0.729 ? 0.5 : 0);
    });
    const drip = mulberry32(88);
    for (let i = 0; i < 9; i++) {
      const x = g.x0 + 0.01 + (i / 8.4) * (g.x1 - g.x0 - 0.01);
      const h = 0.018 + drip() * 0.05;
      box(x - 0.006, 0.95, x + 0.006, 0.95 + h, (px, py, c, r) => Math.abs(px - x) < 0.0055 * (1 - (py - 0.95) / h) && put(c, r, M.ice, clamp01((px - x) * 90 + 0.3)));
    }
  }

  // Reeds where the pond meets the dam: shoots, cattails, straw, stubs in snow.
  const reeds = mulberry32(501);
  for (let i = 0; i < 30; i++) {
    const right = i % 3 === 0;
    const x = right ? 0.01 + reeds() * 0.07 : -0.5 - reeds() * 0.34;
    const full = 0.06 + reeds() * 0.075;
    const lean = (reeds() - 0.5) * 0.03;
    const k = reeds();
    const y = right ? 0.836 : 0.825 + reeds() * 0.013;
    const h = full * [0.4, 1, 0.86, 0.36][s]!;
    const bend = season === "autumn" ? lean * 2.2 : winter ? lean * 1.6 : lean;
    line(x, y, x + bend, y - h, u * 0.5, u * 0.5, (_, a, c, r) => put(c, r, M.reed, clamp01(0.5 - a * 0.5)));
    if ((season === "summer" || season === "autumn") && k > 0.4) line(x + bend * 0.78, y - h * 0.78, x + bend * 0.95, y - h * 0.97, 0.0042, 0.0042, (_, __, c, r) => put(c, r, M.reed, 1));
    if (winter && k > 0.5) put(Math.floor(col(x + bend)), Math.floor((y - h) * rows), M.snow, 0);
  }

  return b.develop(inks);
}

/**
 * When each cell turns, 0 to 1 through a change: its rank in a coarse Bayer matrix (blocks of two cells, so the change
 * has its own grain next to the picture's) pushed later the further it stands from the lever.
 */
export function turningPoints(view: View, from: Spot = PLACE.pivot, reach = 1.15): Float32Array {
  const { cols, rows } = view;
  const out = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const d = Math.min(1, Math.hypot(toX(view, c) - from.x, (r + 0.5) / rows - from.y) / 1.05);
      out[r * cols + c] = (d * reach + BAYER[((r >> 1) & 7) * 8 + ((c >> 1) & 7)]!) / (1 + reach);
    }
  return out;
}

export { BAYER, clamp01, noise, smooth, TAU };

/** A place other than the pond. It comes ready drawn, four pictures by day and four by night on one fixed grid, and is turned by a dial. */
export interface Place {
  /** For screen readers. */
  label: string;
  /** Seasons in which something falls: 0 petals, 2 leaves, 3 snow. */
  falls: readonly number[];
  /** Where petals and leaves come from: the foot of the tree, and its size next to the one by the pond. */
  crown?: Spot & { k: number };
  picture(night: boolean): Promise<Plate[]>;
  /** What stands there until the picture is in. */
  ground: { day: string; night: string };
}
export const PICTURE = {
  cols: 320,
  rows: 200,
  inks: 26,
  /** Unpacks the four seasons: each its inks as RGB, then one ink a cell. */
  async open(packed: string): Promise<Plate[]> {
    const zipped = Uint8Array.from(atob(packed), (c) => c.charCodeAt(0));
    const raw = new Uint8Array(await new Response(new Blob([zipped]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
    const cells = PICTURE.cols * PICTURE.rows;
    const step = PICTURE.inks * 3 + cells;
    return SEASONS.map((_, s) => {
      const at = s * step;
      const inks = Uint32Array.from({ length: PICTURE.inks }, (_, k) => ((255 << 24) | (raw[at + k * 3 + 2]! << 16) | (raw[at + k * 3 + 1]! << 8) | raw[at + k * 3]!) >>> 0);
      // Nothing here is sky to the painter: the sun, the clouds and the stars are already in the picture.
      return { mat: new Uint8Array(cells).fill(M.picture), px: Uint32Array.from(raw.subarray(at + PICTURE.inks * 3, at + step), (k) => inks[k]!) };
    });
  },
};
