"use client";
/** @registry part-of="call-overlay" */

import { useEffect, useLayoutEffect, useRef, type CSSProperties } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { SPRING, isSettled, prefersReducedMotion, stepSpring, type SpringState } from "@/registry/knowns/lib/knowns/motion";
import { voiceMoves, voicePaths, voiceStep, voiceTarget, type VoiceBox, type VoiceInput } from "./call-voice-utils";

export interface CallVoiceProps extends Omit<VoiceInput, "level"> {
  /** Loudness now, 0 to 1: a number, or a function read once a frame (no render needed). Left out: a made-up speech rhythm. */
  level?: number | (() => number);
  /** Inside an overlay: the name of the `data-voice-slot` element to sit on. When it changes, the voice travels there. */
  slot?: string;
  /** Height to draw at on that slot, centred on it. Default: the slot's own. */
  height?: number;
  /** Pin the clock, in seconds: one still frame (thumbnails, tests). */
  at?: number;
  /** The agent's ink. Default: the text colour. */
  accent?: string;
  className?: string;
  style?: CSSProperties;
}

/** The still frame that stands for a moving state under reduced motion. */
const STILL_AT = 2.05;
const STILL_LEVEL = 0.85;
const KEYS = ["x", "y", "w", "h"] as const;

/**
 * The voice of a call: one line between the agent (left) and you (right), solid ink when the agent speaks, hollow when you do. It draws
 * itself in one animation frame loop, outside React, and the loop ends as soon as the line has nothing left to do. Decoration for the eye:
 * put the state in words next to it. On its own it fills its parent, which needs a height and a position.
 */
export function CallVoice({ slot, height, at, accent, className, style, level, status, speaker = null, muted = false, thinking = false, turns }: CallVoiceProps) {
  const svg = useRef<SVGSVGElement>(null);
  const live = useRef<{ wake: () => void; measure: () => void } | null>(null);
  const props = useRef({ slot, height, at, level, status, speaker, muted, thinking, turns });
  useLayoutEffect(() => {
    props.current = { slot, height, at, level, status, speaker, muted, thinking, turns };
  });

  useLayoutEffect(() => {
    const el = svg.current;
    const host = el?.parentElement;
    if (!el || !host) return;
    const [ink, hollow, gate] = [...el.querySelectorAll("path")] as [SVGPathElement, SVGPathElement, SVGPathElement];
    const input = (still: boolean): VoiceInput => {
      const p = props.current;
      return { status: p.status, speaker: p.speaker, muted: p.muted, thinking: p.thinking, turns: p.turns, level: still ? STILL_LEVEL : typeof p.level === "function" ? p.level() : p.level };
    };
    const still = () => props.current.at !== undefined || prefersReducedMotion();
    const shape = voiceTarget(input(true), props.current.at ?? STILL_AT);
    let box: Record<(typeof KEYS)[number], SpringState> | null = null;
    let goal: VoiceBox = { x: 0, y: 0, w: 0, h: 0 };
    let on: string | undefined;
    let raf = 0;
    let last = 0;
    let seen = true;

    const draw = () => {
      if (!box || box.w.x < 4) return;
      const p = voicePaths(shape, { x: box.x.x, y: box.y.x, w: box.w.x, h: box.h.x });
      ink.setAttribute("d", p.ink);
      hollow.setAttribute("d", p.hollow);
      gate.setAttribute("d", p.gate);
    };
    const land = () => {
      Object.assign(shape, voiceTarget(input(true), props.current.at ?? STILL_AT));
      if (box) for (const k of KEYS) box[k] = { x: goal[k], v: 0 };
      draw();
    };
    const tick = (now: number) => {
      raf = 0;
      const dt = Math.min(48, now - last);
      last = now;
      const i = input(false);
      const far = voiceStep(shape, voiceTarget(i, now / 1000), dt);
      let moving = voiceMoves(i) || far > 0.003;
      if (box)
        for (const k of KEYS) {
          if (isSettled(box[k], goal[k], SPRING.glide)) box[k] = { x: goal[k], v: 0 };
          else {
            box[k] = stepSpring(box[k], goal[k], dt, SPRING.glide);
            moving = true;
          }
        }
      draw();
      if (moving && seen) raf = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (still()) return land();
      if (raf || !seen) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };
    const measure = () => {
      const p = props.current;
      const target = p.slot ? [...host.querySelectorAll<HTMLElement>(`[data-voice-slot="${p.slot}"]`)].find((e) => e.offsetWidth > 0) : host;
      if (!target) return;
      const a = host.getBoundingClientRect();
      const b = target.getBoundingClientRect();
      // Under a zoomed or scaled ancestor the rects are scaled and our own px are not.
      const k = a.width ? host.offsetWidth / a.width : 1;
      const h = p.height ?? b.height * k;
      goal = { x: (b.left - a.left) * k, y: (b.top - a.top + b.height / 2) * k - h / 2, w: b.width * k, h };
      const moved = on !== undefined && on !== `${p.slot}/${p.height}`;
      on = `${p.slot}/${p.height}`;
      const travelling = box && KEYS.some((q) => box![q].v !== 0);
      // It travels to another slot, and only follows its own when the page changes size.
      if (!box || (!moved && !travelling)) {
        box = { x: { x: goal.x, v: 0 }, y: { x: goal.y, v: 0 }, w: { x: goal.w, v: 0 }, h: { x: goal.h, v: 0 } };
        draw();
      } else wake();
    };
    live.current = { wake, measure };
    measure();
    draw();
    wake();
    const ro = new ResizeObserver(measure);
    ro.observe(host);
    const io = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(([e]) => {
      seen = !!e?.isIntersecting;
      if (seen) wake();
    });
    io?.observe(host);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io?.disconnect();
      live.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    live.current?.measure();
  }, [slot, height]);
  useEffect(() => {
    live.current?.wake();
  }, [slot, height, at, level, status, speaker, muted, thinking, turns]);

  return (
    <svg ref={svg} aria-hidden="true" data-call-voice="" className={cn("pointer-events-none absolute inset-0 size-full overflow-visible", className)} style={style}>
      <path fill={accent ?? "currentColor"} />
      <path fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
