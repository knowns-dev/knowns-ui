"use client";
/** @registry name="halftone-drift" type="block" title="Halftone Drift" description="A rotated halftone screen whose dots grow and shrink with a slow drift of light and shade, like a printed photo of passing clouds. Pairs with Dither Field. Canvas, one fill a frame, capped at 30 frames a second." */

import { useRef } from "react";
import { useLive } from "@/registry/knowns/ui/knowns/illustrations/use-in-view";
import { BackgroundFrame } from "./background-frame";
import { resolveRgba } from "./bg-canvas";
import { densityScale, intensityScale, speedScale, tokenColor, type BackgroundProps } from "./bg-utils";
import { useFieldCanvas } from "./field-canvas";
import { capPitch, fbm3, halftoneRadius, rotatedGrid } from "./field-utils";

export interface HalftoneDriftProps extends BackgroundProps {
  /** Screen pitch in CSS px. Density makes it finer. Default 11. */
  cell?: number;
  /** Screen angle in degrees. Default 45. */
  angle?: number;
  /** How hard light and shade are pulled apart, 0 to 1. Default 0.6. */
  contrast?: number;
  /** Size of a patch of light in CSS px. Default 420. */
  scale?: number;
  /** Seed for the drift. Default 3. */
  seed?: number;
}

const MAX_DOTS = 9_000;
const TAU = Math.PI * 2;

/**
 * A halftone screen over a slow field of light and shade: two octaves of seeded noise drifting with time, plus a soft
 * diagonal sweep. Each dot's area follows the tone, so shade reads as large dots and light as small ones, the way a
 * print does. One colour, one path, one fill per frame. Pauses offscreen and in hidden tabs; reduced motion, speed 0
 * and paused draw one still frame.
 */
export function HalftoneDrift({
  density,
  speed,
  color,
  mask = "radial",
  focus,
  intensity,
  paused,
  cell = 11,
  angle = 45,
  contrast = 0.6,
  scale = 420,
  seed = 3,
  className,
  style,
  children,
}: HalftoneDriftProps) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { live } = useLive(root, paused);
  const s = speedScale(speed);
  const k = intensityScale(intensity);
  const pitch = Math.max(5, cell / Math.sqrt(densityScale(density)));
  const css = tokenColor(color);
  const c = Math.min(1, Math.max(0, contrast));

  useFieldCanvas(
    root,
    canvas,
    (el, ctx, cv) => {
      let w = 1;
      let h = 1;
      let dpr = 1;
      let p = pitch;
      let grid: Float32Array = new Float32Array(0);
      let ink = "128 128 128";
      return {
        fit(cw, ch, r) {
          w = cw;
          h = ch;
          dpr = r;
          p = capPitch(w, h, pitch, MAX_DOTS);
          grid = rotatedGrid(w, h, p, angle);
        },
        recolor() {
          const [r, g, b] = resolveRgba(el, css);
          ink = `${r} ${g} ${b}`;
        },
        draw(t) {
          const path = new Path2D();
          const span = Math.max(w, h);
          const lo = 0.35 * c;
          const hi = 1 - 0.3 * c;
          for (let i = 0; i < grid.length; i += 2) {
            const x = grid[i]!;
            const y = grid[i + 1]!;
            const n = fbm3(x / scale + t * 0.03, y / scale, t * 0.045, seed);
            const sweep = 0.5 + 0.5 * Math.sin(((x + y * 0.6) / span) * TAU * 0.7 - t * 0.22);
            const raw = n * 0.7 + sweep * 0.3;
            const q = Math.min(1, Math.max(0, (raw - lo) / (hi - lo)));
            const r = halftoneRadius(q * q * (3 - 2 * q), p) * dpr;
            if (r < 0.35) continue;
            path.moveTo(x * dpr + r, y * dpr);
            path.arc(x * dpr, y * dpr, r, 0, TAU);
          }
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(0, 0, cv.width, cv.height);
          ctx.fillStyle = `rgb(${ink} / ${(0.2 * k).toFixed(3)})`;
          ctx.fill(path);
        },
      };
    },
    `${css}|${pitch}|${angle}|${c}|${scale}|${seed}|${k}`,
    { run: live, speed: s },
  );

  return (
    <BackgroundFrame ref={root} name="halftone-drift" live={live} mask={mask} focus={focus} className={className} style={style} layer={<canvas ref={canvas} className="absolute inset-0" />}>
      {children}
    </BackgroundFrame>
  );
}
