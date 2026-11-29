"use client";
/** @registry name="contours" type="block" title="Contours" description="Topographic height lines over a slow terrain that rises and sinks in place, every fifth line a little stronger like an index contour on a map. Canvas, marching squares on a coarse grid, capped at 30 frames a second." */

import { useRef } from "react";
import { useLive } from "@/registry/knowns/ui/knowns/illustrations/use-in-view";
import { BackgroundFrame } from "./background-frame";
import { resolveRgba } from "./bg-canvas";
import { densityScale, intensityScale, speedScale, tokenColor, type BackgroundProps } from "./bg-utils";
import { useFieldCanvas } from "./field-canvas";
import { capPitch, contourLines, heightField } from "./field-utils";

export interface ContoursProps extends BackgroundProps {
  /** Height between two lines, as a share of the terrain's range, 0.02 to 0.2. Smaller draws more lines. Default 0.055. */
  spacing?: number;
  /** Line weight in CSS px. Index lines (every fifth) are a little heavier. Default 1. */
  lineWidth?: number;
  /** Size of a hill in CSS px. Default 340. */
  scale?: number;
  /** Seed for the terrain. Default 7. */
  seed?: number;
}

/** Sample spacing of the height grid in CSS px, before the cell cap. */
const SAMPLE = 9;
/** At most this many height samples per frame, so a wide or dense field stays cheap. */
const MAX_SAMPLES = 12_000;

/**
 * Height lines over a terrain that rises and sinks in place. The terrain is two octaves of seeded value noise with time
 * as the third axis, sampled on a coarse grid; marching squares turns each level into segments, drawn as two paths
 * (plain and index lines), so a frame is one noise pass and two strokes. Monochrome in the foreground colour at low
 * alpha, so it reads in light and dark. Pauses offscreen and in hidden tabs; reduced motion, speed 0 and paused draw
 * one still frame.
 */
export function Contours({
  density,
  speed,
  color,
  mask = "radial",
  focus,
  intensity,
  paused,
  spacing = 0.055,
  lineWidth = 1,
  scale = 340,
  seed = 7,
  className,
  style,
  children,
}: ContoursProps) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { live } = useLive(root, paused);
  const s = speedScale(speed);
  const k = intensityScale(intensity);
  const d = densityScale(density);
  const css = tokenColor(color);
  const step = Math.min(0.2, Math.max(0.02, spacing / Math.sqrt(d)));
  const weight = Math.max(0.5, lineWidth);

  useFieldCanvas(
    root,
    canvas,
    (el, ctx, cv) => {
      let cols = 1;
      let rows = 1;
      let cell = SAMPLE;
      let dpr = 1;
      let field = new Float32Array(1);
      let ink = "rgb(128 128 128)";
      return {
        fit(w, h, r) {
          dpr = r;
          cell = capPitch(w, h, SAMPLE, MAX_SAMPLES);
          cols = Math.ceil(w / cell) + 2;
          rows = Math.ceil(h / cell) + 2;
          field = new Float32Array(cols * rows);
        },
        recolor() {
          const [r, g, b] = resolveRgba(el, css);
          ink = `${r} ${g} ${b}`;
        },
        draw(t) {
          heightField(field, cols, rows, cell / scale, t * 0.05, seed);
          const plain = new Path2D();
          const index = new Path2D();
          const px = cell * dpr;
          contourLines(field, cols, rows, step, 0, (lvl, x1, y1, x2, y2) => {
            const p = lvl % 5 === 0 ? index : plain;
            p.moveTo(x1 * px, y1 * px);
            p.lineTo(x2 * px, y2 * px);
          });
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(0, 0, cv.width, cv.height);
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.lineWidth = weight * dpr;
          ctx.strokeStyle = `rgb(${ink} / ${(0.26 * k).toFixed(3)})`;
          ctx.stroke(plain);
          ctx.lineWidth = weight * 1.35 * dpr;
          ctx.strokeStyle = `rgb(${ink} / ${(0.46 * k).toFixed(3)})`;
          ctx.stroke(index);
        },
      };
    },
    `${css}|${step}|${weight}|${scale}|${seed}|${k}`,
    { run: live, speed: s },
  );

  return (
    <BackgroundFrame ref={root} name="contours" live={live} mask={mask} focus={focus} className={className} style={style} layer={<canvas ref={canvas} className="absolute inset-0" />}>
      {children}
    </BackgroundFrame>
  );
}
