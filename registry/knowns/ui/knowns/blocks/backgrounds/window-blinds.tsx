"use client";
/** @registry name="window-blinds" type="block" title="Window Blinds" description="Pure-CSS sunlit window background with diagonal perspective Venetian blind shadows, layered swaying botanical leaf cutouts, tactile plaster grain, optional organic gallery edge, and a smooth Day to Golden Sunset to Midnight Night sweep. Zero WebGL, instant first paint, GPU-composited motion paused offscreen and under reduced motion." */

import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useLive } from "@/registry/knowns/ui/knowns/illustrations/use-in-view";
import { BackgroundFrame } from "./background-frame";
import { watchTheme } from "./bg-canvas";
import { intensityScale, speedScale, type BgFocus, type BgMask } from "./bg-utils";
import {
  BLINDS_MOODS,
  blindsBlurPx,
  blindsRigTransform,
  clampOpenness,
  clampSlats,
  clampSoftness,
  clampWind,
  organicDecklePoints,
  resolveBlindsTime,
  resolveSweepDirection,
  slatGradientCss,
  swayDurations,
  type ResolvedBlindsTime,
  type SweepDirection,
  type WindowBlindsEdge,
  type WindowBlindsTime,
} from "./window-blinds-utils";

export type { ResolvedBlindsTime, WindowBlindsEdge, WindowBlindsTime } from "./window-blinds-utils";

