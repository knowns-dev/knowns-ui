"use client";
/** @registry name="weather-card" type="block" title="Weather card" description="An interactive 5-day weather forecast card with four cross-fading atmospheric sky layers (clear, cloudy, rain, storm), prefix and suffix preserving day morphing, staggered digit pop-in temperatures, animated outline weather icons, Celsius or Fahrenheit conversion, and a measured sliding forecast tab bar." */

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { EASE, MOTION } from "@/registry/knowns/lib/knowns/motion-utils";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import {
  DEFAULT_WEATHER_DAYS,
  WEATHER_SKIES,
  clampDayIndex,
  convertTemp,
  diffDigits,
  diffMorphText,
  nextTabIndex,
  rainStreaks,
  type WeatherForecastDay,
  type WeatherIconKind,
  type WeatherSky,
  type WeatherUnit,
} from "./weather-card-utils";

export {
  DEFAULT_WEATHER_DAYS,
  WEATHER_SKIES,
  clampDayIndex,
  convertTemp,
  diffDigits,
  diffMorphText,
  formatTemp,
  nextTabIndex,
  rainStreaks,
} from "./weather-card-utils";
export type {
  DigitPopSlot,
  RainStreak,
  TextMorphParts,
  WeatherForecastDay,
  WeatherIconKind,
  WeatherSky,
  WeatherUnit,
} from "./weather-card-utils";

export interface WeatherCardProps {
  /** City or location label shown at the top of the card. */
  place?: string;
  /** Forecast days rendered in the bottom tab strip. Defaults to a 5-day San Francisco forecast. */
  days?: readonly WeatherForecastDay[];
  /** Uncontrolled initial active day index. */
  defaultValue?: number;
  /** Controlled active day index. */
  value?: number;
  /** Fired whenever the active day index changes. */
  onValueChange?: (index: number) => void;
  /** Temperature unit ("C" or "F"). Input temperatures in `days` are in Celsius. */
  unit?: WeatherUnit;
  /** Pause ambient sky and weather icon animations. Also pauses automatically when offscreen. */
  paused?: boolean;
  className?: string;
}

const RAIN_STREAKS = rainStreaks(14);
const STORM_STREAKS = rainStreaks(20);

