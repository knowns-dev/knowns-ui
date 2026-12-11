"use client";
/** @registry name="onboarding-steps" type="block" title="Onboarding steps" description="A first-run card that completes step by step: a count and a ring, rows with Start, Checking and Verifying, a green check that settles into a collapsible Completed group, and a calm all-set header with a dashboard action." */
/**
 * Onboarding steps: a compact first-run card. Press Start on a row and it highlights, its button reads
 * Checking... then Verifying..., the circle fills green, and the row folds into the Completed group while
 * the rows below glide up. Finishing the last task swaps the header for an all-set state with a dashboard
 * action. The list data is yours; the block owns the run phases and reports each completion.
 *
 * Controlled: `completedOpen` plus `onCompletedOpenChange` for the Completed group, `onTaskComplete`, `onComplete`,
 * `onReset` and `onDashboard` for the actions. `defaultCompletedOpen` and the four callbacks are optional.
 *
 * Motion lives in the CSS layer, not Framer Motion: the repo gate (tests/motion-guard.test.ts, G13) forbids
 * importing motion/react in a registry item, and the shipped helpers do the job. `useMotionList` + `RowShell`
 * collapse the leaving row with grid-template-rows (the one height exception kn-motion allows, no measuring in
 * JavaScript); the rows below ride that collapse up over every frame. No FLIP on top: `useFlip` would replay the
 * distance the grid rows have already carried them, which measured as a 205px jump down before the glide back.
 */
import { useEffect, useId, useReducer, useRef, useState, type ReactNode } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { Fold, MOTION, MotionStyle, RowShell, SwapText, prefersReducedMotion, useMotionList, usePlay } from "@/registry/knowns/lib/knowns/motion";
import { Button } from "../../button";
import { ProgressCircle } from "../../progress";
import { countLabel, committedTasks, initialState, isWorking, openTasks, PHASE_LABEL, progressCounts, runOf, taskReducer, type TaskPhase } from "./onboarding-steps-utils";

export interface OnboardingTask {
  id: string;
  title: string;
  /** One short line under the title on an open task. */
  subtitle?: string;
}

/** The neutral first-run rows a buyer gets on install. */
export const DEFAULT_ONBOARDING_TASKS: OnboardingTask[] = [
  { id: "project", title: "Add your first project", subtitle: "Give your work a home in the sidebar." },
  { id: "teammate", title: "Invite a teammate", subtitle: "Share a board and assign the first task." },
  { id: "publish", title: "Publish your board", subtitle: "Make it viewable by anyone with the link." },
];

/** Rows already done before the card mounts, so the header starts at "2 of 5". */
export const DEFAULT_ONBOARDING_COMPLETED: OnboardingTask[] = [
  { id: "account", title: "Create your account" },
  { id: "workspace", title: "Name your workspace" },
];

export interface OnboardingStepsProps {
  /** Open tasks, each with a Start button. */
  tasks?: OnboardingTask[];
  /** Tasks already done when the card mounts. */
  completed?: OnboardingTask[];
  title?: string;
  /** Called once when the last open task joins the completed group. */
  onComplete?: () => void;
  /** Called as each task joins the completed group. */
  onTaskComplete?: (id: string) => void;
  /** Called by Reset, after the card returns to its starting state. */
  onReset?: () => void;
  /** Called by the all-set header's action. */
  onDashboard?: () => void;
  dashboardLabel?: ReactNode;
  /** Controlled Completed group. Undefined keeps the block's own state. */
  completedOpen?: boolean;
  defaultCompletedOpen?: boolean;
  onCompletedOpenChange?: (open: boolean) => void;
  className?: string;
  "aria-label"?: string;
}

/* ── Icons (drawn here, no third-party marks) ── */

const Check = ({ className = "size-3" }: { className?: string }) => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    <path d="m4 8.5 2.5 2.5L12 5.5" />
  </svg>
);

const ArrowRight = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-3.5">
    <path d="M3 8h9.5M8.5 3.8 12.8 8l-4.3 4.2" />
  </svg>
);

