/** @registry part-of="call-overlay" */
/* The shape of a call's voice, as numbers. One line runs from the agent (left, 0) to you (right, 1). Sound makes it thick: solid ink for the
   agent, hollow for you. Every state of the call is a target for the same few numbers, so any state can turn into any other. No React, no DOM. */
import type { CallSpeaker, CallStatus } from "./call-state";

/** How many points the line has. */
export const VOICE_POINTS = 56;

export interface VoiceInput {
  status: CallStatus;
  speaker?: CallSpeaker;
  muted?: boolean;
  /** The agent has your words and is working on an answer. */
  thinking?: boolean;
  /** Loudness now, 0 to 1. Left out: a made-up speech rhythm. */
  level?: number;
  /** The turns of the call, for the line an ended call leaves. */
  turns?: readonly VoiceTurn[];
}

/** One turn of the call, in milliseconds from its start. */
export interface VoiceTurn {
  who: "agent" | "you";
  from: number;
  to: number;
}

export interface VoiceShape {
  /** Half thickness of the agent's solid ink at each point, 0 to 1 of the half height. */
  agent: number[];
  /** Half thickness of your hollow form. */
  you: number[];
  /** Where the line starts and ends. */
  from: number;
  to: number;
  /** A gap round the middle (connecting, on hold): its half width. */
  gap: number;
  /** The stop at your end while you are muted, 0 to 1. */
  gate: number;
}

const bump = (u: number, at: number, wide: number) => Math.exp(-(((u - at) / wide) ** 2));
const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** Loudness of made-up speech at `t` seconds: syllables inside words, with short breaths between phrases. */
export function speechLevel(t: number): number {
  const syllable = 0.66 + 0.34 * Math.sin(t * 17) * Math.sin(t * 6.1 + 1);
  const phrase = 0.8 + 0.2 * Math.sin(t * 2.3 + 0.6);
  const breath = clamp((Math.sin(t * 1.35 + 1.2) + 0.93) * 6);
  return clamp(syllable * phrase * (0.25 + 0.75 * breath) * 1.25);
}

/** Folds that travel along the line: 0 to 1 at `u`, moving in the direction of `dir`. */
function folds(u: number, t: number, dir: 1 | -1, rate: number): number {
  const x = u * rate - dir * t;
  return 0.5 + 0.28 * Math.sin(x * 1.9) + 0.22 * Math.sin(x * 3.3 + 1.7 + Math.sin(t * 0.7));
}

const blank = (): number[] => new Array<number>(VOICE_POINTS).fill(0);

/** Where the line wants to be at `t` seconds. */
export function voiceTarget({ status, speaker = null, muted = false, thinking = false, level, turns = [] }: VoiceInput, t: number): VoiceShape {
  const s: VoiceShape = { agent: blank(), you: blank(), from: 0, to: 1, gap: 0, gate: 0 };
  if (status === "connecting") return { ...s, gap: 0.2 + 0.12 * Math.cos(t * 2.6) };
  if (status === "hold") return { ...s, gap: 0.09, from: 0.06, to: 0.94 };
  if (status === "ended") {
    const end = turns.length ? Math.max(1, turns[turns.length - 1]!.to) : 1;
    for (const turn of turns) {
      const side = turn.who === "agent" ? s.agent : s.you;
      for (let i = 0; i < VOICE_POINTS; i++) {
        const at = (i / (VOICE_POINTS - 1)) * end;
        if (at >= turn.from && at <= turn.to) side[i] = 0.18;
      }
    }
    return s;
  }
  // Muted: your third of the line is closed off, and the agent has the rest.
  const room = muted ? 0.68 : 1;
  s.to = room;
  s.gate = muted ? 1 : 0;
  if (thinking) {
    const breathe = Math.sin(t * 2.4);
    for (let i = 0; i < VOICE_POINTS; i++) s.agent[i] = (0.4 + 0.07 * breathe) * bump(i / (VOICE_POINTS - 1), 0.5 * room, 0.075 - 0.008 * breathe);
    s.from = 0.5 * room - 0.2;
    s.to = 0.5 * room + 0.2;
    return s;
  }
  if (speaker === "agent" || (speaker === "you" && !muted)) {
    const loud = clamp(level ?? speechLevel(t));
    const mine = speaker === "you";
    const side = mine ? s.you : s.agent;
    for (let i = 0; i < VOICE_POINTS; i++) {
      const u = i / (VOICE_POINTS - 1) / room;
      if (u > 1) continue;
      // The agent leads from the left and fills most of the line; you lean in from the right.
      const reach = mine ? bump(u, 0.72, 0.2 + 0.05 * loud) : 0.62 * bump(u, 0.36, 0.25 + 0.07 * loud) + 0.24 * bump(u, 0.68, 0.16);
      const end = clamp(u * 9) * clamp((1 - u) * 9);
      side[i] = clamp(loud * (mine ? 0.92 : 1.05) * reach * end * (0.22 + 0.98 * folds(u, t * (mine ? 4 : 5), mine ? -1 : 1, mine ? 10 : 13)));
    }
  }
  // Your turn, and nobody speaks yet: a small open mouth at your end.
  else if (!muted) for (let i = 0; i < VOICE_POINTS; i++) s.you[i] = 0.17 * bump(i / (VOICE_POINTS - 1), 0.88, 0.055);
  return s;
}

