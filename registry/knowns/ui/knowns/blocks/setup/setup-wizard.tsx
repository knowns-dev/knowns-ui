"use client";
/** @registry name="setup-wizard" type="block" title="Setup wizard" description="A multi-step setup that becomes its own receipt: the open step folds into one line that keeps the answer, and any finished line opens again to change it. Per-step validation, Back, Next and Skip, an optional review, a final success state, focus to the step heading and optional URL sync. Works in a page or a dialog." */
/**
 * Setup wizard: one column of steps with one open at a time. Next runs the step's `validate` (sync or async) and
 * stays put with an alert when it returns a message; otherwise the step folds into a line that keeps its `summary`
 * and the next one opens in the same movement. A finished line is a button that opens its step again. After a change,
 * Next runs the checks of the steps already answered and stops at the first one that needs the person. An optional
 * review comes after the last step, then `onFinish` and a success state in the same card.
 *
 * A step mounts when it is first opened and stays mounted, hidden and inert, once it folds, so what people typed is
 * still there when it opens again. Give fields unique ids across steps, and do not rely on unmounting for cleanup.
 *
 * Each step is a form, so Enter in a field moves on, and focus goes to the step heading on every change. Controlled
 * with `current` / `onCurrentChange`, or uncontrolled; `syncUrl="step"` keeps `?step=<id>` in the address bar.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { EASE, Fold, MOTION, MotionStyle, prefersReducedMotion } from "@/registry/knowns/lib/knowns/motion";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { Button } from "../../button";
import { clampStep, NOT_SET, lastIndex, lineAnswer, lineState, paramForStepId, stepCaption, stepFromParam, wizardPhase, type Answers, type LineState } from "./setup-utils";

export interface WizardStep {
  id: string;
  title: ReactNode;
  description?: ReactNode;
  /**
   * The answer, shown on the step's line once it folds, e.g. the model's name. Mask secrets before you pass them.
   * Leave it out and the line reads "Done"; pass null or "" while there is no answer and it reads "Not set".
   */
  summary?: ReactNode;
  /** Shows "Optional" on the step's line and a Skip button. */
  optional?: boolean;
  /** Return a message to stay on this step, or null / undefined to go on. May be async. */
  validate?: () => string | null | undefined | Promise<string | null | undefined>;
  /** The fields or content of this step. */
  children: ReactNode;
}

export interface WizardReview {
  title?: ReactNode;
  description?: ReactNode;
  /** Anything to add under the folded lines. With a `summary` on each step, the lines already are the review. */
  children?: ReactNode;
}

export interface WizardSuccess {
  title: ReactNode;
  description?: ReactNode;
  /** E.g. a link or button to open the product. */
  action?: ReactNode;
}

export interface SetupWizardProps {
  steps: WizardStep[];
  /** A review after the last step, under the folded lines. Its Next button reads `finishLabel`. */
  review?: WizardReview;
  /** What the card says after finishing. Without it, a short default is shown. */
  success?: WizardSuccess;
  /** Controlled step index (the review is index `steps.length`). */
  current?: number;
  defaultCurrent?: number;
  onCurrentChange?: (index: number) => void;
  /** Runs when the last screen is submitted. May be async: the button shows a spinner meanwhile. */
  onFinish?: () => void | Promise<void>;
  finishLabel?: string;
  /** Keeps the current step id in this query parameter (`?step=model`) and reads it on load. */
  syncUrl?: string;
  /** "plain" drops the card border and side padding, for a wizard inside a Dialog or your own panel. */
  variant?: "card" | "plain";
  className?: string;
  "aria-label"?: string;
}

/** The field an answer was typed in: where its text lifts off when the step folds. */
const FIELD = 'input:not([type="hidden"], [type="radio"], [type="checkbox"]), textarea, select';

