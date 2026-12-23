"use client";
/** @registry part-of="agent-graph" */

import { useEffect, useRef } from "react";
import { ease, measure, pointAt, roundedPath, slice, type Pt } from "./routing";

export type PulseKind = "out" | "ok" | "fail";
export type Pulse = { key: string; from: string; to: string; start: number; dur: number; kind: PulseKind; hit?: boolean };
export type Flash = { from: string; to: string; start: number; until: number };

type RefObj<T> = { current: T };

const SLICES = 7;
const toD = (pts: Pt[]) => "M" + pts.map((q) => `${q.x},${q.y}`).join(" L");

/**
 * Light streaks and error flashes drawn on a DPR-capped canvas. Owns its own animation-frame
 * loop and writes pixels directly, so React never re-renders per frame. Pauses while offscreen
 * or when the tab is hidden, and stops completely at idle.
 */
export function PulseLayer({
  pulses,
  flashes,
  pathRef,
  hueRef,
  kickRef,
  arriveRef,
  corner,
  width,
  height,
  paused = false,
}: {
  pulses: RefObj<Pulse[]>;
  flashes: RefObj<Flash[]>;
  /** Current route between two actors, or null if one is not placed. */
  pathRef: RefObj<(from: string, to: string) => Pt[] | null>;
  hueRef: RefObj<(a: string, b: string) => string>;
  /** Set by the layer: call it after pushing pulses to start the loop. */
  kickRef: RefObj<(() => void) | null>;
  /** Called once when a streak reaches its target. */
  arriveRef: RefObj<(id: string, color: string) => void>;
  corner: number;
  width: number;
  height: number;
  paused?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const raf = useRef<number | null>(null);
  const arrivals = useRef<[string, string][]>([]);

  useEffect(() => {
    const draw = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas || width <= 0 || height <= 0) return;
      const dpr = Math.min(2, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1);
      const pw = Math.max(1, Math.round(width * dpr));
      const ph = Math.max(1, Math.round(height * dpr));
      if (canvas.width !== pw) canvas.width = pw;
      if (canvas.height !== ph) canvas.height = ph;
      let ctx: CanvasRenderingContext2D | null = null;
      try {
        ctx = canvas.getContext("2d");
      } catch {
        ctx = null;
      }
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      for (const f of flashes.current) {
        if (now < f.start) continue;
        const pts = pathRef.current(f.from, f.to);
        if (!pts) continue;
        const k = Math.max(0, 1 - (now - f.start) / (f.until - f.start));
        const d = roundedPath(pts, corner);
        if (!d || typeof Path2D === "undefined") continue;
        ctx.globalAlpha = k;
        ctx.strokeStyle = "#ef4444";
        ctx.lineWidth = 2.5;
        ctx.stroke(new Path2D(d));
      }

      // Streak: bright head, tail fading out, bending round corners. Starts inside the source
      // node and runs until the tail is fully inside the target node.
      for (const p of pulses.current) {
        if (now < p.start) continue;
        const pts = pathRef.current(p.from, p.to);
        if (!pts) continue;
        const cum = measure(pts);
        const total = cum[cum.length - 1] ?? 0;
        const len = Math.min(p.kind === "ok" ? 56 : 84, total * 0.6);
        const head = ease(Math.min(1, (now - p.start) / p.dur)) * (total + len);
        const hue = p.kind === "fail" ? "#ef4444" : hueRef.current(p.from, p.to);
        const maxW = p.kind === "ok" ? 1.6 : 2;
        const glow = slice(pts, cum, head - len * 0.5, head);
        ctx.strokeStyle = hue;
        if (glow.length > 1 && typeof Path2D !== "undefined") {
          const d = roundedPath(glow, corner);
          if (d) {
            ctx.globalAlpha = 0.12;
            ctx.lineWidth = maxW * 2.6;
            ctx.stroke(new Path2D(d));
          }
        }
        if (typeof Path2D !== "undefined") {
          for (let i = 0; i < SLICES; i++) {
            const k = (i + 1) / SLICES;
            const part = slice(pts, cum, head - len + (i * len) / SLICES, head - len + ((i + 1) * len) / SLICES + 0.6);
            if (part.length < 2) continue;
            ctx.globalAlpha = k * k * (p.kind === "ok" ? 0.75 : 1);
            ctx.lineWidth = 0.8 + (maxW - 0.8) * k;
            ctx.stroke(new Path2D(toD(part)));
          }
        }
        const tip = head <= total ? pointAt(pts, cum, head) : null;
        if (tip) {
          ctx.globalAlpha = p.kind === "ok" ? 1 : 0.7;
          ctx.fillStyle = hue;
          ctx.beginPath();
          ctx.arc(tip.x, tip.y, maxW * 0.75, 0, Math.PI * 2);
          ctx.fill();
        }
        if (!p.hit && head >= total) {
          p.hit = true;
          arrivals.current.push([p.to, hue]);
        }
      }
      ctx.globalAlpha = 1;

      const due = arrivals.current;
      arrivals.current = [];
      for (const [id, color] of due) arriveRef.current(id, color);
    };

    const kick = () => {
      if (paused || raf.current !== null) return;
      const loop = () => {
        const t = performance.now();
        pulses.current = pulses.current.filter((p) => t < p.start + p.dur);
        flashes.current = flashes.current.filter((f) => t < f.until);
        draw(t);
        raf.current = pulses.current.length || flashes.current.length ? requestAnimationFrame(loop) : null;
      };
      raf.current = requestAnimationFrame(loop);
    };
    kickRef.current = kick;
    if (!paused) kick();
    return () => {
      kickRef.current = null;
      if (raf.current !== null) cancelAnimationFrame(raf.current);
      raf.current = null;
    };
  }, [pulses, flashes, kickRef, pathRef, hueRef, arriveRef, corner, width, height, paused]);

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />;
}