const Chevron = ({ open }: { open: boolean }) => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn("size-3.5 shrink-0 text-muted-foreground transition-transform duration-(--kn-dur-fast) ease-(--kn-ease-out) motion-reduce:transition-none", open && "rotate-90")}>
    <path d="m6 3.5 4.5 4.5L6 12.5" />
  </svg>
);

/* ── The shimmer on "Verifying..." (constant loop, linear) ── */

const CSS = `
@keyframes kn-onb-sheen { from { background-position: 120% 0; } to { background-position: -20% 0; } }
.kn-onb-shimmer {
  background-image: linear-gradient(100deg, color-mix(in srgb, var(--foreground) 42%, transparent) 30%, var(--foreground) 50%, color-mix(in srgb, var(--foreground) 42%, transparent) 70%);
  background-size: 220% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  animation: kn-onb-sheen 1.4s linear infinite;
}
@media (prefers-reduced-motion: reduce) {
  .kn-onb-shimmer { animation: none; background: none; -webkit-text-fill-color: currentColor; }
}
`;

/* ── Pieces ── */

/** The 20px mark that carries a row's phase: an empty ring, a working spinner, or the green check that pops. */
function TaskMark({ phase }: { phase: TaskPhase }) {
  const play = usePlay(phase, (prev, next) => (next === "done" && prev !== "done" ? "confirm" : undefined));
  if (phase === "done")
    return (
      <span key={phase} data-kn-m={play} aria-hidden="true" className="grid size-5 flex-none place-items-center rounded-full bg-emerald-500 text-white">
        <Check />
      </span>
    );
  if (isWorking(phase))
    return (
      <span aria-hidden="true" className="grid size-5 flex-none place-items-center rounded-full shadow-[0_0_0_1.5px_color-mix(in_srgb,var(--foreground)_16%,transparent)]">
        <span className="size-3 animate-spin rounded-full border-2 border-[color-mix(in_srgb,var(--foreground)_18%,transparent)] border-t-foreground motion-reduce:animate-none" />
      </span>
    );
  return <span aria-hidden="true" className="size-5 flex-none rounded-full bg-card shadow-[0_0_0_1.5px_color-mix(in_srgb,var(--foreground)_18%,transparent)]" />;
}

/** The Start button: a fixed-width slot so Checking... and Verifying... cross-fade without moving the row. */
function StartButton({ phase, title, onStart, reduced }: { phase: TaskPhase; title: string; onStart: () => void; reduced: boolean }) {
  const busy = isWorking(phase);
  const label = PHASE_LABEL[phase];
  return (
    <Button
      type="button"
      size="xs"
      variant="secondary"
      disabled={phase !== "idle"}
      aria-busy={busy || undefined}
      aria-label={`${title}: ${label}`}
      onClick={onStart}
      className="h-7 w-[86px] flex-none px-0 text-[12px] disabled:opacity-100"
    >
      <span className="relative flex h-4 w-full items-center justify-center">
        {(["idle", "checking", "verifying", "done"] as const).map((p) => (
          <span
            key={p}
            aria-hidden="true"
            className={cn(
              "absolute inset-0 flex items-center justify-center transition-opacity duration-(--kn-dur-fast) ease-(--kn-ease-out) motion-reduce:transition-none",
              p === phase ? "opacity-100" : "opacity-0",
            )}
          >
            {/* The gradient text needs its own inline box: on a flex container Chrome paints no glyphs with background-clip: text. */}
            <span className={cn("whitespace-nowrap", p === "verifying" && !reduced && "kn-onb-shimmer")}>{PHASE_LABEL[p]}</span>
          </span>
        ))}
      </span>
    </Button>
  );
}

/* ── Component ── */