/** Whether the line has a reason to keep moving in this state. A quiet line, a held one and an ended one stand still. */
export const voiceMoves = ({ status, speaker, muted, thinking }: VoiceInput): boolean => status === "connecting" || (status === "live" && (!!thinking || speaker === "agent" || (speaker === "you" && !muted)));

/** Moves `shape` toward `target` in place, by the time passed. Returns how far the furthest number still has to go. */
export function voiceStep(shape: VoiceShape, target: VoiceShape, dt: number): number {
  const rise = 1 - Math.exp(-dt / 45);
  const fall = 1 - Math.exp(-dt / 110);
  const slide = 1 - Math.exp(-dt / 90);
  let left = 0;
  const go = (now: number, to: number, k: number) => {
    left = Math.max(left, Math.abs(to - now));
    return now + (to - now) * k;
  };
  for (let i = 0; i < VOICE_POINTS; i++) {
    shape.agent[i] = go(shape.agent[i]!, target.agent[i]!, target.agent[i]! > shape.agent[i]! ? rise : fall);
    shape.you[i] = go(shape.you[i]!, target.you[i]!, target.you[i]! > shape.you[i]! ? rise : fall);
  }
  for (const k of ["from", "to", "gap", "gate"] as const) shape[k] = go(shape[k], target[k], slide);
  return left;
}

export interface VoiceBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

const r = (n: number) => Math.round(n * 100) / 100;

/** A closed, smooth outline through mirrored points: along the top, back along the bottom. */
function ribbon(xs: number[], half: number[], mid: number): string {
  const n = xs.length;
  if (n < 2) return "";
  const pts = [...xs.map((x, i) => [x, mid - half[i]!] as const), ...xs.map((x, i) => [x, mid + half[i]!] as const).reverse()];
  let d = `M${r(pts[0]![0])} ${r(pts[0]![1])}`;
  for (let i = 1; i < pts.length; i++) {
    const [x, y] = pts[i]!;
    const [px, py] = pts[i - 1]!;
    // A point's two neighbours meet half way: soft folds, no overshoot.
    d += i === n || i === 1 ? `L${r(x)} ${r(y)}` : `Q${r(px)} ${r(py)} ${r((px + x) / 2)} ${r((py + y) / 2)}`;
    if (i === n - 1 || i === pts.length - 1) d += `L${r(x)} ${r(y)}`;
  }
  return `${d}Z`;
}

/** The line as two paths in a box: `ink` is filled (the line and the agent), `hollow` is stroked (you), `gate` is the stop while muted. */
export function voicePaths(s: VoiceShape, b: VoiceBox, hair = 0.75): { ink: string; hollow: string; gate: string } {
  const mid = b.y + b.h / 2;
  // Small, it speaks up: the pill's voice has to read at 20 px.
  const lift = 1 + 0.5 * clamp((44 - b.h) / 24);
  const top = b.h / 2;
  const half = top * lift;
  const pad = 1;
  const xAt = (u: number) => b.x + pad + u * (b.w - pad * 2);
  // Your hollow form takes the line's place where it stands, so hollow is really hollow.
  const taken = (i: number) => s.you[i]! * half > 0.6 && s.agent[i]! * half <= hair;
  const parts: [number, number][] = s.gap > 0.004 ? [[s.from, 0.5 - s.gap], [0.5 + s.gap, s.to]] : [[s.from, s.to]];
  let ink = "";
  for (const [from, to] of parts) {
    if (to - from < 0.01) continue;
    let xs: number[] = [xAt(from)];
    let hs: number[] = [hair];
    for (let i = 0; i < VOICE_POINTS; i++) {
      const u = i / (VOICE_POINTS - 1);
      if (u < from || u > to) continue;
      if (taken(i)) {
        if (xs.length > 1) ink += ribbon(xs, hs, mid);
        xs = [];
        hs = [];
        continue;
      }
      xs.push(xAt(u));
      hs.push(Math.min(top, Math.max(s.agent[i]! * half, hair)));
    }
    if (xs.length) {
      xs.push(xAt(to));
      hs.push(hair);
      ink += ribbon(xs, hs, mid);
    }
  }
  let hollow = "";
  let xs: number[] = [];
  let hs: number[] = [];
  const close = () => {
    if (xs.length > 1) hollow += ribbon(xs, hs, mid);
    xs = [];
    hs = [];
  };
  for (let i = 0; i < VOICE_POINTS; i++) {
    const h = Math.min(top, s.you[i]! * half);
    if (h > 0.6) {
      if (!xs.length && i > 0) {
        xs.push(xAt((i - 1) / (VOICE_POINTS - 1)));
        hs.push(0);
      }
      xs.push(xAt(i / (VOICE_POINTS - 1)));
      hs.push(h);
    } else if (xs.length) {
      xs.push(xAt(i / (VOICE_POINTS - 1)));
      hs.push(0);
      close();
    }
  }
  close();
  const g = s.gate * Math.min(top * 0.62, 9);
  const gx = xAt(s.to);
  return { ink, hollow, gate: g > 0.3 ? `M${r(gx)} ${r(mid - g)}V${r(mid + g)}` : "" };
}

/** How long each side spoke, in milliseconds. */
export function talkTime(turns: readonly VoiceTurn[]): { agent: number; you: number } {
  const sum = { agent: 0, you: 0 };
  for (const t of turns) sum[t.who] += Math.max(0, t.to - t.from);
  return sum;
}
