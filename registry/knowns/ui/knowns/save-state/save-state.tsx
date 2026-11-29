"use client";
/** @registry name="save-state" type="ui" title="Save state" description="Autosave status for an editor header: idle, saving, saved with how long ago, failed with Retry, offline with queued edits, and a conflict with Review, Keep mine and Keep theirs. Controlled, polite live region, quiet routine saves, a drawn check when a save recovers and one shake on a failure." */
import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { MotionStyle } from "@/registry/knowns/lib/knowns/motion";
import { Button } from "../button";
import { Spinner } from "../spinner";
import { StatusDot } from "../status-dot";
import { Tooltip } from "../tooltip";
import { labelSwap, saveCopy, savePlay, toMs, type SaveChoice, type SaveStatus } from "./save-state-utils";

export type { SaveChoice, SaveStatus } from "./save-state-utils";
export { relativeSaved, saveCopy, SAVE_STATUSES } from "./save-state-utils";

export interface SaveStateProps {
  /** What happened to the edits. Controlled. */
  state: SaveStatus;
  /** When the last save landed, for "Saved 2m ago" and "Last saved" on a failure. */
  lastSavedAt?: number | Date;
  /** Fixes the clock (tests, screenshots). Without it the time refreshes every 30s. */
  now?: number;
  /** Edits waiting while offline. */
  queued?: number;
  /** Why the save failed, shown in the Retry tooltip, e.g. "The server did not answer in 10s". */
  error?: ReactNode;
  /** Who changed the document elsewhere, for the conflict line. */
  conflictBy?: string;
  /** Shows Retry on a failure. */
  onRetry?: () => void;
  /** Shows Review on a conflict: open a compare view. */
  onReview?: () => void;
  /** Shows Keep mine and Keep theirs on a conflict. */
  onResolve?: (choice: SaveChoice) => void;
  /** "inline" (default): text in a header row. "pill": the status sits on a hairline pill, actions beside it. */
  variant?: "inline" | "pill";
  size?: "sm" | "md";
  className?: string;
}

