"use client";
/** @registry part-of="effort-control" */

/**
 * Thermal dither-matrix texture inside the active fill of the Effort control rail.
 * Draws crisp micro-cells that intensify from left to right at Deep and Max. Under
 * prefers-reduced-motion it paints a single deterministic static frame with zero rAF loop;
 * when motion is allowed it shimmers softly like rising heat energy.
 */
import { useEffect, useRef, useSyncExternalStore } from "react";
import type { HeatTier } from "./effort-control-utils";

const CELL = 4;
const GAP = 2;
const STEP = CELL + GAP;

/** Deterministic hash in [0, 1) so static/reduced-motion frames look crafted and stable. */
function hash(col: number, row: number): number {
  const n = Math.sin(col * 127.1 + row * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function EffortTrackMatrix({ tier }: { tier: HeatTier }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const reduce = useSyncExternalStore(
    (on) => {
      if (typeof matchMedia === "undefined") return () => {};
      const mq = matchMedia("(prefers-reduced-motion: reduce)");
      mq.addEventListener("change", on);
      return () => mq.removeEventListener("change", on);
    },
    () => (typeof matchMedia === "undefined" ? true : matchMedia("(prefers-reduced-motion: reduce)").matches),
    () => true,
  );

  useEffect(() => {
    const el = canvas.current;
    if (!el || tier < 2) return;
    const ctx = el.getContext("2d");
    if (!ctx) return;

    const isMax = tier === 3;
    let w = 0;
    let h = 0;
    let dpr = 1;

    const resize = () => {
      const rect = el.getBoundingClientRect();
      w = Math.max(1, Math.round(rect.width));
      h = Math.max(1, Math.round(rect.height));
      dpr = Math.min(2, typeof devicePixelRatio === "number" ? devicePixelRatio : 1);
      el.width = w * dpr;
      el.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      const cols = Math.ceil(w / STEP);
      const rows = Math.max(1, Math.floor((h - 4) / STEP));
      const padY = Math.round((h - (rows * STEP - GAP)) / 2);

      for (let c = 0; c < cols; c++) {
        // Thermal density ramps up from left to right, concentrating near the heated thumb.
        const progress = cols <= 1 ? 1 : c / (cols - 1);
        const threshold = isMax ? 0.14 + progress * 0.62 : 0.04 + progress * 0.44;
        for (let r = 0; r < rows; r++) {
          const seed = hash(c, r);
          if (seed > threshold) continue;
          const wave = reduce ? 0.5 : 0.5 + 0.5 * Math.sin(t * (isMax ? 0.0045 : 0.0028) - c * 0.35 + seed * 6.28);
          const hot = isMax && progress > 0.52 && seed < threshold * 0.42;
          const alpha = (isMax ? 0.16 : 0.1) + wave * (isMax ? 0.4 : 0.24) * (0.35 + progress * 0.65);
          ctx.fillStyle = hot
            ? `rgb(255 244 214 / ${Math.min(0.72, alpha).toFixed(3)})`
            : isMax
              ? `rgb(255 204 128 / ${Math.min(0.56, alpha).toFixed(3)})`
              : `rgb(255 228 176 / ${Math.min(0.45, alpha).toFixed(3)})`;
          ctx.fillRect(c * STEP + 2, padY + r * STEP, CELL, CELL);
        }
      }
    };

    resize();
    draw(0);

    let raf = 0;
    if (!reduce) {
      const tick = (now: number) => {
        draw(now);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }

    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => { resize(); if (reduce) draw(0); }) : null;
    ro?.observe(el);

    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      ctx.clearRect(0, 0, w, h);
    };
  }, [tier, reduce]);

  if (tier < 2) return null;
  return <canvas ref={canvas} aria-hidden="true" data-effort-matrix="" className="pointer-events-none absolute inset-0 size-full" />;
}
