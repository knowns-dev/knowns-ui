"use client";
/** @registry part-of="effort-control" */

/**
 * Embers for the top two effort stops: delicate micro-sparks rise upward from the heated knob and
 * fade smoothly before reaching the canvas edge, escalating in density, speed and white-hot sparks
 * at the top stop. Decoration only (aria-hidden, pointer-events none); reduced motion renders nothing.
 */
import { useEffect, useRef, useSyncExternalStore } from "react";
import { emberCount } from "./effort-control-utils";

type Ember = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drift: number;
  phase: number;
  r: number;
  life: number;
  age: number;
  tone: 0 | 1 | 2;
};

const W = 60;
const H = 60;
const ORIGIN_Y = 39;

export function EffortEmbers({ level, count }: { level: number; count: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const n = emberCount(level, count);
  const isMax = count > 1 && level >= count - 1;
  // Server and first paint report reduced motion, so no canvas is drawn until the browser allows motion.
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
    if (!el || n === 0 || reduce) return;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    // Size the backing store for the rendered pixel size so scaled captures keep crisp round sparks.
    const fit = el.getBoundingClientRect().width / W;
    const dpr = Math.min(3, (typeof devicePixelRatio === "number" ? devicePixelRatio : 1) * (fit > 0 ? fit : 1));
    el.width = W * dpr;
    el.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const spawn = (seedAge = false): Ember => {
      // Rise from the upper rim of the 28px sculpted handle and stay cleanly inside the canvas horizontally.
      const angle = -Math.PI * (0.16 + Math.random() * 0.68);
      const radius = 12 + Math.random() * 4;
      const life = isMax ? 28 + Math.random() * 20 : 34 + Math.random() * 22;
      const roll = Math.random();
      const tone: 0 | 1 | 2 = isMax ? (roll < 0.24 ? 2 : roll < 0.62 ? 1 : 0) : 0;
      return {
        x: W / 2 + Math.cos(angle) * radius,
        y: ORIGIN_Y + Math.sin(angle) * radius,
        vx: (Math.random() - 0.5) * (isMax ? 0.2 : 0.12),
        vy: (isMax ? 0.44 : 0.32) + Math.random() * (isMax ? 0.42 : 0.28),
        drift: (Math.random() - 0.5) * (isMax ? 0.28 : 0.18),
        phase: Math.random() * Math.PI * 2,
        r: (isMax ? 0.95 : 0.85) + Math.random() * (isMax ? 1.15 : 0.7),
        life,
        age: seedAge ? Math.random() * life : 0,
        tone,
      };
    };

    const parts = Array.from({ length: n }, () => spawn(true));
    let raf = 0;
    let last = 0;

    const frame = (now: number) => {
      const dt = last ? Math.min(2, (now - last) / (1000 / 60)) : 1;
      last = now;
      ctx.clearRect(0, 0, W, H);
      for (const p of parts) {
        p.age += dt;
        if (p.age >= p.life || p.y < 4) {
          Object.assign(p, spawn(false));
          continue;
        }
        const progress = p.age / p.life;
        p.x += (p.vx + Math.sin(p.phase + progress * 5) * p.drift * 0.32) * dt;
        p.y -= p.vy * dt;
        // Fade in quickly on launch, fade smoothly to zero well before the top border.
        const fadeIn = Math.min(1, progress / 0.16);
        const fadeOut = Math.pow(Math.max(0, 1 - progress), 1.5);
        const edgeFade = Math.min(1, Math.max(0, (p.y - 4) / 11));
        ctx.globalAlpha = fadeIn * fadeOut * edgeFade * (isMax ? 0.95 : 0.78);
        ctx.fillStyle =
          p.tone === 2
            ? "rgb(252 211 116)"
            : p.tone === 1
              ? "rgb(245 138 52)"
              : isMax
                ? "rgb(220 56 42)"
                : "rgb(224 108 44)";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (0.52 + (1 - progress) * 0.48), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ctx.clearRect(0, 0, W, H);
    };
  }, [n, reduce, isMax]);

  if (n === 0 || reduce) return null;
  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      data-effort-embers=""
      className="pointer-events-none absolute top-1/2 left-0 size-16 -translate-x-1/2 -translate-y-[74%]"
    />
  );
}
