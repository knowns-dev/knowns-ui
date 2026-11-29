"use client";
/** @registry name="countdown" type="ui" title="Countdown" description="A countdown to a moment, in days, hours, minutes and seconds. Only the digit that changes moves: the old one leaves downward and the new one comes in from above, or it flips like a split-flap board. A carry runs from the right, nothing plays on first render, reduced motion swaps instantly, and a screen reader reads the time left to the minute." */

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type Ref } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { EASE, MOTION, prefersReducedMotion } from "@/registry/knowns/lib/knowns/motion";
import { ALL_UNITS, DEFAULT_LABELS, carryDelays, flatDigits, secondsLeft, splitSeconds, spokenRemaining, toMillis, type CountdownUnit } from "./countdown-utils";

export type { CountdownUnit } from "./countdown-utils";

export interface CountdownProps {
  /** The moment it counts to: a Date, or ms since the epoch. */
  to: Date | number;
  /** Which units to show, largest first. The largest one takes everything above it. Default all four. */
  units?: CountdownUnit[];
  /** "roll" (default): the old digit leaves downward and the new one comes in from above. "flip": a split-flap board. */
  variant?: "roll" | "flip";
  /** Default "md". "lg" and "display" shrink with a narrow window; "display" is for a hero. */
  size?: "sm" | "md" | "lg" | "display";
  /** A caption under each unit. `true` (default) uses Days, Hours, Minutes, Seconds; pass your own words or `false` for none. */
  labels?: boolean | Partial<Record<CountdownUnit, string>>;
  /** Show a colon between the units. Default false. */
  separators?: boolean;
  /** Called once when the time runs out, or on mount when `to` has already passed. */
  onDone?: () => void;
  /** A fixed clock in ms, for tests and screenshots. Without it the countdown follows the visitor's clock. */
  now?: number;
  /** Shown instead of the digits until the browser's clock is read, so the server and the browser agree. Default "--". */
  placeholder?: string;
  className?: string;
}

// `tile` is the corner radius of a split-flap tile: it grows with the tile, in px.
const SIZE = {
  sm: { digit: "text-[20px]", label: "text-[11px]", gap: "gap-3", tile: "[--kn-countdown-tile:4px]" },
  md: { digit: "text-[28px]", label: "text-[12px]", gap: "gap-4", tile: "[--kn-countdown-tile:6px]" },
  lg: { digit: "text-[clamp(1.75rem,8.5vw,2.75rem)]", label: "text-[12.5px]", gap: "gap-[clamp(0.375rem,2.5vw,1.25rem)]", tile: "[--kn-countdown-tile:8px]" },
  display: { digit: "text-[clamp(2.75rem,9vw,6.5rem)]", label: "text-[13px]", gap: "gap-[clamp(0.75rem,3vw,2.5rem)]", tile: "[--kn-countdown-tile:12px]" },
} as const;

const TRAVEL = 8; // px, how far a rolling digit moves

/**
 * Whole seconds left, read from the browser's clock four times a second; the component renders only when the number
 * changes. `null` on the server and while the page hydrates (no clock yet), unless `now` fixes the time.
 */
function useSecondsLeft(target: number, now: number | undefined): number | null {
  const subscribe = useCallback(
    (tick: () => void) => {
      if (now !== undefined) return () => {};
      const iv = window.setInterval(() => {
        tick();
        if (Date.now() >= target) window.clearInterval(iv);
      }, 250);
      return () => window.clearInterval(iv);
    },
    [target, now],
  );
  return useSyncExternalStore(
    subscribe,
    () => secondsLeft(target, now ?? Date.now()),
    () => (now === undefined ? null : secondsLeft(target, now)),
  );
}

/**
 * One digit's change, taken up during the render that brings the new digit: `from` is the digit that is leaving while it
 * animates, and `null` at rest, on first render, with reduced motion and where the Web Animations API is missing.
 */
