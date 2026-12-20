"use client";
/** @registry name="dither-gradient" type="block" title="Dither Gradient" description="Ordered Bayer and halftone dithered multi-stop fluid gradient rendered on crisp integer pixel cells via WebGL2 with WebGL1 and Canvas 2D fallback, smooth pointer swirl interaction, offscreen pausing, and static reduced-motion framing." */

import { useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import {
  createDitherGradientWebGLRenderer,
  type DitherGradientWebGLRenderer,
} from "./dither-gradient-shader";
import {
  clampAngle,
  clampFollow,
  clampPixelSize,
  clampRadius,
  clampScale,
  clampSeed,
  clampSpeed,
  clampSweep,
  clampWarp,
  DEFAULT_DITHER_GRADIENT_COLORS,
  patternIndex,
  renderDitherGradient2D,
  resolveColorStops,
  type DitherGradientPattern,
  type NormalizedDitherGradientConfig,
} from "./dither-gradient-utils";

export type { DitherGradientPattern } from "./dither-gradient-utils";
export { DEFAULT_DITHER_GRADIENT_COLORS } from "./dither-gradient-utils";

export interface DitherGradientProps {
  /** Multi-stop color ramp (2 to 8 hex or rgb strings). Default 5-stop vivid coastal lime ramp. */
  colors?: string[];
  /** Dither pixel cell size in CSS px (1 to 12). Default 3. */
  pixelSize?: number;
  /** Spatial frequency scale of the fluid noise field (0.25 to 3). Default 1. */
  scale?: number;
  /** Organic two-stage domain warp intensity (0 to 2.5). Default 1. */
  warp?: number;
  /** Directional gradient sweep angle in degrees (0 to 360). Default 90. */
  angle?: number;
  /** Directional gradient blend strength (0 to 1.5). Default 0.6. */
  sweep?: number;
  /** Fluid drift playback speed multiplier (0 to 3). Default 1. */
  speed?: number;
  /** Deterministic integer seed (0 to 99). Default 0. */
  seed?: number;
  /** Ordered dither matrix pattern. Default "bayer8". */
  pattern?: DitherGradientPattern;
  /** Continuously animate the fluid field. Default true. */
  animate?: boolean;
  /** Smooth pointer swirl and push field. Default true. */
  interactive?: boolean;
  /** Pointer influence radius in CSS px (60 to 400). Default 180. */
  radius?: number;
  /** Pointer displacement strength (0 to 1.5). Default 0.6. */
  follow?: number;
  /** Optional foreground content rendered above the canvas layer. */
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/**
 * DitherGradient: multi-stop ordered Bayer or halftone dithered fluid gradient on crisp DPR-aligned
 * pixel cells. Renders through WebGL2 with automatic WebGL1 and Canvas 2D fallback, pauses completely
 * when offscreen, hidden, static, or under prefers-reduced-motion.
 */
export function DitherGradient({
  colors,
  pixelSize = 3,
  scale = 1,
  warp = 1,
  angle = 90,
  sweep = 0.6,
  speed = 1,
  seed = 0,
  pattern = "bayer8",
  animate = true,
  interactive = true,
  radius = 180,
  follow = 0.6,
  children,
  className,
  style,
}: DitherGradientProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const colorsKey = Array.isArray(colors) ? colors.join("|") : "";

  const config: NormalizedDitherGradientConfig = useMemo(() => {
    const resolved = resolveColorStops(colors ?? DEFAULT_DITHER_GRADIENT_COLORS);
    return {
      colors: resolved.stops,
      colorCount: resolved.stops.length,
      baseHex: resolved.baseHex,
      pixelSize: clampPixelSize(pixelSize),
      scale: clampScale(scale),
      warp: clampWarp(warp),
      angle: clampAngle(angle),
      sweep: clampSweep(sweep),
      speed: clampSpeed(speed),
      seed: clampSeed(seed),
      pattern,
      patternIndex: patternIndex(pattern),
      animate: Boolean(animate),
      interactive: Boolean(interactive),
      radius: clampRadius(radius),
      follow: clampFollow(follow),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colorsKey, pixelSize, scale, warp, angle, sweep, speed, seed, pattern, animate, interactive, radius, follow]);

  const configRef = useRef(config);
  configRef.current = config;

  const scheduleRef = useRef<() => void>(() => {});

  // Repaint or wake loop whenever props change.
  useEffect(() => {
    scheduleRef.current();
  }, [config]);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;

    let disposed = false;
    let rafId: number | null = null;
    let widthCss = 1;
    let heightCss = 1;
    let dpr = 1;
    let simTime = 0;
    let lastTs = 0;

    let inView = true;
    let pageVisible = typeof document === "undefined" ? true : document.visibilityState !== "hidden";
    let reducedMotion =
      typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
        : false;

    const pointer = {
      x: 0.5,
      y: 0.5,
      targetX: 0.5,
      targetY: 0.5,
      strength: 0,
      targetStrength: 0,
    };

    let glRenderer: DitherGradientWebGLRenderer | null = createDitherGradientWebGLRenderer(canvas);
    let ctx2d: CanvasRenderingContext2D | null = null;
    let cellCanvas: HTMLCanvasElement | null = null;
    let cellCtx: CanvasRenderingContext2D | null = null;

    const ensure2D = () => {
      if (ctx2d && cellCanvas && cellCtx) return true;
      try {
        ctx2d = canvas.getContext("2d");
      } catch {
        ctx2d = null;
      }
      if (!ctx2d) return false;
      cellCanvas = document.createElement("canvas");
      cellCtx = cellCanvas.getContext("2d");
      return Boolean(cellCtx);
    };

    if (!glRenderer) {
      ensure2D();
    }

    const syncCanvasSize = () => {
      const rect = root.getBoundingClientRect();
      widthCss = Math.max(1, Math.round(rect.width || root.clientWidth || 320));
      heightCss = Math.max(1, Math.round(rect.height || root.clientHeight || 240));
      dpr = Math.min(typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1, 2);
      const targetW = Math.max(1, Math.round(widthCss * dpr));
      const targetH = Math.max(1, Math.round(heightCss * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };

    const drawFrame = () => {
      if (disposed) return;
      const cfg = configRef.current;
      const pStrength = !reducedMotion && cfg.interactive ? pointer.strength : 0;
      if (glRenderer) {
        glRenderer.render(widthCss, heightCss, dpr, simTime, pointer.x, pointer.y, pStrength, cfg);
      } else if (ensure2D() && ctx2d && cellCanvas && cellCtx) {
        renderDitherGradient2D(
          ctx2d,
          cellCanvas,
          cellCtx,
          widthCss,
          heightCss,
          dpr,
          simTime,
          pointer.x,
          pointer.y,
          pStrength,
          cfg,
        );
      }
    };

    const pointerNeedsTick = () => {
      if (reducedMotion || !configRef.current.interactive) return false;
      return (
        Math.abs(pointer.targetStrength - pointer.strength) > 0.002 ||
        (pointer.strength > 0.002 &&
          (Math.abs(pointer.targetX - pointer.x) > 0.0005 || Math.abs(pointer.targetY - pointer.y) > 0.0005))
      );
    };

    const shouldLoop = () => {
      if (disposed || reducedMotion || !inView || !pageVisible) return false;
      const cfg = configRef.current;
      if (cfg.animate && cfg.speed > 0) return true;
      return pointerNeedsTick();
    };

    const stopLoop = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastTs = 0;
    };

    const tick = (ts: number) => {
      rafId = null;
      if (disposed) return;
      const dt = lastTs > 0 ? Math.min(0.05, Math.max(0, (ts - lastTs) / 1000)) : 1 / 60;
      lastTs = ts;

      const cfg = configRef.current;
      if (!reducedMotion && cfg.animate && cfg.speed > 0) {
        simTime += dt * cfg.speed;
      }

      if (!reducedMotion && cfg.interactive) {
        const posEase = 1 - Math.exp(-dt * 11);
        const strEase = 1 - Math.exp(-dt * 7.5);
        pointer.x += (pointer.targetX - pointer.x) * posEase;
        pointer.y += (pointer.targetY - pointer.y) * posEase;
        pointer.strength += (pointer.targetStrength - pointer.strength) * strEase;
        if (pointer.targetStrength === 0 && pointer.strength < 0.002) pointer.strength = 0;
      } else {
        pointer.strength = 0;
        pointer.targetStrength = 0;
      }

      drawFrame();

      if (shouldLoop()) {
        rafId = requestAnimationFrame(tick);
      } else {
        lastTs = 0;
      }
    };

    const schedule = () => {
      if (disposed) return;
      if (!configRef.current.interactive || reducedMotion) {
        pointer.strength = 0;
        pointer.targetStrength = 0;
      }
      drawFrame();
      if (shouldLoop()) {
        if (rafId === null) {
          lastTs = 0;
          rafId = requestAnimationFrame(tick);
        }
      } else {
        stopLoop();
      }
    };

    scheduleRef.current = schedule;

    const onPointerMove = (e: PointerEvent) => {
      if (reducedMotion || !configRef.current.interactive || e.pointerType === "touch") return;
      const rect = root.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointer.targetX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      pointer.targetY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      pointer.targetStrength = 1;
      if (rafId === null && inView && pageVisible) {
        lastTs = 0;
        rafId = requestAnimationFrame(tick);
      }
    };

    const onPointerLeave = () => {
      pointer.targetStrength = 0;
      if (rafId === null && shouldLoop()) {
        lastTs = 0;
        rafId = requestAnimationFrame(tick);
      }
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      stopLoop();
    };

    const onContextRestored = () => {
      glRenderer?.dispose();
      glRenderer = createDitherGradientWebGLRenderer(canvas);
      syncCanvasSize();
      schedule();
    };

    const onVisibilityChange = () => {
      pageVisible = document.visibilityState !== "hidden";
      if (!pageVisible) {
        stopLoop();
      } else {
        schedule();
      }
    };

    let mql: MediaQueryList | null = null;
    const onMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
      schedule();
    };
    if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
      mql = window.matchMedia("(prefers-reduced-motion: reduce)");
      mql.addEventListener?.("change", onMotionChange);
    }

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => {
        syncCanvasSize();
        drawFrame();
      });
      ro.observe(root);
    }

    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) return;
          inView = entry.isIntersecting;
          if (!inView) {
            stopLoop();
          } else {
            schedule();
          }
        },
        { threshold: 0 },
      );
      io.observe(root);
    }

    root.addEventListener("pointermove", onPointerMove, { passive: true });
    root.addEventListener("pointerleave", onPointerLeave, { passive: true });
    canvas.addEventListener("webglcontextlost", onContextLost);
    canvas.addEventListener("webglcontextrestored", onContextRestored);
    document.addEventListener("visibilitychange", onVisibilityChange);

    syncCanvasSize();
    schedule();

    return () => {
      disposed = true;
      scheduleRef.current = () => {};
      stopLoop();
      ro?.disconnect();
      io?.disconnect();
      mql?.removeEventListener?.("change", onMotionChange);
      root.removeEventListener("pointermove", onPointerMove);
      root.removeEventListener("pointerleave", onPointerLeave);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      glRenderer?.dispose();
    };
  }, []);

  return (
    <div
      ref={rootRef}
      data-kn-bg="dither-gradient"
      data-live={animate && speed > 0 ? "true" : "false"}
      className={cn("relative isolate overflow-hidden", className)}
      style={{ backgroundColor: config.baseHex, ...style }}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 block size-full select-none"
      />
      {children}
    </div>
  );
}
