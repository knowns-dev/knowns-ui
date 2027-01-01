"use client";
/** @registry name="hold-button" type="ui" title="Hold button" description="A button for a risky action that only fires after a full press and hold: the fill sweeps with the clock, letting go early draws it back, and a finished hold runs the action and lands on a done state with a check. Mouse, touch, Space or Enter; a screen reader or voice control confirms with a second press." */

/**
 * HoldButton: press and hold to run something you cannot take back (refund, revoke, delete, deploy). The fill grows with
 * the clock (linear, it is a timer), an early release draws it back (--kn-dur, ease-out), and a full hold calls
 * `onComplete`. While it runs the button is busy; once it resolves the label swaps to `doneLabel` and a check pops in
 * (the rare confirm, the motion lib's pop). Throwing or returning false goes back to the start.
 * Keyboard: hold Space or Enter. A click with no press behind it (a screen reader, voice control, a switch) cannot be held,
 * so it asks first and a second one confirms; Escape, moving away or 30 seconds take the question back. Reduced motion: the fill still shows progress (it is state), the draw back and the pop are instant.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { MotionStyle, usePlay } from "@/registry/knowns/lib/knowns/motion";
import { Spinner } from "../spinner";
import { CONFIRM_HINT, CONFIRM_LABEL, HOLD_MS, LAPSED_HINT, holdHint, holdPhase, holdProgress, isHoldKey, isVirtualPointer } from "./hold-button-utils";
import { useVirtualConfirm } from "./use-virtual-confirm";

export { CONFIRM_HINT, CONFIRM_LABEL, HOLD_MS, LAPSED_HINT, holdHint, holdPhase, holdProgress, isHoldKey, isVirtualClick, isVirtualPointer } from "./hold-button-utils";

export interface HoldButtonProps {
  children: ReactNode;
  /** Runs once a hold completes. Return false (or throw) to go back to the start; otherwise the button shows the done state. */
  onComplete: () => unknown;
  /** How long to hold, ms. Default 1200. */
  duration?: number;
  /** The label once it is done, e.g. "Refunded $240". Without it the button returns to the start after the action. */
  doneLabel?: ReactNode;
  /** The label while the action runs. Default the children. */
  busyLabel?: ReactNode;
  /** The label after a click from a screen reader, voice control or a switch, which cannot hold. Default "Press again to confirm". */
  confirmLabel?: ReactNode;
  /** "danger" (default) for destructive actions, "primary" for the accent. */
  tone?: "danger" | "primary";
  size?: "sm" | "md";
  /** Show the hint ("Press and hold for 1.2 seconds...") under the button and point aria-describedby at it. Default true. */
  hint?: boolean;
  /** An element that describes the button, when you render the hint yourself. */
  describedBy?: string;
  disabled?: boolean;
  className?: string;
}

type State = "idle" | "busy" | "done";

/**
 * The fill is the solid colour of the done state, so through the hold it is the obvious thing in both themes; the label
 * over it is a second, inverted copy clipped to the fill (white on red-600 is 4.8:1, the empty part keeps its own ink).
 */
const TONE = {
  danger: {
    shell: "text-red-700 shadow-[0_0_0_1px_rgb(220_38_38/0.45)] dark:text-red-300 dark:shadow-[0_0_0_1px_rgb(248_113_113/0.45)]",
    fill: "bg-red-600",
    ink: "text-white",
    ask: "bg-red-600/10",
    done: "bg-red-600 text-white shadow-none",
  },
  primary: {
    shell: "text-foreground shadow-[0_0_0_1px_color-mix(in_srgb,var(--kn-accent,var(--primary))_50%,transparent)]",
    fill: "bg-[var(--kn-accent,var(--primary))]",
    ink: "text-[var(--primary-foreground)]",
    ask: "bg-foreground/10",
    done: "bg-[var(--kn-accent,var(--primary))] text-[var(--primary-foreground)] shadow-none",
  },
} as const;

