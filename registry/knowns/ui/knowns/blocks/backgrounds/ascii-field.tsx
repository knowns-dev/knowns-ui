"use client";
/** @registry name="ascii-field" type="block" title="ASCII Field" description="A field of monospace characters that gather toward the pointer, turn to denser glyphs and brighten around it, then drift back as it moves on. Without a pointer (touch, keyboard) an idle focus wanders the field. Canvas with a baked glyph atlas, capped at 30 frames a second." */

import { useEffect, useRef } from "react";
import { useLive } from "@/registry/knowns/ui/knowns/illustrations/use-in-view";
import { BackgroundFrame } from "./background-frame";
import { resolveRgba } from "./bg-canvas";
import { densityScale, intensityScale, speedScale, tokenColor, type BackgroundProps } from "./bg-utils";
import { useFieldCanvas } from "./field-canvas";
import { approach, capPitch, fbm3, focusFalloff, GLYPH_RAMP, glyphIndex, wanderPoint } from "./field-utils";

export interface AsciiFieldProps extends BackgroundProps {
  /** Row height in CSS px; a column is a little over half of it. Density makes it finer. Default 16. */
  cell?: number;
  /** Glyphs from light to dense. The first is usually a space. Default " .·:-=+*%#@". */
  glyphs?: string;
  /** Reach of the focus in CSS px. Default 180. */
  radius?: number;
  /** The pointer is the focus while it moves over the field; otherwise an idle focus wanders. Default true. */
  pointer?: boolean;
  /** Seed for the resting pattern. Default 5. */
  seed?: number;
}

/** Brightness steps baked per glyph. */
const LEVELS = 6;
const ALPHA = [0.16, 0.24, 0.34, 0.46, 0.6, 0.78];
const MAX_CELLS = 7_000;
/** After this long without a pointer move, the focus goes back to wandering. */
const IDLE_MS = 2500;
const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

/**
 * A grid of monospace glyphs over a slow noise, light at rest. Around the focus, glyphs move a little toward it, step up
 * the ramp to denser characters and brighten; when the focus moves on they ease back. The focus is the pointer while it
 * moves (mouse or pen) and an idle point on a slow path otherwise, so touch and keyboard visitors see the same thing.
 * Each glyph is baked once per size and theme at every brightness into an atlas, so a frame is a few thousand image
 * copies. The font is the theme's mono token. Pauses offscreen and in hidden tabs; reduced motion, speed 0 and paused
 * draw one still frame with the focus at rest.
 */
