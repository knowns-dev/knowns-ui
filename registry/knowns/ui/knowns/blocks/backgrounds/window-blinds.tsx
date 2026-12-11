"use client";
/** @registry name="window-blinds" type="block" title="Window Blinds" description="Late-afternoon sunlight streaming through angled wooden Venetian blinds onto a textured limewash wall, with warm directional beams, cool indirect bounce shadows, sunlit drifting dust motes, pointer slat tilt, and click breeze ripples. Zero-dependency WebGL2 shader with WebGL1 and Canvas 2D fallbacks, optional organic gallery edge, offscreen pause, and a still composed frame under reduced motion." */

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { useLive } from "@/registry/knowns/ui/knowns/illustrations/use-in-view";
import { BackgroundFrame } from "./background-frame";
import { fitCanvas, watchTheme } from "./bg-canvas";
import { intensityScale, mulberry32, speedScale, type BgFocus, type BgMask } from "./bg-utils";
import { createBlindsWebGLRenderer, type BlindsWebGLRenderer } from "./window-blinds-shader";
import {
  clamp,
  clampAngle,
  clampOpenness,
  clampSlats,
  clampSoftness,
  clampWind,
  createDustMotes,
  evalMotePosition,
  evaluateBlindsLight,
  mixRgb,
  resolveBlindsPalette,
  rgbCss,
  RIPPLE_LIFETIME,
  stepBlindPointer,
  type BlindPointerState,
  type BlindRipple,
  type WindowBlindsEdge,
  type WindowBlindsPalette,
  type WindowBlindsVariant,
} from "./window-blinds-utils";

export type { WindowBlindsEdge, WindowBlindsVariant } from "./window-blinds-utils";