function useTurn(digit: string, delay: number) {
  const [turn, setTurn] = useState<{ digit: string; from: string | null; delay: number; id: number }>({ digit, from: null, delay: 0, id: 0 });
  if (turn.digit !== digit) {
    const moves = !prefersReducedMotion() && typeof Element !== "undefined" && typeof Element.prototype.animate === "function";
    setTurn({ digit, from: moves ? turn.digit : null, delay, id: turn.id + 1 });
  }
  const settle = useCallback((id: number) => setTurn((t) => (t.id === id ? { ...t, from: null } : t)), []);
  return [turn, settle] as const;
}

/** One rolling digit: the old one leaves downward and fades, the new one comes in from above, the way a number counting down turns. */
function RollDigit({ digit, delay }: { digit: string; delay: number }) {
  const [turn, settle] = useTurn(digit, delay);
  const outRef = useRef<HTMLSpanElement>(null);
  const inRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const a = outRef.current;
    const b = inRef.current;
    if (turn.from === null || !a || !b) return;
    const opts = { duration: MOTION.base, easing: EASE.out, delay: turn.delay, fill: "both" as const };
    const out = a.animate([{ transform: "translateY(0)", opacity: 1 }, { transform: `translateY(${TRAVEL}px)`, opacity: 0 }], opts);
    const inn = b.animate([{ transform: `translateY(-${TRAVEL}px)`, opacity: 0 }, { transform: "translateY(0)", opacity: 1 }], opts);
    inn.onfinish = () => settle(turn.id);
    // A turn cut short by the next one rejects `finished`; that is expected, not an error.
    out.finished?.catch(() => {});
    inn.finished?.catch(() => {});
    return () => {
      inn.onfinish = null;
      out.cancel();
      inn.cancel();
    };
  }, [turn, settle]);

  const rolling = turn.from !== null;
  return (
    <span data-digit={digit} className="relative inline-block h-[1.15em] w-[0.62em] overflow-clip text-center align-bottom leading-[1.15]">
      {/* The resting digit holds the width; while it rolls, the old and the new sit over it. */}
      <span className={rolling ? "invisible" : undefined}>{digit}</span>
      {rolling && (
        <>
          <span ref={outRef} className="absolute inset-0">{turn.from}</span>
          <span ref={inRef} className="absolute inset-0 opacity-0">{digit}</span>
        </>
      )}
    </span>
  );
}

/** One half of a digit: the top or the bottom of the glyph, cropped, on the tile's own surface so a turning flap hides what is behind it. */
function Half({ digit, which, origin, ref }: { digit: string; which: "top" | "bottom"; origin?: CSSProperties["transformOrigin"]; ref?: Ref<HTMLSpanElement> }) {
  return (
    <span ref={ref} style={origin ? { transformOrigin: origin } : undefined} className={cn("absolute inset-x-0 block h-1/2 overflow-hidden bg-card [backface-visibility:hidden]", which === "top" ? "top-0 rounded-t-[var(--kn-countdown-tile)]" : "bottom-0 rounded-b-[var(--kn-countdown-tile)]")}>
      <span className={cn("block h-[1.15em] w-full text-center leading-[1.15]", which === "bottom" && "-translate-y-1/2")}>{digit}</span>
    </span>
  );
}

/** One split-flap tile. The top half folds down over the bottom, then the new bottom half falls into place. */
function FlipDigit({ digit, delay }: { digit: string; delay: number }) {
  const [turn, settle] = useTurn(digit, delay);
  const topRef = useRef<HTMLSpanElement>(null);
  const botRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const t = topRef.current;
    const b = botRef.current;
    if (turn.from === null || !t || !b) return;
    // Two quick halves: with the carry's delay the whole turn stays inside the slow tier.
    const half = MOTION.fast;
    const top = t.animate([{ transform: "rotateX(0deg)" }, { transform: "rotateX(-90deg)" }], { duration: half, easing: EASE.out, delay: turn.delay, fill: "both" });
    const bottom = b.animate([{ transform: "rotateX(90deg)" }, { transform: "rotateX(0deg)" }], { duration: half, easing: EASE.out, delay: turn.delay + half, fill: "both" });
    bottom.onfinish = () => settle(turn.id);
    top.finished?.catch(() => {});
    bottom.finished?.catch(() => {});
    return () => {
      bottom.onfinish = null;
      top.cancel();
      bottom.cancel();
    };
  }, [turn, settle]);

  const flipping = turn.from !== null;
  return (
    <span data-digit={digit} className="relative inline-block h-[1.15em] w-[0.7em] rounded-[var(--kn-countdown-tile)] bg-card text-center align-bottom leading-[1.15] shadow-[0_0_0_1px_var(--border)] [perspective:6em]">
      {/* Resting: the whole digit. Flipping: the new top and the old bottom lie still while two flaps turn over them. */}
      {!flipping && <span>{digit}</span>}
      {turn.from !== null && (
        <>
          <Half digit={digit} which="top" />
          <Half digit={turn.from} which="bottom" />
          <Half ref={topRef} digit={turn.from} which="top" origin="50% 100%" />
          <Half ref={botRef} digit={digit} which="bottom" origin="50% 0%" />
        </>
      )}
      <span className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-border" />
    </span>
  );
}