const S = { viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

const Check = () => (
  <svg {...S} strokeWidth={1.9} className="size-3.5">
    <path d="m3.5 8.5 3 3 6-7" pathLength={1} className="kn-m-stroke" />
  </svg>
);
const Cross = () => (
  <svg {...S} className="size-3.5">
    <circle cx="8" cy="8" r="6" />
    <path d="m6 6 4 4m0-4-4 4" pathLength={1} className="kn-m-stroke" />
  </svg>
);
const CloudOff = () => (
  <svg {...S} className="size-3.5">
    <path d="M5 12.5h6.2a2.8 2.8 0 0 0 .9-5.45A4 4 0 0 0 5.6 4.6" />
    <path d="M3.6 6.4A3 3 0 0 0 5 12.5" />
    <path d="m2.5 2.5 11 11" />
  </svg>
);
const Split = () => (
  <svg {...S} className="size-3.5">
    <path d="M8 2.5 14 13H2L8 2.5Z" />
    <path d="M8 6.5v3" />
    <path d="M8 11.4v.1" />
  </svg>
);

/** The status glyph. Only a real change plays: a save draws its check, a failure shakes once, a conflict pulses once. */
function Mark({ state }: { state: SaveStatus }) {
  const play = useMarkPlay(state);
  switch (state) {
    case "saving":
      return (
        <span key={state} className="flex flex-none text-muted-foreground" aria-hidden="true">
          <Spinner className="size-3.5" label="" />
        </span>
      );
    case "saved":
      return (
        <span key={state} data-kn-m={play} className="flex flex-none text-emerald-600 dark:text-emerald-400" aria-hidden="true">
          <Check />
        </span>
      );
    case "failed":
      return (
        <span key={state} data-kn-m={play} className="flex flex-none text-red-600 dark:text-red-400" aria-hidden="true">
          <Cross />
        </span>
      );
    case "offline":
      return (
        <span key={state} className="flex flex-none text-amber-600 dark:text-amber-400" aria-hidden="true">
          <CloudOff />
        </span>
      );
    case "conflict":
      return (
        <span key={state} data-kn-m={play} className="flex flex-none text-amber-600 dark:text-amber-400" aria-hidden="true">
          <Split />
        </span>
      );
    default:
      return (
        <span key={state} className="grid size-3.5 flex-none place-items-center" aria-hidden="true">
          <StatusDot state="idle" label={false} pulse={false} />
        </span>
      );
  }
}

/** The icon beat for each change, remembering the last state before a save started, so a retry that lands draws its check. */
function useMarkPlay(state: SaveStatus) {
  const [s, setS] = useState<{ state: SaveStatus; settled: SaveStatus; play: ReturnType<typeof savePlay> }>({ state, settled: state, play: undefined });
  if (s.state !== state) {
    const settled = s.state === "saving" ? s.settled : s.state;
    const next = { state, settled, play: savePlay(s.state, state, settled) };
    setS(next);
    return next.play;
  }
  return s.play;
}

/** The label's own fade, opacity only, for the routine saving and saved swap. The rise for other changes is the motion lib's kn-m-text. */
const CSS = `@keyframes kn-ss-fade{from{opacity:0}}
.kn-ss-fade{animation:kn-ss-fade var(--kn-dur-fast,120ms) var(--kn-ease-out,cubic-bezier(.22,1,.36,1)) backwards}
@media (prefers-reduced-motion:reduce){.kn-ss-fade{animation:none}}`;

/** How the label should change for this state, picked once per change (never on first render), and a key to restart it. */
function useLabelSwap(state: SaveStatus) {
  const [s, setS] = useState<{ state: SaveStatus; n: number; kind: ReturnType<typeof labelSwap> }>({ state, n: 0, kind: undefined });
  if (s.state !== state) {
    const next = { state, n: s.n + 1, kind: labelSwap(s.state, state) };
    setS(next);
    return next;
  }
  return s;
}

/** A clock for "2m ago": every 30s while there is a time to show; a fixed `now` wins. */
function useNow(on: boolean, fixed?: number) {
  const [t, setT] = useState(() => fixed ?? Date.now());
  useEffect(() => {
    if (!on || fixed !== undefined) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- resyncs the clock the moment it starts; Date.now cannot run during render
    setT(Date.now());
    const id = setInterval(() => setT(Date.now()), 30_000);
    return () => clearInterval(id);
  }, [on, fixed]);
  return fixed ?? t;
}

/**
 * What happened to the person's edits, for the header of an editor. The icon and the label sit in a polite live region,
 * so each change is said once; the time after it ticks quietly. Actions appear only for the states that need one.
 */
export function SaveState({ state, lastSavedAt, now: fixedNow, queued, error, conflictBy, onRetry, onReview, onResolve, variant = "inline", size = "md", className }: SaveStateProps) {
  const at = toMs(lastSavedAt);
  const now = useNow(at !== undefined, fixedNow);
  const copy = saveCopy(state, { lastSavedAt: at, now, queued, conflictBy });
  const btn = size === "sm" ? "xs" : "sm";
  const text = size === "sm" ? "text-[12px]" : "text-[12.5px]";
  const pill = variant === "pill";
  const swap = useLabelSwap(state);

  const status = (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5", pill && "h-7 rounded-full bg-card px-2.5 shadow-[0_0_0_1px_var(--border)]", pill && size === "sm" && "h-6 px-2")}>
      <span role="status" aria-live="polite" aria-atomic="true" className="inline-flex flex-none items-center gap-1.5">
        <Mark state={state} />
        <span key={swap.n} className={cn("inline-block font-medium whitespace-nowrap text-foreground", swap.kind === "fade" && "kn-ss-fade", swap.kind === "rise" && "kn-m-text")}>
          {copy.label}
        </span>
      </span>
      {copy.detail && <span className={cn("min-w-0 text-muted-foreground", pill && "truncate")}>{copy.detail}</span>}
    </span>
  );

  let actions: ReactNode = null;
  if (state === "failed" && onRetry) {
    const retry = (
      <Button variant="secondary" size={btn} onClick={onRetry}>
        Retry
      </Button>
    );
    actions = error ? (
      <Tooltip content="Why it failed" description={error}>
        {retry}
      </Tooltip>
    ) : (
      retry
    );
  } else if (state === "conflict" && (onReview || onResolve)) {
    actions = (
      <span className="inline-flex flex-wrap items-center gap-1">
        {onReview && (
          <Button variant="secondary" size={btn} onClick={onReview}>
            Review
          </Button>
        )}
        {onResolve && (
          <>
            <Button variant="ghost" size={btn} onClick={() => onResolve("mine")}>
              Keep mine
            </Button>
            <Button variant="ghost" size={btn} onClick={() => onResolve("theirs")}>
              Keep theirs
            </Button>
          </>
        )}
      </span>
    );
  }

  return (
    <div data-state={state} className={cn("inline-flex max-w-full min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1.5 leading-5", text, className)}>
      <MotionStyle />
      <style href="kn-save-state" precedence="default">
        {CSS}
      </style>
      {status}
      {actions}
    </div>
  );
}

export default SaveState;
