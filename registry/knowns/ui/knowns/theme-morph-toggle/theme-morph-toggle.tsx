"use client";
/** @registry name="theme-morph-toggle" type="ui" title="Theme Morph Toggle" description="Tactile light and dark theme toggle featuring an orbital eclipse SVG morph between sun and crescent moon, atmospheric day and night pill track with micro-clouds and stars, pill/medallion/labeled variants, and radial clip-path View Transitions with instant reduced-motion fallback." */

/**
 * Physical metaphor: a machined celestial switch where a sunlit sky pill with a golden sun orb
 * glides into a nocturnal starfield with an eclipsed crescent moon, accompanied by a radial View Transition reveal.
 * Minimal state invariant: `dark` (derived from controlled `theme` or uncontrolled localStorage state)
 * drives the SVG eclipse coordinates, atmospheric backdrop, and sliding medallion in one continuous gesture.
 */
import { useEffect, useId, useState, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { MOTION } from "@/registry/knowns/lib/knowns/motion-utils";
import {
  originFromEvent,
  resolveTheme,
  themeScript,
  transitionTheme,
  type Theme,
} from "../theme-toggle";
import {
  flipResolvedTheme,
  MORPH_TRACK,
  morphAriaLabel,
  orbitalRays,
  toRevealVariant,
  type ThemeMorphReveal,
  type ThemeMorphSize,
  type ThemeMorphVariant,
} from "./theme-morph-utils";

export { themeScript };
export type { Theme, ThemeMorphReveal, ThemeMorphSize, ThemeMorphVariant };

const RAYS = orbitalRays(8, 12, 12, 7.6, 9.8);

/* ── Orbital Eclipse SVG Icon ── */

export interface EclipseOrbIconProps {
  dark: boolean;
  className?: string;
}

/**
 * Sun-to-moon orbital eclipse morph:
 * - Light: radiant core disc surrounded by 8 orbital sun rays.
 * - Dark: rays rotate and retract along stroke-dashoffset while an eclipse mask glides diagonally
 *   to carve a luminous crescent moon, accompanied by twin 4-point star sparkles.
 * Paired --kn-dur-glide / --kn-ease-glide (motion-guard G14), zero scale < 0.8 (G8).
 */
export function EclipseOrbIcon({ dark, className }: EclipseOrbIconProps) {
  const maskId = `kn-eclipse-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const glide = "transition-transform duration-(--kn-dur-glide) ease-(--kn-ease-glide) motion-reduce:transition-none";

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      data-slot="eclipse-orb-icon"
      data-dark={dark || undefined}
      className={cn("overflow-visible", className)}
    >
      <mask id={maskId}>
        <rect width="24" height="24" fill="#fff" />
        {/* Eclipse shadow disc gliding along an orbital diagonal to carve the crescent */}
        <circle
          cx="16.2"
          cy="7.8"
          r="5.7"
          fill="#000"
          className={glide}
          style={{
            transform: dark ? "translate(0px, 0px)" : "translate(10px, -10px)",
          }}
        />
      </mask>

      {/* Orbital sun rays: rotate and draw inward via stroke-dashoffset */}
      <g
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
        className={cn(
          "transition-[transform,opacity] duration-(--kn-dur-glide) ease-(--kn-ease-glide) motion-reduce:transition-none",
          dark ? "opacity-0" : "opacity-100",
        )}
        style={{
          transformOrigin: "12px 12px",
          transform: dark ? "rotate(-45deg) scale(0.84)" : "rotate(0deg) scale(1)",
        }}
      >
        {RAYS.map((ray) => (
          <line
            key={ray.angle}
            x1={ray.x1}
            y1={ray.y1}
            x2={ray.x2}
            y2={ray.y2}
            pathLength={1}
            strokeDasharray="1"
            className="transition-[stroke-dashoffset] duration-(--kn-dur) ease-(--kn-ease-out) motion-reduce:transition-none"
            style={{ strokeDashoffset: dark ? 1 : 0 }}
          />
        ))}
      </g>

      {/* Core celestial body: sun disc expands into full crescent moon */}
      <circle
        cx="12"
        cy="12"
        r="4.7"
        fill="currentColor"
        mask={`url(#${maskId})`}
        className={glide}
        style={{
          transformOrigin: "12px 12px",
          transform: dark ? "scale(1.64) rotate(-14deg)" : "scale(1) rotate(0deg)",
        }}
      />

      {/* Crisp 4-point star sparkles visible in dark mode */}
      <g
        fill="currentColor"
        className={cn(
          "transition-[opacity,transform] duration-(--kn-dur) ease-(--kn-ease-out) motion-reduce:transition-none",
          dark ? "opacity-95" : "opacity-0",
        )}
        style={{
          transformOrigin: "18.8px 6.4px",
          transform: dark ? "scale(1)" : "scale(0.82)",
        }}
      >
        <path d="M18.6 3.6c.15 1.15.6 1.6 1.75 1.75-1.15.15-1.6.6-1.75 1.75-.15-1.15-.6-1.6-1.75-1.75 1.15-.15 1.6-.6 1.75-1.75Z" />
        <circle cx="20.6" cy="9.2" r="0.7" />
      </g>
    </svg>
  );
}

/* ── Hooks ── */

function useSystemDark() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    if (typeof matchMedia !== "function") return;
    const mq = matchMedia("(prefers-color-scheme: dark)");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- match SSR first paint then read OS scheme
    setDark(mq.matches);
    const onChange = () => setDark(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return dark;
}

function readStoredTheme(key: string, fallback: Theme): Theme {
  try {
    const v = localStorage.getItem(key);
    return v === "light" || v === "dark" || v === "system" ? v : fallback;
  } catch {
    return fallback;
  }
}

/* ── Component ── */

const BUTTON_SIZE: Record<ThemeMorphSize, string> = {
  sm: "size-8 rounded-full [&_svg]:size-4 pointer-coarse:size-9",
  md: "size-9 rounded-full [&_svg]:size-[18px] pointer-coarse:size-10",
  lg: "size-11 rounded-full [&_svg]:size-5 pointer-coarse:size-11",
};

const LABELED_SIZE: Record<ThemeMorphSize, string> = {
  sm: "h-7 rounded-full px-2.5 text-[12px] [&_svg]:size-3.5 pointer-coarse:h-9",
  md: "h-8 rounded-full px-3 text-[13px] [&_svg]:size-4 pointer-coarse:h-10",
  lg: "h-9 rounded-full px-3.5 text-[13.5px] [&_svg]:size-[17px] pointer-coarse:h-11",
};

const ICON_SIZE: Record<ThemeMorphSize, string> = {
  sm: "size-3.5",
  md: "size-4",
  lg: "size-[18px]",
};

export interface ThemeMorphToggleProps {
  /** Controlled theme value. */
  theme?: Theme;
  /** Called synchronously inside the View Transition when toggled. */
  onThemeChange?: (next: "light" | "dark") => void;
  /** Uncontrolled initial theme before localStorage is read. Default "system". */
  defaultTheme?: Theme;
  /** Uncontrolled localStorage key. Default "theme". */
  storageKey?: string;
  /** Uncontrolled class toggled on <html>. Default "dark". */
  darkClass?: string;
  /** Visual presentation: tactile atmospheric pill, circular machined medallion, or labeled capsule. Default "pill". */
  variant?: ThemeMorphVariant;
  /** Control size (sm / md / lg). Default "md". */
  size?: ThemeMorphSize;
  /** Page reveal style via View Transitions API. Default "radial". */
  reveal?: ThemeMorphReveal;
  /** View Transition reveal duration in ms. Default 420 (MOTION.travel). */
  revealDuration?: number;
  /** Accessible label override. */
  "aria-label"?: string;
  disabled?: boolean;
  className?: string;
}

export function ThemeMorphToggle({
  theme,
  onThemeChange,
  defaultTheme = "system",
  storageKey = "theme",
  darkClass = "dark",
  variant = "pill",
  size = "md",
  reveal = "radial",
  revealDuration = MOTION.travel,
  "aria-label": ariaLabel,
  disabled = false,
  className,
}: ThemeMorphToggleProps) {
  const controlled = theme !== undefined;
  const [ownTheme, setOwnTheme] = useState<Theme>(defaultTheme);
  const [mounted, setMounted] = useState(false);
  const systemDark = useSystemDark();

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read localStorage after mount for SSR parity
    setMounted(true);
    if (!controlled) setOwnTheme(readStoredTheme(storageKey, defaultTheme));
  }, [controlled, storageKey, defaultTheme]);

  const current = controlled ? theme : ownTheme;
  const isDark = mounted ? resolveTheme(current, systemDark) === "dark" : current === "dark";

  useEffect(() => {
    if (controlled || !mounted) return;
    document.documentElement.classList.toggle(darkClass, isDark);
  }, [controlled, mounted, isDark, darkClass]);

  const next = flipResolvedTheme(current, systemDark);

  const applyTheme = () => {
    if (controlled) {
      flushSync(() => onThemeChange?.(next));
      return;
    }
    try {
      localStorage.setItem(storageKey, next);
    } catch {
      /* ignore private mode storage errors */
    }
    document.documentElement.classList.toggle(darkClass, next === "dark");
    flushSync(() => setOwnTheme(next));
    onThemeChange?.(next);
  };

  const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (disabled) return;
    const vtVariant = toRevealVariant(reveal);
    if (!vtVariant) {
      applyTheme();
      return;
    }
    void transitionTheme(applyTheme, {
      variant: vtVariant,
      duration: Math.max(120, Math.min(1200, revealDuration)),
      origin: originFromEvent(e),
    });
  };

  const label = ariaLabel ?? (mounted ? morphAriaLabel(isDark) : "Toggle theme");

  if (variant === "pill") {
    const geom = MORPH_TRACK[size];
    return (
      <button
        type="button"
        role="switch"
        aria-checked={isDark}
        aria-label={label}
        disabled={disabled}
        data-slot="theme-morph-toggle"
        data-variant="pill"
        data-theme={isDark ? "dark" : "light"}
        onClick={handleClick}
        style={{ width: geom.trackW, height: geom.trackH, padding: geom.pad }}
        className={cn(
          "relative inline-flex shrink-0 cursor-pointer items-center overflow-hidden rounded-full border",
          "transition-[background-color,border-color,box-shadow,transform] duration-(--kn-dur-slow) ease-(--kn-ease-out) active:scale-[.97] motion-reduce:transition-none",
          isDark
            ? "border-indigo-400/25 bg-slate-950 shadow-[inset_0_2px_6px_rgb(0_0_0/0.7),inset_0_-1px_0_rgb(255_255_255/0.08)]"
            : "border-sky-300/65 bg-sky-100/90 shadow-[inset_0_2px_5px_rgb(14_165_233/0.16),inset_0_-1px_1px_rgb(255_255_255/0.95)]",
          "disabled:cursor-not-allowed disabled:opacity-50",
          focusRing,
          className,
        )}
      >
        {/* Nocturnal starfield on left side of track */}
        <svg
          viewBox="0 0 28 24"
          fill="currentColor"
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute left-1.5 h-5 w-6 text-indigo-200/80 transition-[opacity,transform] duration-(--kn-dur-slow) ease-(--kn-ease-out) motion-reduce:transition-none",
            isDark ? "translate-y-0 opacity-100" : "-translate-y-1.5 opacity-0",
          )}
        >
          <path d="M8 5.5c.14 1 .54 1.4 1.54 1.54-1 .14-1.4.54-1.54 1.54-.14-1-.54-1.4-1.54-1.54 1-.14 1.4-.54 1.54-1.54Z" />
          <circle cx="15.5" cy="9.5" r="0.9" opacity="0.7" />
          <circle cx="6.5" cy="15.5" r="0.85" opacity="0.6" />
          <circle cx="13.5" cy="17.2" r="1.1" opacity="0.85" />
        </svg>

        {/* Sunlit minimal cloud silhouette on right side of track */}
        <svg
          viewBox="0 0 28 24"
          fill="currentColor"
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute right-1.5 h-5 w-6 text-white/90 transition-[opacity,transform] duration-(--kn-dur-slow) ease-(--kn-ease-out) motion-reduce:transition-none",
            isDark ? "translate-y-1.5 opacity-0" : "translate-y-0 opacity-100",
          )}
        >
          <path d="M9.5 17.5h11a3.2 3.2 0 0 0 .4-6.37A4.6 4.6 0 0 0 12 9.4a3.6 3.6 0 0 0-2.5 8.1Z" />
        </svg>

        {/* Sliding machined orb medallion */}
        <span
          aria-hidden="true"
          style={{
            width: geom.knob,
            height: geom.knob,
            transform: isDark ? `translateX(${geom.travel}px)` : "translateX(0px)",
          }}
          className={cn(
            "relative z-[1] grid place-items-center rounded-full border",
            "transition-[transform,background-color,border-color,box-shadow,color] duration-(--kn-dur-glide) ease-(--kn-ease-glide) motion-reduce:transition-none",
            isDark
              ? "border-indigo-300/20 bg-slate-800 text-indigo-200 shadow-[0_2px_6px_rgb(0_0_0/0.6),inset_0_1px_0_rgb(255_255_255/0.16)]"
              : "border-amber-200/80 bg-white text-amber-500 shadow-[0_2px_6px_rgb(245_158_11/0.24),0_1px_2px_rgb(0_0_0/0.08),inset_0_1px_0_rgb(255_255_255/1)]",
          )}
        >
          <EclipseOrbIcon dark={isDark} className={ICON_SIZE[size]} />
        </span>
      </button>
    );
  }

  if (variant === "labeled") {
    return (
      <button
        type="button"
        role="switch"
        aria-checked={isDark}
        aria-label={label}
        disabled={disabled}
        data-slot="theme-morph-toggle"
        data-variant="labeled"
        data-theme={isDark ? "dark" : "light"}
        onClick={handleClick}
        className={cn(
          "inline-flex shrink-0 cursor-pointer items-center gap-2 border font-medium",
          "transition-[background-color,border-color,color,box-shadow,transform] duration-(--kn-dur-fast) ease-(--kn-ease-out) active:scale-[.97] motion-reduce:transition-none",
          isDark
            ? "border-indigo-400/25 bg-slate-900 text-slate-100 shadow-[inset_0_1px_0_rgb(255_255_255/0.08)] hover:bg-slate-800"
            : "border-border bg-card text-foreground shadow-[0_1px_2px_rgb(0_0_0/0.06),inset_0_1px_0_rgb(255_255_255/0.9)] hover:bg-muted/60",
          "disabled:cursor-not-allowed disabled:opacity-50",
          LABELED_SIZE[size],
          focusRing,
          className,
        )}
      >
        <span className={isDark ? "text-indigo-300" : "text-amber-500"}>
          <EclipseOrbIcon dark={isDark} />
        </span>
        <span className="inline-block min-w-[34px] text-left tabular-nums">{isDark ? "Dark" : "Light"}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      aria-pressed={isDark}
      aria-label={label}
      disabled={disabled}
      data-slot="theme-morph-toggle"
      data-variant="button"
      data-theme={isDark ? "dark" : "light"}
      onClick={handleClick}
      className={cn(
        "relative inline-grid shrink-0 cursor-pointer place-items-center border",
        "transition-[background-color,border-color,color,box-shadow,transform] duration-(--kn-dur-fast) ease-(--kn-ease-out) active:scale-[.97] motion-reduce:transition-none",
        isDark
          ? "border-indigo-400/25 bg-slate-900 text-indigo-200 shadow-[0_2px_8px_rgb(0_0_0/0.4),inset_0_1px_0_rgb(255_255_255/0.12)] hover:bg-slate-800"
          : "border-amber-200/80 bg-white text-amber-500 shadow-[0_2px_6px_rgb(245_158_11/0.16),0_1px_2px_rgb(0_0_0/0.06),inset_0_1px_0_rgb(255_255_255/1)] hover:bg-amber-50/60",
        "disabled:cursor-not-allowed disabled:opacity-50",
        BUTTON_SIZE[size],
        focusRing,
        className,
      )}
    >
      <EclipseOrbIcon dark={isDark} />
    </button>
  );
}

export default ThemeMorphToggle;
