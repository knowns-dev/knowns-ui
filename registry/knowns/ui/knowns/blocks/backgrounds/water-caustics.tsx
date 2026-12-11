"use client";
/** @registry name="water-caustics" type="block" title="Water Caustics" description="Calm sunlight refracting through crystal-clear shallow water onto four tactile beds (shallow limestone, Mediterranean pool, basalt onsen and cotton paper). Zero-dependency WebGL2 shader with WebGL1 and Canvas 2D fallback, subtle spectral dispersion, interactive concentric water ripples, optional organic print edge, offscreen pause, and a still composed frame under reduced motion." */

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { useLive } from "@/registry/knowns/ui/knowns/illustrations/use-in-view";
import { BackgroundFrame } from "./background-frame";
import { fitCanvas, watchTheme } from "./bg-canvas";
import type { BgFocus, BgMask } from "./bg-utils";
import { createWaterWebGLRenderer, type WaterWebGLRenderer } from "./water-caustics-shader";
import {
  clampClarity,
  clampDispersion,
  clampIntensity,
  clampScale,
  clampSpeed,
  evalRippleDisplacement,
  fallbackBufferSize,
  packRippleUniforms,
  pruneRipples,
  pushRipple,
  resolveWaterPalette,
  sampleCausticRidge,
  type WaterCausticsEdge,
  type WaterCausticsPalette,
  type WaterCausticsVariant,
  type WaterPointerState,
  type WaterRipple,
} from "./water-caustics-utils";

export type { WaterCausticsEdge, WaterCausticsVariant } from "./water-caustics-utils";

