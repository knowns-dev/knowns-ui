/** @registry part-of="dither-seasons" */
/** The lever's mechanics and the moving half of the picture: sun, water, gate, smoke, what falls, and the lever itself. No DOM. */
import { isSettled, stepSpring, type SpringConfig } from "@/registry/knowns/lib/knowns/motion-utils";
import { mulberry32 } from "../blocks/backgrounds/bg-utils";
import { BAYER, M, MOON, PLACE, SEASONS, SUN, TAU, clamp01, midCol, noise, packHex, shoreY, smooth, toX, type Place, type Plate, type Season, type Spot, type View } from "./dither-seasons-scene";

/* ── The lever ── */

/** Notches 0 to 3 are the seasons. The arc runs on to a stop at 4: that last pull is the thaw, winter to spring. */
export const STOP = 4;
const SWEEP = 56;
/** Lean of the arm in degrees from upright, for a place on the arc. */
export const leverAngle = (at: number) => -SWEEP + (at / STOP) * SWEEP * 2;
export const leverAt = (deg: number) => ((deg + SWEEP) / (SWEEP * 2)) * STOP;

/** Let go: it drops into the notch. */
const SEAT: SpringConfig = { stiffness: 210, damping: 19, rest: 0.004 };
/** Thrown by a key, a tap or a prop: slow enough to watch the year turn. */
const THROW: SpringConfig = { stiffness: 52, damping: 11.5, rest: 0.004 };
/** Swinging home under its own weight, pawl lifted. */
const HOME: SpringConfig = { stiffness: 30, damping: 5, rest: 0.006 };

export interface Lever {
  /** Place on the arc, 0 to 4. */
  at: number;
  /** Speed, arc units per second. */
  v: number;
  target: number;
  held: boolean;
  /** Pawl lifted: past the thaw the arm swings home and the scene stays in spring. */
  free: boolean;
  /** Home from the thaw and still bouncing on the stop: the scene is spring, whatever the arm does. */
  landed: boolean;
  /** A season asked for while the arm is still on its way home. */
  next: number | null;
  spring: SpringConfig;
  /** A dial: the year goes round, so there are no stops and no thaw. */
  round?: boolean;
}
const wrap = (n: number) => ((n % STOP) + STOP) % STOP;
export const createDial = (season: number): Lever => ({ ...createLever(season), round: true });
export const createLever = (season: number): Lever => ({ at: season, v: 0, target: season, held: false, free: false, landed: false, next: null, spring: SEAT });

/** The season the lever is in, or will be in once it lands. */
export const seasonOf = (l: Lever): number => l.next ?? (l.free ? 0 : wrap(l.target));
/** The season nearest to where the arm is now. */
export const nearestSeason = (l: Lever): number => (l.free ? 0 : l.round ? wrap(Math.round(l.at)) : Math.round(Math.min(STOP, Math.max(0, l.at))) % STOP);

/** Sends the lever to a season. Winter to spring goes on through the stop, never back through the year. */
export function throwLever(l: Lever, season: number): void {
  if (l.held || seasonOf(l) === season) return;
  l.next = null;
  l.landed = false;
  l.spring = THROW;
  if (l.round) {
    // The short way round, and forward when both are as long.
    const step = wrap(season - l.target);
    l.target += step === STOP - 1 ? -1 : step;
  } else if (l.free) {
    l.spring = HOME;
    if (season) l.next = season;
  } else if (l.target === STOP) {
    if (season === STOP - 1) l.target = season;
    else l.next = season;
  } else l.target = season === 0 && l.target === STOP - 1 ? STOP : season;
}

export function grabLever(l: Lever): void {
  l.held = true;
  l.landed = false;
  l.v = 0;
  l.next = null;
}

/** Follows the hand 1:1, and gives a little past either end. */
export function dragLever(l: Lever, to: number): void {
  if (l.round) {
    l.at = to;
    return;
  }
  const give = (over: number) => 0.16 * Math.tanh(over / 0.5);
  l.at = to < 0 ? -give(-to) : to > STOP ? STOP + give(to - STOP) : to;
  if (l.free && l.at <= 0) l.free = false;
}

/** Lets go with the hand's speed. Returns the season it falls into. */
export function releaseLever(l: Lever, v: number): number {
  l.held = false;
  l.v = v;
  if (l.free) {
    l.target = 0;
    l.spring = HOME;
    return 0;
  }
  const to = Math.round(l.at + v * 0.1);
  l.target = l.round ? to : Math.min(STOP, Math.max(0, to));
  l.spring = SEAT;
  return wrap(l.target);
}

