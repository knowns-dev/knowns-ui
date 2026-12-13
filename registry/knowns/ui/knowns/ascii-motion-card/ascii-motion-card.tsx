"use client";
/** @registry name="ascii-motion-card" type="ui" title="ASCII Motion Card" description="Card displaying high-contrast procedural ASCII graphics on a baked-atlas studio canvas synchronized with AsciiField. Supports Wave, Topography, Pulse, and Matrix presets, calibrated phosphor crest tones, interactive pointer hover and click ripples, automatic IntersectionObserver offscreen pause, and instant static frames under prefers-reduced-motion." */

/**
 * Physical metaphor: a crisp studio phosphor plotter framed inside a card with concentric radii;
 * ASCII glyphs ripple across the dark obsidian display when a pointer brushes or clicks,
 * and freeze cleanly into a composed architectural plate when offscreen or under reduced motion.
 * Minimal state invariant: `(preset, paused)` are the only React states; pointer focus,
 * decaying ripples, and scene time live in refs and render straight from a baked glyph atlas.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { useLive } from "@/registry/knowns/ui/knowns/illustrations/use-in-view";
import { fitCanvas, resolveRgba, watchTheme } from "../blocks/backgrounds/bg-canvas";
import { approach, capPitch, focusFalloff, glyphIndex, wanderPoint } from "../blocks/backgrounds/field-utils";
import {
  ASCII_PRESETS,
  ASCII_TONE_RGB,
  clampFps,
  evaluateRipples,
  presetConfig,
  sampleAsciiPreset,
  type AsciiMotionPreset,
  type AsciiMotionTone,
  type AsciiRipple,
} from "./ascii-motion-utils";

export { ASCII_PRESETS };
export type { AsciiMotionPreset, AsciiMotionTone };

const LEVELS = 6;
const ALPHA = [0.16, 0.28, 0.42, 0.62, 0.82, 1.0];
const MAX_CELLS = 5_200;
const IDLE_MS = 2200;
const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

/* ── Icons ── */

const PlayIcon = () => (
  <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" className="size-3">
    <path d="M5 3.6a.6.6 0 0 1 .92-.5l6.8 4.4a.6.6 0 0 1 0 1l-6.8 4.4a.6.6 0 0 1-.92-.5V3.6Z" />
  </svg>
);

const PauseIcon = () => (
  <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" className="size-3">
    <rect x="4" y="3.25" width="2.75" height="9.5" rx="0.8" />
    <rect x="9.25" y="3.25" width="2.75" height="9.5" rx="0.8" />
  </svg>
);

/* ── Component ── */

export interface AsciiMotionCardProps {
  /** Active ASCII pattern preset (controlled). */
  preset?: AsciiMotionPreset;
  /** Uncontrolled starting preset. Default "wave". */
  defaultPreset?: AsciiMotionPreset;
  /** Called when the user switches preset via the card's selector. */
  onPresetChange?: (preset: AsciiMotionPreset) => void;
  /** Peak-crest phosphor tint on studio obsidian viewport. Default "emerald". */
  tone?: AsciiMotionTone;
  /** Viewport surface: high-contrast dark obsidian plate ("studio") or theme-adaptive ("adaptive"). Default "studio". */
  surface?: "studio" | "adaptive";
  /** Card title below the ASCII canvas. Default "Signal Topology". */
  title?: string;
  /** Short description below the title. */
  description?: string;
  /** Optional eyebrow / metadata badge shown in the top-left corner of the stage. */
  badge?: string;
  /** Controlled paused state. */
  paused?: boolean;
  /** Uncontrolled starting paused state. Default false. */
  defaultPaused?: boolean;
  /** Called when play/pause is toggled. */
  onPausedChange?: (paused: boolean) => void;
  /** Cell height in CSS px (controls glyph density). Default 13. */
  cell?: number;
  /** Motion speed multiplier (0..3). Default 1. */
  speed?: number;
  /** Target canvas frame rate (15..60). Default 30. */
  fps?: number;
  /** Pointer hover focus & click ripple interaction. Default true. */
  interactive?: boolean;
  /** Show preset switcher pills and pause button. Default true. */
  showControls?: boolean;
  /** Deterministic seed for procedural presets. Default 7. */
  seed?: number;
  /** Canvas stage height class. Default "h-60". */
  stageClassName?: string;
  /** Optional custom footer content. */
  footer?: ReactNode;
  className?: string;
}