/**
 * A countdown to a moment. Each digit is its own column and only the ones that change move: in "roll" the old digit leaves
 * downward and the new one comes in from above (8px, 180ms), in "flip" a split-flap folds over (240ms). A carry runs from
 * the right, at most 40ms behind. Nothing plays on first render. Reduced motion swaps the digits at once. The figures are
 * tabular with a fixed width per digit, so nothing shifts. It is a `timer`: a screen reader reads the time left to the
 * minute when you reach it, and is not interrupted on each tick.
 */
export function Countdown({ to, units = ALL_UNITS, variant = "roll", size = "md", labels = true, separators = false, onDone, now, placeholder = "--", className }: CountdownProps) {
  const total = useSecondsLeft(toMillis(to), now);
  const shownUnits = ALL_UNITS.filter((u) => units.includes(u));
  const parts = total === null ? null : splitSeconds(total, units);
  const digits = parts ? flatDigits(parts) : null;

  // The number before this one, so the carry knows which digits moved. Taken up during render, once per change.
  const [seen, setSeen] = useState<{ total: number | null; was: number | null }>({ total, was: null });
  if (seen.total !== total) setSeen({ total, was: seen.total });
  const was = seen.total !== total ? seen.total : seen.was;
  const delays = digits && was !== null ? carryDelays(flatDigits(splitSeconds(was, units)), digits) : null;

  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  });
  const done = total === 0;
  const fired = useRef(false);
  useEffect(() => {
    if (done && !fired.current) onDoneRef.current?.();
    fired.current = done;
  }, [done]);

  const captions = { ...DEFAULT_LABELS, ...(typeof labels === "object" ? labels : {}) };
  const s = SIZE[size];
  const flip = variant === "flip";
  const Digit = flip ? FlipDigit : RollDigit;
  // The line height comes after the size: a size class later in the list would drop it.
  const row = cn("inline-flex font-semibold tracking-tight", s.digit, "leading-[1.15]", flip && "gap-[0.06em]");

  return (
    <div role="timer" className={cn("inline-flex items-start tabular-nums", s.gap, s.tile, className)}>
      <span className="sr-only">{spokenRemaining(total, units, captions)}</span>
      {shownUnits.map((unit, ui) => {
        const mine = digits?.filter((d) => d.key.startsWith(`${unit}-`));
        return (
          <div key={unit} aria-hidden="true" className="flex items-start gap-[inherit]">
            {/* A colon sits on the baseline, lower than the middle of a digit, so it is lifted to line up. */}
            {separators && ui > 0 && <span data-separator className={cn("font-semibold text-muted-foreground/60", s.digit, "-translate-y-[0.08em] leading-[1.15]")}>:</span>}
            <div className="flex flex-col items-center gap-1">
              <span className={row}>
                {mine
                  ? mine.map((d) => <Digit key={d.key} digit={d.digit} delay={delays?.get(d.key) ?? 0} />)
                  : // The same boxes as the digits, so nothing shifts when the clock is read. Their own keys: the first digits do not animate in.
                    [0, 1].map((i) => <Digit key={`wait-${i}`} digit={placeholder[i % placeholder.length] ?? ""} delay={0} />)}
              </span>
              {labels !== false && <span className={cn("text-muted-foreground", s.label)}>{captions[unit]}</span>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default Countdown;