export const leverMoving = (l: Lever): boolean => l.held || l.free || l.at !== l.target || l.v !== 0;

/** One step of `dt` ms. With `still` (reduced motion) it lands at once. */
export function stepLever(l: Lever, dt: number, still = false): void {
  if (l.held || !leverMoving(l)) return;
  if (still) {
    l.at = l.target = seasonOf(l);
    l.v = 0;
    l.free = l.landed = false;
    l.next = null;
    return;
  }
  const s = stepSpring({ x: l.at, v: l.v }, l.target, dt, l.spring);
  l.at = s.x;
  l.v = s.v;
  if (l.round) {
    if (isSettled({ x: l.at, v: l.v }, l.target, l.spring)) {
      l.at = l.target = wrap(l.target);
      l.v = 0;
    }
    return;
  }
  // Iron on iron: both ends of the arc are hard stops that give a small rebound.
  if (l.at < 0 && l.v < 0) {
    l.at = 0;
    l.v *= -0.24;
    if (l.free) {
      l.free = false;
      l.landed = l.next === null;
      if (l.next !== null) {
        l.target = l.next;
        l.next = null;
        l.spring = THROW;
        l.v = 0;
      }
    }
  } else if (l.at > STOP && l.v > 0) {
    l.at = STOP;
    l.v *= -0.24;
  }
  if (!isSettled({ x: l.at, v: l.v }, l.target, l.spring)) return;
  l.at = l.target;
  l.v = 0;
  l.landed = false;
  if (l.target === STOP) {
    l.free = true;
    l.target = 0;
    l.spring = HOME;
  } else if (l.free) {
    l.free = false;
    if (l.next !== null) {
      l.target = l.next;
      l.next = null;
      l.spring = THROW;
    }
  }
}

export interface Change {
  from: number;
  to: number;
  /** 0 to 1 between the two. */
  f: number;
}
/** What the scene shows for a lever: a pure function of the arm, with a little slop around each notch. */
export function changeOf(l: Pick<Lever, "at" | "free"> & { landed?: boolean; round?: boolean }): Change {
  if (l.free || l.landed) return { from: 0, to: 0, f: 0 };
  const at = l.round ? wrap(l.at) : Math.min(STOP, Math.max(0, l.at));
  const i = Math.min(STOP - 1, Math.floor(at));
  const f = clamp01((at - i - 0.07) / 0.86);
  return { from: i, to: (i + 1) % STOP, f };
}

/* ── What falls ── */

export interface Flake {
  /** Season it belongs to: 0 petals, 2 leaves, 3 snow. */
  s: number;
  x: number;
  y: number;
  k: number;
  phase: number;
  floor: number;
}

/** The crown petals and leaves come from. The numbers are the tree by the pond, everything else is that tree moved and scaled. */
const crownOf = (spot?: Place["crown"]) => {
  const k = spot?.k ?? 1;
  return spot ? { x: spot.x, y: spot.y - 0.331 * k, k, floor: spot.y - 0.021 * k } : { x: PLACE.crown.x, y: PLACE.crown.y, k, floor: 0.7 };
};
type Crown = ReturnType<typeof crownOf>;

export function makeFall(view: View, falls: readonly number[] = [0, 2, 3], tree?: Place["crown"]): Flake[] {
  const crown = crownOf(tree);
  const rnd = mulberry32(1207);
  const half = view.cols / view.rows / 2;
  const out: Flake[] = [];
  const add = (s: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const f: Flake = { s, x: 0, y: 0, k: rnd(), phase: rnd() * TAU, floor: 1 };
      if (s === 3) {
        f.x = (rnd() * 2 - 1) * half;
        f.y = rnd();
      } else {
        settle(f, rnd, crown);
        f.y += rnd() * (f.floor - f.y);
        f.x += rnd() * 0.12;
      }
      out.push(f);
    }
  };
  if (falls.includes(0)) add(0, 30);
  if (falls.includes(2)) add(2, 24);
  if (falls.includes(3)) add(3, Math.round(130 * half));
  return out;
}
/** Back to a twig in the crown. */
function settle(f: Flake, rnd: () => number, crown: Crown) {
  const a = rnd() * TAU;
  const d = Math.sqrt(rnd()) * 0.17 * crown.k;
  f.x = crown.x + Math.cos(a) * d * 1.05;
  f.y = crown.y + Math.sin(a) * d * 0.7;
  f.floor = crown.floor + rnd() * 0.12;
}