const CSS = `
@keyframes kn-wx-drift {
  0%, 100% { transform: translate3d(0px, 0px, 0); }
  50% { transform: translate3d(18px, -12px, 0); }
}
@keyframes kn-wx-drift-alt {
  0%, 100% { transform: translate3d(0px, 0px, 0); }
  50% { transform: translate3d(-18px, 12px, 0); }
}
@keyframes kn-wx-fall {
  from { transform: translate3d(0, -28px, 0); opacity: 0; }
  12% { opacity: 0.72; }
  85% { opacity: 0.56; }
  to { transform: translate3d(-14px, 290px, 0); opacity: 0; }
}
@keyframes kn-wx-flash {
  0%, 86%, 100% { opacity: 0; }
  88% { opacity: 0.34; }
  89.5% { opacity: 0.06; }
  91% { opacity: 0.24; }
  94% { opacity: 0; }
}
@keyframes kn-wx-spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
@keyframes kn-wx-float {
  0%, 100% { transform: translate3d(0, -3px, 0); }
  50% { transform: translate3d(0, 3px, 0); }
}
@keyframes kn-wx-flicker {
  0%, 72%, 100% { opacity: 1; }
  74% { opacity: 0.58; }
  76% { opacity: 1; }
  79% { opacity: 0.7; }
  82% { opacity: 1; }
}
@keyframes kn-wx-drop {
  0% { transform: translate3d(0, -3px, 0); opacity: 0; }
  22% { opacity: 0.92; }
  82% { opacity: 0.82; }
  100% { transform: translate3d(-1px, 7px, 0); opacity: 0; }
}
@keyframes kn-wx-digit-in {
  from { opacity: 0; transform: translate3d(0, 8px, 0); filter: blur(2px); }
  to { opacity: 1; transform: translate3d(0, 0, 0); filter: blur(0px); }
}
@keyframes kn-wx-text-in {
  from { opacity: 0; transform: translate3d(0, 4px, 0); filter: blur(2px); }
  to { opacity: 1; transform: translate3d(0, 0, 0); filter: blur(0px); }
}
@keyframes kn-wx-text-out {
  from { opacity: 1; transform: translate3d(0, 0, 0); filter: blur(0px); }
  to { opacity: 0; transform: translate3d(0, -4px, 0); filter: blur(2px); }
}
@keyframes kn-wx-morph-in {
  from { opacity: 0; filter: blur(2px); }
  to { opacity: 1; filter: blur(0px); }
}
@keyframes kn-wx-morph-out {
  from { opacity: 1; filter: blur(0px); }
  to { opacity: 0; filter: blur(2px); }
}
.kn-wx-blob-a { animation: kn-wx-drift 16s var(--kn-ease-inout, cubic-bezier(0.65, 0, 0.35, 1)) infinite; }
.kn-wx-blob-b { animation: kn-wx-drift-alt 20.8s var(--kn-ease-inout, cubic-bezier(0.65, 0, 0.35, 1)) infinite; }
.kn-wx-streak { animation: kn-wx-fall 800ms linear infinite; }
.kn-wx-flash { animation: kn-wx-flash 7s var(--kn-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) infinite; }
.kn-wx-sun { transform-origin: 24px 24px; animation: kn-wx-spin 30s linear infinite; }
.kn-wx-cloud { animation: kn-wx-float 4s var(--kn-ease-inout, cubic-bezier(0.65, 0, 0.35, 1)) infinite; }
.kn-wx-bolt { animation: kn-wx-flicker 6s var(--kn-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) infinite; }
.kn-wx-drop-0 { animation: kn-wx-drop 1100ms linear 0ms infinite; }
.kn-wx-drop-1 { animation: kn-wx-drop 1100ms linear -360ms infinite; }
.kn-wx-drop-2 { animation: kn-wx-drop 1100ms linear -720ms infinite; }
.kn-wx-digit-in { animation: kn-wx-digit-in var(--kn-dur-glide, 410ms) var(--kn-ease-glide, ${EASE.glide}) both; }
.kn-wx-text-in { animation: kn-wx-text-in var(--kn-dur, 180ms) var(--kn-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) both; }
.kn-wx-text-out { animation: kn-wx-text-out var(--kn-dur, 180ms) var(--kn-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) both; }
.kn-wx-morph-in { animation: kn-wx-morph-in var(--kn-dur, 180ms) var(--kn-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) both; }
.kn-wx-morph-out { animation: kn-wx-morph-out var(--kn-dur, 180ms) var(--kn-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) both; }
.kn-wx[data-paused="true"] .kn-wx-anim,
.kn-wx [data-sky-active="false"] .kn-wx-anim,
.kn-wx [data-icon-active="false"] .kn-wx-anim {
  animation-play-state: paused !important;
}
@media (prefers-reduced-motion: reduce) {
  .kn-wx .kn-wx-anim,
  .kn-wx .kn-wx-digit-in,
  .kn-wx .kn-wx-text-in,
  .kn-wx .kn-wx-text-out,
  .kn-wx .kn-wx-morph-in,
  .kn-wx .kn-wx-morph-out {
    animation: none !important;
    transition: none !important;
  }
  .kn-wx .kn-wx-rain-layer,
  .kn-wx .kn-wx-flash-layer {
    display: none !important;
  }
}
`;

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Tracks the previous value and revision count synchronously during render without triggering mount effects. */
function useValueHistory<T>(value: T): { prev: T; curr: T; rev: number } {
  const [state, setState] = useState<{ prev: T; curr: T; rev: number }>({ prev: value, curr: value, rev: 0 });
  if (state.curr !== value) {
    const next = { prev: state.curr, curr: value, rev: state.rev + 1 };
    setState(next);
    return next;
  }
  return state;
}

