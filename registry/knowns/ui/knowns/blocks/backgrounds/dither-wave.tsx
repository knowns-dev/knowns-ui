"use client";
/** @registry name="dither-wave" type="block" title="Dither Wave" description="A band of ordered-dither cells whose edge is a soft wave that drifts slowly, fading from solid colour to sparse dots. It rises from the bottom or hangs from the top, and a pointer passing over it leaves a small ripple in the cells. Canvas, paused offscreen and still under reduced motion." */

import { useEffect, useRef } from "react";
import { useLive } from "@/registry/knowns/ui/knowns/illustrations/use-in-view";
import { BackgroundFrame } from "./background-frame";
import { fitCanvas, resolveRgba, watchTheme } from "./bg-canvas";
import { bayerMatrix, speedScale, tokenColor, type BackgroundProps } from "./bg-utils";
import { ditherPitch } from "./dither-field-utils";
import { addRipple, liveRipples, shouldRipple, waveField, waveShape, type Ripple, type WaveDirection } from "./dither-wave-utils";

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
}

/** Frame time hook for profiling: set window.__knBgProfile = { "dither-wave": [] } and frames push their ms. */
type Profile = Record<string, number[]> | undefined;

/**
 * DitherWave: a band of ordered-dither cells under a drifting wave edge. The light is computed once per cell into
 * a small canvas (one pixel per cell), scaled up with nearest-neighbour and cut into square dots by a pattern, so a
 * frame is one pass over the cells and two draws. It animates only while on screen; under reduced motion, with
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

  useEffect(() => {
    const el = root.current;
    const cv = canvas.current;
    const ctx = cv?.getContext("2d");
    if (!el || !cv || !ctx) return;
    const thr = bayerMatrix(matrix);
    const m = matrix - 1;
    const shift = matrix === 8 ? 3 : 2;
    const shape = waveShape(level, amplitude, fade, direction);
    const small = document.createElement("canvas");
    const sctx = small.getContext("2d");
    if (!sctx) return;
    let cols = 0;
    let rows = 0;
    let cs = 1;
    let W = 0;
    let dpr = 1;
    let H = 0;
    let field = new Float32Array(0);
    let edge = new Float32Array(0);
    let img: ImageData | null = null;
    let px: Uint32Array | null = null;
    let pattern: CanvasPattern | null = null;
    let ink = 0;

    const recolor = () => {
      const [r, g, b, a] = resolveRgba(el, css);
      const al = Math.round(a * Math.min(1, gain));
      // Packed as the bytes of an RGBA pixel in a Uint32 view (little-endian on every browser in use).
      ink = ((al << 24) | (b << 16) | (g << 8) | r) >>> 0;
    };
    const resize = () => {
      const fit = fitCanvas(cv, el);
      W = fit.W;
      dpr = fit.dpr;
      H = fit.H;
      // A whole number of device pixels per cell keeps the grid aligned, so nothing shimmers.
      cs = Math.max(2, Math.round(pitch * fit.dpr));
      cols = Math.ceil(W / cs);
      rows = Math.ceil(H / cs);
      small.width = cols;
      small.height = rows;
      field = new Float32Array(cols * rows);
      edge = new Float32Array(cols);
      img = sctx.createImageData(cols, rows);
      px = new Uint32Array(img.data.buffer);
      const tile = document.createElement("canvas");
      tile.width = tile.height = cs;
      const tctx = tile.getContext("2d");
      const gap = Math.max(1, Math.round(cs * 0.22));
      if (tctx) {
        tctx.fillStyle = "#000";
        tctx.fillRect(0, 0, cs - gap, cs - gap);
      }
      pattern = ctx.createPattern(tile, "repeat");
    };

    const draw = (now: number) => {
      if (!img || !px) return;
      const t0 = performance.now();
      // Ripples are kept in layout CSS px; one cell is cs / dpr of them.
      const cellCss = cs / dpr;
      const rs = liveRipples(ripples.current, now).map((q) => ({ x: q.x / cellCss, y: q.y / cellCss, age: now - q.at }));
      waveField(field, edge, cols, rows, clock.current, shape, seed, rs, cellCss);
      for (let r = 0; r < rows; r++) {
        const tr = (r & m) << shift;
        const base = r * cols;
        for (let c = 0; c < cols; c++) px[base + c] = (field[base + c] ?? 0) > (thr[tr + (c & m)] ?? 1) ? ink : 0;
      }
      sctx.putImageData(img, 0, 0);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, W, H);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(small, 0, 0, cols * cs, rows * cs);
      if (pattern) {
        ctx.globalCompositeOperation = "destination-in";
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = "source-over";
      }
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
      kick.current = () => {};
    };
  }, [live, reduced, s, pitch, css, gain, matrix, level, amplitude, fade, direction, seed, ripple]);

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