export function AsciiField({
  density,
  speed,
  color,
  mask = "radial",
  focus,
  intensity,
  paused,
  cell = 16,
  glyphs = GLYPH_RAMP,
  radius = 180,
  pointer = true,
  seed = 5,
  className,
  style,
  children,
}: AsciiFieldProps) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { live } = useLive(root, paused);
  const s = speedScale(speed);
  const k = intensityScale(intensity);
  const rowH = Math.max(9, cell / Math.sqrt(densityScale(density)));
  const css = tokenColor(color);
  const ramp = [...(glyphs || GLYPH_RAMP)];
  const rampKey = ramp.join("");
  const reach = Math.max(40, radius);
  const hand = useRef({ x: 0, y: 0, at: -Infinity });

  useEffect(() => {
    const el = root.current;
    if (!el || !pointer || !live) return;
    const h = hand.current;
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const r = el.getBoundingClientRect();
      const z = el.offsetWidth ? r.width / el.offsetWidth : 1;
      h.x = (e.clientX - r.left) / z;
      h.y = (e.clientY - r.top) / z;
      h.at = performance.now();
    };
    const leave = () => void (h.at = -Infinity);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
      h.at = -Infinity;
    };
  }, [pointer, live]);

  useFieldCanvas(
    root,
    canvas,
    (el, ctx, cv) => {
      let w = 1;
      let h = 1;
      let dpr = 1;
      let ch = rowH;
      let cw = rowH * 0.6;
      let cols = 1;
      let rows = 1;
      let ink: [number, number, number] = [128, 128, 128];
      let font = MONO;
      const atlas = document.createElement("canvas");
      // The focus starts at rest on its idle path, so the first frame is already composed.
      const f = { x: 0, y: 0, amp: 0.85, placed: false };
      const bake = () => {
        const aw = Math.ceil(cw * dpr);
        const ah = Math.ceil(ch * dpr);
        atlas.width = aw * ramp.length;
        atlas.height = ah * LEVELS;
        const a = atlas.getContext("2d");
        if (!a) return;
        a.clearRect(0, 0, atlas.width, atlas.height);
        a.textAlign = "center";
        a.textBaseline = "middle";
        a.font = `500 ${Math.round(ch * 0.74 * dpr)}px ${font}`;
        for (let l = 0; l < LEVELS; l++) {
          a.fillStyle = `rgb(${ink[0]} ${ink[1]} ${ink[2]} / ${(ALPHA[l]! * k).toFixed(3)})`;
          ramp.forEach((g, i) => a.fillText(g, i * aw + aw / 2, l * ah + ah / 2));
        }
      };
      return {
        fit(cwid, chei, r) {
          w = cwid;
          h = chei;
          dpr = r;
          const grow = capPitch(w, h, rowH, MAX_CELLS) / rowH;
          ch = rowH * grow;
          cw = Math.round(ch * 0.6 * 10) / 10;
          cols = Math.ceil(w / cw);
          rows = Math.ceil(h / ch);
          bake();
        },
        recolor() {
          const [r, g, b] = resolveRgba(el, css);
          ink = [r, g, b];
          const probe = getComputedStyle(el).getPropertyValue("--font-mono").trim();
          font = probe ? `${probe}, ${MONO}` : MONO;
          bake();
        },
        draw(t, dt) {
          const hd = hand.current;
          const pointing = performance.now() - hd.at < IDLE_MS;
          const [tx, ty] = pointing ? [hd.x, hd.y] : wanderPoint(t, w, h);
          if (!f.placed || dt === 0) {
            if (!f.placed) [f.x, f.y] = [tx, ty];
            f.placed = true;
          } else {
            f.x = approach(f.x, tx, dt, pointing ? 9 : 3);
            f.y = approach(f.y, ty, dt, pointing ? 9 : 3);
            f.amp = approach(f.amp, pointing ? 1 : 0.85, dt, 3);
          }
          const aw = Math.ceil(cw * dpr);
          const ah = Math.ceil(ch * dpr);
          const ox = (w - cols * cw) / 2;
          const oy = (h - rows * ch) / 2;
          const n = ramp.length;
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(0, 0, cv.width, cv.height);
          for (let j = 0; j < rows; j++) {
            const y = oy + (j + 0.5) * ch;
            for (let i = 0; i < cols; i++) {
              const x = ox + (i + 0.5) * cw;
              const base = fbm3(i * 0.09, j * 0.16, t * 0.06, seed);
              const dx = f.x - x;
              const dy = f.y - y;
              const near = focusFalloff(Math.hypot(dx, dy), reach) * f.amp;
              const tone = Math.min(1, base * 0.62 + near * 0.75);
              const gi = glyphIndex(tone, n);
              if (gi === 0 && ramp[0] === " ") continue;
              const lvl = Math.min(LEVELS - 1, Math.floor(base * 2.6 + near * (LEVELS - 1.5)));
              // Gather: pulled a little toward the focus, at most about half a cell.
              const d = Math.hypot(dx, dy) || 1;
              const pull = Math.min(d * near * 0.12, ch * 0.5) / d;
              const gx = x + dx * pull;
              const gy = y + dy * pull;
              ctx.drawImage(atlas, gi * aw, lvl * ah, aw, ah, Math.round((gx - cw / 2) * dpr), Math.round((gy - ch / 2) * dpr), aw, ah);
            }
          }
        },
      };
    },
    `${css}|${rowH}|${rampKey}|${reach}|${seed}|${k}`,
    { run: live, speed: s },
  );

  return (
    <BackgroundFrame ref={root} name="ascii-field" live={live} mask={mask} focus={focus} className={className} style={style} layer={<canvas ref={canvas} className="absolute inset-0" />}>
      {children}
    </BackgroundFrame>
  );
}