/** Prefix/suffix-preserving text morph: anchors shared prefix/suffix and FLIP-glides the suffix horizontally. */
function MorphDayLabel({ value, paused }: { value: string; paused: boolean }) {
  const { prev, curr, rev } = useValueHistory(value);
  const parts = useMemo(() => diffMorphText(prev, curr), [prev, curr]);
  const textRef = useRef<HTMLSpanElement>(null);
  const suffixRef = useRef<HTMLSpanElement>(null);
  const prevRightRef = useRef<number | null>(null);

  useLayoutEffect(() => {
    const box = textRef.current;
    if (!box) return;
    const nextRight = box.getBoundingClientRect().right;
    const oldRight = prevRightRef.current;
    prevRightRef.current = nextRight;
    const suffixEl = suffixRef.current;
    if (rev === 0 || oldRight === null || !suffixEl || !parts.suffix || paused || prefersReducedMotion()) return;
    const dx = oldRight - nextRight;
    if (Math.abs(dx) < 0.5 || typeof suffixEl.animate !== "function") return;
    const anim = suffixEl.animate([{ transform: `translate3d(${dx}px, 0, 0)` }, { transform: "translate3d(0px, 0, 0)" }], {
      duration: MOTION.slow,
      easing: EASE.out,
    });
    return () => anim.cancel();
  }, [curr, rev, parts.suffix, paused]);

  if (rev === 0 || !parts.changed) {
    return (
      <p className="text-[12px] leading-[16px] text-white/80">
        <span ref={textRef} className="inline-block">
          {curr}
        </span>
      </p>
    );
  }

  return (
    <p className="text-[12px] leading-[16px] text-white/80">
      <span className="sr-only">{curr}</span>
      <span ref={textRef} aria-hidden="true" className="inline-flex items-baseline whitespace-pre">
        {parts.prefix && <span>{parts.prefix}</span>}
        <span className="relative inline-block align-baseline">
          {parts.prevMid && (
            <span key={`out-${rev}`} className="kn-wx-morph-out pointer-events-none absolute top-0 left-0 whitespace-nowrap select-none">
              {parts.prevMid}
            </span>
          )}
          <span key={`in-${rev}`} className="kn-wx-morph-in inline-block whitespace-nowrap">
            {parts.nextMid}
          </span>
        </span>
        {parts.suffix && (
          <span ref={suffixRef} className="inline-block">
            {parts.suffix}
          </span>
        )}
      </span>
    </p>
  );
}

/** Staggered digit pop-in where unchanged leading digits remain static. */
function DigitPopText({ value, className }: { value: string; className?: string }) {
  const { prev, curr, rev } = useValueHistory(value);
  const slots = useMemo(() => (rev === 0 ? diffDigits(curr, curr) : diffDigits(prev, curr)), [prev, curr, rev]);

  return (
    <span className={cn("inline-flex items-baseline tabular-nums", className)} aria-hidden="true">
      {slots.map((slot) => (
        <span
          key={slot.changed ? `${slot.index}-${rev}` : `static-${slot.index}-${slot.char}`}
          className={cn("inline-block", slot.changed && "kn-wx-digit-in")}
          style={slot.changed && slot.delayMs > 0 ? { animationDelay: `${slot.delayMs}ms` } : undefined}
        >
          {slot.char}
        </span>
      ))}
    </span>
  );
}

/** Vertical text swap for weather condition label with fixed line box (zero CLS). */
function ConditionSwapText({ value }: { value: string }) {
  const { prev, curr, rev } = useValueHistory(value);
  if (rev === 0 || prev === curr) {
    return <p className="mt-1 h-[20px] text-[13px] leading-[20px] text-white/95">{curr}</p>;
  }
  return (
    <p className="relative mt-1 grid h-[20px] overflow-hidden text-[13px] leading-[20px] text-white/95">
      <span className="sr-only">{curr}</span>
      <span key={`out-${rev}`} aria-hidden="true" className="kn-wx-text-out pointer-events-none col-start-1 row-start-1 truncate select-none">
        {prev}
      </span>
      <span key={`in-${rev}`} aria-hidden="true" className="kn-wx-text-in col-start-1 row-start-1 truncate">
        {curr}
      </span>
    </p>
  );
}

