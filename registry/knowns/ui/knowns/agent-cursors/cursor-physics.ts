/** @registry part-of="agent-cursors" */
/**
 * Steering for agent pointers: each pointer is a small body with a velocity that seeks its target and brakes into
 * it without overshoot, keeps a little apart from the others, can enter as a loose flock and leaves off the nearest
 * edge. Pure and stepped on a clock you pass in (`dt` in ms), so the same inputs give the same frames: a live rAF
 * loop and a video timeline (sample at t, step by 1000/60) drive it the same way. No DOM here.
 */

export interface Vec {
  x: number;
  y: number;
}

export type BodyPhase = "flock" | "seek" | "parked" | "exit" | "gone";

export interface CursorBody {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Where it is heading. Moving it re-wakes a parked body. */
  target: Vec | null;
  phase: BodyPhase;
  /** ms left flying with its flock before it fans out to its own target. */
  flock: number;
  /** ms left before an exit starts (exits are staggered). */
  wait: number;
  /** Off-frame point it leaves to. */
  exitTo: Vec | null;
  /** 1 while on the page, fading to 0 as it leaves. */
  alpha: number;
}

export interface Physics {
  /** px/s */
  maxSpeed: number;
  /** px/s² for steering, also the braking rate. */
  maxForce: number;
  /** rad/s, above `turnFrom` px/s. */
  maxTurn: number;
  turnFrom: number;
  /** Bodies closer than this push apart (not while parked). */
  sepRadius: number;
  sepForce: number;
  /** The user's own pointer pushes bodies away inside this radius. */
  avoidRadius: number;
  avoidForce: number;
  /** How long a flock flies together before fanning out. */
  flockMs: number;
  /** How far outside the frame an exit ends. */
  exitMargin: number;
}

export const PHYSICS: Physics = {
  maxSpeed: 1150,
  maxForce: 5200,
  maxTurn: 10,
  turnFrom: 90,
  sepRadius: 34,
  sepForce: 2600,
  avoidRadius: 70,
  avoidForce: 3400,
  flockMs: 360,
  exitMargin: 48,
};

export function createBody(id: string, at: Vec, target: Vec | null = null): CursorBody {
  return { id, x: at.x, y: at.y, vx: 0, vy: 0, target, phase: target ? "seek" : "parked", flock: 0, wait: 0, exitTo: null, alpha: 1 };
}

/** Points a body at a new spot (or the same one moved by a reflow). A parked body wakes; a leaving one comes back. */
export function setTarget(b: CursorBody, target: Vec) {
  if (b.phase === "exit" || b.phase === "gone") {
    b.phase = "seek";
    b.exitTo = null;
    b.wait = 0;
    b.alpha = 1;
  }
  b.target = target;
  if (b.phase === "parked" && Math.hypot(target.x - b.x, target.y - b.y) > 0.5) b.phase = "seek";
}

/**
 * New bodies that arrive together enter as one loose flock: from just past the frame edge nearest their targets'
 * centre, a few px apart, flying together for `flockMs`, then each fans out to its own target.
 */
export function enterFlock(ids: string[], targets: Vec[], frame: { w: number; h: number }, physics: Physics = PHYSICS): CursorBody[] {
  const c = centroid(targets);
  const from = edgePoint(c, frame, physics.exitMargin);
  return ids.map((id, i) => {
    const b = createBody(id, { x: from.x + (i % 2 ? -1 : 1) * 10 * i, y: from.y + 12 * i }, targets[i] ?? c);
    if (ids.length > 1) {
      b.phase = "flock";
      b.flock = physics.flockMs;
    }
    return b;
  });
}

/** Starts the exits of these bodies, one every `gap` ms in the order given, each off the edge nearest to it. */
export function exitBodies(bodies: CursorBody[], frame: { w: number; h: number }, gap = 200, after = 0, physics: Physics = PHYSICS) {
  bodies.forEach((b, i) => {
    if (b.phase === "exit" || b.phase === "gone") return;
    b.phase = "exit";
    b.wait = after + i * gap;
    b.exitTo = edgePoint(b, frame, physics.exitMargin);
  });
}

/** The point just past the frame edge nearest to `p`. */
export function edgePoint(p: Vec, frame: { w: number; h: number }, margin: number): Vec {
  const d = [p.x, frame.w - p.x, p.y, frame.h - p.y];
  const m = d.indexOf(Math.min(...d));
  if (m === 0) return { x: -margin, y: p.y + margin / 2 };
  if (m === 1) return { x: frame.w + margin, y: p.y + margin / 2 };
  if (m === 2) return { x: p.x + margin / 2, y: -margin };
  return { x: p.x + margin / 2, y: frame.h + margin };
}

function centroid(ps: Vec[]): Vec {
  if (!ps.length) return { x: 0, y: 0 };
  return { x: ps.reduce((s, p) => s + p.x, 0) / ps.length, y: ps.reduce((s, p) => s + p.y, 0) / ps.length };
}

const clampLen = (x: number, y: number, max: number): [number, number] => {
  const l = Math.hypot(x, y);
  return l > max && l > 0 ? [(x / l) * max, (y / l) * max] : [x, y];
};

/**
 * Advances every body by `dt` ms. `avoid` is the user's pointer in the same space, or null. Returns true while
 * anything still moves, so a loop can stop once everything is at rest.
 */
