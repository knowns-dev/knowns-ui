"use client";
/** @registry name="dither-wave" type="block" title="Dither Wave" description="A band of ordered-dither cells whose edge is a soft wave that drifts slowly, fading from solid colour to sparse dots. It rises from the bottom or hangs from the top, and a pointer passing over it leaves a small ripple in the cells. Canvas, paused offscreen and still under reduced motion." */

import { useEffect, useRef } from "react";
import { useLive } from "@/registry/knowns/ui/knowns/illustrations/use-in-view";
import { BackgroundFrame } from "./background-frame";
import { contentRects, fitCanvas, resolveRgba, watchContent, watchTheme, type BgClear } from "./bg-canvas";
import { bayerMatrix, holeFieldRects, speedScale, tokenColor, type BackgroundProps } from "./bg-utils";
import { createCellLayer, packInk } from "./dither-cells";
import { clearKey, ditherPitch } from "./dither-field-utils";
import { addRipple, grainThresholds, liveRipples, shouldRipple, waveField, waveShape, type Ripple, type WaveDirection } from "./dither-wave-utils";

export type { WaveDirection } from "./dither-wave-utils";

export interface DitherWaveProps extends BackgroundProps {
  /** Cell size in CSS px, 2 to 10 (density nudges it). Default 4. */
  cell?: number;
  /** "rise": the band sits at the bottom and its edge is on top. "hang": it hangs from the top. Default "rise". */
  direction?: WaveDirection;
  /** Where the edge rests, as a fraction of the height from the band's side (0.05 to 1). Default 0.5. */
  level?: number;
  /** How far the edge swings, as a fraction of the height (0 to 0.45). Default 0.16. */
  amplitude?: number;
  /** How deep the fade from sparse dots to solid colour is, as a fraction of the height. Default 0.45. */
  fade?: number;
  /** A pointer passing over the band leaves a small ripple in the cells. Off under reduced motion. Default true. */
  ripple?: boolean;
  /** Bayer matrix size: 4 is coarser and more patterned, 8 smoother. Default 8. */
  matrix?: 4 | 8;
  /** Phase offset, so two waves on one page do not move in step. Default 0. */
  seed?: number;
  /**
   * Keeps the solid part of the band off your text. true (default): a soft-edged hole under each line of text and
   * each control, so the dots thin out around the copy and never sit solid behind it. It measures the children, or,
   * with no children (a hero's or a footer's background), the content beside it. A box { x, y, w, h } in fractions
   * of the field for a fixed hole, or false for none.
   */
  clear?: BgClear;
  /**
   * A clean strip along the top edge, in px: no dots there, fading back in over the next 32px. Use the height of a
   * header that sits over the field (64 for the Site Header), so the bar always sits on a clean area whatever the
   * level and amplitude. Default 0.
   */
  clearTop?: number;
  /** The most light a cell can take, 0.2 to 1. Below 1 the solid part becomes a dense field of dots. Default 1. */
  peak?: number;
  /**
   * Noise, 0 to 1. 0 (default) is an even Bayer pattern under a smooth edge; higher scatters the sparse dots and
   * roughens the edge column by column, for a grainy, hand-made look. The noise is fixed per cell, so it never flickers.
   */
  grain?: number;
}

/** How far the dots take to come back below `clearTop`, in CSS px. */
const TOP_FEATHER = 32;

/**
 * Light is capped here before the hole scales it, so the feather fades the dots out evenly instead of reading as a
 * hard stencil edge (the same cap as Dither Field).
 */
const HOLE_CAP = 0.9;

/** Frame time hook for profiling: set window.__knBgProfile = { "dither-wave": [] } and frames push their ms. */
type Profile = Record<string, number[]> | undefined;

/**
 * DitherWave: a band of ordered-dither cells under a drifting wave edge. The light is computed once per cell into
 * a cell layer (dither-cells: one pixel per cell, scaled up with nearest-neighbour and cut into square dots by a
 * pattern), so a frame is one pass over the cells and two draws. It animates only while on screen; under reduced motion, with
 * speed 0 or paused it draws one still frame (and the ripple is off).
 */
