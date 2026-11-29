"use client";
/** @registry part-of="backgrounds-core" */

import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { fitCanvas, watchTheme } from "./bg-canvas";

/** What a field background draws: told its size, told when the theme may have changed, asked for a frame at a time. */
export interface FieldScene {
  /** The canvas was sized: `w` by `h` CSS px, `dpr` device px per CSS px (the canvas backing store is already set). */
  fit(w: number, h: number, dpr: number): void;
  /** Resolve theme colours again. */
  recolor(): void;
  /** Paint the frame at scene time `t` (seconds of motion so far) after `dt` seconds. */
  draw(t: number, dt: number): void;
}

/**
 * The canvas plumbing the field backgrounds share. Builds the scene when `key` changes, sizes it to the root (DPR aware,
 * capped at `maxDpr`), repaints on resize and theme change, and draws the still frame at once. While `run` is true and
 * `speed` is above 0 it runs one frame loop capped at `fps`, advancing scene time by speed × dt, so pausing keeps the
 * picture where it was and the pace is the same at any refresh rate. Nothing else animates on mount.
 */
export function useFieldCanvas(
  root: RefObject<HTMLElement | null>,
  canvas: RefObject<HTMLCanvasElement | null>,
  make: (el: HTMLElement, ctx: CanvasRenderingContext2D, cv: HTMLCanvasElement) => FieldScene,
  key: string,
  { run, speed, fps = 30, maxDpr = 2 }: { run: boolean; speed: number; fps?: number; maxDpr?: number },
): void {
  const time = useRef(0);
  const scene = useRef<FieldScene | null>(null);
  const build = useRef(make);
  useLayoutEffect(() => {
    build.current = make;
  });

  useEffect(() => {
    const el = root.current;
    const cv = canvas.current;
    const ctx = cv?.getContext("2d");
    if (!el || !cv || !ctx) return;
    const sc = build.current(el, ctx, cv);
    scene.current = sc;
    const fit = () => {
      const { w, h, dpr } = fitCanvas(cv, el, maxDpr);
      sc.fit(w, h, dpr);
      sc.draw(time.current, 0);
    };
    const recolor = () => {
      sc.recolor();
      sc.draw(time.current, 0);
    };
    sc.recolor();
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    window.addEventListener("resize", fit);
    const unwatch = watchTheme(recolor);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", fit);
      unwatch();
      scene.current = null;
    };
  }, [root, canvas, key, maxDpr]);

  useEffect(() => {
    if (!run || speed <= 0) return;
    const frame = 1000 / Math.max(1, fps);
    let raf = 0;
    let last = 0;
    let since = 0;
    const tick = (now: number) => {
      const dt = last ? Math.min(100, now - last) : 0;
      last = now;
      since += dt;
      if (since >= frame - 2) {
        const step = Math.min(0.1, since / 1000);
        since = 0;
        time.current += step * speed;
        scene.current?.draw(time.current, step);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [run, speed, fps]);
}