/** `gust` is sideways wind on top of the breeze, from a fast swing of the lever. */
export function stepFall(fall: Flake[], dt: number, t: number, gust: number, half: number, rnd: () => number, tree?: Place["crown"]): void {
  const crown = crownOf(tree);
  for (const f of fall) {
    if (f.s === 3) {
      f.y += dt * (0.06 + f.k * 0.08);
      f.x += dt * (0.012 + Math.sin(t * 0.8 + f.phase) * 0.02 + gust * (0.5 + f.k * 0.5));
      if (f.y > 1) f.y -= 1;
      if (f.x > half) f.x -= half * 2;
      else if (f.x < -half) f.x += half * 2;
    } else {
      const leaf = f.s === 2;
      f.y += dt * (leaf ? 0.06 + 0.035 * Math.cos(t * 2.6 + f.phase * 2) : 0.042 + f.k * 0.02);
      f.x += dt * (0.03 + Math.sin(t * (leaf ? 1.3 : 0.9) + f.phase) * (leaf ? 0.085 : 0.03) + gust * 0.8);
      if (f.y > f.floor) settle(f, rnd, crown);
    }
  }
}

/* ── The dial ── */

/** Radius of the dial, in picture heights. */
export const DIAL = 0.082;
/** On a small picture the dial grows, so a finger does not cover it: 28 px of radius, up to 0.14 of the height. */
export const DIAL_TOUCH = { px: 28, most: 0.14 };
export const dialRadius = (height: number) => (height > 0 ? Math.max(DIAL, Math.min(DIAL_TOUCH.px / height, DIAL_TOUCH.most)) : DIAL);
/** The dial keeps to the lower right corner, whatever the width. */
export const dialSpot = (view: View): Spot => {
  const R = view.dial ?? DIAL;
  return { x: toX(view, view.cols - 0.5) - R - 0.035, y: 1 - R - 0.035 };
};
/** The bead's angle, clockwise from the top. A season sits in the middle of its quarter. */
export const dialAngle = (at: number) => (at + 0.5) * (Math.PI / 2);
const GLYPHS: Record<number, readonly (readonly string[])[]> = {
  7: [
    ["..#.#..", ".#####.", "###.###", ".#...#.", "###.###", ".#####.", "..#.#.."],
    ["...#...", ".#...#.", "..###..", "#.###.#", "..###..", ".#...#.", "...#..."],
    ["...#...", "..###..", "#.###.#", "#######", ".#####.", "...#...", "...#..."],
    ["...#...", ".#.#.#.", "..###..", "#######", "..###..", ".#.#.#.", "...#..."],
  ],
  5: [
    [".#.#.", "#####", ".#.#.", "#####", ".#.#."],
    ["#.#.#", ".###.", "#####", ".###.", "#.#.#"],
    ["..#..", "#####", "#####", ".###.", "..#.."],
    ["#.#.#", ".###.", "##.##", ".###.", "#.#.#"],
  ],
};

/* ── One frame ── */

const FLOW = [1, 0.2, 0.5, 0] as const;
const LIFT = [0.074, 0.012, 0.04, 0] as const;
const SMOKE = [0.3, 0, 0.55, 1] as const;
const SUN_INK: Record<Season, readonly string[]> = {
  spring: ["#fff6cf", "#ffe28a"],
  summer: ["#fffbe0", "#ffe063"],
  autumn: ["#fff2cc", "#ffb45e"],
  winter: ["#ffffff", "#fbeccb"],
};

export interface Paints {
  sun: Uint32Array[];
  moon: Uint32Array;
  iron: Uint32Array;
  red: Uint32Array;
  edge: number;
  fire: number;
  smoke: Uint32Array;
  /** Ground and sign of each quarter of the dial. */
  dial: Uint32Array[];
}
export function makePaints(night: boolean): Paints {
  const ramp = (list: readonly string[], n = night) => Uint32Array.from(list, (s) => packHex(s, n));
  return {
    dial: [["#f7b9c6", "#a83a60"], ["#7fb548", "#fff3a6"], ["#f0a03c", "#8a2f1c"], ["#dfe9f6", "#4d76ad"]].map((pair) => ramp(pair, false)),
    sun: SEASONS.map((s) => ramp(SUN_INK[s], false)),
    moon: ramp(["#fbf6e3", "#d9dbe6", "#b3bbd0"], false),
    iron: night ? ramp(["#a9b6cd", "#6b7a97", "#414d68"], false) : ramp(["#c9ced6", "#7e8794", "#4b525e"]),
    red: night ? ramp(["#f08a72", "#c8463a", "#7c2a34"], false) : ramp(["#ff9a80", "#dc3f2c", "#992420"]),
    edge: packHex(night ? "#0b1222" : "#23242b"),
    fire: packHex("#ffe98a"),
    smoke: night ? ramp(["#8593b0", "#66748f"], false) : ramp(["#ffffff", "#c3c9d3"]),
  };
}