export function DitherWave({
  density,
  speed,
  color = "primary",
  mask = "none",
  focus,
  intensity,
  paused,
  cell = 4,
  direction = "rise",
  level = 0.5,
  amplitude = 0.16,
  fade = 0.45,
  ripple = true,
  matrix = 8,
  seed = 0,
  clear = true,
  clearTop = 0,
  peak = 1,
  grain = 0,
  className,
  style,
  children,
}: DitherWaveProps) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { live, reduced } = useLive(root, paused);
  const s = speedScale(speed);
  const pitch = ditherPitch(cell, density, 10);
  const gain = Math.max(0, Math.min(1.5, intensity ?? 1));
  const css = tokenColor(color, "primary");
  const ripples = useRef<Ripple[]>([]);
  const kick = useRef<() => void>(() => {});
  const clock = useRef(0);
  // A stable key, so an inline { x, y, w, h } does not rebuild the band every render.
  const clearId = clearKey(clear);

  useEffect(() => {
    const el = root.current;
    const cv = canvas.current;
    const ctx = cv?.getContext("2d");
    if (!el || !cv || !ctx) return;
    const thr = bayerMatrix(matrix);
    const m = matrix - 1;
    const shift = matrix === 8 ? 3 : 2;
    const shape = waveShape(level, amplitude, fade, direction);
    const layer = createCellLayer();
    let cols = 0;
    let rows = 0;
    let cs = 1;
    let dpr = 1;
    let field = new Float32Array(0);
    let edge = new Float32Array(0);
    // Per-cell factor that clears the copy (0 under text, 1 away from it), or null for no hole.
    let hole: Float32Array | null = null;
    let ink = 0;
    // Per-cell thresholds when grain is on (Bayer mixed with fixed noise), else null and the Bayer tile is used.
    let gthr: Float32Array | null = null;
    const g = Math.max(0, Math.min(1, grain));

    const recolor = () => {
      const [r, g, b, a] = resolveRgba(el, css);
      const al = Math.round(a * Math.min(1, gain));
      ink = packInk(r, g, b, al);
    };
    const resize = () => {
      const fit = fitCanvas(cv, el);
      dpr = fit.dpr;
      // A whole number of device pixels per cell keeps the grid aligned, so nothing shimmers.
      cs = Math.max(2, Math.round(pitch * fit.dpr));
      layer.resize(ctx, fit.W, fit.H, cs, 0.22);
      cols = layer.cols;
      rows = layer.rows;
      field = new Float32Array(cols * rows);
      edge = new Float32Array(cols);
      gthr = g > 0 ? grainThresholds(thr, matrix, cols, rows, g, seed) : null;
      bakeHole();
    };
    // One soft contour around the copy: a rounded box per line of text and per control, melted together.
    const bakeHole = () => {
      hole = null;
      if (!clear || !cols || !rows) return;
      const rects = contentRects(el, clear, el.getBoundingClientRect(), [18, 12]);
      if (!rects.length) return;
      const cellCss = cs / dpr;
      const inCells = rects.map(([x0, y0, x1, y1]) => [x0 / cellCss, y0 / cellCss, x1 / cellCss, y1 / cellCss] as [number, number, number, number]);
      // A wide feather and a strong melt: neighbouring lines merge into one calm shape instead of ragged blobs.
      const feather = Math.max(4, 40 / cellCss);
      hole = holeFieldRects(cols, rows, inCells, feather, { round: feather * 0.8, smooth: feather * 2.5 });
    };

    const draw = (now: number) => {
      const px = layer.px;
      if (!cols || !rows) return;
      const t0 = performance.now();
      // Ripples are kept in layout CSS px; one cell is cs / dpr of them.
      const cellCss = cs / dpr;
      const rs = liveRipples(ripples.current, now).map((q) => ({ x: q.x / cellCss, y: q.y / cellCss, age: now - q.at }));
      waveField(field, edge, cols, rows, clock.current, shape, seed, rs, cellCss, g);
      const cap = Math.max(0.2, Math.min(1, peak));
      for (let r = 0; r < rows; r++) {
        const tr = (r & m) << shift;
        // The clean strip under a header: 0 inside it, easing back to 1 over TOP_FEATHER px.
        const top = clearTop > 0 ? smooth((r * cellCss - clearTop) / TOP_FEATHER) : 1;
        const base = r * cols;
        for (let c = 0; c < cols; c++) {
          const v = Math.min(cap, field[base + c] ?? 0) * top;
          px[base + c] = (hole ? Math.min(v, HOLE_CAP) * (hole[base + c] ?? 0) : v) > (gthr ? (gthr[base + c] ?? 1) : (thr[tr + (c & m)] ?? 1)) ? ink : 0;
        }
      }
      layer.blit(ctx);
      const prof = (globalThis as { __knBgProfile?: Profile }).__knBgProfile;
      prof?.["dither-wave"]?.push(performance.now() - t0);
    };

    const drifting = live && !reduced && s > 0;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (drifting) clock.current += dt * s;
      draw(now);
      const rippling = live && !reduced && liveRipples(ripples.current, now).length > 0;
      raf = drifting || rippling ? requestAnimationFrame(tick) : 0;
    };
    // A ripple on a still band (speed 0) wakes the loop until it is over.
    kick.current = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };

    recolor();
    resize();
    draw(performance.now());
    if (drifting) raf = requestAnimationFrame(tick);
    const ro = new ResizeObserver(() => (resize(), draw(performance.now())));
    ro.observe(el);
    const unTheme = watchTheme(() => (recolor(), draw(performance.now())));
    // Content that changes size (text wrapping, fonts loading) moves the hole.
    const unContent = clear ? watchContent(el, () => (bakeHole(), draw(performance.now()))) : () => {};
    // The pointer is read on the document and kept when it is over the band, so it works over the content and when
    // the band is pointer-transparent (a header overhang); passive, so it never holds a scroll.
    const onMove = (e: PointerEvent) => {
      if (!ripple || !live || reduced) return;
      const r = el.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
      const zoom = el.offsetWidth ? r.width / el.offsetWidth : 1;
      const x = (e.clientX - r.left) / zoom;
      const y = (e.clientY - r.top) / zoom;
      const now = performance.now();
      if (!shouldRipple(ripples.current[ripples.current.length - 1], x, y, now)) return;
      ripples.current = addRipple(ripples.current, { x, y, at: now });
      kick.current();
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      document.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(raf);
      ro.disconnect();
      unTheme();
      unContent();
      kick.current = () => {};
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- clearId stands for `clear`, a stable key for an inline box
  }, [live, reduced, s, pitch, css, gain, matrix, level, amplitude, fade, direction, seed, ripple, clearId, clearTop, peak, grain]);

  return (
    <BackgroundFrame
      ref={root}
      name="dither-wave"
      live={live}
      mask={mask}
      focus={focus}
      className={className}
      style={style}
      layer={<canvas ref={canvas} className="absolute inset-0" />}
    >
      {children}
    </BackgroundFrame>
  );
}

/** Smoothstep of a value clamped to 0..1. */
function smooth(x: number): number {
  const u = x <= 0 ? 0 : x >= 1 ? 1 : x;
  return u * u * (3 - 2 * u);
}