export interface WaterCausticsProps {
  /** Curated optical surface and bed finish. Default "shallow". */
  variant?: WaterCausticsVariant;
  /** Spatial scale of the caustic filament network (0.5 to 2.0). Default 1. */
  scale?: number;
  /** Filament sharpness and focus crispness (0 to 1). Default 0.62. */
  clarity?: number;
  /** Subtle spectral prism dispersion along bright caustic crests (0 to 1). Default 0.45. */
  dispersion?: number;
  /** Edge framing mode: "none" fills edge-to-edge; "organic" feathers a handmade print border over transparent background. Default "none". */
  edge?: WaterCausticsEdge;
  /** Interactive expanding concentric ripples on click/tap and gentle pointer wake on hover. Off under reduced motion. Default true. */
  interactive?: boolean;
  /** Motion drift speed multiplier (0 to 4). 0 holds a single composed frame. Default 1. */
  speed?: number;
  /** Overall caustic light strength (0 to 1.5). Default 1. */
  intensity?: number;
  /** Optional edge fade mask. Default "none" (full-bleed surface). */
  mask?: BgMask;
  /** Optional quiet focus zone behind copy. Default "none". */
  focus?: BgFocus;
  /** Freezes on a single composed frame with zero requestAnimationFrame loop. Default false. */
  paused?: boolean;
  /** Deterministic seed for caustic phase and bed texture. Default 19. */
  seed?: number;
  /** Optional overlay content rendered above the caustic canvas. */
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/** Detects whether the element sits inside a dark theme scope or dark document root. */
function isDarkScope(el: HTMLElement): boolean {
  if (el.closest(".dark")) return true;
  if (el.closest(".light")) return false;
  return document.documentElement.classList.contains("dark");
}

/** Creates an offscreen canvas safely across browsers and test DOMs. */
function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

/**
 * Software Canvas 2D fallback renderer used automatically when WebGL2 and WebGL1 are unavailable
 * (such as happy-dom tests or restricted software contexts).
 */
function renderCaustics2D(
  ctx: CanvasRenderingContext2D,
  bufCanvas: HTMLCanvasElement,
  w: number,
  h: number,
  time: number,
  scale: number,
  clarity: number,
  dispersion: number,
  intensity: number,
  seed: number,
  edge: WaterCausticsEdge,
  dark: boolean,
  palette: WaterCausticsPalette,
  ripples: readonly WaterRipple[],
): void {
  const bctx = bufCanvas.getContext("2d");
  if (!bctx) return;
  const bw = bufCanvas.width;
  const bh = bufCanvas.height;
  const img = bctx.createImageData(bw, bh);
  const data = img.data;
  const aspect = bw / Math.max(1, bh);
  const dispOff = dispersion * palette.dispersionGain * 0.055;

  for (let py = 0; py < bh; py++) {
    const uy = (py + 0.5) / bh;
    for (let px = 0; px < bw; px++) {
      const ux = (px + 0.5) / bw;
      let rdx = 0;
      let rdy = 0;
      let crest = 0;
      for (let ri = 0; ri < ripples.length; ri++) {
        const d = evalRippleDisplacement(ux, uy, ripples[ri]!, time, aspect);
        rdx += d[0];
        rdy += d[1];
        crest += d[2];
      }

      const wx = ((ux - 0.5) * aspect * scale + 0.5 * aspect) * 3.6 + rdx * 3.2 + time * 0.08;
      const wy = ((uy - 0.5) * scale + 0.5) * 3.6 + rdy * 3.2 + time * 0.05;

      const cA = sampleCausticRidge(wx, wy, time * 0.85, clarity, seed);
      const bx = wx * 1.12 - wy * 0.82 - time * 0.06;
      const by = wx * 0.82 + wy * 1.12 + time * 0.07;
      const cB = sampleCausticRidge(bx, by, time * 1.05 + 2.7, clarity, seed + 17);
      const filG = Math.min(1.2, (cA * 0.78 + cB * 0.45 + cA * cB * 0.55 + Math.max(0, crest) * 0.35) * intensity);

      let warmF = 0;
      let coolF = 0;
      if (dispOff > 0.002 && filG > 0.25) {
        const cR = sampleCausticRidge(wx + dispOff, wy + dispOff * 0.8, time * 0.85, clarity, seed);
        const cBl = sampleCausticRidge(wx - dispOff, wy - dispOff * 0.8, time * 0.85, clarity, seed);
        warmF = Math.max(0, cR - cA) * 0.7;
        coolF = Math.max(0, cBl - cA) * 0.7;
      }

      const grad = Math.max(0, Math.min(1, 0.52 - (ux - 0.5) * 0.48 - (uy - 0.5) * 0.4));
      const trough = Math.max(0, 1 - filG * 1.4);
      const coreMix = Math.max(0, Math.min(1, (filG - 0.05) / 0.88)) * (dark ? 0.86 : 0.76);
      const haloMix = Math.max(0, Math.min(1, filG * 0.5)) * 0.45;

      let r = palette.bedDeep[0] + (palette.bedMid[0] - palette.bedDeep[0]) * grad;
      let g = palette.bedDeep[1] + (palette.bedMid[1] - palette.bedDeep[1]) * grad;
      let b = palette.bedDeep[2] + (palette.bedMid[2] - palette.bedDeep[2]) * grad;

      const depthMul = 1 - trough * palette.depthTint * 0.22;
      r *= depthMul;
      g *= depthMul;
      b *= depthMul;

      r = r + (palette.causticHalo[0] - r) * haloMix;
      g = g + (palette.causticHalo[1] - g) * haloMix;
      b = b + (palette.causticHalo[2] - b) * haloMix;

      r = r + (palette.causticCore[0] - r) * coreMix;
      g = g + (palette.causticCore[1] - g) * coreMix;
      b = b + (palette.causticCore[2] - b) * coreMix;

      if (warmF > 0.01) {
        r = r + (palette.fringeWarm[0] - r) * warmF * 0.5;
        g = g + (palette.fringeWarm[1] - g) * warmF * 0.5;
        b = b + (palette.fringeWarm[2] - b) * warmF * 0.5;
      }
      if (coolF > 0.01) {
        r = r + (palette.fringeCool[0] - r) * coolF * 0.5;
        g = g + (palette.fringeCool[1] - g) * coolF * 0.5;
        b = b + (palette.fringeCool[2] - b) * coolF * 0.5;
      }

      let alpha = 255;
      if (edge === "organic") {
        const dx = Math.abs(ux - 0.5) - 0.445;
        const dy = Math.abs(uy - 0.5) - 0.435;
        const wobble = Math.sin(ux * 42 + uy * 27 + seed) * 0.008 + Math.cos(ux * 19 - uy * 35) * 0.006;
        const d = Math.max(dx, dy) - wobble;
        if (d > 0.012) alpha = 0;
        else if (d > -0.012) alpha = Math.round(((0.012 - d) / 0.024) * 255);
      }

      const idx = (py * bw + px) * 4;
      data[idx] = Math.max(0, Math.min(255, Math.round(r)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      data[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      data[idx + 3] = alpha;
    }
  }

  bctx.putImageData(img, 0, 0);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(bufCanvas, 0, 0, w, h);
}

/**
 * WaterCaustics: calm sunlight refracting through shallow crystal-clear water onto four tactile beds
 * (shallow limestone, Mediterranean pool, basalt onsen and cotton paper). Driven by a zero-dependency
 * WebGL2 fragment shader with WebGL1 and Canvas 2D fallback, subtle spectral chromatic dispersion on
 * bright ridges, interactive concentric ripples, optional organic print edge, offscreen pause, and a
 * single crisp static frame under reduced motion.
 */
export function WaterCaustics({
  variant = "shallow",
  scale = 1,
  clarity = 0.62,
  dispersion = 0.45,
  edge = "none",
  interactive = true,
  speed = 1,
  intensity = 1,
  mask = "none",
  focus = "none",
  paused = false,
  seed = 19,
  children,
  className,
  style,
}: WaterCausticsProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { live, reduced } = useLive(rootRef, paused);

  const scVal = clampScale(scale);
  const clVal = clampClarity(clarity);
  const dpVal = clampDispersion(dispersion);
  const spVal = clampSpeed(speed);
  const inVal = clampIntensity(intensity);

  // Start at a balanced composed timestamp so frame 0 / paused / reduced-motion reads immediately rich
  const clockRef = useRef(4.2);
  const pointerRef = useRef<WaterPointerState>({ x: 0.5, y: 0.5, energy: 0, vx: 0, vy: 0 });
  const targetPointerRef = useRef<{ x: number; y: number; active: boolean }>({ x: 0.5, y: 0.5, active: false });
  const ripplesRef = useRef<WaterRipple[]>([]);
  const lastGlideRippleRef = useRef<{ x: number; y: number; t: number }>({ x: 0.5, y: 0.5, t: -10 });
  const glRendererRef = useRef<WaterWebGLRenderer | null>(null);
  const glAttemptedRef = useRef(false);

  // Clean up WebGL resources only on unmount so prop tweaks never flash or recompile shaders
  useEffect(() => {
    return () => {
      glRendererRef.current?.destroy();
      glRendererRef.current = null;
      glAttemptedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const el = rootRef.current;
    const cv = canvasRef.current;
    if (!el || !cv) return;

    if (!glAttemptedRef.current) {
      glAttemptedRef.current = true;
      glRendererRef.current = createWaterWebGLRenderer(cv);
    }

    const glRenderer = glRendererRef.current;
    const ctx2d = glRenderer ? null : cv.getContext("2d");
    if (!glRenderer && !ctx2d) return;

    let W = 1;
    let H = 1;
    let dpr = 1;
    let dark = isDarkScope(el);
    let palette = resolveWaterPalette(variant, dark);
    let buf2d = makeCanvas(160, 100);

    const recolor = () => {
      dark = isDarkScope(el);
      palette = resolveWaterPalette(variant, dark);
    };

    const resize = () => {
      const fit = fitCanvas(cv, el, 2);
      W = fit.W;
      H = fit.H;
      dpr = fit.dpr;
      if (!glRenderer) {
        const sz = fallbackBufferSize(fit.w, fit.h, 180);
        buf2d = makeCanvas(sz.bw, sz.bh);
      }
    };

    const draw = (t: number) => {
      if (!W || !H) return;
      const allowInteract = interactive && !reduced && !paused;
      const activeRipples = allowInteract ? pruneRipples(ripplesRef.current, t) : [];

      if (glRenderer) {
        const p = pointerRef.current;
        glRenderer.render({
          width: W,
          height: H,
          dpr,
          time: t,
          scale: scVal,
          clarity: clVal,
          dispersion: dpVal,
          intensity: inVal,
          seed,
          variant,
          edge,
          dark,
          pointerX: p.x,
          pointerY: p.y,
          pointerEnergy: allowInteract ? p.energy : 0,
          pointerVx: allowInteract ? p.vx : 0,
          pointerVy: allowInteract ? p.vy : 0,
          ripples: packRippleUniforms(activeRipples, t),
          palette,
        });
      } else if (ctx2d) {
        renderCaustics2D(
          ctx2d,
          buf2d,
          W,
          H,
          t,
          scVal,
          clVal,
          dpVal,
          inVal,
          seed,
          edge,
          dark,
          palette,
          activeRipples,
        );
      }
    };

    recolor();
    resize();
    // Always draw one composed static frame immediately (also covers paused, speed=0 & reduced motion)
    draw(clockRef.current);

    const ro = new ResizeObserver(() => {
      resize();
      draw(clockRef.current);
    });
    ro.observe(el);

    const unTheme = watchTheme(() => {
      recolor();
      draw(clockRef.current);
    });

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    const onContextRestored = () => {
      glRendererRef.current?.destroy();
      glRendererRef.current = createWaterWebGLRenderer(cv);
      draw(clockRef.current);
    };
    cv.addEventListener("webglcontextlost", onContextLost);
    cv.addEventListener("webglcontextrestored", onContextRestored);

    const onPointerMove = (e: PointerEvent) => {
      if (!interactive || !live || reduced || paused) return;
      if (e.pointerType === "touch") return;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      const nx = (e.clientX - r.left) / r.width;
      const ny = (e.clientY - r.top) / r.height;
      const inside = nx >= 0 && nx <= 1 && ny >= 0 && ny <= 1;
      targetPointerRef.current = { x: nx, y: ny, active: inside };

      // Spawn delicate wake ripples during calm pointer glides across the water surface
      if (inside) {
        const last = lastGlideRippleRef.current;
        const dist = Math.hypot(nx - last.x, ny - last.y);
        if (dist > 0.14 && clockRef.current - last.t > 0.36) {
          lastGlideRippleRef.current = { x: nx, y: ny, t: clockRef.current };
          ripplesRef.current = pushRipple(ripplesRef.current, nx, ny, clockRef.current, 0.38);
        }
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!interactive || !live || reduced || paused) return;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      const nx = (e.clientX - r.left) / r.width;
      const ny = (e.clientY - r.top) / r.height;
      if (nx < 0 || nx > 1 || ny < 0 || ny > 1) return;
      ripplesRef.current = pushRipple(ripplesRef.current, nx, ny, clockRef.current, 1.0);
    };

    const onPointerLeave = () => {
      targetPointerRef.current.active = false;
    };

    document.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("pointerdown", onPointerDown, { passive: true });
    el.addEventListener("pointerleave", onPointerLeave, { passive: true });

    const shouldAnimate = live && !reduced && !paused && spVal > 0;
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      clockRef.current += dt * spVal;

      // Smoothly damp pointer wake
      const p = pointerRef.current;
      const target = targetPointerRef.current;
      const ease = 1 - Math.exp(-dt * 7.2);
      const prevX = p.x;
      const prevY = p.y;
      p.x += (target.x - p.x) * ease;
      p.y += (target.y - p.y) * ease;
      p.vx = (p.x - prevX) / dt;
      p.vy = (p.y - prevY) / dt;
      const targetEnergy = target.active && interactive ? 1 : 0;
      p.energy += (targetEnergy - p.energy) * (1 - Math.exp(-dt * (targetEnergy ? 5.5 : 2.8)));

      // Prune fully decayed ripples
      if (ripplesRef.current.length > 0) {
        ripplesRef.current = pruneRipples(ripplesRef.current, clockRef.current);
      }

      draw(clockRef.current);
      raf = requestAnimationFrame(tick);
    };

    if (shouldAnimate) {
      raf = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(raf);
      cv.removeEventListener("webglcontextlost", onContextLost);
      cv.removeEventListener("webglcontextrestored", onContextRestored);
      document.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerdown", onPointerDown);
      el.removeEventListener("pointerleave", onPointerLeave);
      ro.disconnect();
      unTheme();
    };
  }, [variant, scVal, clVal, dpVal, edge, interactive, spVal, inVal, paused, seed, live, reduced]);

  return (
    <BackgroundFrame
      ref={rootRef}
      name="water-caustics"
      live={live && !paused && spVal > 0}
      mask={mask}
      focus={focus}
      className={className}
      style={style}
      layer={<canvas ref={canvasRef} className="absolute inset-0" />}
    >
      {children}
    </BackgroundFrame>
  );
}