export interface WindowBlindsProps {
  /** Curated light-and-dark architectural mood palette. Default "golden". */
  variant?: WindowBlindsVariant;
  /** Slat openness from 0.15 (narrow slits) to 0.9 (wide sunlit bands). Default 0.58. */
  openness?: number;
  /** Sunlight beam angle in degrees (-45 to 45). Default 24. */
  angle?: number;
  /** Number of Venetian blind slats across the wall (5 to 16). Default 9. */
  slats?: number;
  /** Optical penumbra feathering from 0 (crisp noon) to 1 (soft afternoon). Default 0.55. */
  softness?: number;
  /** Organic breeze micro-sway amplitude (0 to 1). Default 0.45. */
  wind?: number;
  /** Slowly drifting micro dust motes brightening inside sunlit beams. Default true. */
  dust?: boolean;
  /** Edge framing: "none" fills edge-to-edge; "organic" feathers a handmade gallery paper border. Default "none". */
  edge?: WindowBlindsEdge;
  /** Pointer smoothly tilts slat openness and angle; click sends a damped breeze ripple down the slats. Default true. */
  interactive?: boolean;
  /** Motion speed multiplier (0 to 4). 0 holds a single composed frame. Default 1. */
  speed?: number;
  /** Overall light-shadow contrast intensity (0 to 1.5). Default 1. */
  intensity?: number;
  /** Optional edge fade mask. Default "none". */
  mask?: BgMask;
  /** Optional quiet focus zone behind copy. Default "none". */
  focus?: BgFocus;
  /** Freezes on one composed frame with zero animation loop. Default false. */
  paused?: boolean;
  /** Deterministic seed for wall grain, dust motes and slat variation. Default 19. */
  seed?: number;
  /** Optional foreground content rendered above the sunlit wall. */
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

function isDarkScope(el: HTMLElement): boolean {
  if (el.closest(".dark")) return true;
  if (el.closest(".light")) return false;
  return document.documentElement.classList.contains("dark");
}

/** Bakes a static procedural limewash plaster grain overlay for the Canvas 2D fallback (zero flicker). */
function bakeGrain2D(w: number, h: number, seed: number): HTMLCanvasElement {
  const gw = Math.max(64, Math.min(360, Math.round(w * 0.45)));
  const gh = Math.max(64, Math.min(280, Math.round(h * 0.45)));
  const cv = makeCanvas(gw, gh);
  const ctx = cv.getContext("2d");
  if (!ctx) return cv;
  const rng = mulberry32(seed * 31 + 409);

  // Broad limewash clouds
  const clouds = 28;
  for (let i = 0; i < clouds; i++) {
    const x = rng() * gw;
    const y = rng() * gh;
    const r = (0.14 + rng() * 0.28) * Math.max(gw, gh);
    const light = rng() > 0.5;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, light ? "rgb(255 255 255 / 0.045)" : "rgb(0 0 0 / 0.04)");
    g.addColorStop(1, "rgb(0 0 0 / 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, gw, gh);
  }

  // Fine matte mineral speckles
  const flecks = Math.min(2400, Math.max(500, Math.round((gw * gh) / 36)));
  for (let i = 0; i < flecks; i++) {
    const x = rng() * gw;
    const y = rng() * gh;
    const s = 0.7 + rng() * 1.1;
    ctx.fillStyle = rng() > 0.5 ? "rgb(255 255 255 / 0.045)" : "rgb(0 0 0 / 0.04)";
    ctx.fillRect(x, y, s, s);
  }
  return cv;
}

/** Bakes a deckle cotton-paper gallery mask for the Canvas 2D fallback when edge="organic". */
function bakeOrganicMask2D(w: number, h: number, seed: number): HTMLCanvasElement {
  const cv = makeCanvas(w, h);
  const ctx = cv.getContext("2d");
  if (!ctx) return cv;
  const rng = mulberry32(seed * 67 + 911);
  const padX = Math.round(w * 0.052);
  const padY = Math.round(h * 0.064);
  const x0 = padX;
  const y0 = padY;
  const x1 = Math.max(x0 + 1, w - padX);
  const y1 = Math.max(y0 + 1, h - padY);
  const jitter = Math.max(2, Math.min(w, h) * 0.008);

  ctx.fillStyle = "#000";
  ctx.beginPath();
  const stepsH = 44;
  const stepsV = 32;
  for (let i = 0; i <= stepsH; i++) {
    const x = x0 + ((x1 - x0) * i) / stepsH;
    const y = y0 + (rng() - 0.5) * jitter;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = 1; i <= stepsV; i++) {
    const x = x1 + (rng() - 0.5) * jitter;
    const y = y0 + ((y1 - y0) * i) / stepsV;
    ctx.lineTo(x, y);
  }
  for (let i = 1; i <= stepsH; i++) {
    const x = x1 - ((x1 - x0) * i) / stepsH;
    const y = y1 + (rng() - 0.5) * jitter;
    ctx.lineTo(x, y);
  }
  for (let i = 1; i < stepsV; i++) {
    const x = x0 + (rng() - 0.5) * jitter;
    const y = y1 - ((y1 - y0) * i) / stepsV;
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  return cv;
}

/**
 * WindowBlinds: late-afternoon sunlight streaming through angled wooden Venetian blinds onto
 * a textured limewash plaster wall, with warm directional beams, luminous cool indirect bounce
 * shadows, sunlit micro dust motes, interactive pointer tilt, and click breeze ripples.
 */
export function WindowBlinds({
  variant = "golden",
  openness = 0.58,
  angle = 24,
  slats = 9,
  softness = 0.55,
  wind = 0.45,
  dust = true,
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
}: WindowBlindsProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { live, reduced } = useLive(rootRef, paused);

  const openVal = clampOpenness(openness);
  const angleVal = clampAngle(angle);
  const slatsVal = clampSlats(slats);
  const softVal = clampSoftness(softness);
  const windVal = clampWind(wind);
  const spVal = speedScale(speed);
  const intVal = intensityScale(intensity);

  const clockRef = useRef(0);
  const pointerRef = useRef<BlindPointerState>({
    x: 0.5,
    y: 0.5,
    energy: 0,
    openOffset: 0,
    openVel: 0,
    angleOffset: 0,
    angleVel: 0,
  });
  const targetPtrRef = useRef<{ x: number; y: number; active: boolean }>({ x: 0.5, y: 0.5, active: false });
  const ripplesRef = useRef<BlindRipple[]>([]);
  const glRendererRef = useRef<BlindsWebGLRenderer | null>(null);
  const glAttemptedRef = useRef(false);

  // Release WebGL resources only on unmount so prop tweaks never flash or recompile shaders.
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
      glRendererRef.current = createBlindsWebGLRenderer(cv);
    }

    const glRenderer = glRendererRef.current;
    const ctx2d = glRenderer ? null : cv.getContext("2d");
    if (!glRenderer && !ctx2d) return;

    const motes2d = glRenderer ? null : createDustMotes(44, seed);

    let W = 1;
    let H = 1;
    let dpr = 1;
    let dark = isDarkScope(el);
    let palette: WindowBlindsPalette = resolveBlindsPalette(variant, dark);

    // Canvas 2D fallback offscreen buffers
    let fieldW = 120;
    let fieldH = 80;
    let fieldCanvas = makeCanvas(fieldW, fieldH);
    let fieldCtx = fieldCanvas.getContext("2d");
    let fieldImage: ImageData | null = null;
    let grainCanvas: HTMLCanvasElement | null = null;
    let organicMaskCanvas: HTMLCanvasElement | null = null;

    const recolor = () => {
      dark = isDarkScope(el);
      palette = resolveBlindsPalette(variant, dark);
    };

    const resize = () => {
      const fit = fitCanvas(cv, el, 2);
      W = fit.W;
      H = fit.H;
      dpr = fit.dpr;
      if (!glRenderer) {
        const aspect = fit.w / Math.max(1, fit.h);
        fieldW = Math.max(64, Math.min(180, Math.round(144 * Math.min(1.4, aspect))));
        fieldH = Math.max(48, Math.min(140, Math.round(fieldW / Math.max(0.4, aspect))));
        fieldCanvas = makeCanvas(fieldW, fieldH);
        fieldCtx = fieldCanvas.getContext("2d");
        fieldImage = fieldCtx ? fieldCtx.createImageData(fieldW, fieldH) : null;
        grainCanvas = bakeGrain2D(fit.w, fit.h, seed);
        organicMaskCanvas = edge === "organic" ? bakeOrganicMask2D(W, H, seed) : null;
      }
    };

    const effectiveProps = () => {
      const p = pointerRef.current;
      const allowInteract = interactive && !reduced && !paused;
      const effOpen = clampOpenness(openVal + (allowInteract ? p.openOffset : 0));
      const effAngle = clampAngle(angleVal + (allowInteract ? p.angleOffset : 0));
      return { effOpen, effAngle };
    };

    const draw2D = (t: number) => {
      if (!ctx2d || !fieldCtx || !fieldImage || !W || !H) return;
      const { effOpen, effAngle } = effectiveProps();
      const data = fieldImage.data;
      const activeRipples = ripplesRef.current;

      for (let py = 0; py < fieldH; py++) {
        const uy = (py + 0.5) / fieldH;
        for (let px = 0; px < fieldW; px++) {
          const ux = (px + 0.5) / fieldW;
          const sample = evaluateBlindsLight(ux, uy, {
            openness: effOpen,
            angle: effAngle,
            slats: slatsVal,
            softness: softVal,
            wind: windVal,
            time: t,
            seed,
            ripples: activeRipples,
          });
          let L = clamp(0.46 + (sample.light - 0.46) * Math.min(intVal, 1), 0, 1);
          if (intVal > 1) {
            const smoothL = L * L * (3 - 2 * L);
            L = clamp(L + (smoothL - L) * (intVal - 1) * 0.55, 0, 1);
          }
          const shadow = 1 - L;
          const lit = mixRgb(palette.litBase, palette.litCore, (1 - sample.travel) * 0.6 + L * 0.3);
          const shade = mixRgb(palette.shadeBase, palette.shadeDeep, shadow * (0.6 + 0.35 * sample.travel));
          const baseCol = mixRgb(shade, lit, L);
          const penBand = Math.pow(Math.max(0, Math.sin(L * Math.PI)), 1.35) * 0.32;
          const col = mixRgb(baseCol, palette.penumbra, penBand);

          const idx = (py * fieldW + px) * 4;
          data[idx] = col[0];
          data[idx + 1] = col[1];
          data[idx + 2] = col[2];
          data[idx + 3] = 255;
        }
      }
      fieldCtx.putImageData(fieldImage, 0, 0);

      ctx2d.setTransform(1, 0, 0, 1, 0, 0);
      ctx2d.globalCompositeOperation = "source-over";
      ctx2d.globalAlpha = 1;
      ctx2d.clearRect(0, 0, W, H);
      ctx2d.imageSmoothingEnabled = true;
      ctx2d.drawImage(fieldCanvas, 0, 0, W, H);

      if (grainCanvas) {
        ctx2d.drawImage(grainCanvas, 0, 0, W, H);
      }

      // Soft warm/cool window entry bloom
      if (palette.bloomAlpha > 0.005) {
        const bx = effAngle >= 0 ? W * 0.08 : W * 0.92;
        const by = H * 0.25;
        const rad = Math.max(W, H) * 0.72;
        const bg = ctx2d.createRadialGradient(bx, by, 0, bx, by, rad);
        bg.addColorStop(0, rgbCss(palette.bloom, palette.bloomAlpha * 0.42 * Math.min(intVal, 1.2)));
        bg.addColorStop(1, rgbCss(palette.bloom, 0));
        ctx2d.fillStyle = bg;
        ctx2d.fillRect(0, 0, W, H);
      }

      // Sunlit dust motes (brighten ONLY inside sunlit bands)
      if (dust && motes2d) {
        for (let i = 0; i < motes2d.length; i++) {
          const m = motes2d[i]!;
          const [mx, my] = evalMotePosition(m, t, windVal);
          const s = evaluateBlindsLight(mx, my, {
            openness: effOpen,
            angle: effAngle,
            slats: slatsVal,
            softness: softVal,
            wind: windVal,
            time: t,
            seed,
            ripples: activeRipples,
          });
          const gate = clamp((s.light - 0.28) / 0.56, 0, 1);
          const alpha = Math.pow(gate, 1.55) * m.bright * (dark ? 0.85 : 0.7) * Math.min(intVal, 1.2);
          if (alpha <= 0.015) continue;
          const x = mx * W;
          const y = my * H;
          const r = m.radius * dpr * (0.9 + 0.35 * gate);
          const g = ctx2d.createRadialGradient(x, y, 0, x, y, r * 2.1);
          g.addColorStop(0, rgbCss(palette.moteColor, alpha));
          g.addColorStop(0.5, rgbCss(palette.moteColor, alpha * 0.35));
          g.addColorStop(1, rgbCss(palette.moteColor, 0));
          ctx2d.fillStyle = g;
          ctx2d.beginPath();
          ctx2d.arc(x, y, r * 2.1, 0, Math.PI * 2);
          ctx2d.fill();
        }
      }

      if (edge === "organic" && organicMaskCanvas) {
        ctx2d.globalCompositeOperation = "destination-in";
        ctx2d.globalAlpha = 1;
        ctx2d.drawImage(organicMaskCanvas, 0, 0, W, H);
        ctx2d.globalCompositeOperation = "source-over";
      }
    };

    const draw = (t: number) => {
      if (!W || !H) return;
      if (glRenderer) {
        const { effOpen, effAngle } = effectiveProps();
        const active = ripplesRef.current;
        const ripTuple = (idx: number): [number, number, number, number] => {
          const r = active[idx];
          if (!r) return [0, 0, 99, 0];
          const age = t - r.startTime;
          if (age < 0 || age > RIPPLE_LIFETIME) return [0, 0, 99, 0];
          return [r.x, r.y, age, r.strength];
        };

        glRenderer.render({
          width: W,
          height: H,
          dpr,
          time: t,
          openness: effOpen,
          angle: effAngle,
          slats: slatsVal,
          softness: softVal,
          wind: windVal,
          intensity: intVal,
          dust,
          edge,
          dark,
          seed,
          ripples: [ripTuple(0), ripTuple(1), ripTuple(2)],
          palette,
        });
      } else {
        draw2D(t);
      }
    };

    recolor();
    resize();
    // Draw one crisp composed frame immediately (also covers paused, speed=0, and reduced motion).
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
      glRendererRef.current = createBlindsWebGLRenderer(cv);
      draw(clockRef.current);
    };
    cv.addEventListener("webglcontextlost", onContextLost);
    cv.addEventListener("webglcontextrestored", onContextRestored);

