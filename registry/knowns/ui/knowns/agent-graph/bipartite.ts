/** @registry part-of="agent-graph" */
/**
 * Bipartite mode: actors (people and agents) linked only to the objects they touched (issues, docs, decisions),
 * never to each other. Pure: which edges count, the tree the intro walks, an order with few crossings, and two
 * layouts (bands or columns, and rings) whose links never run through an actor.
 */
import type { Actor } from "@/registry/knowns/lib/knowns/types";
import type { Layout } from "./layout";
import type { Pt } from "./routing";
import type { Tree } from "./tree";

export type Edge = [actor: string, object: string];

/**
 * The actor → object pairs among `pairs` (either way round), each once, in first-seen order. Actor ↔ actor and
 * object ↔ object pairs, and ids that are neither, are dropped.
 */
export function bipartiteEdges(pairs: Iterable<readonly [string, string]>, actorIds: Set<string>, objectIds: Set<string>): Edge[] {
  const out: Edge[] = [];
  const seen = new Set<string>();
  for (const [x, y] of pairs) {
    const e: Edge | null = actorIds.has(x) && objectIds.has(y) ? [x, y] : actorIds.has(y) && objectIds.has(x) ? [y, x] : null;
    if (!e) continue;
    const k = `${e[0]}\u0000${e[1]}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(e);
  }
  return out;
}

/**
 * The tree the graph walks (intro order, drawing order): every actor is a root, and each object hangs under the
 * actor that touched it first. An object nobody touched yet is a root of its own.
 */
export function buildBipartiteTree(actorIds: string[], objectIds: string[], edges: Edge[]): Tree {
  const parent = new Map<string, string | null>();
  for (const a of actorIds) parent.set(a, null);
  for (const [a, o] of edges) if (!parent.has(o)) parent.set(o, a);
  for (const o of objectIds) if (!parent.has(o)) parent.set(o, null);
  const children = new Map<string, string[]>();
  const roots: string[] = [];
  for (const id of [...actorIds, ...objectIds]) {
    const p = parent.get(id) ?? null;
    if (p === null) roots.push(id);
    else children.set(p, [...(children.get(p) ?? []), id]);
  }
  const depth = [...parent.values()].some((p) => p !== null) ? 1 : 0;
  return { parent, children, roots, depth };
}

/** How many pairs of links cross when actors and objects sit on two parallel lines in these orders. */
export function crossings(actors: string[], objects: string[], edges: Edge[]): number {
  const ai = new Map(actors.map((id, i) => [id, i]));
  const oi = new Map(objects.map((id, i) => [id, i]));
  const es = edges.map(([a, o]) => [ai.get(a) ?? -1, oi.get(o) ?? -1] as const).filter(([a, o]) => a >= 0 && o >= 0);
  let n = 0;
  for (let i = 0; i < es.length; i++)
    for (let j = i + 1; j < es.length; j++) {
      const [a1, o1] = es[i]!;
      const [a2, o2] = es[j]!;
      if ((a1 - a2) * (o1 - o2) < 0) n++;
    }
  return n;
}

/**
 * Orders for both sides with few crossings: barycenter sweeps (objects by the mean place of their actors, then
 * actors by the mean place of their objects), keeping the best seen. Ties keep the given order, so the result is
 * deterministic and an already tidy graph stays as it is. Unlinked ids keep their place relative to the rest.
 */
export function orderBipartite(actors: string[], objects: string[], edges: Edge[], sweeps = 4): { actors: string[]; objects: string[] } {
  const nbrs = (side: "a" | "o") => {
    const m = new Map<string, string[]>();
    for (const [a, o] of edges) {
      const [k, v] = side === "a" ? [a, o] : [o, a];
      m.set(k, [...(m.get(k) ?? []), v]);
    }
    return m;
  };
  const ofActor = nbrs("a");
  const ofObject = nbrs("o");
  const sortBy = (ids: string[], other: string[], adj: Map<string, string[]>) => {
    const at = new Map(other.map((id, i) => [id, i]));
    const key = new Map(
      ids.map((id, i) => {
        const ps = (adj.get(id) ?? []).map((x) => at.get(x)).filter((x): x is number => x !== undefined);
        // Unlinked: stay where they are, measured on the other side's scale.
        const scaled = ids.length > 1 ? (i / (ids.length - 1)) * Math.max(0, other.length - 1) : 0;
        return [id, ps.length ? ps.reduce((s, x) => s + x, 0) / ps.length : scaled];
      }),
    );
    const index = new Map(ids.map((id, i) => [id, i]));
    return [...ids].sort((x, y) => key.get(x)! - key.get(y)! || index.get(x)! - index.get(y)!);
  };
  let best = { actors, objects, n: crossings(actors, objects, edges) };
  let a = actors;
  let o = objects;
  for (let s = 0; s < sweeps && best.n > 0; s++) {
    o = sortBy(o, a, ofObject);
    let n = crossings(a, o, edges);
    if (n < best.n) best = { actors: a, objects: o, n };
    a = sortBy(a, o, ofActor);
    n = crossings(a, o, edges);
    if (n < best.n) best = { actors: a, objects: o, n };
  }
  return { actors: best.actors, objects: best.objects };
}

/* ── Bands and columns ── */

export interface BandOptions {
  avail: number;
  fixedH?: number;
  narrow: boolean;
  /** "v": actors in a band on top, objects in a band below. "h": actors in a column on the left, objects on the right. */
  orient: "v" | "h";
}

const PAD = { top: 48, bottom: 72, x: 44, xNarrow: 22 };

/** Lane of the i-th of n actors in the gap between the two sides: evenly spread, clear of both sides' tiles and labels. */
export function laneAt(i: number, n: number, from: number, to: number): number {
  if (n <= 1) return (from + to) / 2;
  return from + ((to - from) * i) / (n - 1);
}

/**
 * Two parallel sides. Each actor owns a lane in the gap between them: its link leaves the actor straight across
 * to its lane, runs along it, then turns straight into the object. Lanes differ per actor, so two actors' links
 * never share a run, and nothing but objects sits at a link's far end, so no link passes through an actor.
 */
export function layoutBands(actors: string[], objects: string[], edges: Edge[], opts: BandOptions): Layout {
  const { avail, fixedH, narrow, orient } = opts;
  const order = orderBipartite(actors, objects, edges);
  const pos = new Map<string, Pt>();
  const room = new Map<string, number>();
  const lanes = new Map<string, number>();
  const nA = order.actors.length;
  const nO = order.objects.length;
  const linked = new Set(edges.map(([a]) => a));
  const laneOrder = order.actors.filter((a) => linked.has(a));

  if (orient === "v") {
    const padX = narrow ? PAD.xNarrow : PAD.x;
    const slot = narrow ? 92 : 132;
    const width = Math.max(avail, Math.max(nA, nO, 1) * slot + padX * 2);
    const laneTop = PAD.top + 84; // under the actors' tiles and two-line labels
    const laneGap = Math.min(14, Math.max(8, 90 / Math.max(1, laneOrder.length)));
    const laneBottom = laneTop + laneGap * Math.max(0, laneOrder.length - 1);
    const objY = laneBottom + 52; // clear of the last lane, above the objects' tiles
    const row = (ids: string[], y: number) => {
      const span = width - padX * 2;
      const step = span / Math.max(1, ids.length);
      ids.forEach((id, i) => {
        pos.set(id, { x: padX + step * (i + 0.5), y });
        room.set(id, Math.min(160, step - (narrow ? 4 : 14)));
      });
    };
    row(order.actors, PAD.top);
    row(order.objects, objY);
    laneOrder.forEach((a, i) => lanes.set(a, laneAt(i, laneOrder.length, laneTop, laneBottom)));
    let height = Math.max(narrow ? 300 : 340, objY + PAD.bottom);
    if (fixedH !== undefined && fixedH > height) {
      // Taller frame: push the objects down and spread the lanes, so the graph fills it.
      const extra = fixedH - height;
      for (const id of order.objects) pos.get(id)!.y += extra;
      const span = laneBottom - laneTop + extra * 0.6;
      laneOrder.forEach((a, i) => lanes.set(a, laneAt(i, laneOrder.length, laneTop + extra * 0.2, laneTop + extra * 0.2 + span)));
      height = fixedH;
    }
    const linkRoute = (x: string, y: string, X: Pt, Y: Pt): Pt[] | null => {
      const fromActor = lanes.has(x);
      const lane = lanes.get(fromActor ? x : y);
      if (lane === undefined) return null;
      const [A, O] = fromActor ? [X, Y] : [Y, X];
      const pts = [A, { x: A.x, y: lane }, { x: O.x, y: lane }, O];
      return fromActor ? pts : pts.reverse();
    };
    return { pos, room, stacked: new Set(), width, height, rowGap: objY - PAD.top, orient: "v", linkRoute };
  }

  // Columns: actors on the left, objects on the right, lanes in between.
  const padX = narrow ? 40 : 72;
  const rowH = narrow ? 92 : 108;
  const rows = Math.max(nA, nO, 1);
  const colGap = Math.max(narrow ? 150 : 220, Math.min(narrow ? 220 : 360, avail - padX * 2));
  const width = Math.max(avail, colGap + padX * 2);
  const left = (width - colGap) / 2;
  const right = left + colGap;
  const height0 = PAD.top + (rows - 1) * rowH + PAD.bottom;
  const height = Math.max(narrow ? 300 : 340, fixedH ?? 0, height0);
  const col = (ids: string[], x: number) => {
    const top = PAD.top + ((rows - ids.length) * rowH) / 2 + (height - height0) / 2;
    ids.forEach((id, i) => {
      pos.set(id, { x, y: top + i * rowH });
      room.set(id, narrow ? 96 : 140);
    });
  };
  col(order.actors, left);
  col(order.objects, right);
  const laneL = left + (narrow ? 44 : 56);
  const laneR = right - (narrow ? 44 : 56);
  laneOrder.forEach((a, i) => lanes.set(a, laneAt(i, laneOrder.length, laneL, laneR)));
  const linkRoute = (x: string, y: string, X: Pt, Y: Pt): Pt[] | null => {
    const fromActor = lanes.has(x);
    const lane = lanes.get(fromActor ? x : y);
    if (lane === undefined) return null;
    const [A, O] = fromActor ? [X, Y] : [Y, X];
    const pts = Math.abs(A.y - O.y) < 0.5 ? [A, O] : [A, { x: lane, y: A.y }, { x: lane, y: O.y }, O];
    return fromActor ? pts : pts.reverse();
  };
  return { pos, room, stacked: new Set(), width, height, rowGap: rowH, orient: "h", linkRoute };
}

/* ── Rings ── */

const TAU = Math.PI * 2;
const wrap = (a: number) => ((a % TAU) + TAU) % TAU;

/** Circular mean of angles (radians), or null when they cancel out or there are none. */
export function circularMean(angles: number[]): number | null {
  if (!angles.length) return null;
  const x = angles.reduce((s, a) => s + Math.cos(a), 0);
  const y = angles.reduce((s, a) => s + Math.sin(a), 0);
  return Math.hypot(x, y) < 1e-9 ? null : wrap(Math.atan2(y, x));
}

/**
 * Wanted angles nudged apart until neighbours are at least `minSep` apart (all around the circle), moving each
 * as little as it can; the order around the circle is kept. More than fit: spread evenly in that order.
 */
export function spreadAngles(wanted: number[], minSep: number): number[] {
  const n = wanted.length;
  if (n <= 1) return wanted.map(wrap);
  const idx = wanted.map((a, i) => ({ a: wrap(a), i })).sort((p, q) => p.a - q.a || p.i - q.i);
  if (minSep * n >= TAU) {
    const out = new Array<number>(n);
    const start = idx[0]!.a;
    idx.forEach((p, k) => (out[p.i] = wrap(start + (k * TAU) / n)));
    return out;
  }
  // Unwrapped and increasing; the last gap wraps to the first plus a full turn. A pair that is too close (or out of
  // order) is pushed apart symmetrically until every gap holds.
  const a = idx.map((p) => p.a);
  const gapAt = (k: number) => (k < n - 1 ? a[k + 1]! - a[k]! : a[0]! + TAU - a[n - 1]!);
  for (let iter = 0; iter < 500; iter++) {
    let moved = false;
    for (let k = 0; k < n; k++) {
      const g = gapAt(k);
      if (g < minSep - 1e-9) {
        const push = (minSep - g) / 2;
        a[k] = a[k]! - push;
        if (k < n - 1) a[k + 1] = a[k + 1]! + push;
        else a[0] = a[0]! + push;
        moved = true;
      }
    }
    if (!moved) break;
  }
  const out = new Array<number>(n);
  idx.forEach((p, k) => (out[p.i] = wrap(a[k]!)));
  return out;
}

export interface RingOptions {
  avail: number;
  fixedH?: number;
  narrow: boolean;
  /** Vertical / horizontal radius (see radial.ts aspectFor). */
  aspect: number;
}

/**
 * Objects on an inner ring (a single object sits in the centre), actors on an outer ring, each at the circular mean
 * of the objects it touched, spread so tiles keep clear. A link runs in along the actor's spoke, then straight to
 * the object, so it never runs through another actor.
 */
export function layoutRings(actors: string[], objects: string[], edges: Edge[], opts: RingOptions): Layout {
  const { avail, fixedH, narrow, aspect } = opts;
  const order = orderBipartite(actors, objects, edges);
  const pos = new Map<string, Pt>();
  const room = new Map<string, number>();
  const nO = order.objects.length;
  const nA = order.actors.length;
  // Slots along each ring are as wide as a label, so neighbours' names never meet.
  const tileO = narrow ? 96 : 156;
  const tileA = narrow ? 96 : 150;
  const r0 = nO <= 1 ? 0 : Math.max(narrow ? 90 : 150, (nO * tileO) / TAU);
  const r1 = Math.max(r0 + (narrow ? 130 : 190), (nA * tileA) / TAU, narrow ? 150 : 260);
  const objAngle = new Map<string, number>();
  // Objects start at the top and go clockwise, in their crossing-free order.
  order.objects.forEach((id, i) => objAngle.set(id, wrap(-Math.PI / 2 + (i * TAU) / Math.max(1, nO))));
  const wanted = order.actors.map((a, i) => {
    const mean = nO > 1 ? circularMean(edges.filter(([x]) => x === a).map(([, o]) => objAngle.get(o)!).filter((x) => x !== undefined)) : null;
    return mean ?? wrap(-Math.PI / 2 + (i * TAU) / Math.max(1, nA));
  });
  // Near what they touched, but never bunched: at least three quarters of an even share of the circle apart.
  const even = TAU / Math.max(1, nA);
  const angles = spreadAngles(wanted, Math.min(even, Math.max((tileA * 0.9) / r1, even * 0.75)));
  const ry = (r: number) => r * aspect;
  const cx = Math.max(avail / 2, r1 + (narrow ? 60 : 90));
  const cy = PAD.top + ry(r1) + 8;
  order.objects.forEach((id) => {
    const t = objAngle.get(id)!;
    pos.set(id, { x: cx + r0 * Math.cos(t), y: cy + ry(r0) * Math.sin(t) });
    room.set(id, nO <= 1 ? 160 : Math.min(140, Math.max(64, (TAU * r0) / nO - 12)));
  });
  order.actors.forEach((id, i) => {
    const t = angles[i]!;
    pos.set(id, { x: cx + r1 * Math.cos(t), y: cy + ry(r1) * Math.sin(t) });
    room.set(id, Math.min(150, Math.max(72, (TAU * r1) / Math.max(1, nA) - 12)));
  });
  const width = Math.max(avail, Math.ceil(cx * 2));
  let height = Math.ceil(cy + ry(r1) + PAD.bottom);
  if (fixedH !== undefined) height = Math.max(height, fixedH);
  // In from the actor along its own spoke to a ring well inside the actors, then straight to the object. Both
  // points of that last leg lie inside the ring, which is convex, so it stays clear of every actor; the spoke
  // only runs toward the centre, where no actor is.
  const rm = Math.max(r0 + (r1 - r0) * 0.35, r1 - (narrow ? 64 : 84));
  const actorSet = new Set(order.actors);
  const linkRoute = (x: string, y: string, X: Pt, Y: Pt): Pt[] => {
    const fromActor = actorSet.has(x);
    const [A, O] = fromActor ? [X, Y] : [Y, X];
    const k = r1 > 0 ? rm / r1 : 0;
    const M = { x: cx + (A.x - cx) * k, y: cy + (A.y - cy) * k };
    const pts = [A, M, O];
    return fromActor ? pts : pts.reverse();
  };
  return { pos, room, stacked: new Set(), width, height, rowGap: r1 - r0, orient: "v", linkRoute };
}

/** The bipartite ids from a mixed actor list: everything but objects is an actor. */
export function splitIds(all: Actor[], objectIds: Set<string>): { actors: string[]; objects: string[] } {
  const actors: string[] = [];
  const objects: string[] = [];
  for (const a of all) (objectIds.has(a.id) ? objects : actors).push(a.id);
  // People first, then agents, then anything else: the order a reader scans a team in.
  const rank = (id: string) => {
    const t = all.find((a) => a.id === id)?.type;
    return t === "human" ? 0 : t === "agent" ? 1 : 2;
  };
  const index = new Map(actors.map((id, i) => [id, i]));
  actors.sort((x, y) => rank(x) - rank(y) || index.get(x)! - index.get(y)!);
  return { actors, objects };
}
