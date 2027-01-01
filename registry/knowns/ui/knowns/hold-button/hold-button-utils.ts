/** @registry part-of="hold-button" */
/** Pure parts of HoldButton: progress of a press against the clock, its phase, and which keys hold. */

/** How long a press must last before it counts, ms. */
export const HOLD_MS = 1200;

/** 0..1 of the hold done after `elapsed` ms. */
export const holdProgress = (elapsed: number, duration = HOLD_MS) => (duration <= 0 ? 1 : Math.min(1, Math.max(0, elapsed / duration)));

export type HoldPhase = "idle" | "holding" | "done";

/** The phase of a hold that started at `startedAt` (null = not pressed). Done once progress reaches 1. */
export const holdPhase = (startedAt: number | null, now: number, duration = HOLD_MS): HoldPhase => (startedAt === null ? "idle" : holdProgress(now - startedAt, duration) >= 1 ? "done" : "holding");

/** Keys that start a keyboard hold. A repeat event from holding the key down is not a new press. */
export const isHoldKey = (e: { key: string; repeat?: boolean }) => (e.key === " " || e.key === "Enter") && !e.repeat;

/** The hint under a hold button, from its duration: "Press and hold for 1.2 seconds". */
export const holdHint = (duration = HOLD_MS) => `Press and hold for ${(duration / 1000).toFixed(1)} seconds, with the mouse, a finger, or Space or Enter. Let go to cancel.`;

/** Two virtual clicks closer than this are one double tap, ms. */
export const CONFIRM_GAP_MS = 500;
/** How long the question of a virtual click stays open, ms. */
export const CONFIRM_WAIT_MS = 30_000;

/** What the button asks after a virtual click. */
export const CONFIRM_LABEL = "Press again to confirm";
export const CONFIRM_HINT = "Nothing has run yet. Press again to confirm. Escape or moving away cancels.";
export const LAPSED_HINT = "Not confirmed. Nothing has run.";

type ClickLike = { detail: number; buttons?: number; pointerType?: string };

/**
 * A click with no press behind it: a screen reader, voice control or a switch. A real one counts its presses in `detail`
 * and has let go of the button by then; TalkBack on Android reports a button still down.
 */
export const isVirtualClick = (e: ClickLike) => (e.pointerType ? e.buttons === 1 : e.detail === 0 || e.pointerType === "");

type PointerLike = { width?: number; height?: number; pressure?: number; pointerType?: string };

/** A pointer made up by assistive technology before its click: it has no size, or one pixel and no pressure. */
export const isVirtualPointer = (e: PointerLike) => (e.width === 0 && e.height === 0) || (e.width === 1 && e.height === 1 && e.pressure === 0 && e.pointerType === "mouse");
