"use client";
/** @registry name="pixel-wave" type="ui" title="Pixel Wave" description="Changes one view into the next through a single field of pixel dots that starts where the person pressed. The old view dissolves cell by cell as the new one forms under it; the edge is a dither, never a circle. Reduced motion crossfades." */
/**
 * PixelWave: wrap a card and give it a `view` key. When the key changes (Pay to Paid, Run to Passed), the old view
 * stays on screen over the new one and breaks up into the same field of dots the new one shows through: a seam of
 * pixel cells (six px by default) grows out of the spot that was pressed (the last pointer press inside, or the focused
 * control on Enter or Space, else the centre) and crosses the card. Every cell has a fixed threshold, so the edge is
 * dithered rather than a circle, and at the seam the canvas draws that same grid as small neutral dots with a thin
 * accent on the front.
 *
 * The new view is the live one from the first frame: it renders straight from the props under the key `view`, at full
 * size and interactive, while the leaving copy is a decorative layer above it, inert and pointer-events-none. A press
 * during the wave therefore always lands on the view the card is in, never on the copy that is leaving, and the card
 * always ends on the `view` prop even when the key changes again mid-wave.
 *
 * Motion (kn-motion): a rare state change, told in three beats on the tokens: the press turns to dots (MOTION.fast,
 * ease out), the seam crosses the card (MOTION.travel, ease in-out), the last dots settle (MOTION.base, ease out),
 * 720ms in all, inside the celebrate budget. Nothing plays on first render or when the key stays the same. The box
 * holds the taller of the two views while the wave runs, so nothing under the card jumps, then takes the new height;
 * holdSize keeps that taller frame after the settle too, so both states share one box. The canvas and the clip are the
 * box: the wave never paints outside it. Reduced motion: a plain crossfade (MOTION.fast), no dots.
 *
 * The leaving view stays the same React instance (its state, a spinner, typed fields, all kept) until the wave is over.
 */
import { useLayoutEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { EASE, MOTION, prefersReducedMotion } from "@/registry/knowns/lib/knowns/motion";
import {
  RAMP_STEPS,
  WAVE_TONES,
  cellThreshold,
  seamBand,
  dissolvePath,
  dotSize,
  edgeInkWeight,
  keptRuns,
  mixRamp,
  rampPosition,
  ringDensity,
  waveFrame,
  waveOrigin,
  waveReach,
  type Rgb,
  type WaveTone,
} from "./pixel-wave-utils";

export type { WaveTone } from "./pixel-wave-utils";

export interface PixelWaveProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** The key of the view on show. A new key plays the wave from the old view to `children`. */
  view: string;
  /** The current view. */
  children?: ReactNode;
  /** The colours of the leading edge: a tone, or three CSS colours or variables from light to deep. Default "accent". */
  tone?: WaveTone | readonly [string, string, string];
  /** Where the wave starts: the last press inside (default), the centre, or a point in the box's px. */
  origin?: "press" | "center" | { x: number; y: number };
  /** Dot pitch in px, 4 to 10. Default 6. */
  cell?: number;
  /** Swap views at once, with no wave and no crossfade. */
  disabled?: boolean;
  /** Keep the box at the taller of the two views once the wave settles, so both states share one frame. Default false. */
  holdSize?: boolean;
  /** Called when the old view is gone. */
  onSettled?: (view: string) => void;
}

interface Leaving {
  view: string;
  node: ReactNode;
  n: number;
}

/** Turns CSS colours (tokens, color-mix, any format) into sRGB bytes, read back through a 1px canvas. */
function resolveColors(host: HTMLElement, colors: readonly string[]): Rgb[] {
  const probe = document.createElement("span");
  probe.style.display = "none";
  host.appendChild(probe);
  const c = document.createElement("canvas");
  c.width = c.height = 1;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  const out = colors.map((css): Rgb => {
    probe.style.color = "";
    probe.style.color = css.startsWith("--") ? `var(${css})` : css;
    const computed = getComputedStyle(probe).color;
    if (!ctx) return [128, 128, 128];
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = "#808080";
    ctx.fillStyle = computed;
    ctx.fillRect(0, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 1, 1).data;
    return [d[0] ?? 128, d[1] ?? 128, d[2] ?? 128];
  });
  probe.remove();
  return out;
}