export function HoldButton({ children, onComplete, duration = HOLD_MS, doneLabel, busyLabel, confirmLabel = CONFIRM_LABEL, tone = "danger", size = "md", hint = true, describedBy, disabled, className }: HoldButtonProps) {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const [state, setState] = useState<State>("idle");
  const btnRef = useRef<HTMLButtonElement>(null);
  const startedAt = useRef<number | null>(null);
  const raf = useRef(0);
  const activePointerId = useRef<number | null>(null);
  const activeTouchId = useRef<number | null>(null);
  const windowCleanup = useRef<(() => void) | null>(null);
  const metaRef = useRef({ disabled: Boolean(disabled), state, duration, doneLabel, onComplete });
  useLayoutEffect(() => {
    metaRef.current = { disabled: Boolean(disabled), state, duration, doneLabel, onComplete };
  });
  const hintId = useId();
  const play = usePlay(state, (prev, next) => (prev !== "done" && next === "done" ? "pop" : undefined));

  const clearWindowListeners = () => {
    windowCleanup.current?.();
    windowCleanup.current = null;
    activePointerId.current = null;
    activeTouchId.current = null;
  };

  const release = () => {
    clearWindowListeners();
    cancelAnimationFrame(raf.current);
    if (startedAt.current === null) return;
    startedAt.current = null;
    setHolding(false);
    setProgress(0);
  };
  const finish = async () => {
    clearWindowListeners();
    startedAt.current = null;
    setHolding(false);
    setState("busy");
    let ok = true;
    try {
      ok = (await metaRef.current.onComplete()) !== false;
    } catch {
      ok = false;
    }
    setProgress(0);
    setState(ok && metaRef.current.doneLabel != null ? "done" : "idle");
  };
  const ask = useVirtualConfirm(!disabled && state === "idle", () => void finish());
  const virtualPointer = useRef(false);
  const begin = () => {
    const m = metaRef.current;
    if (m.disabled || m.state !== "idle" || startedAt.current !== null) return;
    ask.cancel();
    startedAt.current = performance.now();
    setHolding(true);
    const tick = () => {
      const at = startedAt.current;
      if (at === null) return;
      const now = performance.now();
      const dur = metaRef.current.duration;
      setProgress(holdProgress(now - at, dur));
      if (holdPhase(at, now, dur) === "done") return void finish();
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };

  const armWindowRelease = () => {
    if (windowCleanup.current) return;
    const onWinPointerEnd = (ev: globalThis.PointerEvent) => {
      if (activePointerId.current !== null && ev.pointerId !== activePointerId.current) return;
      release();
    };
    const onWinTouchEnd = (ev: TouchEvent) => {
      if (activeTouchId.current !== null) {
        const matched = Array.from(ev.changedTouches).some((t) => t.identifier === activeTouchId.current);
        if (!matched) return;
      }
      release();
    };
    window.addEventListener("pointerup", onWinPointerEnd);
    window.addEventListener("pointercancel", onWinPointerEnd);
    window.addEventListener("touchend", onWinTouchEnd);
    window.addEventListener("touchcancel", onWinTouchEnd);
    windowCleanup.current = () => {
      window.removeEventListener("pointerup", onWinPointerEnd);
      window.removeEventListener("pointercancel", onWinPointerEnd);
      window.removeEventListener("touchend", onWinTouchEnd);
      window.removeEventListener("touchcancel", onWinTouchEnd);
    };
  };

  const actionsRef = useRef({ begin, armWindowRelease });
  useLayoutEffect(() => {
    actionsRef.current = { begin, armWindowRelease };
  });

  useEffect(() => {
    // Non-passive touchstart/touchmove guards for iOS Safari: prevent long-press callout, selection and scroll hijack.
    const btn = btnRef.current;
    const onTouchStart = (ev: TouchEvent) => {
      const m = metaRef.current;
      if (m.disabled || m.state !== "idle") return;
      if (ev.cancelable) ev.preventDefault();
      if (startedAt.current !== null) return;
      const touch = ev.changedTouches[0];
      if (touch) activeTouchId.current = touch.identifier;
      actionsRef.current.armWindowRelease();
      actionsRef.current.begin();
    };
    const onTouchMove = (ev: TouchEvent) => {
      if (startedAt.current !== null && ev.cancelable) ev.preventDefault();
    };
    btn?.addEventListener("touchstart", onTouchStart, { passive: false });
    btn?.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => {
      btn?.removeEventListener("touchstart", onTouchStart);
      btn?.removeEventListener("touchmove", onTouchMove);
      windowCleanup.current?.();
      windowCleanup.current = null;
      cancelAnimationFrame(raf.current);
    };
  }, []);

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (disabled || state !== "idle" || e.isPrimary === false || (e.pointerType === "mouse" && e.button !== 0)) return;
    // Its click follows and is the question or the answer.
    virtualPointer.current = isVirtualPointer(e);
    if (virtualPointer.current) return;
    if (e.pointerType === "mouse") {
      try {
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } catch {}
    }
    if (e.pointerId !== undefined) activePointerId.current = e.pointerId;
    armWindowRelease();
    begin();
  };

  const onPointerEnd = (e: PointerEvent<HTMLButtonElement>) => {
    if (activePointerId.current !== null && e.pointerId !== activePointerId.current) return;
    release();
  };

  const t = TONE[tone];
  const done = state === "done";
  const busy = state === "busy";
  return (
    <span className={cn("inline-flex flex-col items-start gap-1.5", className)}>
      <MotionStyle />
      <button
        ref={btnRef}
        type="button"
        aria-describedby={describedBy ?? (hint && !done ? hintId : undefined)}
        aria-busy={busy || undefined}
        aria-disabled={done || undefined}
        disabled={disabled || busy}
        data-state={holding ? "holding" : ask.asking ? "confirm" : state}
        className={cn(
          "relative inline-flex touch-none select-none [-webkit-user-select:none] [-webkit-touch-callout:none] items-center justify-center gap-1.5 overflow-hidden font-medium",
          size === "sm" ? "h-8 rounded-[9px] px-3 text-[13px]" : "h-9 rounded-[10px] px-3.5 text-[13.5px]",
          "transition-[background-color,color,box-shadow,transform] duration-(--kn-dur-fast) ease-(--kn-ease-out) motion-reduce:transition-none",
          done || busy ? t.done : t.shell,
          ask.asking && t.ask,
          !done && (holding ? "scale-[0.97] motion-reduce:scale-100" : "active:scale-[0.97] motion-reduce:transform-none"),
          "disabled:opacity-70",
          focusRing,
        )}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if (e.key === " " || e.key === "Enter") e.preventDefault();
          if (isHoldKey(e)) begin();
          if (e.key === "Escape" && ask.asking) {
            e.preventDefault();
            e.stopPropagation();
            ask.cancel();
          }
        }}
        onKeyUp={(e) => {
          if (e.key !== " " && e.key !== "Enter") return;
          // Firefox makes its click here, and it would look like a virtual one.
          e.preventDefault();
          release();
        }}
        onClick={(e) => {
          ask.onClick(e, virtualPointer.current);
          virtualPointer.current = false;
        }}
        onBlur={() => {
          release();
          ask.cancel();
        }}
      >
        {/* The fill follows the clock while held (no transition); let go and it draws back. It sits above the label so the
            label never shows through it, and the inverted copy sits above the fill. */}
        <span
          aria-hidden="true"
          data-slot="hold-fill"
          className={cn("pointer-events-none absolute inset-0 z-[1] origin-left", t.fill, !holding && "transition-transform duration-(--kn-dur) ease-(--kn-ease-out) motion-reduce:transition-none", (done || busy) && "opacity-0")}
          style={{ transform: `scaleX(${progress})` }}
        />
        {/* The label again, inverted, clipped to the fill: it stays readable over both parts. */}
        {state === "idle" && !ask.asking && (
          <span
            aria-hidden="true"
            data-slot="hold-ink"
            className={cn("pointer-events-none absolute inset-0 z-[2] flex items-center justify-center gap-1.5", t.ink, !holding && "transition-[clip-path] duration-(--kn-dur) ease-(--kn-ease-out) motion-reduce:transition-none")}
            style={{ clipPath: `inset(0 ${+((1 - progress) * 100).toFixed(2)}% 0 0)` }}
          >
            {children}
          </span>
        )}
        {/* Every label sits in one grid cell, so the button is as wide as the longest and never shifts as the state changes. */}
        <span className="pointer-events-none relative grid">
          <span aria-hidden={state !== "idle" || ask.asking || undefined} className={cn("col-start-1 row-start-1 flex items-center justify-center gap-1.5", (state !== "idle" || ask.asking) && "invisible")}>
            {children}
          </span>
          {ask.asking && (
            <span className="col-start-1 row-start-1 flex items-center justify-center gap-1.5">
              {confirmLabel}
              <span className="sr-only">: {children}</span>
            </span>
          )}
          <span aria-hidden={!busy || undefined} className={cn("col-start-1 row-start-1 flex items-center justify-center gap-1.5", !busy && "invisible")}>
            <Spinner className="size-[1.1em]" label="" />
            {busyLabel ?? children}
          </span>
          {doneLabel != null && (
            <span aria-hidden={!done || undefined} className={cn("col-start-1 row-start-1 flex items-center justify-center gap-1.5", !done && "invisible")}>
              <span key={done ? "on" : "off"} data-kn-m={done ? play : undefined} className="grid place-items-center">
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-[1.05em]">
                  <path d="M3.5 8.5 6.5 11.5 12.5 5" />
                </svg>
              </span>
              {doneLabel}
            </span>
          )}
        </span>
      </button>
      {hint && !describedBy && !done && (
        <span id={hintId} className="text-[12px] text-muted-foreground">
          {ask.asking ? CONFIRM_HINT : holdHint(duration)}
        </span>
      )}
      <span role="status" className="sr-only">
        {done ? doneLabel : busy ? "Working" : ask.asking ? CONFIRM_HINT : ask.lapsed ? LAPSED_HINT : ""}
      </span>
    </span>
  );
}

export default HoldButton;