/** A first-run onboarding card whose tasks complete step by step. */
export function OnboardingSteps({
  tasks = DEFAULT_ONBOARDING_TASKS,
  completed = DEFAULT_ONBOARDING_COMPLETED,
  title = "Get started",
  onComplete,
  onTaskComplete,
  onReset,
  onDashboard,
  dashboardLabel = "Go to dashboard",
  completedOpen,
  defaultCompletedOpen = true,
  onCompletedOpenChange,
  className,
  "aria-label": ariaLabel,
}: OnboardingStepsProps) {
  const uid = useId();
  const reduced = prefersReducedMotion();
  const [state, dispatch] = useReducer(taskReducer, tasks, (rows) => initialState(rows.map((task) => task.id)));
  const [openInner, setOpenInner] = useState(defaultCompletedOpen);
  const groupOpen = completedOpen ?? openInner;
  const { done, total, complete } = progressCounts(tasks.length, completed.length, state.order.length);

  // Each phase gets one beat: the two labels while working, then a short hold on the green check before the
  // row folds away. Derived from the motion tokens, and much shorter when motion is off.
  const checkMs = reduced ? MOTION.fast : MOTION.travel + MOTION.base;
  const holdMs = reduced ? 0 : MOTION.slow;
  const tasksKey = tasks.map((task) => task.id).join(",");
  const pendingKey = tasks.map((task) => `${task.id}:${runOf(state, task.id).phase}:${runOf(state, task.id).committed}`).join("|");

  useEffect(() => {
    const timers = new Set<ReturnType<typeof setTimeout>>();
    for (const task of tasks) {
      const run = runOf(state, task.id);
      if (run.phase === "checking") timers.add(setTimeout(() => dispatch({ type: "verify", id: task.id }), checkMs));
      else if (run.phase === "verifying") timers.add(setTimeout(() => dispatch({ type: "finish", id: task.id }), checkMs));
      else if (run.phase === "done" && !run.committed) timers.add(setTimeout(() => dispatch({ type: "commit", id: task.id }), holdMs));
    }
    return () => timers.forEach(clearTimeout);
    // The key strings stand in for the arrays, so a parent that rebuilds `tasks` each render does not restart a beat.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingKey, tasksKey, checkMs, holdMs]);

  // Report completions in commit order, including after a reset starts the list again.
  const taskDone = useRef(onTaskComplete);
  useEffect(() => {
    taskDone.current = onTaskComplete;
  });
  const reported = useRef(0);
  useEffect(() => {
    if (state.order.length < reported.current) reported.current = 0;
    for (const id of state.order.slice(reported.current)) taskDone.current?.(id);
    reported.current = state.order.length;
  }, [state.order]);

  const completeDone = useRef(onComplete);
  useEffect(() => {
    completeDone.current = onComplete;
  });
  const wasComplete = useRef(complete);
  useEffect(() => {
    if (complete && !wasComplete.current) completeDone.current?.();
    wasComplete.current = complete;
  }, [complete]);

  const setGroup = (next: boolean) => {
    if (completedOpen === undefined) setOpenInner(next);
    onCompletedOpenChange?.(next);
  };

  const reset = () => {
    dispatch({ type: "reset", ids: tasks.map((task) => task.id) });
    setGroup(true);
    onReset?.();
  };

  const open = openTasks(tasks, state);
  const openRows = useMotionList(open, (task) => task.id, MOTION.base);

  const finished = [...completed, ...committedTasks(tasks, state.order)];
  const finishedRows = useMotionList(finished, (task) => task.id, MOTION.base);

  const completePlay = usePlay(complete, (_prev, next) => (next ? "confirm" : undefined));
  const groupId = `${uid}-completed`;
  const shell = cn("w-[340px] max-w-full rounded-[20px] border border-border bg-card p-4 text-card-foreground shadow-[0_1px_2px_rgb(0_0_0/0.04),0_12px_32px_-18px_rgb(0_0_0/0.2)]", className);

  return (
    <section aria-label={ariaLabel ?? title} className={shell}>
      <MotionStyle />
      <style href="kn-onboarding-steps" precedence="default">
        {CSS}
      </style>

      {/* The header morphs on the last completion: one fold closes while the all-set fold opens. */}
      <Fold open={!complete}>
        <div className="flex items-center gap-3">
          <h3 className="min-w-0 flex-1 text-[15px] leading-6 font-semibold tracking-[-0.01em] text-foreground">
            {title}
            <span className="ml-1.5 text-[12.5px] leading-4 font-normal text-muted-foreground">
              ·{" "}
              <SwapText value={done} className="tabular-nums">
                {countLabel(done, total)}
              </SwapText>
            </span>
          </h3>
          <ProgressCircle size={34} value={done} max={total} label="Setup progress" format={() => countLabel(done, total)} className="flex-none" />
        </div>
      </Fold>
      <Fold open={complete}>
        <div>
          <div className="flex items-center gap-2.5">
            <span data-kn-m={completePlay} aria-hidden="true" className="grid size-7 flex-none place-items-center rounded-full bg-emerald-500 text-white">
              <Check className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-[15px] leading-5 font-semibold tracking-[-0.01em] text-foreground">You're all set</h3>
              <p className="mt-0.5 text-[12.5px] leading-4 text-muted-foreground tabular-nums">{countLabel(total, total)}</p>
            </div>
          </div>
          <Button type="button" size="sm" className="mt-3 w-full" iconRight={<ArrowRight />} onClick={onDashboard}>
            {dashboardLabel}
          </Button>
        </div>
      </Fold>

      {/* Open rows: the leaving row folds its own grid row; the rows below ride that collapse up. */}
      {openRows.length > 0 && (
        <ol className="mt-3 flex flex-col">
          {openRows.map(({ item, entering, exiting }) => {
            const phase = runOf(state, item.id).phase;
            const busy = isWorking(phase);
            return (
              <RowShell
                key={item.id}
                row={{ entering, exiting }}
                // The -8px bleed lives on the <li>, not on the highlight div: RowShell clips its first child at the
                // padding box (.kn-m-row > * in motion.tsx), so a bleed on the highlight itself would cut its rounded
                // corners and shave the Start button's right border (the button sat on the clip edge). With the bleed
                // one level up, the highlight box and the button both sit 8px inside the clip.
                className="-mx-2 [&+&]:mt-0.5"
                innerClassName={cn(
                  "rounded-[12px] px-2 py-2 transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) motion-reduce:transition-none",
                  busy && "bg-[color-mix(in_srgb,var(--muted)_72%,transparent)]",
                )}
              >
                <div className="flex items-start gap-2.5">
                  <TaskMark phase={phase} />
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-1.5">
                    <div className="min-w-[150px] flex-1">
                      <p className="line-clamp-2 text-[13.5px] leading-5 font-medium text-foreground">{item.title}</p>
                      {item.subtitle && <p className="mt-0.5 line-clamp-2 text-[12px] leading-4 text-muted-foreground">{item.subtitle}</p>}
                    </div>
                    <div className="ml-auto">
                      <StartButton phase={phase} title={item.title} reduced={reduced} onStart={() => dispatch({ type: "start", id: item.id })} />
                    </div>
                  </div>
                </div>
              </RowShell>
            );
          })}
        </ol>
      )}

      {/* Completed group */}
      {done > 0 && (
        <div className="mt-2 border-t border-border pt-1">
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-expanded={groupOpen}
              aria-controls={groupId}
              onClick={() => setGroup(!groupOpen)}
              className={cn("-ml-2 flex min-w-0 flex-1 items-center gap-2 rounded-[10px] px-2 py-2 text-left", focusRing)}
            >
              <span aria-hidden="true" className="grid size-4 flex-none place-items-center rounded-full bg-emerald-500 text-white">
                <Check className="size-2.5" />
              </span>
              <span className="min-w-0 flex-1 truncate text-[12.5px] leading-4 font-medium text-foreground">Completed ({done})</span>
              <Chevron open={groupOpen} />
            </button>
            {tasks.length > 0 && (
              <Button type="button" size="xs" variant="quiet" className="-mr-1" onClick={reset}>
                Reset
              </Button>
            )}
          </div>
          <Fold open={groupOpen}>
            <ul id={groupId} className="mt-0.5 flex flex-col pb-0.5">
              {finishedRows.map(({ item, entering, exiting }) => (
                <RowShell key={item.id} row={{ entering, exiting }}>
                  <div className="flex items-center gap-2 px-1 py-1.5">
                    <span aria-hidden="true" className="grid size-4 flex-none place-items-center rounded-full bg-emerald-500 text-white">
                      <Check className="size-2.5" />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[13px] leading-5 text-muted-foreground">{item.title}</span>
                    <span className="sr-only">Completed</span>
                  </div>
                </RowShell>
              ))}
            </ul>
          </Fold>
        </div>
      )}

      <p className="sr-only" aria-live="polite">
        {countLabel(done, total)}
      </p>
    </section>
  );
}