export interface WindowBlindsProps {
  /** Lighting state: "auto" follows Light ("day") and Dark ("night"); explicit "day", "sunset", or "night" overrides theme. Default "auto". */
  time?: WindowBlindsTime;
  /** Layered swaying botanical leaf and branch shadows crossing the blinds. Default true. */
  leaves?: boolean;
  /** Number of Venetian blind slats across the window pane (6 to 20). Default 12. */
  slats?: number;
  /** Slat openness from 0.15 (narrow slits) to 0.9 (wide open light). Default 0.58. */
  openness?: number;
  /** Optical penumbra blur softness (0 to 1). Default 0.55. */
  softness?: number;
  /** Organic breeze sway amplitude for the botanical leaf layers (0 to 1). Default 0.5. */
  wind?: number;
  /** Edge framing: "none" fills edge-to-edge; "organic" frames with a torn handmade paper deckle edge. Default "none". */
  edge?: WindowBlindsEdge;
  /** Breeze speed multiplier (0 to 4). 0 holds leaves still. Default 1. */
  speed?: number;
  /** Shadow and light-slit contrast intensity (0 to 1.5). Default 1. */
  intensity?: number;
  /** Optional edge fade mask. Default "none". */
  mask?: BgMask;
  /** Optional quiet focus zone behind copy. Default "none". */
  focus?: BgFocus;
  /** Pauses leaf breeze motion (also pauses offscreen, in hidden tabs, and under prefers-reduced-motion). Default false. */
  paused?: boolean;
  /** Deterministic seed for organic edge framing. Default 19. */
  seed?: number;
  /** Optional foreground content rendered above the sunlit wall. */
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

function isDarkScope(el: HTMLElement): boolean {
  if (el.closest(".dark")) return true;
  if (el.closest(".light")) return false;
  return document.documentElement.classList.contains("dark");
}

const WINDOW_BLINDS_CSS = `
@keyframes kn-wb-sway-a {
  0% { transform: translate3d(0px, 0px, 0) rotate(calc(-1.8deg * var(--knwb-wind, 0.5))); }
  50% { transform: translate3d(calc(-10px * var(--knwb-wind, 0.5)), calc(5px * var(--knwb-wind, 0.5)), 0) rotate(calc(2.1deg * var(--knwb-wind, 0.5))); }
  100% { transform: translate3d(calc(4px * var(--knwb-wind, 0.5)), calc(-3px * var(--knwb-wind, 0.5)), 0) rotate(calc(-1.4deg * var(--knwb-wind, 0.5))); }
}
@keyframes kn-wb-sway-b {
  0% { transform: translate3d(0px, 0px, 0) rotate(calc(1.6deg * var(--knwb-wind, 0.5))); }
  50% { transform: translate3d(calc(8px * var(--knwb-wind, 0.5)), calc(-6px * var(--knwb-wind, 0.5)), 0) rotate(calc(-2.0deg * var(--knwb-wind, 0.5))); }
  100% { transform: translate3d(calc(-5px * var(--knwb-wind, 0.5)), calc(4px * var(--knwb-wind, 0.5)), 0) rotate(calc(1.3deg * var(--knwb-wind, 0.5))); }
}
@keyframes kn-wb-sway-c {
  0% { transform: translate3d(0px, 0px, 0) rotate(calc(-1.1deg * var(--knwb-wind, 0.5))); }
  50% { transform: translate3d(calc(-6px * var(--knwb-wind, 0.5)), calc(4px * var(--knwb-wind, 0.5)), 0) rotate(calc(1.5deg * var(--knwb-wind, 0.5))); }
  100% { transform: translate3d(calc(5px * var(--knwb-wind, 0.5)), calc(-2px * var(--knwb-wind, 0.5)), 0) rotate(calc(-0.9deg * var(--knwb-wind, 0.5))); }
}
@keyframes kn-wb-sunset-pulse {
  0% { opacity: 0; }
  38% { opacity: 0.96; }
  54% { opacity: 0.92; }
  100% { opacity: 0; }
}
@keyframes kn-wb-dawn-pulse {
  0% { opacity: 0; }
  36% { opacity: 0.78; }
  52% { opacity: 0.62; }
  100% { opacity: 0; }
}
[data-kn-bg="window-blinds"] .kn-wb-fade {
  transition: opacity 1.35s var(--kn-ease-inout, cubic-bezier(.65, 0, .35, 1));
}
[data-kn-bg="window-blinds"] .kn-wb-rig {
  transition: transform 1.4s var(--kn-ease-inout, cubic-bezier(.65, 0, .35, 1)), opacity 1.35s var(--kn-ease-inout, cubic-bezier(.65, 0, .35, 1));
}
[data-kn-bg="window-blinds"] .kn-wb-sway-a {
  transform-origin: 96% 8%;
  animation: kn-wb-sway-a var(--knwb-dur-a, 13s) var(--kn-ease-inout, cubic-bezier(.65, 0, .35, 1)) infinite alternate;
  will-change: transform;
}
[data-kn-bg="window-blinds"] .kn-wb-sway-b {
  transform-origin: 100% 34%;
  animation: kn-wb-sway-b var(--knwb-dur-b, 17s) var(--kn-ease-inout, cubic-bezier(.65, 0, .35, 1)) infinite alternate;
  will-change: transform;
}
[data-kn-bg="window-blinds"] .kn-wb-sway-c {
  transform-origin: 90% 14%;
  animation: kn-wb-sway-c var(--knwb-dur-c, 23s) var(--kn-ease-inout, cubic-bezier(.65, 0, .35, 1)) infinite alternate;
  will-change: transform;
}
[data-kn-bg="window-blinds"] .kn-wb-sweep-night {
  animation: kn-wb-sunset-pulse 1.4s var(--kn-ease-inout, cubic-bezier(.65, 0, .35, 1)) both;
}
[data-kn-bg="window-blinds"] .kn-wb-sweep-day {
  animation: kn-wb-dawn-pulse 1.4s var(--kn-ease-inout, cubic-bezier(.65, 0, .35, 1)) both;
}
[data-kn-bg="window-blinds"][data-live="false"] .kn-wb-sway-a,
[data-kn-bg="window-blinds"][data-live="false"] .kn-wb-sway-b,
[data-kn-bg="window-blinds"][data-live="false"] .kn-wb-sway-c {
  animation-play-state: paused;
}
@media (prefers-reduced-motion: reduce) {
  [data-kn-bg="window-blinds"] .kn-wb-sway-a,
  [data-kn-bg="window-blinds"] .kn-wb-sway-b,
  [data-kn-bg="window-blinds"] .kn-wb-sway-c,
  [data-kn-bg="window-blinds"] .kn-wb-sweep-night,
  [data-kn-bg="window-blinds"] .kn-wb-sweep-day {
    animation: none;
  }
  [data-kn-bg="window-blinds"] .kn-wb-fade,
  [data-kn-bg="window-blinds"] .kn-wb-rig {
    transition-duration: 0.01ms;
  }
}
`;

/** Graceful olive / willow branch silhouettes reaching in from the upper-right & right edge. */
function BotanicalLayerA({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 0 1000 700" preserveAspectRatio="xMaxYMin slice" className="h-full w-full">
      <g fill={fill}>
        {/* Sweeping primary upper-right bough stem */}
        <path d="M1020,-20 C880,68 745,168 598,295 C565,322 532,350 494,380 L503,389 C542,359 576,331 610,304 C756,178 890,78 1030,-8 Z" />
        {/* Secondary upper-left arching twig */}
        <path d="M842,96 C756,88 662,102 572,138 L576,147 C664,113 755,100 840,108 Z" />
        {/* Slender elongated olive/eucalyptus leaves along main arch */}
        <path d="M915,44 C865,12 812,10 778,34 C818,52 870,58 915,44 Z" />
        <path d="M882,78 C918,128 924,185 896,228 C868,186 862,130 882,78 Z" />
        <path d="M828,118 C774,94 714,98 672,130 C720,146 780,144 828,118 Z" />
        <path d="M788,154 C824,208 820,270 784,312 C758,266 760,206 788,154 Z" />
        <path d="M732,196 C672,174 610,184 562,222 C614,238 678,230 732,196 Z" />
        <path d="M694,232 C724,288 712,350 670,390 C648,342 658,282 694,232 Z" />
        <path d="M642,268 C584,254 524,270 478,308 C532,318 592,306 642,268 Z" />
        <path d="M598,306 C618,360 598,418 552,450 C538,402 556,348 598,306 Z" />
        <path d="M554,340 C504,334 452,354 414,392 C464,396 516,378 554,340 Z" />
        {/* Leaves on upper sub-twig */}
        <path d="M735,98 C698,54 646,34 600,46 C634,78 684,98 735,98 Z" />
        <path d="M664,114 C622,82 568,74 522,94 C562,118 616,126 664,114 Z" />
        <path d="M604,132 C568,168 522,188 474,186 C508,154 556,134 604,132 Z" />
        {/* Upper-right dense canopy fringe */}
        <path d="M982,12 C942,-28 886,-42 842,-22 C882,10 936,24 982,12 Z" />
        <path d="M962,92 C1006,144 1018,210 990,262 C956,214 946,148 962,92 Z" />
      </g>
    </svg>
  );
}

function BotanicalLayerB({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 0 1000 700" preserveAspectRatio="xMaxYMid slice" className="h-full w-full">
      <g fill={fill}>
        {/* Mid-right trailing stem sweeping toward lower-center */}
        <path d="M1030,238 C905,302 778,396 648,512 C606,550 564,588 518,626 L527,635 C574,598 616,560 658,522 C786,408 912,314 1038,250 Z" />
        <path d="M895,318 C808,324 720,352 638,404 L644,413 C724,364 810,336 896,330 Z" />
        {/* Long willow-like leaves crossing the lower blind beams */}
        <path d="M960,282 C906,252 844,254 796,286 C846,306 908,306 960,282 Z" />
        <path d="M926,318 C966,374 966,442 928,492 C898,442 898,374 926,318 Z" />
        <path d="M852,366 C794,344 730,354 680,394 C734,412 798,402 852,366 Z" />
        <path d="M812,404 C846,464 836,534 790,580 C764,528 774,458 812,404 Z" />
        <path d="M744,454 C684,438 620,454 572,498 C628,510 692,494 744,454 Z" />
        <path d="M700,494 C724,554 706,620 658,660 C638,608 656,542 700,494 Z" />
        <path d="M636,542 C578,534 520,556 478,600 C532,604 590,584 636,542 Z" />
        <path d="M582,586 C598,638 576,690 532,718 C520,672 542,620 582,586 Z" />
        {/* Lower-right trailing fronds */}
        <path d="M978,430 C924,414 866,430 822,472 C874,484 932,468 978,430 Z" />
        <path d="M944,504 C886,496 828,518 784,564 C840,570 898,548 944,504 Z" />
        <path d="M904,580 C848,578 792,606 752,654 C808,654 864,628 904,580 Z" />
      </g>
    </svg>
  );
}

function BotanicalLayerC({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 0 1000 700" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
      <g fill={fill}>
        {/* Deep soft background foliage mass in upper-right for layered bokeh depth */}
        <path d="M980,-30 C890,34 812,118 756,214 C824,186 902,130 976,58 Z" />
        <path d="M840,22 C768,54 706,110 662,182 C724,162 790,114 840,22 Z" />
        <path d="M1020,148 C930,206 854,284 796,374 C868,348 946,294 1020,220 Z" />
        <path d="M970,356 C890,412 820,484 766,568 C836,542 908,490 970,420 Z" />
        {/* Whisper-faint ambient leaf kiss on far lower-left edge */}
        <path d="M-24,520 C24,536 68,572 92,620 C42,616 -4,582 -24,520 Z" opacity="0.55" />
        <path d="M-18,618 C36,626 84,654 114,696 C62,700 12,672 -18,618 Z" opacity="0.45" />
      </g>
    </svg>
  );
}

/**
 * WindowBlinds: Pure-CSS sunlit window background with diagonal perspective Venetian blinds,
 * layered swaying botanical leaf cutouts, tactile plaster grain, optional organic paper edge,
 * and a smooth Day -> Golden Sunset -> Midnight Night sweep.
 */
export function WindowBlinds({
  time = "auto",
  leaves = true,
  slats = 12,
  openness = 0.58,
  softness = 0.55,
  wind = 0.5,
  edge = "none",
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
  const uid = useId().replace(/:/g, "");
  const { live, reduced } = useLive(rootRef, paused);

  const [autoDark, setAutoDark] = useState(false);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || time !== "auto") return;
    const sync = () => setAutoDark(isDarkScope(el));
    sync();
    return watchTheme(sync);
  }, [time]);

  const resolved: ResolvedBlindsTime = resolveBlindsTime(time, autoDark);

  // Track Day <-> Night transitions during render (zero initial-mount animation, React 19 lint-clean).
  const [sweepState, setSweepState] = useState<{
    prev: ResolvedBlindsTime;
    dir: SweepDirection;
    key: number;
  }>({ prev: resolved, dir: null, key: 0 });

  if (sweepState.prev !== resolved) {
    const nextDir = resolveSweepDirection(sweepState.prev, resolved);
    setSweepState({
      prev: resolved,
      dir: nextDir,
      key: nextDir ? sweepState.key + 1 : sweepState.key,
    });
  }

  const openVal = clampOpenness(openness);
  const slatsVal = clampSlats(slats);
  const softVal = clampSoftness(softness);
  const windVal = clampWind(wind);
  const spVal = speedScale(speed);
  const intVal = intensityScale(intensity);

  const blurs = blindsBlurPx(softVal);
  const durs = swayDurations(spVal);
  const isLive = live && !paused && !reduced && spVal > 0 && windVal > 0 && leaves;

  const isDay = resolved === "day";
  const isSunset = resolved === "sunset";
  const isNight = resolved === "night";

  const daySlatsBg = slatGradientCss(slatsVal, openVal, "day");
  const sunsetSlatsBg = slatGradientCss(slatsVal, openVal, "sunset");
  const nightSlatsBg = slatGradientCss(slatsVal, openVal, "night");

  const rigTransform = blindsRigTransform(resolved);
  const blindsMask =
    "linear-gradient(108deg, transparent 6%, rgb(0 0 0 / 0.24) 28%, rgb(0 0 0 / 0.78) 54%, #000 78%, rgb(0 0 0 / 0.92) 100%)";

  const leafFillDay = "#6D5942";
  const leafFillSunset = "#3D261A";
  const leafFillNight = "#040A13";
  const leafFill = isDay ? leafFillDay : isSunset ? leafFillSunset : leafFillNight;
  const leafBaseOpacity = isDay ? 0.155 : isSunset ? 0.25 : 0.42;
  const scaledIntensity = Math.min(1.35, Math.max(0.15, intVal));

  const deckleClipId = `kn-wb-deckle-${uid}`;
  const grainFilterId = `kn-wb-grain-${uid}`;
  const decklePoints = edge === "organic" ? organicDecklePoints(seed) : "";

  const varsStyle = {
    "--knwb-wind": String(windVal),
    "--knwb-dur-a": `${durs.a}s`,
    "--knwb-dur-b": `${durs.b}s`,
    "--knwb-dur-c": `${durs.c}s`,
  } as CSSProperties;

  const stageStyle: CSSProperties =
    edge === "organic" ? { ...varsStyle, clipPath: `url(#${deckleClipId})` } : varsStyle;

  const layer = (
    <div className="absolute inset-0" style={stageStyle}>
      {/* Shared SVG defs: static plaster micro-grain filter + optional organic torn-paper clipPath */}
      <svg aria-hidden="true" className="pointer-events-none absolute h-0 w-0 overflow-hidden">
        <defs>
          <filter id={grainFilterId} x="0%" y="0%" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves="3" stitchTiles="stitch" />
            <feColorMatrix type="saturate" values="0" />
          </filter>
          {edge === "organic" && (
            <clipPath id={deckleClipId} clipPathUnits="objectBoundingBox">
              <polygon
                points={decklePoints
                  .split(" ")
                  .map((pt) => {
                    const [x, y] = pt.split(",");
                    return `${(Number(x) / 1000).toFixed(4)},${(Number(y) / 1000).toFixed(4)}`;
                  })
                  .join(" ")}
              />
            </clipPath>
          )}
        </defs>
      </svg>

      {/* 1. Cross-fading Atmospheric Plaster Wall Backdrops */}
      <div
        className="kn-wb-fade absolute inset-0"
        style={{ background: BLINDS_MOODS.day.wallGradient, opacity: isDay ? 1 : 0 }}
      />
      <div
        className="kn-wb-fade absolute inset-0"
        style={{ background: BLINDS_MOODS.night.wallGradient, opacity: isNight ? 1 : 0 }}
      />
      {/* Explicit Sunset backdrop when time="sunset" */}
      <div
        className="kn-wb-fade absolute inset-0"
        style={{ background: BLINDS_MOODS.sunset.wallGradient, opacity: isSunset ? 1 : 0 }}
      />
      {/* Transient Golden Sunset / Dawn mid-sweep backdrop ignited on Day <-> Night transitions */}
      {!reduced && sweepState.dir && !isSunset && (
        <div
          key={`wall-sweep-${sweepState.key}`}
          className={
            sweepState.dir === "to-night"
              ? "kn-wb-sweep-night absolute inset-0"
              : "kn-wb-sweep-day absolute inset-0"
          }
          style={{ background: BLINDS_MOODS.sunset.wallGradient }}
        />
      )}

      {/* Subtle directional sunlight / moonlight entry glow from upper-right */}
      <div
        className="kn-wb-fade absolute inset-0"
        style={{
          background: isDay
            ? BLINDS_MOODS.day.entryGlow
            : isSunset
              ? BLINDS_MOODS.sunset.entryGlow
              : BLINDS_MOODS.night.entryGlow,
          opacity: Math.min(1, 0.85 * scaledIntensity),
        }}
      />

      {/* 2. Top-Right Perspective Venetian Blinds + Window Frame Rig */}
      <div
        className="absolute inset-0"
        style={{
          maskImage: blindsMask,
          WebkitMaskImage: blindsMask,
        }}
      >
        <div
          className="kn-wb-rig absolute"
          style={{
            top: "-22%",
            right: "-16%",
            width: "96%",
            height: "150%",
            transformOrigin: "94% 8%",
            transform: rigTransform,
          }}
        >
          {/* Static penumbra blur container (kept separate from animated layers for 60fps & motion-guard G10) */}
          <div
            className="absolute inset-0"
            style={{ filter: `blur(${blindsBlurPx(softVal).slats}px)` }}
          >
            {/* Day: airy delicate warm-taupe Venetian shadows over luminous cream plaster */}
            <div
              className="kn-wb-fade absolute inset-0"
              style={{
                backgroundImage: daySlatsBg,
                mixBlendMode: "multiply",
                opacity: isDay ? Math.min(1, 0.92 * scaledIntensity) : 0,
              }}
            >
              {/* Subtle vertical window sash frame & ladder cords */}
              <div
                className="absolute inset-y-0 left-[44%] w-[1.8%]"
                style={{ background: "rgb(82 64 42 / 0.11)" }}
              />
              <div
                className="absolute inset-y-0 left-[76%] w-[0.9%]"
                style={{ background: "rgb(82 64 42 / 0.08)" }}
              />
              <div
                className="absolute inset-x-0 top-[44%] h-[1.6%]"
                style={{ background: "rgb(82 64 42 / 0.09)" }}
              />
            </div>

            {/* Sunset: warm backlit honey-amber light slits across bronze twilight */}
            <div
              className="kn-wb-fade absolute inset-0"
              style={{
                backgroundImage: sunsetSlatsBg,
                mixBlendMode: "screen",
                opacity: isSunset ? Math.min(1, 0.96 * scaledIntensity) : 0,
              }}
            >
              <div
                className="absolute inset-y-0 left-[44%] w-[1.8%]"
                style={{ background: "rgb(48 28 16 / 0.22)" }}
              />
            </div>

            {/* Transient Sunset backlit slits peaking mid-sweep during Day <-> Night */}
            {!reduced && sweepState.dir && !isSunset && (
              <div
                key={`slit-sweep-${sweepState.key}`}
                className={
                  sweepState.dir === "to-night"
                    ? "kn-wb-sweep-night absolute inset-0"
                    : "kn-wb-sweep-day absolute inset-0"
                }
                style={{
                  backgroundImage: sunsetSlatsBg,
                  mixBlendMode: "screen",
                }}
              />
            )}

            {/* Night: whisper-faint cool moonlit slate-blue light slits across midnight navy */}
            <div
              className="kn-wb-fade absolute inset-0"
              style={{
                backgroundImage: nightSlatsBg,
                mixBlendMode: "screen",
                opacity: isNight ? Math.min(1, 0.92 * scaledIntensity) : 0,
              }}
            >
              <div
                className="absolute inset-y-0 left-[44%] w-[1.8%]"
                style={{ background: "rgb(6 12 22 / 0.28)" }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 3. Layered Swaying Botanical Leaf & Branch Shadow Cutouts (Prime Durations: 13s, 17s, 23s) */}
      {leaves && (
        <div
          className="kn-wb-fade absolute inset-0"
          style={{
            mixBlendMode: isDay ? "multiply" : "normal",
            opacity: Math.min(1, scaledIntensity),
          }}
        >
          {/* Far out-of-focus background foliage depth wash (23s prime loop) */}
          <div
            className="absolute inset-0"
            style={{ filter: `blur(${blurs.leafFar}px)`, opacity: leafBaseOpacity * 0.65 }}
          >
            <div className="kn-wb-sway-c absolute inset-0">
              <BotanicalLayerC fill={leafFill} />
            </div>
          </div>

          {/* Mid-right trailing willow/olive sprigs crossing lower blinds (17s prime loop) */}
          <div
            className="absolute inset-0"
            style={{ filter: `blur(${blurs.leafMid}px)`, opacity: leafBaseOpacity * 0.86 }}
          >
            <div className="kn-wb-sway-b absolute inset-0">
              <BotanicalLayerB fill={leafFill} />
            </div>
          </div>

          {/* Upper-right primary arched bough breaking up the blind slats (13s prime loop) */}
          <div
            className="absolute inset-0"
            style={{ filter: `blur(${blurs.leafNear}px)`, opacity: leafBaseOpacity }}
          >
            <div className="kn-wb-sway-a absolute inset-0">
              <BotanicalLayerA fill={leafFill} />
            </div>
          </div>
        </div>
      )}

      {/* 4. Ultra-Subtle Static Plaster / Cotton Paper Micro-Grain (Zero Flicker) */}
      <div
        className="absolute inset-0"
        style={{
          filter: `url(#${grainFilterId})`,
          opacity: isDay ? 0.032 : isSunset ? 0.042 : 0.036,
          mixBlendMode: isDay ? "multiply" : "soft-light",
        }}
      />
    </div>
  );

  return (
    <BackgroundFrame
      ref={rootRef}
      name="window-blinds"
      live={isLive}
      mask={mask}
      focus={focus}
      css={WINDOW_BLINDS_CSS}
      className={className}
      style={style}
      layer={layer}
    >
      {children}
    </BackgroundFrame>
  );
}