export interface Frame {
  view: View;
  /** The four seasons, baked. Only the two in `change` have to be there. */
  plates: readonly (Plate | undefined)[];
  /** Ramps by season, then material. */
  inks: readonly Uint32Array[][];
  paints: Paints;
  turn: Float32Array;
  change: Change;
  lever: Pick<Lever, "at">;
  /** Seconds. */
  t: number;
  night: boolean;
  fall: readonly Flake[] | null;
  /** Snow lying on the lever, 0 to 1. */
  cap: number;
  /** The hand is on the lever, or over it. */
  hot: boolean;
  /** Another place than the pond. It has a dial instead of the lever. */
  place?: { live?: (k: Kit) => void };
}

/** What the moving parts of a place are painted with. */
export interface Kit {
  px: Uint32Array;
  view: View;
  t: number;
  night: boolean;
  seasonAt: (i: number) => number;
}

/** Birds in the sky, each a few cells: wings up, wings level. */
const BIRDS = [[0, 0], [-0.05, 0.022], [-0.075, -0.016], [-0.125, 0.034]] as const;
const WINGS = [[[-2, -1], [-1, 0], [0, 0], [1, 0], [2, -1]], [[-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0]]] as const;
const FEATHER = packHex("#3a3f4a");
/** A few birds cross the sky by day, `high` from the top, and stay away in winter. */
export const birds = (high: number) => ({ px, view, t, night, seasonAt }: Kit) => {
  if (night) return;
  const half = view.cols / view.rows / 2;
  const x = ((t * 0.045) % (half * 2 + 0.6)) - half - 0.1;
  BIRDS.forEach(([dx, dy], k) => {
    const c = Math.round((x + dx + half) * view.rows);
    const r = Math.round((high + dy + Math.sin(t * 0.7 + k) * 0.006) * view.rows);
    for (const [wx, wy] of WINGS[Math.sin(t * 9 + k * 1.9) > 0 ? 0 : 1]!) {
      const i = (r + wy) * view.cols + c + wx;
      if (c + wx >= 0 && c + wx < view.cols && seasonAt(i) !== 3) px[i] = FEATHER;
    }
  });
};