export function PixelWave({ view, children, tone = "accent", origin = "press", cell = 6, disabled, holdSize, onSettled, className, onPointerDownCapture, onKeyDownCapture, onFocus, onBlur, ...rest }: PixelWaveProps) {
  // The view whose change has been handled. It only exists to run the render-phase update once per change; what is
  // rendered is always the `view` and `children` props, so the box can never show a view the caller has moved on from.
  const [handled, setHandled] = useState(view);
  const [leaving, setLeaving] = useState<Leaving | null>(null);
  // The children of the last commit: the view that leaves when the key changes.
  const last = useRef<ReactNode>(children);
  if (view !== handled) {
    const from = handled;
    setHandled(view);
    // Back to the view that is still leaving, or switched off: drop it, there is nothing to cross to.
    if (disabled || leaving?.view === view) setLeaving(null);
    // The snapshot is the children of the last commit (the leaving view); content cannot be compared in render.
    else setLeaving((l) => ({ view: from, node: last.current, n: (l?.n ?? 0) + 1 }));
  } else if (disabled && leaving) {
    setLeaving(null);
  }
  useLayoutEffect(() => {
    last.current = children;
  });

  const box = useRef<HTMLDivElement>(null);
  const oldEl = useRef<HTMLDivElement>(null);
  const newEl = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const press = useRef<{ x: number; y: number } | null>(null);
  // Whether focus was inside the box: the browser may already have moved it off the old view once it went inert.
  const focusInside = useRef(false);
  const settled = useRef(onSettled);
  useLayoutEffect(() => {
    settled.current = onSettled;
  });

  // Turning the held frame off gives the box back to whatever view it is on.
  useLayoutEffect(() => {
    const host = box.current;
    if (!holdSize && host) host.style.minHeight = "";
  }, [holdSize]);

  useLayoutEffect(() => {
    const host = box.current;
    const a = oldEl.current;
    const b = newEl.current;
    if (!leaving || !host || !a || !b) return;
    const leavingView = leaving.view;
    const finish = () => {
      setLeaving((l) => (l && l.n === leaving.n ? null : l));
      settled.current?.(leavingView);
    };

    // Focus that was in the old view moves to the new one before the old copy goes inert.
    if (a.contains(document.activeElement) || (focusInside.current && !b.contains(document.activeElement))) {
      const target = b.querySelector<HTMLElement>("[data-autofocus], [autofocus]") ?? b;
      target.focus({ preventScroll: true });
    }

    // Hold the taller view for the moment so nothing under the card jumps; the canvas and clip never leave this box.
    // With holdSize the hold outlives the wave, so both states sit in the same frame; measuring with the earlier hold
    // off lets a later pair settle shorter.
    host.style.minHeight = "";
    const grow = Math.max(a.offsetHeight, b.offsetHeight);
    if (grow > 0) host.style.minHeight = `${grow}px`;
    const cleanStyles = () => {
      if (!holdSize) host.style.minHeight = "";
      a.style.clipPath = "";
      a.style.opacity = "";
      b.style.opacity = "";
    };

    if (prefersReducedMotion()) {
      const opts = { duration: MOTION.fast, easing: EASE.out, fill: "both" as const };
      const out = a.animate?.([{ opacity: 1 }, { opacity: 0 }], opts);
      // A cancelled fade rejects its finished promise; nothing waits on it.
      out?.finished?.catch(() => {});
      if (!out) {
        cleanStyles();
        finish();
        return;
      }
      out.onfinish = () => {
        cleanStyles();
        finish();
      };
      return () => {
        out.cancel();
        cleanStyles();
      };
    }

    const rect = host.getBoundingClientRect();
    const w = rect.width || host.clientWidth;
    const h = rect.height || host.clientHeight;
    // Hidden (not laid out), nothing to animate: swap at once.
    if (!w || !h) {
      cleanStyles();
      finish();
      return;
    }

    const pitch = Math.min(10, Math.max(4, Math.round(cell)));
    const cols = Math.max(1, Math.ceil(w / pitch));
    const rows = Math.max(1, Math.ceil(h / pitch));
    const o = origin === "press" ? waveOrigin(press.current, w, h) : origin === "center" ? waveOrigin(null, w, h) : waveOrigin(origin, w, h);
    const reach = waveReach(w, h, o.x, o.y);
    const band = seamBand(w, h);
    // The clip only needs a few cells of stipple; the dot field can be wider, and the path never grows past that.
    const clipBand = Math.min(band, pitch * 3);

    // Per cell, fixed for the whole wave: distance from the origin, threshold and edge-ramp step.
    const n = cols * rows;
    const dist = new Float32Array(n);
    const thr = new Float32Array(n);
    const ink = new Uint8Array(n);
    const seed = leaving.n * 7;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        const dx = c * pitch + pitch / 2 - o.x;
        const dy = r * pitch + pitch / 2 - o.y;
        dist[i] = Math.hypot(dx, dy);
        thr[i] = cellThreshold(c, r, seed);
        ink[i] = Math.min(RAMP_STEPS - 1, Math.floor(rampPosition(dx, dy, c, r, seed) * RAMP_STEPS));
      }
    }

    const cv = canvas.current;
    const ctx = cv?.getContext("2d") ?? null;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv && ctx) {
      cv.width = Math.ceil(w * dpr);
      cv.height = Math.ceil(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    const stopsCss = typeof tone === "string" ? WAVE_TONES[tone] : tone;
    const [fg, ...edgeRgb] = resolveColors(host, ["var(--foreground)", ...stopsCss]);
    const neutral: Rgb = fg ?? [128, 128, 128];
    const stops: [Rgb, Rgb, Rgb] = [edgeRgb[0] ?? neutral, edgeRgb[1] ?? neutral, edgeRgb[2] ?? neutral];
    // Accent and success are one accent colour on the front, not a ramp; a custom three and the spectrum try-out keep
    // their ramp, still only on the thin leading edge.
    const edgeInks = tone === "accent" || tone === "success"
      ? Array.from({ length: RAMP_STEPS }, () => stops[1])
      : Array.from({ length: RAMP_STEPS }, (_, i) => mixRamp(stops, i / (RAMP_STEPS - 1)));

    const draw = (elapsed: number) => {
      const f = waveFrame(elapsed, reach, band);
      // The old view holds exactly the cells the dither says: the same grid the dots use, so no circle shows.
      a.style.clipPath = dissolvePath(keptRuns(cols, rows, pitch, dist, thr, f.radius, clipBand));
      if (!ctx || !cv) return f.done;
      ctx.clearRect(0, 0, w, h);
      if (f.alpha <= 0) return f.done;
      const neutralPath = new Path2D();
      const edgePaths = Array.from({ length: RAMP_STEPS }, () => new Path2D());
      const near = f.radius + band;
      const far = f.radius - band;
      let any = false;
      for (let i = 0; i < n; i++) {
        const d = dist[i] ?? 0;
        if (d > near || d < far) continue;
        const v = ringDensity(d, f.radius, band, f.trail);
        if (v <= (thr[i] ?? 1)) continue;
        const c = i % cols;
        const r = (i - c) / cols;
        const s = dotSize(v, pitch);
        const off = Math.round((pitch - s) / 2);
        const x = c * pitch + off;
        const y = r * pitch + off;
        if (edgeInkWeight(d, f.radius, band) > 0.08) edgePaths[ink[i] ?? 0]?.rect(x, y, s, s);
        else neutralPath.rect(x, y, s, s);
        any = true;
      }
      if (!any) return f.done;
      ctx.globalAlpha = 0.36 * f.alpha;
      ctx.fillStyle = `rgb(${neutral[0]} ${neutral[1]} ${neutral[2]})`;
      ctx.fill(neutralPath);
      ctx.globalAlpha = 0.46 * f.alpha;
      for (let k = 0; k < RAMP_STEPS; k++) {
        const p = edgePaths[k];
        if (!p) continue;
        const [r, g, bl] = edgeInks[k] ?? neutral;
        ctx.fillStyle = `rgb(${r} ${g} ${bl})`;
        ctx.fill(p);
      }
      ctx.globalAlpha = 1;
      return f.done;
    };

    let raf = 0;
    let t0 = -1;
    draw(0);
    const tick = (now: number) => {
      if (t0 < 0) t0 = now;
      if (draw(now - t0)) {
        cleanStyles();
        finish();
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      cleanStyles();
    };
    // The wave runs once per change (leaving.n); later prop changes do not restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving?.n]);

  const layers = [
    <div key={`v:${view}`} ref={newEl} tabIndex={-1} data-pixel-wave-view={view} className="relative z-0 h-full outline-none">
      {children}
    </div>,
    leaving && (
      // Same key as the layer that held this view: React moves the very same subtree here, state and all.
      <div key={`v:${leaving.view}`} ref={oldEl} inert aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-10">
        {leaving.node}
      </div>
    ),
    leaving && <canvas key="dots" ref={canvas} aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 h-full w-full rounded-[inherit]" />,
  ].filter(Boolean);

  return (
    <div
      ref={box}
      className={cn("relative isolate", className)}
      onPointerDownCapture={(e) => {
        const r = box.current?.getBoundingClientRect();
        if (r) press.current = { x: e.clientX - r.left, y: e.clientY - r.top };
        onPointerDownCapture?.(e);
      }}
      onFocus={(e) => {
        focusInside.current = true;
        onFocus?.(e);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) focusInside.current = false;
        onBlur?.(e);
      }}
      onKeyDownCapture={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          const r = box.current?.getBoundingClientRect();
          const t = (e.target as HTMLElement).getBoundingClientRect?.();
          if (r && t) press.current = { x: t.left + t.width / 2 - r.left, y: t.top + t.height / 2 - r.top };
        }
        onKeyDownCapture?.(e);
      }}
      {...rest}
    >
      {layers}
    </div>
  );
}