export function stepCursors(bodies: CursorBody[], dt: number, opts: { frame: { w: number; h: number }; avoid?: Vec | null; physics?: Physics }): boolean {
  const P = opts.physics ?? PHYSICS;
  const s = Math.min(64, Math.max(0, dt)) / 1000;
  if (s === 0) return bodies.some((b) => b.phase !== "parked" && b.phase !== "gone");
  const flockers = bodies.filter((b) => b.phase === "flock");
  const flockCentre = centroid(flockers);
  const flockTarget = centroid(flockers.map((b) => b.target ?? b));
  const flockVel = centroid(flockers.map((b) => ({ x: b.vx, y: b.vy })));
  let moving = false;

  for (const b of bodies) {
    if (b.phase === "gone") continue;
    // The user's pointer nudges even a parked body aside; it settles back once the pointer moves on.
    let ax = 0;
    let ay = 0;
    if (opts.avoid) {
      const dx = b.x - opts.avoid.x;
      const dy = b.y - opts.avoid.y;
      const d = Math.hypot(dx, dy);
      if (d < P.avoidRadius && d > 0.001) {
        const k = (1 - d / P.avoidRadius) * P.avoidForce;
        ax += (dx / d) * k;
        ay += (dy / d) * k;
        if (b.phase === "parked") b.phase = "seek";
      }
    }
    if (b.phase === "parked") {
      if (b.target && (b.x !== b.target.x || b.y !== b.target.y)) b.phase = "seek";
      else continue;
    }
    if (b.phase === "exit" && b.wait > 0) {
      b.wait -= dt;
      moving = true;
      continue;
    }

    let goal: Vec | null = b.target;
    let cruise = P.maxSpeed;
    let arrive = true;
    if (b.phase === "flock") {
      goal = flockTarget;
      cruise = P.maxSpeed * 0.6;
      arrive = false;
      b.flock -= dt;
      if (b.flock <= 0) b.phase = "seek";
    } else if (b.phase === "exit") {
      goal = b.exitTo;
      cruise = P.maxSpeed * 0.85;
      arrive = false;
    }
    if (!goal) {
      b.phase = "parked";
      continue;
    }

    const gx = goal.x - b.x;
    const gy = goal.y - b.y;
    const dist = Math.hypot(gx, gy);
    // Arrive: the speed it can still brake from in the distance left, and never more than reaches the goal this step.
    const speed = arrive ? Math.min(cruise, Math.sqrt(2 * P.maxForce * 0.8 * dist), dist / s) : cruise;
    let dvx = dist > 0 ? (gx / dist) * speed - b.vx : -b.vx;
    let dvy = dist > 0 ? (gy / dist) * speed - b.vy : -b.vy;

    if (b.phase === "flock") {
      // Cohesion and alignment, so the group reads as one loose flock.
      dvx += (flockCentre.x - b.x) * 2 + (flockVel.x - b.vx) * 0.5;
      dvy += (flockCentre.y - b.y) * 2 + (flockVel.y - b.vy) * 0.5;
    }
    // Separation from the other moving bodies, fading out near the goal so close targets can still be reached.
    const near = arrive ? Math.min(1, dist / 120) : 1;
    for (const o of bodies) {
      if (o === b || o.phase === "gone") continue;
      const dx = b.x - o.x;
      const dy = b.y - o.y;
      let d = Math.hypot(dx, dy);
      if (d >= P.sepRadius) continue;
      // Exactly on top of each other: split along a direction fixed by the ids, so it stays deterministic.
      const [ux, uy] = d > 0.001 ? [dx / d, dy / d] : b.id < o.id ? [0.6, 0.8] : [-0.6, -0.8];
      d = Math.max(d, 0.001);
      const k = (1 - d / P.sepRadius) * P.sepForce * near;
      ax += ux * k;
      ay += uy * k;
    }

    [dvx, dvy] = clampLen(dvx, dvy, P.maxForce * s);
    let nvx = b.vx + dvx + ax * s;
    let nvy = b.vy + dvy + ay * s;
    // Turn rate cap at speed, so paths curve instead of snapping round.
    const sp = Math.hypot(b.vx, b.vy);
    const nsp = Math.hypot(nvx, nvy);
    if (sp > P.turnFrom && nsp > P.turnFrom) {
      const a0 = Math.atan2(b.vy, b.vx);
      let da = Math.atan2(nvy, nvx) - a0;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      const lim = P.maxTurn * s;
      if (Math.abs(da) > lim) {
        const a = a0 + Math.sign(da) * lim;
        nvx = Math.cos(a) * nsp;
        nvy = Math.sin(a) * nsp;
      }
    }
    [nvx, nvy] = clampLen(nvx, nvy, cruise);
    let nx = b.x + nvx * s;
    let ny = b.y + nvy * s;

    if (arrive && b.target) {
      // Never past the target: if this step would cross it (or lands within half a px, slow), stop on it.
      const before = gx * gx + gy * gy;
      const crossed = (b.target.x - nx) * gx + (b.target.y - ny) * gy < 0;
      const rest = Math.hypot(b.target.x - nx, b.target.y - ny) < 0.5 && Math.hypot(nvx, nvy) < 40;
      if ((before > 0 && crossed) || rest) {
        nx = b.target.x;
        ny = b.target.y;
        nvx = 0;
        nvy = 0;
        b.phase = "parked";
      }
    }
    b.x = nx;
    b.y = ny;
    b.vx = nvx;
    b.vy = nvy;

    if (b.phase === "exit" && b.exitTo) {
      const { w, h } = opts.frame;
      const inside = Math.min(b.x, w - b.x, b.y, h - b.y);
      // Fades over its last 40px on the page, gone at the edge.
      b.alpha = Math.max(0, Math.min(1, inside / 40));
      if (Math.hypot(b.exitTo.x - b.x, b.exitTo.y - b.y) < 6 || b.alpha === 0) {
        b.phase = "gone";
        b.alpha = 0;
        b.vx = b.vy = 0;
      }
    }
    if (b.phase !== "parked" && b.phase !== "gone") moving = true;
  }
  return moving;
}