/** The one timing of the card: a step closing and the next one opening share it, so the card's height never dips. */
const GLIDE = "duration-(--kn-dur-glide) ease-(--kn-ease-glide) motion-reduce:transition-none";
const FADE = "transition-[opacity,color] duration-(--kn-dur) ease-(--kn-ease-out) motion-reduce:transition-none";
const FADE_FAST = "transition-opacity duration-(--kn-dur-fast) ease-(--kn-ease-out) motion-reduce:transition-none";

/**
 * A region that folds with grid rows and keeps its content mounted. `settled` lets menus inside it overflow. The clip
 * sits on the grid itself: halfway, its row is shorter than the box. It leaves 8px at the top, where the description tucks under the title.
 */
function Region({ open, live, settled, children }: { open: boolean; live: boolean; settled: boolean; children: ReactNode }) {
  return (
    <div
      inert={!open}
      className={cn("grid", open ? "grid-rows-[1fr]" : "invisible grid-rows-[0fr]", live && cn(GLIDE, open ? "transition-[grid-template-rows]" : "transition-[grid-template-rows,visibility]"), !(open && settled) && "overflow-clip [clip-path:inset(-8px_-8px_0)] [overflow-clip-margin:8px]")}
    >
      <div className={cn("min-h-0 min-w-0", open ? "opacity-100" : "opacity-0", live && FADE)}>{children}</div>
    </div>
  );
}

/** The alert under a step's fields. It keeps its words while it folds away. */
function StepError({ message }: { message: string | null }) {
  const [kept, setKept] = useState(message);
  if (message && message !== kept) setKept(message);
  return (
    <Fold open={Boolean(message)}>
      <p role="alert" className="pt-3 text-[13.5px] leading-5 text-red-600 dark:text-red-400">
        {message ?? kept}
      </p>
    </Fold>
  );
}

interface LineProps {
  title: ReactNode;
  state: LineState;
  answer: ReactNode;
  /** What the right side says while there is no answer: the step's position, or "Optional". */
  note: string | null;
  /** The position for a screen reader, after the title. */
  position: string;
  live: boolean;
  disabled: boolean;
  /** Opens the step again. Absent when the line cannot be opened. */
  onOpen?: () => void;
  rail: string;
}

/** A step's title line. The title never moves or changes size; only what stands on its right does. */
function Line({ title, state, answer, note, position, live, disabled, onOpen, rail }: LineProps) {
  const id = useId();
  const passed = state === "done" || state === "skipped";
  return (
    <div className={cn("group/line relative grid min-h-12 grid-cols-[minmax(0,1fr)_minmax(0,45%)] items-start gap-x-4 py-3.5 text-[13.5px] leading-5", rail)}>
      <h3
        id={`${id}t`}
        tabIndex={-1}
        className={cn("w-fit max-w-full rounded-sm font-semibold break-words outline-none", focusRing, state === "ahead" ? "text-muted-foreground" : "text-foreground", live && FADE)}
      >
        {title}
        {state === "open" && <span className="sr-only">, {position}</span>}
      </h3>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] items-center">
        <span aria-hidden={state === "open" || undefined} className={cn("max-w-full justify-self-end truncate text-[12.5px] text-muted-foreground tabular-nums [grid-area:1/1]", passed ? "opacity-0" : "opacity-100", live && cn(FADE_FAST, !passed && "delay-(--kn-dur-fast)"))}>
          {passed ? null : note}
        </span>
        {/* The chevron leaves with the last change, and the answers slide out to the rail it stood on. */}
        <div className={cn("flex min-w-0 items-center justify-end gap-1.5 [grid-area:1/1]", passed && !onOpen && "translate-x-5", live && cn("transition-transform", GLIDE))}>
          <span
            id={`${id}a`}
            data-wizard-answer=""
            aria-hidden={!passed || Boolean(onOpen) || undefined}
            className={cn("z-1 min-w-0 truncate", passed ? "opacity-100" : "opacity-0", state === "skipped" || answer === NOT_SET ? "text-muted-foreground" : "text-foreground", live && FADE_FAST)}
          >
            {answer}
          </span>
          <svg
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.6}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={cn("size-3.5 flex-none text-muted-foreground group-hover/line:text-foreground", onOpen ? "opacity-100" : "opacity-0", live && FADE_FAST)}
          >
            <path d="M4.25 6.25 8 10l3.75-3.75" />
          </svg>
        </div>
      </div>
      {onOpen && (
        <button
          type="button"
          disabled={disabled}
          onClick={onOpen}
          aria-labelledby={`${id}c ${id}t ${id}a`}
          className="absolute inset-0 cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid disabled:cursor-default"
        >
          <span id={`${id}c`} className="sr-only">
            Change
          </span>
        </button>
      )}
    </div>
  );
}