/** Crisp 48x48 hero weather icons (stroke-width 2.1). */
function HeroWeatherGlyph({ kind }: { kind: WeatherIconKind }) {
  if (kind === "sun") {
    return (
      <svg viewBox="0 0 48 48" className="kn-wx-anim kn-wx-sun size-12" fill="none" stroke="#ffd75e" strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="24" cy="24" r="9.2" fill="rgba(255, 215, 94, 0.14)" />
        <path d="M24 6.5v4.2M24 37.3v4.2M6.5 24h4.2M37.3 24h4.2M11.6 11.6l3 3M33.4 33.4l3 3M36.4 11.6l-3 3M14.6 33.4l-3 3" />
      </svg>
    );
  }
  if (kind === "cloud") {
    return (
      <svg viewBox="0 0 48 48" className="kn-wx-anim kn-wx-cloud size-12" fill="none" stroke="#ffffff" strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path
          fill="rgba(255, 255, 255, 0.1)"
          d="M15 35h19c3.3 0 6-2.7 6-6 0-3-2.2-5.5-5.1-5.9C34.2 17.4 29.3 13 23.4 13c-5.4 0-9.9 3.7-11.2 8.7C8.7 22.3 6 25.3 6 28.9 6 32.3 9.6 35 15 35Z"
        />
      </svg>
    );
  }
  if (kind === "rain") {
    return (
      <svg viewBox="0 0 48 48" className="size-12 overflow-visible" fill="none" stroke="#ffffff" strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <g className="kn-wx-anim kn-wx-cloud">
          <path
            fill="rgba(255, 255, 255, 0.1)"
            d="M15 30h19c3.3 0 6-2.6 6-5.8 0-2.9-2.2-5.3-5.1-5.7C34.2 13 29.3 9 23.4 9c-5.4 0-9.9 3.5-11.2 8.4C8.7 18 6 20.9 6 24.3 6 27.6 9.6 30 15 30Z"
          />
        </g>
        <rect x="16.2" y="34" width="2.5" height="7" rx="1.25" fill="rgba(255, 255, 255, 0.9)" stroke="none" className="kn-wx-anim kn-wx-drop-0" />
        <rect x="22.8" y="34" width="2.5" height="7" rx="1.25" fill="rgba(255, 255, 255, 0.9)" stroke="none" className="kn-wx-anim kn-wx-drop-1" />
        <rect x="29.4" y="34" width="2.5" height="7" rx="1.25" fill="rgba(255, 255, 255, 0.9)" stroke="none" className="kn-wx-anim kn-wx-drop-2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 48" className="kn-wx-anim kn-wx-bolt size-12" fill="none" stroke="#ffd75e" strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path fill="rgba(255, 215, 94, 0.18)" d="M26.5 8 13.5 26.5h10L21.5 40 34.5 21.5h-10L26.5 8Z" />
    </svg>
  );
}

/** Crisp 16x16 forecast tab icons. */
function TabWeatherGlyph({ kind, active }: { kind: WeatherIconKind; active: boolean }) {
  const stroke = kind === "sun" || kind === "bolt" ? (active ? "#ffd75e" : "rgba(255, 215, 94, 0.8)") : "currentColor";
  if (kind === "sun") {
    return (
      <svg viewBox="0 0 24 24" className="size-4 shrink-0" fill="none" stroke={stroke} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2.8v2.2M12 19v2.2M2.8 12H5M19 12h2.2M5.5 5.5l1.6 1.6M16.9 16.9l1.6 1.6M18.5 5.5l-1.6 1.6M7.1 16.9l-1.6 1.6" />
      </svg>
    );
  }
  if (kind === "cloud") {
    return (
      <svg viewBox="0 0 24 24" className="size-4 shrink-0" fill="none" stroke={stroke} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M7.5 18h9.2a3.3 3.3 0 0 0 .5-6.56A5.5 5.5 0 0 0 6.7 9.8 3.6 3.6 0 0 0 7.5 18Z" />
      </svg>
    );
  }
  if (kind === "rain") {
    return (
      <svg viewBox="0 0 24 24" className="size-4 shrink-0" fill="none" stroke={stroke} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M7.5 14.5h9.2a3.1 3.1 0 0 0 .5-6.15A5.2 5.2 0 0 0 6.8 7a3.4 3.4 0 0 0 .7 7.5Z" />
        <path d="M9 17.8v2.4M12.5 18.4v2.4M16 17.8v2.4" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="size-4 shrink-0" fill="none" stroke={stroke} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M13.5 3 6.5 13H12l-1.5 8 7-10H12l1.5-8Z" />
    </svg>
  );
}

const ICON_KINDS: readonly WeatherIconKind[] = ["sun", "cloud", "rain", "bolt"] as const;

/** Four cross-fading atmospheric sky layers stacked behind the card content. */
function SkyBackdrop({ activeSky }: { activeSky: WeatherSky }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
      {WEATHER_SKIES.map((sky) => {
        const active = sky === activeSky;
        return (
          <div
            key={sky}
            data-sky={sky}
            data-sky-active={active ? "true" : "false"}
            className={cn(
              "absolute inset-0 transition-opacity duration-(--kn-dur-celebrate) ease-(--kn-ease-inout)",
              active ? "opacity-100" : "opacity-0",
            )}
            style={{
              background:
                sky === "clear"
                  ? "linear-gradient(180deg, #1f6fd1 0%, #2f7fdb 55%, #3b8ae0 100%)"
                  : sky === "cloudy"
                    ? "linear-gradient(180deg, #4e6a85 0%, #7a91a8 100%)"
                    : sky === "rain"
                      ? "linear-gradient(180deg, #3f5266 0%, #5f7388 100%)"
                      : "linear-gradient(180deg, #323b47 0%, #56616e 100%)",
            }}
          >
            {sky === "clear" && (
              <>
                <div
                  className="kn-wx-anim kn-wx-blob-a absolute -right-12 -bottom-14 size-56 rounded-full"
                  style={{ background: "radial-gradient(circle, rgba(255,200,120,0.34) 0%, rgba(255,200,120,0) 70%)" }}
                />
                <div
                  className="kn-wx-anim kn-wx-blob-b absolute -top-12 -left-12 size-52 rounded-full"
                  style={{ background: "radial-gradient(circle, rgba(110,190,255,0.32) 0%, rgba(110,190,255,0) 70%)" }}
                />
              </>
            )}

            {sky === "cloudy" && (
              <>
                <div
                  className="kn-wx-anim kn-wx-blob-a absolute -top-8 -left-14 h-36 w-64 rounded-full"
                  style={{ background: "radial-gradient(ellipse at center, rgba(255,255,255,0.24) 0%, rgba(255,255,255,0) 72%)" }}
                />
                <div
                  className="kn-wx-anim kn-wx-blob-b absolute -right-14 bottom-12 h-32 w-60 rounded-full"
                  style={{ background: "radial-gradient(ellipse at center, rgba(220,235,248,0.2) 0%, rgba(220,235,248,0) 72%)" }}
                />
              </>
            )}

            {sky === "rain" && (
              <>
                <div
                  className="kn-wx-anim kn-wx-blob-a absolute -top-10 right-0 h-40 w-56 rounded-full"
                  style={{ background: "radial-gradient(ellipse at center, rgba(180,210,236,0.22) 0%, rgba(180,210,236,0) 72%)" }}
                />
                <div className="kn-wx-rain-layer absolute -inset-x-4 -inset-y-6 rotate-[8deg]">
                  {RAIN_STREAKS.map((streak, i) => (
                    <span
                      key={i}
                      className="kn-wx-anim kn-wx-streak absolute top-0 block w-[1.25px] rounded-full bg-white/45"
                      style={{
                        left: `${streak.leftPct}%`,
                        height: `${streak.heightPx}px`,
                        animationDelay: `${streak.delaySec}s`,
                      }}
                    />
                  ))}
                </div>
              </>
            )}

            {sky === "storm" && (
              <>
                <div
                  className="kn-wx-anim kn-wx-blob-b absolute -top-10 -left-10 h-44 w-64 rounded-full"
                  style={{ background: "radial-gradient(ellipse at center, rgba(132,154,180,0.22) 0%, rgba(132,154,180,0) 72%)" }}
                />
                <div className="kn-wx-rain-layer absolute -inset-x-4 -inset-y-6 rotate-[8deg]">
                  {STORM_STREAKS.map((streak, i) => (
                    <span
                      key={i}
                      className="kn-wx-anim kn-wx-streak absolute top-0 block w-[1.25px] rounded-full bg-white/50"
                      style={{
                        left: `${streak.leftPct}%`,
                        height: `${streak.heightPx}px`,
                        animationDelay: `${streak.delaySec}s`,
                      }}
                    />
                  ))}
                </div>
                <div
                  className="kn-wx-flash-layer kn-wx-anim kn-wx-flash absolute inset-0"
                  style={{ background: "radial-gradient(circle at 74% 22%, rgba(255,244,210,0.75) 0%, rgba(220,235,255,0.28) 48%, rgba(255,255,255,0) 80%)" }}
                />
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function WeatherCard({
  place = "San Francisco",
  days = DEFAULT_WEATHER_DAYS,
  defaultValue = 0,
  value,
  onValueChange,
  unit = "C",
  paused = false,
  className,
}: WeatherCardProps) {
  const activeDays = days.length > 0 ? days : DEFAULT_WEATHER_DAYS;
  const isControlled = value !== undefined;
  const [uncontrolledIndex, setUncontrolledIndex] = useState(() => clampDayIndex(defaultValue, activeDays.length));
  const activeIndex = clampDayIndex(isControlled ? value : uncontrolledIndex, activeDays.length);
  const current = activeDays[activeIndex] ?? DEFAULT_WEATHER_DAYS[0]!;

  const rootRef = useRef<HTMLDivElement>(null);
  const tabGridRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const pillRef = useRef<HTMLDivElement>(null);
  const pillReadyRef = useRef(false);
  const [inView, setInView] = useState(true);

  const baseId = useId();
  const panelId = `${baseId}-panel`;
  const tabIdOf = (i: number) => `${baseId}-tab-${i}`;

  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInView(entry.isIntersecting);
      },
      { threshold: 0.05 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const effectivePaused = Boolean(paused || !inView);

  const selectIndex = (nextIdx: number) => {
    const clamped = clampDayIndex(nextIdx, activeDays.length);
    if (!isControlled) setUncontrolledIndex(clamped);
    if (clamped !== activeIndex) onValueChange?.(clamped);
  };

  // Measure active tab and position sliding pill; snap on initial mount & resize, glide on selection changes.
  useLayoutEffect(() => {
    const pill = pillRef.current;
    const activeTab = tabRefs.current[activeIndex];
    if (!pill || !activeTab) return;

    const placePill = (animate: boolean) => {
      const width = activeTab.offsetWidth;
      const left = activeTab.offsetLeft;
      if (width <= 0) return;
      if (!animate || prefersReducedMotion()) {
        pill.style.transition = "none";
      } else {
        pill.style.transition = "";
      }
      pill.style.width = `${width}px`;
      pill.style.transform = `translate3d(${left}px, 0, 0)`;
    };

    placePill(pillReadyRef.current);
    pillReadyRef.current = true;
  }, [activeIndex, activeDays.length]);

  useEffect(() => {
    const grid = tabGridRef.current;
    if (!grid || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      const pill = pillRef.current;
      const activeTab = tabRefs.current[activeIndex];
      if (!pill || !activeTab) return;
      const width = activeTab.offsetWidth;
      if (width <= 0) return;
      pill.style.transition = "none";
      pill.style.width = `${width}px`;
      pill.style.transform = `translate3d(${activeTab.offsetLeft}px, 0, 0)`;
    });
    observer.observe(grid);
    return () => observer.disconnect();
  }, [activeIndex]);

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const next = nextTabIndex(index, event.key, activeDays.length);
    if (next === null) return;
    event.preventDefault();
    selectIndex(next);
    tabRefs.current[next]?.focus();
  };

  const tempNum = convertTemp(current.temp, unit);
  const highNum = convertTemp(current.high, unit);
  const lowNum = convertTemp(current.low, unit);
  const tabCount = activeDays.length;

  const initialPillStyle: CSSProperties = {
    width: `${100 / tabCount}%`,
    transform: `translate3d(${activeIndex * 100}%, 0, 0)`,
  };

  return (
    <div
      ref={rootRef}
      data-slot="weather-card"
      data-sky={current.sky}
      data-paused={effectivePaused ? "true" : undefined}
      className={cn(
        "kn-wx relative isolate w-[300px] max-w-full overflow-hidden rounded-[27px] text-white antialiased select-none",
        "shadow-[0_0_0_1px_rgba(0,0,0,0.04),0_8px_32px_-4px_rgba(0,0,0,0.14),0_1px_3px_0_rgba(0,0,0,0.06)]",
        "dark:shadow-[0_0_0_1px_rgba(255,255,255,0.06),0_8px_32px_-4px_rgba(0,0,0,0.5)]",
        className,
      )}
    >
      <style href="kn-wx" precedence="default">
        {CSS}
      </style>

      <SkyBackdrop activeSky={current.sky} />

      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={tabIdOf(activeIndex)}
        className="relative z-10 p-6 pb-0"
      >
        <p className="truncate text-[16px] leading-[22px] font-medium tracking-[-0.01em] text-white">
          {place}
        </p>

        <MorphDayLabel value={current.day} paused={effectivePaused} />

        <div className="mt-2 flex items-center justify-between gap-3">
          <div className="flex items-start text-[60px] leading-[70px] font-medium tracking-[-0.03em] tabular-nums">
            <span className="sr-only">
              {tempNum} degrees {unit === "F" ? "Fahrenheit" : "Celsius"}
            </span>
            <DigitPopText value={String(tempNum)} />
            <span aria-hidden="true">°</span>
          </div>

          <div className="relative grid size-16 shrink-0 place-items-center" aria-hidden="true">
            {ICON_KINDS.map((kind) => {
              const active = kind === current.icon;
              return (
                <div
                  key={kind}
                  data-icon-active={active ? "true" : "false"}
                  className={cn(
                    "col-start-1 row-start-1 grid size-16 place-items-center transition-[opacity,transform,filter] duration-(--kn-dur-slow) ease-(--kn-ease-inout)",
                    active ? "scale-100 opacity-100 blur-none" : "pointer-events-none scale-[0.84] opacity-0 blur-[2px]",
                  )}
                >
                  <HeroWeatherGlyph kind={kind} />
                </div>
              );
            })}
          </div>
        </div>

        <ConditionSwapText value={current.condition} />

        <p className="mt-0.5 whitespace-nowrap text-[12px] leading-[16px] text-white/80 tabular-nums">
          <span className="sr-only">
            High {highNum} degrees, Low {lowNum} degrees
          </span>
          <span aria-hidden="true">
            H:<DigitPopText value={String(highNum)} />° L:<DigitPopText value={String(lowNum)} />°
          </span>
        </p>
      </div>

      <div className="relative z-10 m-[16px_12px_12px] rounded-[15px] bg-black/16 p-[3px]">
        <div
          ref={tabGridRef}
          role="tablist"
          aria-label="Forecast days"
          className="relative grid"
          style={{ gridTemplateColumns: `repeat(${tabCount}, minmax(0, 1fr))` }}
        >
          <div
            ref={pillRef}
            data-slot="weather-card-pill"
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 left-0 rounded-[12px] bg-white/20 transition-transform duration-(--kn-dur-slow) ease-(--kn-ease-out)"
            style={initialPillStyle}
          />
          {activeDays.map((day, i) => {
            const active = i === activeIndex;
            return (
              <button
                key={`${day.shortDay}-${i}`}
                ref={(el) => {
                  tabRefs.current[i] = el;
                }}
                id={tabIdOf(i)}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={panelId}
                aria-label={`${day.day}, ${day.condition}, ${convertTemp(day.temp, unit)}°${unit}`}
                tabIndex={active ? 0 : -1}
                onClick={() => selectIndex(i)}
                onKeyDown={(e) => handleTabKeyDown(e, i)}
                className={cn(
                  "relative z-10 flex h-12 cursor-pointer flex-col items-center justify-center gap-1 rounded-[12px] text-[12px] leading-[14px] font-medium",
                  "transition-[color,transform] duration-(--kn-dur-fast) ease-(--kn-ease-out) active:scale-[.97]",
                  "focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white/90",
                  active ? "text-white" : "text-white/75 hover:text-white/95",
                )}
              >
                <TabWeatherGlyph kind={day.icon} active={active} />
                <span aria-hidden="true">{day.shortDay}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default WeatherCard;