export function AsciiMotionCard({
  preset: controlledPreset,
  defaultPreset = "wave",
  onPresetChange,
  tone = "emerald",
  surface = "studio",
  title = "Signal Topology",
  description = "Live monospace field synced to your theme tokens. Pauses automatically offscreen and under reduced motion.",
  badge,
  paused: controlledPaused,
  defaultPaused = false,
  onPausedChange,
  cell = 13,
  speed = 1,
  fps = 30,
  interactive = true,
  showControls = true,
  seed = 7,
  stageClassName = "h-60",
  footer,
  className,
}: AsciiMotionCardProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [ownPreset, setOwnPreset] = useState<AsciiMotionPreset>(defaultPreset);
  const [ownPaused, setOwnPaused] = useState(defaultPaused);

  const activePreset = controlledPreset ?? ownPreset;
  const isPaused = controlledPaused ?? ownPaused;

  const setPreset = (next: AsciiMotionPreset) => {
    if (controlledPreset === undefined) setOwnPreset(next);
    onPresetChange?.(next);
  };

  const togglePaused = () => {
    const next = !isPaused;
    if (controlledPaused === undefined) setOwnPaused(next);
    onPausedChange?.(next);
  };

  const { live, reduced } = useLive(stageRef, isPaused);
  const safeSpeed = Number.isFinite(speed) ? Math.max(0, Math.min(3, speed)) : 1;
  const safeCell = Number.isFinite(cell) ? Math.max(9, Math.min(28, cell)) : 13;
  const targetFps = clampFps(fps);
  const cfg = presetConfig(activePreset);
  const isStudio = surface === "studio";

  // Ref-driven interactive state (never causes React re-renders per frame)
  const sceneTimeRef = useRef(2.4);
  const pointerRef = useRef({ x: 0, y: 0, at: -Infinity });
  const ripplesRef = useRef<AsciiRipple[]>([]);
  const presetRef = useRef<AsciiMotionPreset>(activePreset);
  presetRef.current = activePreset;

  // Pointer hover focus + click ripple handler
  useEffect(() => {
    const el = stageRef.current;
    if (!el || !interactive) return;

    const toLocal = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const scale = el.offsetWidth ? r.width / el.offsetWidth : 1;
      return {
        x: (e.clientX - r.left) / scale,
        y: (e.clientY - r.top) / scale,
      };
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const p = toLocal(e);
      pointerRef.current.x = p.x;
      pointerRef.current.y = p.y;
      pointerRef.current.at = performance.now();
    };

    const onDown = (e: PointerEvent) => {
      if (reduced) return;
      const p = toLocal(e);
      pointerRef.current.x = p.x;
      pointerRef.current.y = p.y;
      pointerRef.current.at = performance.now();
      ripplesRef.current.push({ x: p.x, y: p.y, born: sceneTimeRef.current, amp: 1 });
      if (ripplesRef.current.length > 5) ripplesRef.current.shift();
    };

    const onLeave = () => {
      pointerRef.current.at = -Infinity;
    };

    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointerleave", onLeave);
      pointerRef.current.at = -Infinity;
    };
  }, [interactive, reduced]);

  // Baked-atlas Canvas 2D renderer + zero-idle rAF lifecycle
  useEffect(() => {
    const el = stageRef.current;
    const cv = canvasRef.current;
    const ctx = cv?.getContext("2d");
    if (!el || !cv || !ctx) return;

    const ramp = [...cfg.glyphs];
    const atlas = document.createElement("canvas");
    let w = 1;
    let h = 1;
    let dpr = 1;
    let ch = safeCell;
    let cw = safeCell * 0.62;
    let cols = 1;
    let rows = 1;
    let baseInk: [number, number, number] = isStudio ? [212, 212, 216] : [128, 128, 128];
    const accentInk: [number, number, number] = ASCII_TONE_RGB[tone];
    let font = MONO;
    const focus = { x: 0, y: 0, amp: 0.72, placed: false };

    const bake = () => {
      const aw = Math.max(1, Math.ceil(cw * dpr));
      const ah = Math.max(1, Math.ceil(ch * dpr));
      atlas.width = aw * ramp.length;
      atlas.height = ah * LEVELS;
      const a = atlas.getContext("2d");
      if (!a) return;
      a.clearRect(0, 0, atlas.width, atlas.height);
      a.textAlign = "center";
      a.textBaseline = "middle";
      a.font = `500 ${Math.max(8, Math.round(ch * 0.76 * dpr))}px ${font}`;
      for (let lvl = 0; lvl < LEVELS; lvl++) {
        // Peak crests (levels 4-5) pick up calibrated phosphor tint; lower levels stay architectural neutral
        const useAccent = isStudio && tone !== "mono" && lvl >= 4;
        const rgb = useAccent ? accentInk : baseInk;
        a.fillStyle = `rgb(${rgb[0]} ${rgb[1]} ${rgb[2]} / ${ALPHA[lvl]!.toFixed(3)})`;
        ramp.forEach((g, idx) => a.fillText(g, idx * aw + aw / 2, lvl * ah + ah / 2));
      }
    };

    const draw = (t: number, dt: number) => {
      const ptr = pointerRef.current;
      const pointing = interactive && performance.now() - ptr.at < IDLE_MS;
      const [tx, ty] = pointing ? [ptr.x, ptr.y] : wanderPoint(t * 0.75, w, h);

      if (!focus.placed || dt === 0) {
        if (!focus.placed) {
          focus.x = tx;
          focus.y = ty;
        }
        focus.placed = true;
      } else {
        focus.x = approach(focus.x, tx, dt, pointing ? 10 : 3.2);
        focus.y = approach(focus.y, ty, dt, pointing ? 10 : 3.2);
        focus.amp = approach(focus.amp, pointing ? 1 : 0.45, dt, 4);
      }

      const activeRipples = ripplesRef.current;
      while (activeRipples.length > 0 && t - activeRipples[0]!.born > 1.85) activeRipples.shift();

      const aw = Math.max(1, Math.ceil(cw * dpr));
      const ah = Math.max(1, Math.ceil(ch * dpr));
      const ox = (w - cols * cw) / 2;
      const oy = (h - rows * ch) / 2;
      const reach = Math.min(w, h) * 0.44;
      const n = ramp.length;
      const mode = presetRef.current;

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);

      for (let j = 0; j < rows; j++) {
        const y = oy + (j + 0.5) * ch;
        const v = rows > 1 ? j / (rows - 1) : 0.5;
        for (let i = 0; i < cols; i++) {
          const x = ox + (i + 0.5) * cw;
          const u = cols > 1 ? i / (cols - 1) : 0.5;

          const base = sampleAsciiPreset(mode, u, v, i, j, t, seed);
          const near = interactive ? focusFalloff(Math.hypot(focus.x - x, focus.y - y), reach) * focus.amp : 0;
          const rip = activeRipples.length > 0 ? evaluateRipples(x, y, t, activeRipples) : 0;

          const energy = Math.min(1, base * 0.84 + near * 0.32 + rip * 0.58);
          const gi = glyphIndex(energy, n);
          if (gi === 0 && ramp[0] === " ") continue;

          const lvl = Math.min(LEVELS - 1, Math.floor(energy * (LEVELS - 0.08)));
          ctx.drawImage(
            atlas,
            gi * aw,
            lvl * ah,
            aw,
            ah,
            Math.round((x - cw / 2) * dpr),
            Math.round((y - ch / 2) * dpr),
            aw,
            ah,
          );
        }
      }
    };

    const fit = () => {
      const sz = fitCanvas(cv, el, 2);
      w = sz.w;
      h = sz.h;
      dpr = sz.dpr;
      const grow = capPitch(w, h, safeCell, MAX_CELLS) / safeCell;
      ch = safeCell * grow;
      cw = Math.round(ch * 0.62 * 10) / 10;
      cols = Math.max(1, Math.ceil(w / cw));
      rows = Math.max(1, Math.ceil(h / ch));
      bake();
      draw(sceneTimeRef.current, 0);
    };

    const recolor = () => {
      if (isStudio) {
        baseInk = [212, 212, 216];
      } else {
        const [r, g, b] = resolveRgba(el, "var(--foreground)");
        baseInk = [r, g, b];
      }
      const probe = getComputedStyle(el).getPropertyValue("--font-mono").trim();
      font = probe ? `${probe}, ${MONO}` : MONO;
      bake();
      draw(sceneTimeRef.current, 0);
    };

    recolor();
    fit();

    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(fit) : null;
    ro?.observe(el);
    window.addEventListener("resize", fit);
    const unwatch = watchTheme(recolor);

    let raf = 0;
    if (live && safeSpeed > 0) {
      const frameMs = 1000 / targetFps;
      let last = 0;
      let acc = 0;
      const tick = (now: number) => {
        const dt = last ? Math.min(100, now - last) : 0;
        last = now;
        acc += dt;
        if (acc >= frameMs - 2) {
          const step = Math.min(0.1, acc / 1000);
          acc = 0;
          sceneTimeRef.current += step * safeSpeed;
          draw(sceneTimeRef.current, step);
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }

    return () => {
      if (raf) cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener("resize", fit);
      unwatch();
    };
  }, [cfg.glyphs, safeCell, safeSpeed, targetFps, seed, live, interactive, activePreset, isStudio, tone]);

  return (
    <article
      data-slot="ascii-motion-card"
      data-preset={activePreset}
      data-live={live ? "true" : "false"}
      className={cn(
        "flex w-full flex-col overflow-hidden rounded-2xl border border-border bg-card p-2 text-foreground shadow-xs",
        className,
      )}
    >
      {/* Concentric inset canvas stage (outer 16px - p-2 8px = inner 8px) */}
      <div
        ref={stageRef}
        className={cn(
          "relative w-full overflow-hidden rounded-[8px] border select-none",
          isStudio
            ? "border-zinc-800/90 bg-zinc-950 shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]"
            : "border-border/70 bg-muted/40",
          interactive && "cursor-crosshair",
          stageClassName,
        )}
      >
        <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 block size-full" />

        {/* Static optical edge vignette on studio plate so glyphs fall off softly into the bezel */}
        {isStudio && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_58%,rgb(9_9_11/0.78)_100%)]"
          />
        )}

        {/* Top HUD overlay: compact mono telemetry label + pause control */}
        <div className="pointer-events-none relative z-[1] flex items-start justify-between p-2.5">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-[6px] border px-2 py-0.5 font-mono text-[10.5px] font-medium tracking-wide uppercase",
              isStudio
                ? "border-white/10 bg-zinc-900/85 text-zinc-200"
                : "border-border/80 bg-card/90 text-foreground",
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "size-1.5 rounded-full",
                live
                  ? tone === "emerald"
                    ? "bg-emerald-400"
                    : tone === "cobalt"
                      ? "bg-sky-400"
                      : tone === "amber"
                        ? "bg-amber-400"
                        : "bg-zinc-200"
                  : "bg-zinc-500",
              )}
            />
            <span>{badge ?? cfg.label}</span>
          </span>

          {showControls && (
            <button
              type="button"
              onClick={togglePaused}
              aria-pressed={isPaused}
              aria-label={isPaused ? "Resume ASCII animation" : "Pause ASCII animation"}
              title={reduced ? "Reduced motion is active" : isPaused ? "Play" : "Pause"}
              className={cn(
                "pointer-events-auto grid size-7 cursor-pointer place-items-center rounded-[7px] border",
                "transition-[background-color,transform] duration-(--kn-dur-fast) ease-(--kn-ease-out) active:scale-[.97] motion-reduce:transition-none",
                isStudio
                  ? "border-white/10 bg-zinc-900/85 text-zinc-200 hover:bg-zinc-800"
                  : "border-border/80 bg-card/90 text-foreground hover:bg-muted",
                focusRing,
              )}
            >
              {isPaused || reduced ? <PlayIcon /> : <PauseIcon />}
            </button>
          )}
        </div>
      </div>

      {/* Card body + preset switcher (shared x=0..100% rails, 4/8/16 vertical rhythm) */}
      <div className="flex flex-col px-3 pt-4 pb-2">
        <div className="min-w-0">
          <h3 className="truncate text-[15px] leading-5 font-semibold tracking-tight text-foreground">{title}</h3>
          {description && <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{description}</p>}
        </div>

        {showControls && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
            <div role="radiogroup" aria-label="ASCII pattern preset" className="flex flex-wrap items-center gap-1">
              {ASCII_PRESETS.map((p) => {
                const selected = p.id === activePreset;
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setPreset(p.id)}
                    className={cn(
                      "inline-flex h-6 cursor-pointer items-center rounded-[6px] px-2 text-[11.5px] font-medium",
                      "transition-[background-color,color,transform] duration-(--kn-dur-fast) ease-(--kn-ease-out) active:scale-[.94] motion-reduce:transition-none",
                      selected
                        ? "bg-foreground text-background"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                      focusRing,
                    )}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
            {footer}
          </div>
        )}
      </div>
    </article>
  );
}

export default AsciiMotionCard;