/** A setup flow whose finished steps fold into a receipt, with validation, review and success. */
export function SetupWizard({
  steps,
  review,
  success,
  current,
  defaultCurrent = 0,
  onCurrentChange,
  onFinish,
  finishLabel = "Finish",
  syncUrl,
  variant = "card",
  className,
  "aria-label": ariaLabel = "Setup",
}: SetupWizardProps) {
  const count = steps.length;
  const hasReview = Boolean(review);
  const last = lastIndex(count, hasReview);
  const ids = steps.map((s) => s.id);
  const [own, setOwn] = useState(() => clampStep(defaultCurrent, last + 1));
  const index = clampStep(current ?? own, last + 1);
  const [answers, setAnswers] = useState<Answers>({});
  const [error, setError] = useState<{ id: string; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [finished, setFinished] = useState(false);
  // Off until the first paint has settled, so a load or a step read from the URL shows its final state at once.
  const [live, setLive] = useState(false);

  const phase = wizardPhase(index, count, hasReview, finished);
  const step = phase === "step" ? steps[index] : undefined;
  // The open region, by name. Step ids are the consumer's, so the two extra regions get a prefix no id shares.
  const openKey = phase === "step" ? `step:${step?.id}` : phase;
  // False from the moment another region opens until its fold has finished, also when the person turns back halfway.
  const [fold, setFold] = useState({ key: openKey, settled: true });
  if (fold.key !== openKey) setFold({ key: openKey, settled: false });
  // Steps opened so far: they stay mounted when they fold.
  const [visited, setVisited] = useState<readonly string[]>([openKey]);
  if (!visited.includes(openKey)) setVisited([...visited, openKey]);

  const root = useRef<HTMLElement>(null);
  /** A step's element (or the review's, or the success's) by its key. */
  const find = (key: string) => [...(root.current?.querySelectorAll<HTMLElement>("[data-wizard-item]") ?? [])].find((el) => el.dataset.wizardItem === key);
  const moved = useRef(false);
  /** The step whose answer should travel to its line on the next commit. */
  const lift = useRef<string | null>(null);
  // A check may finish after a render, so the walk below reads the steps as they are then.
  const latest = useRef(steps);
  useLayoutEffect(() => {
    latest.current = steps;
  });

  const go = (to: number) => {
    const next = clampStep(to, last + 1);
    moved.current = true;
    setLive(true);
    if (current === undefined) setOwn(next);
    onCurrentChange?.(next);
    if (syncUrl && typeof window !== "undefined") {
      const url = new URL(window.location.href);
      const id = paramForStepId(ids, next);
      if (id) url.searchParams.set(syncUrl, id);
      else url.searchParams.delete(syncUrl);
      window.history.replaceState(null, "", url);
    }
  };

  // Read ?step= once, after mount, so server and client markup match. Motion turns on two frames later.
  useEffect(() => {
    const i = syncUrl ? stepFromParam(new URLSearchParams(window.location.search).get(syncUrl), ids) : null;
    // Moves to the step the URL names, the same way a step change does.
    const goTo = (to: number) => {
      if (current === undefined) setOwn(to);
      onCurrentChange?.(to);
    };
    if (i !== null && i !== index) goTo(i);
    let raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(() => setLive(true));
    });
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Focus the heading when the open step changes (not on first render). It is still on its way up, so do not scroll to
  // where it is now: once the fold has settled, bring the open step into view if it ended up outside.
  useEffect(() => {
    if (moved.current) find(openKey)?.querySelector("h3")?.focus({ preventScroll: true });
    const reduced = prefersReducedMotion();
    const t = setTimeout(
      () => {
        setFold({ key: openKey, settled: true });
        if (!moved.current) return;
        const item = find(openKey);
        const target = item && item.offsetHeight < window.innerHeight ? item : item?.querySelector("h3");
        target?.scrollIntoView({ block: "nearest", behavior: reduced ? "auto" : "smooth" });
      },
      // Travel is the first token past the glide.
      reduced ? 0 : MOTION.travel,
    );
    return () => clearTimeout(t);
  }, [openKey]);

  // The answer lifts off the words it was picked by, or the field it was typed in, and lands on the line while the step
  // folds under it. Runs before the fold's first frame, so the step is still where the person last saw it.
  useLayoutEffect(() => {
    const id = lift.current;
    lift.current = null;
    const item = id === null ? undefined : find(`step:${id}`);
    const el = item?.querySelector<HTMLElement>("[data-wizard-answer]");
    const form = item?.querySelector("form");
    const words = el?.textContent?.trim();
    if (!el || !form || !words || prefersReducedMotion() || typeof el.animate !== "function") return;
    const from = [...form.querySelectorAll<HTMLElement>("*")].find((n) => !n.children.length && n.textContent?.trim() === words) ?? form.querySelector<HTMLElement>(FIELD);
    if (!from) return;
    const a = from.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    const pad = parseFloat(getComputedStyle(from).paddingLeft) || 0;
    const run = el.animate([{ transform: `translate(${a.left + pad - b.left}px, ${a.top + a.height / 2 - b.top - b.height / 2}px)` }, { transform: "none" }], { duration: MOTION.glide, easing: EASE.glide });
    run.finished?.catch(() => {});
  }, [openKey]);

  /** Runs one step's check. True when it passed; otherwise the step is open with its message. */
  const check = async (at: number): Promise<boolean> => {
    const s = latest.current[at];
    const result = s?.validate?.();
    let message: string | null | undefined;
    if (result instanceof Promise) {
      setBusy(true);
      message = await result;
    } else message = result;
    if (!s || !message) return true;
    setError({ id: s.id, message });
    if (at !== index) go(at);
    return false;
  };

  /**
   * On from the open step to `target`, or without one to the first step that has no answer yet. Steps answered before
   * are checked again on the way: a change here may have broken one, and then that one opens with its message.
   */
  const advance = async (how: "done" | "skipped", target?: number) => {
    if (busy) return;
    const known: Record<string, "done" | "skipped"> = { ...answers };
    try {
      if (step) {
        if (how === "done" && !(await check(index))) return;
        known[step.id] = how;
        setAnswers(known);
        lift.current = how === "done" && step.summary !== undefined ? step.id : null;
      }
      setError(null);
      let to = index + 1;
      while (to < count && to !== target && known[ids[to]!]) {
        if (known[ids[to]!] === "done" && !(await check(to))) return;
        to++;
      }
      if (to <= last) return go(to);
      setBusy(true);
      await onFinish?.();
      moved.current = true;
      setLive(true);
      setFinished(true);
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    // A form inside a dialog or another React form: this submit is ours alone.
    e.stopPropagation();
    void advance("done");
  };

  const back = (to: number) => {
    setError(null);
    go(to);
  };

  const card = variant === "card";
  const rail = card ? "px-4 @[34rem]:px-5" : "";
  const item = (key: string) => cn("scroll-my-4 border-t border-border first:border-t-0", card && (openKey === key ? "bg-card" : "bg-muted/40"), card && live && "transition-colors duration-(--kn-dur-slow) ease-(--kn-ease-out) motion-reduce:transition-none");
  const region = (key: string) => ({ open: openKey === key, live, settled: fold.key === key && fold.settled });

  const body = (key: string, at: number, content: { description?: ReactNode; children?: ReactNode; optional?: boolean; error?: string | null }) => (
    <Region {...region(key)}>
      {visited.includes(key) && (
        <form noValidate onSubmit={submit} className={cn("pb-5", rail)}>
          {content.description && <p className="-mt-2 max-w-[60ch] text-[13.5px] leading-5 text-pretty text-muted-foreground">{content.description}</p>}
          {content.children != null && content.children !== false && <div className="mt-4">{content.children}</div>}
          <StepError message={content.error ?? null} />
          <div className="mt-5 flex flex-wrap items-center gap-2">
            {/* Next stands first on every step, so it never moves when Back appears. */}
            <Button type="submit" loading={busy && openKey === key}>
              {at === last ? finishLabel : "Next"}
            </Button>
            {at > 0 && (
              <Button type="button" variant="secondary" disabled={busy} onClick={() => back(index - 1)}>
                Back
              </Button>
            )}
            {content.optional && at !== last && (
              <Button type="button" variant="quiet" className="ml-1.5" disabled={busy} onClick={() => void advance("skipped")}>
                Skip
              </Button>
            )}
          </div>
        </form>
      )}
    </Region>
  );

  return (
    <section ref={root} aria-label={ariaLabel} className={cn("@container w-full text-left", card && "overflow-clip rounded-2xl border border-border bg-card text-card-foreground shadow-xs", className)}>
      <MotionStyle />
      <ol className="m-0 list-none p-0">
        {steps.map((s, i) => {
          const key = `step:${s.id}`;
          const state = finished ? (answers[s.id] ?? "done") : lineState(i, index, s.id, answers);
          const passed = state === "done" || state === "skipped";
          return (
            <li key={s.id} data-wizard-item={key} aria-current={state === "open" ? "step" : undefined} className={item(key)}>
              <Line
                title={s.title}
                state={state}
                answer={lineAnswer(state === "open" ? (answers[s.id] ?? "ahead") : state, s.summary)}
                note={state === "open" ? stepCaption(i, count, hasReview) : s.optional ? "Optional" : null}
                position={`${stepCaption(i, count, hasReview).toLowerCase()}${s.optional ? ", optional" : ""}`}
                live={live}
                disabled={busy}
                onOpen={passed && !finished ? () => (i < index ? back(i) : void advance("done", i)) : undefined}
                rail={rail}
              />
              {body(key, i, { description: s.description, children: s.children, optional: s.optional, error: error?.id === s.id ? error.message : null })}
            </li>
          );
        })}
        {review && !finished && (
          <li data-wizard-item="review" aria-current={phase === "review" ? "step" : undefined} className={item("review")}>
            <Line
              title={review.title ?? "Review"}
              state={phase === "review" ? "open" : "ahead"}
              answer={null}
              note={phase === "review" ? stepCaption(count, count, true) : null}
              position={stepCaption(count, count, true).toLowerCase()}
              live={live}
              disabled={busy}
              rail={rail}
            />
            {body("review", count, { description: review.description, children: review.children })}
          </li>
        )}
      </ol>
      <div data-wizard-item="success" className={cn("scroll-my-4", finished && "border-t border-border")}>
        <Region {...region("success")}>
          {finished && (
            <div className={cn("py-5", rail)}>
              <h3 tabIndex={-1} className={cn("flex w-fit items-center gap-2 rounded-sm text-[16px] leading-6 font-semibold text-foreground outline-none", focusRing)}>
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" data-kn-m="draw" className="size-4 flex-none">
                  <path className="kn-m-stroke" pathLength={1} d="M3 8.5l3.2 3.2L13 4.8" />
                </svg>
                {success?.title ?? "Setup complete"}
              </h3>
              <p role="status" className="mt-1 text-[13.5px] leading-5 text-pretty text-muted-foreground">
                {success?.description ?? "Everything is saved. You can change any of it later in Settings."}
              </p>
              {success?.action && <div className="mt-4">{success.action}</div>}
            </div>
          )}
        </Region>
      </div>
    </section>
  );
}