export function paintFrame(px: Uint32Array, fr: Frame): void {
  const { view, plates, inks, paints, turn, change, t, night } = fr;
  const { cols, rows } = view;
  const { from, to, f } = change;
  const A = plates[from]!;
  const B = plates[f > 0 ? to : from]!;
  const u = 1 / rows;
  const zero = midCol(view);
  const col = (x: number) => zero + x * rows;
  const mix = (v: readonly number[]) => v[from]! + (v[to]! - v[from]!) * f;

  if (f <= 0) px.set(A.px);
  else if (f >= 1) px.set(B.px);
  else {
    const a = A.px;
    const b = B.px;
    for (let i = 0; i < px.length; i++) px[i] = f > turn[i]! ? b[i]! : a[i]!;
  }
  const turned = (i: number) => f >= 1 || (f > 0 && f > turn[i]!);
  const matAt = (i: number) => (turned(i) ? B.mat[i]! : A.mat[i]!);
  const seasonAt = (i: number) => (turned(i) ? to : from);
  const bay = (c: number, r: number) => BAYER[(r & 7) * 8 + (c & 7)]!;
  const shade = (ramp: Uint32Array, tone: number, c: number, r: number) => ramp[Math.min(ramp.length - 1, Math.floor(clamp01(tone) * (ramp.length - 1) + bay(c, r)))]!;
  const box = (x0: number, y0: number, x1: number, y1: number, fn: (x: number, y: number, i: number, c: number, r: number) => void) => {
    const c0 = Math.max(0, Math.floor(col(x0)));
    const c1 = Math.min(cols - 1, Math.ceil(col(x1)));
    const r0 = Math.max(0, Math.floor(y0 * rows));
    const r1 = Math.min(rows - 1, Math.ceil(y1 * rows));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) fn((c + 0.5 - zero) * u, (r + 0.5) * u, r * cols + c, c, r);
  };

  // Sun or moon: one disc that climbs and sinks through the year, behind clouds, tree and hills.
  const path = night ? MOON : SUN;
  const S0 = path[SEASONS[from]!];
  const S1 = path[SEASONS[to]!];
  const sx = S0.x + (S1.x - S0.x) * f;
  const sy = S0.y + (S1.y - S0.y) * f;
  const sr = night ? 0.034 : 0.04;
  box(sx - sr, sy - sr, sx + sr, sy + sr, (x, y, i, c, r) => {
    const nx = (x - sx) / sr;
    const ny = (y - sy) / sr;
    if (nx * nx + ny * ny > 1 || matAt(i) !== M.sky) return;
    if (night) px[i] = shade(paints.moon, 0.1 + (noise(nx * 2.2 + 7, ny * 2.2 + 3, 5) > 0.58 ? 0.55 : 0) + nx * 0.18, c, r);
    else px[i] = shade(paints.sun[seasonAt(i)]!, 0.35 + ny * 0.55, c, r);
  });

  // The pond: the far bank upside down, broken by ripples. Ice is part of the baked season and stays put.
  function mirror() {
    const c1 = Math.min(cols - 1, Math.ceil(col(0.15)));
    const rDam = Math.ceil(PLACE.dam * rows);
    for (let c = 0; c <= c1; c++) {
      const x = (c + 0.5 - zero) * u;
      const shore = Math.floor(shoreY(x) * rows);
      for (let r = Math.max(0, shore); r < rDam; r++) {
        const i = r * cols + c;
        if (matAt(i) !== M.water) continue;
        const y = (r + 0.5) * u;
        const deep = (r - shore) * u;
        const wave = Math.sin(y * 230 - t * 1.7 + Math.sin(x * 11 + t * 0.4) * 1.4);
        const plate = turned(i) ? B : A;
        const water = inks[seasonAt(i)]![M.water]!;
        const glint = Math.sin(x * 34 + wave * 0.9 + t * 0.55) * Math.sin(y * 330 + x * 5 - t * 0.9);
        if (glint > 0.93 - deep * 0.6) {
          px[i] = water[0]!;
          continue;
        }
        const sc = Math.round(c + wave * (0.004 + deep * 0.07) * rows);
        const sRow = Math.round(shore - 2 - deep * rows * 2.6);
        // The mirror comes in flat strokes, whole near the bank and broken toward the dam.
        const stroke = noise(x * 8 + Math.sin(t * 0.35 + r) * 0.5, r * 0.71, 92);
        if (sc >= 0 && sc < cols && sRow >= 0 && stroke < 0.74 - deep * 2.4) {
          // Half its own colour and half the water, so the mirror never reads as land.
          px[i] = (((plate.px[sRow * cols + sc]! & 0xfefefe) >>> 1) + ((water[2]! & 0xfefefe) >>> 1) + 0xff000000) >>> 0;
        }
      }
    }
  }

  if (fr.place) fr.place.live?.({ px, view, t, night, seasonAt });
  else {
    paintSmoke(PLACE.chimney);
    mirror();
    paintGate();
  }

  function paintSmoke(from: Spot, size = 1) {
  // Smoke from the chimney.
  const smoke = mix(SMOKE);
  if (smoke > 0.02)
    for (let k = 0; k < 11; k++) {
      const life = (k / 11 + t * 0.055) % 1;
      const rad = (0.007 + life * 0.034) * size;
      const cx = from.x + life * life * 0.2 + Math.sin(life * 7 + t * 0.5) * 0.012 * life;
      const cy = from.y - 0.006 - life * 0.2;
      const thick = smoke * (1 - life) * 1.15 * smooth(0, 0.06, life);
      box(cx - rad, cy - rad, cx + rad, cy + rad, (x, y, i, c, r) => {
        const d = ((x - cx) ** 2 + (y - cy) ** 2) / (rad * rad);
        if (d < 1 && matAt(i) <= M.ridge && thick * (1.15 - d * 0.7) > bay(c + 3, r + 5)) px[i] = shade(paints.smoke, 0.3 + (y - cy) / rad / 2, c, r);
      });
    }
  }

  function paintGate() {
  // The gate board goes up and down with the lever, and the water with it.
  const g = PLACE.gate;
  const lift = mix(LIFT);
  const flow = mix(FLOW);
  const foot = 0.95 - lift;
  const mid = (g.x0 + g.x1) / 2;
  const half = (g.x1 - g.x0) / 2;
  if (flow > 0.03)
    box(g.x0, foot, g.x1, 1, (x, y, i) => {
      if (x < g.x0 || x > g.x1 || y < foot) return;
      const drop = (y - foot) / (1 - foot);
      const wide = half * (0.18 + 0.82 * Math.sqrt(flow)) * (0.94 + drop * 0.06);
      if (Math.abs(x - mid) > wide) return;
      const strand = noise(x * 150, y * 9 - t * 4.2, 90);
      if (strand > 0.45 + flow * 0.5) return;
      px[i] = inks[seasonAt(i)]![M.water]![drop > 0.9 && strand < 0.6 ? 0 : strand < 0.36 ? 0 : strand < 0.58 ? 1 : 2]!;
    });
  const boardTop = foot - 0.098;
  box(g.x0, boardTop - 0.13, g.x1, foot, (x, y, i, c, r) => {
    const s = seasonAt(i);
    if (y > boardTop && x > g.x0 + 0.004 && x < g.x1 - 0.004 && y < foot) {
      const plank = ((y - boardTop) / 0.0245) % 1;
      const strap = Math.abs(Math.abs(x - mid) - 0.03) < 0.0035;
      px[i] = strap ? shade(paints.iron, 0.75, c, r) : shade(inks[s]![M.wood]!, plank > 0.84 ? 1 : 0.3 + (noise(x * 40, y * 260, 91) - 0.5) * 0.7, c, r);
      if (s === 3 && y < boardTop + 0.007) px[i] = inks[3]![M.snow]![0]!;
    } else if (y <= boardTop && y > boardTop - 0.125 && Math.abs(x - mid) < Math.max(u, 0.0045)) px[i] = shade(paints.iron, x > mid ? 0.95 : (y * 95) % 1 > 0.5 ? 0.2 : 0.7, c, r);
  });
  }

  // What falls only falls where its season has arrived.
  const big = Math.max(1, Math.round(rows / 230));
  const dot = (c: number, r: number, w: number, h: number, s: number, ink: number) => {
    for (let y = r; y < r + h; y++)
      for (let x = c; x < c + w; x++) {
        const i = y * cols + x;
        if (x >= 0 && y >= 0 && x < cols && y < rows && seasonAt(i) === s) px[i] = ink;
      }
  };
  if (fr.fall)
    for (const p of fr.fall) {
      if ((p.s !== from || f >= 1) && (p.s !== to || f <= 0)) continue;
      const c = Math.floor(col(p.x));
      const r = Math.floor(p.y * rows);
      const ramp = inks[p.s]![p.s === 3 ? M.snow : M.leaf]!;
      if (p.s === 3) {
        const size = p.k > 0.72 ? big + 1 : big;
        dot(c, r, size, size, 3, ramp[p.k > 0.3 ? 0 : 1]!);
      } else {
        const flat = Math.cos(t * 2.6 + p.phase * 2) > 0;
        const len = p.s === 2 ? big + 1 : big + (p.k > 0.5 ? 1 : 0);
        dot(c, r, flat ? len : big, flat ? big : len, p.s, ramp[p.k > 0.55 ? 1 : p.s === 2 ? 2 : 0]!);
      }
    }
  if (night && fr.fall && !fr.place)
    for (let k = 0; k < 15; k++) {
      // Fireflies on the summer bank.
      const x = -0.12 + ((k * 0.618) % 1) * 0.85 + Math.sin(t * 0.33 + k * 2.1) * 0.03;
      const y = 0.68 + ((k * 0.377) % 1) * 0.13 + Math.sin(t * 0.47 + k) * 0.014;
      if (Math.sin(t * 1.5 + k * 1.9) > 0.25) dot(Math.floor(col(x)), Math.floor(y * rows), big, big, 1, paints.fire);
    }

  if (fr.place) paintDial();
  else paintLever();

  function paintDial() {
    const { x: x0, y: y0 } = dialSpot(view);
    const R = view.dial ?? DIAL;
    const ring = R * 0.78;
    const line = u * 1.05;
    const now = wrap(fr.lever.at);
    const near = Math.round(now) % STOP;
    const big = R * rows >= 13 ? 7 : 5;
    // A large dial shows its signs at twice the cells.
    const zoom = R * rows >= 25 ? 2 : 1;
    const zc = Math.round(col(x0));
    const zr = Math.round(y0 * rows);
    const off = Math.round(ring * 0.53 * rows);
    box(x0 - R - u, y0 - R - u, x0 + R + u, y0 + R + u, (_x, _y, i, c, r) => {
      const ex = (c + 0.5 - zc) * u;
      const ey = (r + 0.5 - zr) * u;
      const d = Math.hypot(ex, ey);
      if (d > R) return;
      // Clockwise from the top: spring, summer, autumn, winter.
      const q = ex >= 0 ? (ey < 0 ? 0 : 1) : ey >= 0 ? 2 : 3;
      if (d > R - line || (d > ring && d < ring + line)) px[i] = paints.edge;
      else if (d > ring) px[i] = shade(paints.iron, 0.55 + (ey / R) * 0.4, c, r);
      else if (Math.min(Math.abs(ex), Math.abs(ey)) < u) px[i] = paints.edge;
      else {
        const gc = Math.floor((c - (zc + (ex >= 0 ? off : -off))) / zoom + big / 2);
        const gr = Math.floor((r - (zr + (ey >= 0 ? off : -off))) / zoom + big / 2);
        const mark = (GLYPHS[big]![q]![gr]?.[gc] ?? ".") !== ".";
        const [ground, sign] = paints.dial[q]!;
        const on = mark ? sign! : ground!;
        // The other three seasons stand back.
        px[i] = q === near ? on : (((on & 0xfefefe) >>> 1) + ((paints.edge & 0xfefefe) >>> 1) + 0xff000000) >>> 0;
      }
    });
    // The bead that rides the rim, the same red as the lever.
    const a = dialAngle(now);
    const mid = (R + ring) / 2;
    const bx = zc * u + Math.sin(a) * mid;
    const by = zr * u - Math.cos(a) * mid;
    const br = Math.max((R - ring) * 1.1, u * 2.4);
    for (let r = Math.floor((by - br) * rows); r <= (by + br) * rows; r++)
      for (let c = Math.floor((bx - br) * rows); c <= (bx + br) * rows; c++) {
        const ex = (c + 0.5) * u - bx;
        const ey = (r + 0.5) * u - by;
        const d = Math.hypot(ex, ey);
        if (d > br || c < 0 || r < 0 || c >= cols || r >= rows) continue;
        px[r * cols + c] = d > br - line ? paints.edge : shade(paints.red, 0.4 + (fr.hot ? -0.3 : 0) + (ey / br) * 0.5, c, r);
      }
  }

  function paintLever() {
    const { x: px0, y: py0 } = PLACE.pivot;
    const L = PLACE.arm;
    const at = fr.lever.at;
    const a = (leverAngle(at) * Math.PI) / 180;
    const dx = Math.sin(a);
    const dy = -Math.cos(a);
    const lit = Math.sign(sx - px0 || 1);
    const snow = inks[3]![M.snow]!;
    const line = u * 1.05;
    // The connecting rod to the gate, just above the coping.
    box(PLACE.gate.x1 + 0.012, py0 - 0.006, px0, py0 + 0.012, (_, y, i, c, r) => {
      const d = Math.abs(y - (py0 + 0.002));
      if (d < line) px[i] = d < u * 0.6 ? shade(paints.iron, 0.55, c, r) : paints.edge;
    });

    // Quadrant: an iron arc with a notch per season and a peg where the arc ends.
    const R1 = 0.112;
    const R0 = 0.082;
    const end = SWEEP + 9;
    box(px0 - R1 - 0.02, py0 - R1 - 0.02, px0 + R1 + 0.02, PLACE.dam, (x, y, i, c, r) => {
      const ex = x - px0;
      const ey = py0 - y;
      const d = Math.hypot(ex, ey);
      const deg = (Math.atan2(ex, ey) * 180) / Math.PI;
      const k = leverAt(deg);
      const near = Math.round(k);
      const off = Math.abs(((k - near) / STOP) * SWEEP * 2 * (Math.PI / 180) * d);
      const notch = near >= 0 && near < STOP && off < Math.max(u * 1.4, 0.0068) && d > R1 - 0.0145;
      const peg = near === STOP && off < 0.0055 && d >= R1 - 0.002 && d < R1 + 0.0145;
      const ring = Math.abs(deg) < end && d < R1 && d > R0;
      const web = d <= R0 && d > 0.012 && ey > 0 && Math.min(Math.abs(Math.abs(deg) - end + 3), Math.abs(deg)) * (Math.PI / 180) * d < Math.max(u * 0.8, 0.0035);
      if (peg) px[i] = shade(paints.red, 0.4, c, r);
      else if (ring && !notch) {
        const rim = d > R1 - line || d < R0 + line || Math.abs(deg) > end - 1.2;
        px[i] = rim ? paints.edge : shade(paints.iron, 0.5 - (ex / R1) * 0.35 * lit - (d - R0) * 6, c, r);
        if (fr.cap > 0 && d > R1 - 0.0125 * fr.cap && Math.abs(deg) < 52) px[i] = snow[0]!;
      } else if (ring && d < R1 - 0.0145 + line) px[i] = paints.edge;
      else if (web) px[i] = paints.edge;
    });

    // Arm, latch and grip. `s` runs up the arm, `w` across it.
    const dog = Math.min(1, Math.abs(at - Math.round(at)) * 7) * 0.008;
    const tipX = px0 + dx * L;
    const tipY = py0 + dy * L;
    box(Math.min(px0, tipX) - 0.05, tipY - 0.05, Math.max(px0, tipX) + 0.05, PLACE.dam, (x, y, i, c, r) => {
      const ex = x - px0;
      const ey = y - py0;
      const s = ex * dx + ey * dy;
      const w = ex * -dy + ey * dx;
      const knob = Math.hypot(x - tipX, y - tipY);
      const across = (hw: number, tone: number) => tone - (w / hw) * 0.42 * lit;
      const grip = s > L * 0.76 && s < L;
      const hw = grip ? Math.max(0.0115, u * 1.6) : Math.max(0.0088 - (s / L) * 0.0022, u * 1.2);
      const part = (d: number, rad: number, ramp: Uint32Array, tone: number) => {
        if (d < rad - line) px[i] = shade(ramp, tone, c, r);
        else if (d < rad) px[i] = paints.edge;
        else return false;
        return true;
      };
      const warm = fr.hot ? -0.28 : 0;
      if (part(knob, 0.0195 + line, paints.red, 0.42 + warm + ((y - tipY) / 0.02) * 0.45 - ((x - tipX) / 0.02) * 0.2 * lit)) return;
      if (s > 0 && s < L && part(Math.abs(w), hw + line, grip ? paints.red : paints.iron, across(hw, grip ? 0.5 + warm : 0.45))) return;
      // The pawl rides just outside the rim and drops at a notch.
      if (s > R1 - 0.008 + dog && s < R1 + 0.014 + dog && part(Math.abs(w), 0.0145 + line, paints.iron, across(0.0145, 0.35))) return;
      // Latch lever beside the grip.
      const latch = 0.029 - dog * 0.9;
      if (s > L * 0.68 && s < L * 0.93 && Math.abs(w - latch) < line) px[i] = paints.edge;
      else if (s > L * 0.66 && s < L * 0.7 && w > 0 && w < latch + line) px[i] = paints.edge;
      if (Math.hypot(ex, ey) < 0.0165) part(Math.hypot(ex, ey), 0.0165, paints.iron, 0.3 + ey * 14);
    });
    // Iron shoe on the coping.
    box(px0 - 0.05, py0 + 0.004, px0 + 0.05, PLACE.dam + 0.004, (x, y, i, c, r) => {
      if (Math.abs(x - px0) > 0.034 + (y - py0) * 0.8) return;
      px[i] = y < py0 + 0.004 + line || y > PLACE.dam + 0.004 - line ? paints.edge : shade(paints.iron, 0.6 - ((x - px0) / 0.05) * 0.4 * lit, c, r);
    });
    if (fr.cap <= 0) return;
    // Snow on what faces up: the knob, and a drift against the shoe.
    const deep = 0.013 * fr.cap;
    box(tipX - 0.03, tipY - 0.045, tipX + 0.03, tipY + 0.01, (x, y, i) => {
      const nx = (x - tipX) / 0.023;
      if (Math.abs(nx) > 1) return;
      const top = tipY - 0.0195 * Math.sqrt(1 - nx * nx) - deep * (1 - nx * nx * 0.7);
      const low = tipY - 0.0085 - (1 - fr.cap) * 0.012 + Math.sin(nx * 5 + 1) * 0.0022;
      if (y < top || y > low) return;
      // A shaded rim, so white snow still has an outline against a white field.
      px[i] = snow[y < top + line || Math.abs(nx) > 0.9 ? 3 : y > low - line ? 1 : 0]!;
    });
    box(px0 - 0.075, PLACE.dam - 0.03, px0 + 0.075, PLACE.dam + 0.01, (x, y, i) => {
      const h = 0.021 * fr.cap * Math.exp(-(((Math.abs(x - px0) - 0.044) / 0.017) ** 2));
      if (y > PLACE.dam - 0.006 - h && y < PLACE.dam + 0.006 && h > 0.003) px[i] = snow[y > PLACE.dam - h * 0.4 ? 1 : 0]!;
    });
  }
}