    const canRun = live && !reduced && !paused && spVal > 0;
    const continuousMotion = windVal > 0 || dust;
    let raf = 0;
    let last = performance.now();

    const needsWakeLoop = () => {
      if (continuousMotion) return true;
      const p = pointerRef.current;
      if (targetPtrRef.current.active) return true;
      if (ripplesRef.current.length > 0) return true;
      return (
        p.energy > 0.004 ||
        Math.abs(p.openOffset) > 0.001 ||
        Math.abs(p.openVel) > 0.001 ||
        Math.abs(p.angleOffset) > 0.01 ||
        Math.abs(p.angleVel) > 0.01
      );
    };

    const tick = (now: number) => {
      raf = 0;
      const rawDt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      clockRef.current += rawDt * spVal;

      const target = targetPtrRef.current;
      stepBlindPointer(pointerRef.current, target.x, target.y, target.active && interactive, rawDt);

      if (ripplesRef.current.length > 0) {
        ripplesRef.current = ripplesRef.current.filter((r) => clockRef.current - r.startTime < RIPPLE_LIFETIME);
      }

      draw(clockRef.current);
      if (canRun && needsWakeLoop()) {
        raf = requestAnimationFrame(tick);
      }
    };

    const ensureLoop = () => {
      if (!canRun || raf) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!interactive || !canRun) return;
      if (e.pointerType === "touch") return;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      const nx = (e.clientX - r.left) / r.width;
      const ny = (e.clientY - r.top) / r.height;
      const inside = nx >= -0.04 && nx <= 1.04 && ny >= -0.04 && ny <= 1.04;
      targetPtrRef.current = { x: clamp(nx, 0, 1), y: clamp(ny, 0, 1), active: inside };
      if (inside) ensureLoop();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!interactive || !canRun) return;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      const nx = (e.clientX - r.left) / r.width;
      const ny = (e.clientY - r.top) / r.height;
      if (nx < 0 || nx > 1 || ny < 0 || ny > 1) return;
      const list = ripplesRef.current.filter((item) => clockRef.current - item.startTime < RIPPLE_LIFETIME);
      list.push({ x: nx, y: ny, startTime: clockRef.current, strength: 1 });
      if (list.length > 3) list.shift();
      ripplesRef.current = list;
      ensureLoop();
    };

    const onPointerLeave = () => {
      targetPtrRef.current.active = false;
    };

    document.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("pointerdown", onPointerDown, { passive: true });
    el.addEventListener("pointerleave", onPointerLeave, { passive: true });

    if (canRun && continuousMotion) {
      raf = requestAnimationFrame(tick);
    }

    return () => {
      if (raf) cancelAnimationFrame(raf);
      cv.removeEventListener("webglcontextlost", onContextLost);
      cv.removeEventListener("webglcontextrestored", onContextRestored);
      document.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerdown", onPointerDown);
      el.removeEventListener("pointerleave", onPointerLeave);
      ro.disconnect();
      unTheme();
    };
  }, [
    variant,
    openVal,
    angleVal,
    slatsVal,
    softVal,
    windVal,
    dust,
    edge,
    interactive,
    spVal,
    intVal,
    paused,
    seed,
    live,
    reduced,
  ]);

  const isLive = live && !paused && spVal > 0 && (windVal > 0 || dust);

  return (
    <BackgroundFrame
      ref={rootRef}
      name="window-blinds"
      live={isLive}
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
