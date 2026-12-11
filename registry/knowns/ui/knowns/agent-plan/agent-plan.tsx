"use client";
/** @registry name="agent-plan" type="ui" title="Agent plan" description="The steps an agent intends to take, checked off live: step states, steps that wait for your approval, tool marks, sub-steps that fold around the current one, elapsed times, a progress bar, animated plan changes, Approve plan / Edit plan and a one-line collapsed view. Reads the run store or plain props." */

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { useAgentSnapshot, type AgentRun } from "@/registry/knowns/lib/knowns/run";
import { Button } from "../button";
import { Spinner } from "../spinner";
import { ApprovalPrompt } from "../approval-prompt/approval-prompt";
import { Fold, MotionStyle, usePlay } from "@/registry/knowns/lib/knowns/motion";
import { EASE as KN_EASE, MOTION } from "@/registry/knowns/lib/knowns/motion-utils";
import {
  STATUS_LABEL,
  elapsedOf,
  foldSubsteps,
  gateOf,
  isLive,
  formatElapsed,
  mergeRun,
  planProgress,
  planState,
  planSummary,
  statusOf,
  type PlanGate,
  type PlanStep,
  type PlanStepStatus,
} from "./plan-utils";

export type { PlanGate, PlanState, PlanStep, PlanStepStatus } from "./plan-utils";

/** Every word the plan shows. `{n}` stands for a number. */
export interface AgentPlanLabels {
  approvePlan: string;
  editPlan: string;
  /** The header badge while the plan waits for Approve plan. */
  needsApproval: string;
  proposed: string;
  running: string;
  done: string;
  failed: string;
  /** Right of a gated step that is not reached yet. */
  gate: string;
  /** Right of a step that waits for you, and the header badge meanwhile. */
  waiting: string;
  replaced: string;
  skipped: string;
  declined: string;
  approveStep: string;
  declineStep: string;
  /** Who asks on a gated step's card: "Agent wants to". */
  agent: string;
  wantsTo: string;
  earlier: string;
  more: string;
  noSteps: string;
  progress: string;
  /** Step states read to screen readers. */
  status: Record<PlanStepStatus, string>;
}

export const AGENT_PLAN_LABELS: AgentPlanLabels = {
  approvePlan: "Approve plan",
  editPlan: "Edit plan",
  needsApproval: "Needs approval",
  proposed: "Proposed",
  running: "Running",
  done: "Done",
  failed: "Failed",
  gate: "Approval",
  waiting: "Needs you",
  replaced: "Replaced",
  skipped: "Skipped",
  declined: "Declined",
  approveStep: "Approve",
  declineStep: "Decline",
  agent: "Agent",
  wantsTo: "wants to",
  earlier: "+{n} earlier",
  more: "+{n} more",
  noSteps: "No steps yet.",
  progress: "Plan progress",
  status: STATUS_LABEL,
};

type Labels = AgentPlanLabels;

export interface AgentPlanProps {
  /** The planned steps, in order. With `run`, steps whose id matches a task take its live state. */
  steps?: PlanStep[];
  /** Read live state from a run: tasks become step status, times and summaries. */
  run?: AgentRun;
  /** With `run`: this agent's tasks that are not in `steps` are added at the end. */
  actor?: string;
  title?: ReactNode;
  /** What the plan is for, one or two lines under the title. */
  goal?: ReactNode;
  /**
   * With `run`: the id of an approval request for this plan. While it is pending the footer shows
   * Approve plan / Edit plan, which resolve it as approved / denied.
   */
  approval?: string;
  /** Shows Approve plan while nothing has started (or while `approval` is pending). */
  onApprove?: () => void;
  /** Shows Edit plan next to Approve plan. */
  onEdit?: () => void;
  /** Same as `labels.approvePlan`. */
  approveLabel?: string;
  /** Same as `labels.editPlan`. */
  editLabel?: string;
  /** A step with `gate` that is waiting: Approve on its card. You set the step's status (active, or what follows). */
  onStepApprove?: (id: string) => void;
  /** A step with `gate` that is waiting: Decline on its card. Set its status to "declined" to strike it through. */
  onStepDecline?: (id: string) => void;
  /** Every word the plan shows, for another language or your own wording. */
  labels?: Partial<Omit<AgentPlanLabels, "status">> & { status?: Partial<AgentPlanLabels["status"]> };
  /** Controlled collapsed state: one summary line instead of the list. */
  collapsed?: boolean;
  defaultCollapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  /** Let the header toggle the collapsed view. Default true. */
  collapsible?: boolean;
  /** Announce step changes to screen readers. Default true. */
  announce?: boolean;
  /**
   * Opt-in: each step's marker becomes a checkbox the reader can tick (a demo, a manual checklist). Called with
   * the step id and whether it should now be done; you update `steps`. Without it the markers are read-only.
   */
  onStepToggle?: (id: string, done: boolean) => void;
  /** Clock for elapsed times. Default Date.now. */
  now?: () => number;
  className?: string;
}

const CSS = `
@keyframes knpl-in { from { opacity: 0; transform: translateY(-4px) } to { opacity: 1; transform: none } }
@keyframes knpl-out { from { opacity: 1; transform: none } to { opacity: 0; transform: translateX(6px) } }
`;
const EASE = KN_EASE.out;
const LEAVE_MS = MOTION.base;
const NO_STEPS: PlanStep[] = [];


function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof matchMedia === "undefined") return;
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- matchMedia is read after mount so the server render matches
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduced;
}

/** Re-renders every second while `on`, for live elapsed times. */
function useTick(on: boolean, now: () => number) {
  // The clock goes through a ref, so an inline `now={() => …}` doesn't restart the interval each render.
  const clock = useRef(now);
  useLayoutEffect(() => {
    clock.current = now;
  });
  const [t, setT] = useState(now);
  useEffect(() => {
    if (!on) return;
    setT(clock.current());
    const id = setInterval(() => setT(clock.current()), 1000);
    return () => clearInterval(id);
  }, [on]);
  return on ? t : now();
}

/* ── Icons ── */

const Check = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-3">
    <path className="kn-m-stroke" pathLength={1} d="M3.5 8.5l3 3 6-7" />
  </svg>
);
const Cross = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="size-3">
    <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
  </svg>
);
const Dash = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="size-3">
    <path d="M4.5 8h7" />
  </svg>
);
const Chevron = ({ open }: { open: boolean }) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={cn("size-3.5 shrink-0 text-muted-foreground transition-transform duration-(--kn-dur) ease-(--kn-ease-out)", open && "rotate-90")}
  >
    <path d="M6 4l4 4-4 4" />
  </svg>
);

/** A step that waits on a person (an install to allow, a post to approve): an amber clock on a tint. */
const Clock = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-3">
    <circle cx="8" cy="8" r="5.5" />
    <path d="M8 5.2V8l1.9 1.2" />
  </svg>
);

/** What a marker can show: a plan step's status (waiting is an amber clock: the step needs a person before it can go on). */
export type PlanMarkerStatus = PlanStepStatus;

/** The marker in front of a step: its number while pending, then a spinner, check, dash or cross. */
function Marker({ status, n, small }: { status: PlanMarkerStatus; n?: number; small?: boolean }) {
  const box = cn("grid shrink-0 place-items-center rounded-full", small ? "size-4 text-[10.5px]" : "size-5 text-[10.5px]");
  if (status === "waiting") return <span className={cn(box, "bg-amber-500/12 text-amber-700 dark:bg-amber-400/14 dark:text-amber-300")}><Clock /></span>;
  if (status === "active")
    return (
      <span className={cn(box, "text-foreground")}>
        <Spinner label="" className={small ? "size-3" : "size-3.5"} />
      </span>
    );
  if (status === "done")
    // kn-m-ring / kn-m-stroke: still by default; a parent with data-kn-m="draw" pops the ring and draws the check.
    return <span className={cn(box, "kn-m-ring bg-emerald-500/12 text-emerald-600 dark:bg-emerald-400/14 dark:text-emerald-400")}><Check /></span>;
  if (status === "failed") return <span className={cn(box, "bg-red-500/12 text-red-600 dark:bg-red-400/14 dark:text-red-400")}><Cross /></span>;
  if (status === "skipped" || status === "declined") return <span className={cn(box, "text-muted-foreground/70")}><Dash /></span>;
  return (
    <span
      className={cn(
        box,
        "font-medium tabular-nums text-muted-foreground shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--foreground)_14%,transparent)]",
      )}
    >
      {small ? <span className="size-1 rounded-full bg-current opacity-60" /> : n}
    </span>
  );
}

/**
 * The plan's step marker on its own, for lists that show steps outside a plan (a capability ladder, a checklist row):
 * a number or a dot while pending, a spinner while active, a check, a dash, a cross, or an amber clock while waiting.
 * Decorative: say the status in text next to it.
 */
export function PlanStepMarker({ status, n, small }: { status: PlanMarkerStatus; n?: number; small?: boolean }) {
  return <Marker status={status} n={n} small={small} />;
}

type Row = { step: PlanStep; leaving?: boolean };

/** Keeps removed steps on screen for a moment so they can fade out where they were. */
function usePresence(list: PlanStep[], reduced: boolean): Row[] {
  const prev = useRef(list);
  const [leaving, setLeaving] = useState<{ step: PlanStep; after: string | null }[]>([]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useLayoutEffect(() => {
    const before = prev.current;
    prev.current = list;
    if (reduced) return;
    const ids = new Set(list.map((s) => s.id));
    const gone = before.filter((s) => !ids.has(s.id)).map((s) => ({ step: s, after: before[before.indexOf(s) - 1]?.id ?? null }));
    if (!gone.length) return;
    setLeaving((l) => [...l.filter((x) => !ids.has(x.step.id) && !gone.some((g) => g.step.id === x.step.id)), ...gone]);
    timers.current.push(setTimeout(() => setLeaving((l) => l.filter((x) => !gone.some((g) => g.step.id === x.step.id))), LEAVE_MS));
  }, [list, reduced]);

  return useMemo(() => {
    const ids = new Set(list.map((s) => s.id));
    const rows: Row[] = list.map((step) => ({ step }));
    for (const g of leaving) {
      if (ids.has(g.step.id)) continue;
      const at = g.after === null ? 0 : rows.findIndex((r) => r.step.id === g.after) + 1;
      rows.splice(at > 0 || g.after === null ? at : rows.length, 0, { step: g.step, leaving: true });
    }
    return rows;
  }, [list, leaving]);
}

/** Slides rows to their new place when the order changes (FLIP with the Web Animations API). */
function useFlip(container: RefObject<HTMLElement | null>, reduced: boolean) {
  const tops = useRef(new Map<string, number>());
  const order = useRef("");
  useLayoutEffect(() => {
    const el = container.current;
    if (!el) return;
    const rows = [...el.querySelectorAll<HTMLElement>("[data-step-row]")];
    // Only a change of order moves rows. A fold opening or closing above a row moves it with its own transition;
    // replaying that offset here would snap the row back and slide it a second time.
    const ids = rows.map((row) => row.dataset.stepRow).join("\n");
    const reordered = ids !== order.current;
    order.current = ids;
    const next = new Map<string, number>();
    rows.forEach((row) => {
      const id = row.dataset.stepRow!;
      const top = row.offsetTop;
      next.set(id, top);
      const was = tops.current.get(id);
      if (reordered && !reduced && was !== undefined && was !== top && typeof row.animate === "function")
        row.animate([{ transform: `translateY(${was - top}px)` }, { transform: "none" }], { duration: MOTION.slow, easing: EASE });
    });
    tops.current = next;
  });
}

/** What changed since the last render, as one sentence for the live region. */
function useAnnouncement(steps: PlanStep[], on: boolean): string {
  const prev = useRef(new Map<string, PlanStepStatus>());
  const [text, setText] = useState("");
  useEffect(() => {
    const before = prev.current;
    const now = new Map(steps.map((s) => [s.id, statusOf(s)]));
    prev.current = now;
    if (!on || !before.size) return;
    const list = steps.filter((s) => !s.replacedBy);
    const changed = steps.find((s) => before.get(s.id) !== undefined && before.get(s.id) !== statusOf(s));
    const added = steps.filter((s) => !before.has(s.id));
    if (changed) {
      const n = list.indexOf(changed) + 1;
      const verb = { active: "started", waiting: "needs your approval", done: "done", failed: "failed", skipped: "skipped", declined: "declined", pending: "pending" }[statusOf(changed)];
      setText(`Step ${n > 0 ? n : ""} ${verb}: ${changed.title}`.replace("  ", " "));
    } else if (added.length) setText(`Plan changed: ${added.length} ${added.length === 1 ? "step" : "steps"} added`);
  }, [steps, on]);
  return text;
}

/** A sub-step line: one row, 20px high, so a long list does not jump as it ticks. */
function SubRow({ sub, now, labels }: { sub: PlanStep; now: number; labels: Labels }) {
  const s = statusOf(sub);
  const ms = elapsedOf(sub, now);
  const struck = Boolean(sub.replacedBy) || s === "declined";
  return (
    <li data-status={s} aria-label={`${labels.status[s]}: ${sub.title}`} className="flex h-5 items-center gap-2">
      <Marker status={sub.replacedBy ? "skipped" : s} small />
      {sub.tool && <span aria-hidden="true" className="grid size-3.5 shrink-0 place-items-center text-muted-foreground [&>svg]:size-full">{sub.tool}</span>}
      <span className={cn("min-w-0 flex-1 truncate text-[12.5px]", s === "active" || s === "waiting" ? "text-foreground" : "text-muted-foreground", struck && "line-through decoration-foreground/30")}>{sub.title}</span>
      {s === "waiting" ? (
        <span className="shrink-0 text-[11px] font-medium text-amber-700 dark:text-amber-300">{labels.waiting}</span>
      ) : ms !== undefined && s !== "skipped" && s !== "declined" ? (
        <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">{formatElapsed(ms)}</span>
      ) : null}
    </li>
  );
}

/** "+3 earlier" / "+4 more": shows the sub-steps a long list keeps folded. */
function MoreButton({ text, onClick }: { text: string; onClick: () => void }) {
  return (
    <li className="flex h-5 items-center">
      <button
        type="button"
        onClick={onClick}
        className={cn("-mx-1 rounded-[5px] px-1 text-[11.5px] font-medium text-muted-foreground transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:text-foreground", focusRing)}
      >
        {text}
      </button>
    </li>
  );
}

function Substeps({ steps, now, labels, id }: { steps: PlanStep[]; now: number; labels: Labels; id: string }) {
  const [all, setAll] = useState({ earlier: false, more: false });
  const w = foldSubsteps(steps);
  const start = all.earlier ? 0 : w.start;
  const end = all.more ? steps.length : w.end;
  return (
    <ol id={id} className="mt-1.5 flex flex-col gap-1 border-l border-[color-mix(in_srgb,var(--foreground)_9%,transparent)] pl-3">
      {start > 0 && <MoreButton text={labels.earlier.replace("{n}", String(start))} onClick={() => setAll((a) => ({ ...a, earlier: true }))} />}
      {steps.slice(start, end).map((sub) => (
        <SubRow key={sub.id} sub={sub} now={now} labels={labels} />
      ))}
      {end < steps.length && <MoreButton text={labels.more.replace("{n}", String(steps.length - end))} onClick={() => setAll((a) => ({ ...a, more: true }))} />}
    </ol>
  );
}

function StepRow({
  row,
  n,
  now,
  fresh,
  open,
  onOpenChange,
  onToggle,
  onApprove,
  onDecline,
  labels,
}: {
  row: Row;
  n: number | undefined;
  now: number;
  fresh: boolean;
  open: boolean;
  onOpenChange: (id: string, open: boolean) => void;
  onToggle?: (id: string, done: boolean) => void;
  onApprove?: (id: string) => void;
  onDecline?: (id: string) => void;
  labels: Labels;
}) {
  const { step } = row;
  const status = statusOf(step);
  const play = usePlay(status, (a, b) => (b === "done" && a !== "done" ? "draw" : undefined));
  const replaced = Boolean(step.replacedBy);
  const struck = replaced || status === "declined";
  const ms = elapsedOf(step, now);
  const gate = gateOf(step);
  const subs = step.steps && step.steps.length > 0 ? step.steps : undefined;
  const subsId = useId();

  const meta = replaced ? (
    <span className="shrink-0 text-[11.5px] text-muted-foreground">{labels.replaced}</span>
  ) : status === "skipped" || status === "declined" ? (
    <span className="shrink-0 text-[11.5px] text-muted-foreground">{status === "skipped" ? labels.skipped : labels.declined}</span>
  ) : status === "waiting" ? (
    <span className="shrink-0 text-[11.5px] font-medium text-amber-700 dark:text-amber-300">{labels.waiting}</span>
  ) : status === "pending" && gate ? (
    <span className="shrink-0 text-[11.5px] text-muted-foreground">{labels.gate}</span>
  ) : ms !== undefined ? (
    <span className="shrink-0 text-[11.5px] tabular-nums text-muted-foreground">{formatElapsed(ms)}</span>
  ) : null;

  // One line, 20px: a long title is cut with an ellipsis instead of pushing the rows below.
  const line = (
    <>
      {step.tool && <span aria-hidden="true" className="grid size-4 shrink-0 place-items-center text-muted-foreground [&>svg]:size-full">{step.tool}</span>}
      <span
        className={cn(
          "min-w-0 flex-1 truncate text-[13.5px] leading-5",
          status === "active" || status === "waiting" ? "font-medium text-foreground" : "text-foreground/90",
          (status === "skipped" || struck) && "text-muted-foreground",
          struck && "line-through decoration-foreground/35",
          status === "failed" && "text-red-700 dark:text-red-300",
        )}
      >
        {step.title}
      </span>
      {meta}
      {subs && <Chevron open={open} />}
    </>
  );

  return (
    <li
      data-step-row={step.id}
      data-status={status}
      data-replaced={replaced || undefined}
      aria-label={`${replaced ? labels.replaced : labels.status[status]}: ${step.title}`}
      className={cn(
        "relative flex gap-3 py-1.5",
        fresh && "motion-safe:animate-[knpl-in_var(--kn-dur-slow)_var(--kn-ease-out)_both]",
        row.leaving && "pointer-events-none motion-safe:animate-[knpl-out_var(--kn-dur)_var(--kn-ease-out)_both]",
      )}
    >
      {/* key + usePlay: the check draws once when this step turns done, never on first render or a re-render. */}
      <span key={status} data-kn-m={play} className="relative flex flex-col items-center pt-px">
        {onToggle && !replaced && !row.leaving ? (
          <button
            type="button"
            role="checkbox"
            aria-checked={status === "done"}
            aria-label={`${labels.status.done}: ${step.title}`}
            onClick={() => onToggle(step.id, status !== "done")}
            className={cn(
              "relative grid cursor-pointer place-items-center rounded-full after:absolute after:-inset-1.5 after:content-['']",
              "transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-[color-mix(in_srgb,var(--foreground)_8%,transparent)]",
              focusRing,
            )}
          >
            <Marker status={status} n={n} />
          </button>
        ) : (
          <Marker status={replaced ? "skipped" : status} n={n} />
        )}
      </span>
      <span className="min-w-0 flex-1">
        {subs ? (
          // A step with sub-steps opens and closes them: a real button, so Enter and Space work.
          <button
            type="button"
            aria-expanded={open}
            aria-controls={subsId}
            onClick={() => onOpenChange(step.id, !open)}
            className={cn(
              "-mx-1 flex h-5 w-[calc(100%+0.5rem)] items-center gap-2 rounded-[6px] px-1 text-left transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-[color-mix(in_srgb,var(--foreground)_5%,transparent)]",
              focusRing,
            )}
          >
            {line}
          </button>
        ) : (
          <span className="flex h-5 items-center gap-2">{line}</span>
        )}
        {step.detail && <span className={cn("mt-0.5 block truncate text-[12px] text-muted-foreground", struck && "line-through decoration-foreground/25")}>{step.detail}</span>}
        {subs && (
          <Fold open={open}>
            <Substeps id={subsId} steps={subs} now={now} labels={labels} />
          </Fold>
        )}
        {gate && (
          <Fold open={status === "waiting" && !row.leaving}>
            <StepGate step={step} gate={gate} labels={labels} onApprove={onApprove} onDecline={onDecline} />
          </Fold>
        )}
      </span>
    </li>
  );
}

/** The Approve / Decline card under a waiting step. It mounts when the step starts waiting (the Fold mounts on open), so that is when it was asked. */
function StepGate({ step, gate, labels, onApprove, onDecline }: { step: PlanStep; gate: PlanGate; labels: Labels; onApprove?: (id: string) => void; onDecline?: (id: string) => void }) {
  // On the visitor's clock: the card counts "just now", "2m ago" from it.
  const [askedAt] = useState(() => Date.now());
  return (
    <ApprovalPrompt
      className="mt-2"
      live={false}
      history={0}
      actors={[{ id: "agent", type: "agent", label: labels.agent }]}
      approvals={[{ id: step.id, actor: "agent", title: gate.title ?? step.title, detail: gate.detail, requestedAt: step.startedAt ?? askedAt }]}
      detailAs={gate.detailAs}
      labels={{ approve: labels.approveStep, deny: labels.declineStep, wantsTo: labels.wantsTo }}
      onDecision={(_, d) => (d === "approved" ? onApprove?.(step.id) : onDecline?.(step.id))}
    />
  );
}

/**
 * The steps an agent intends to take, checked off live: numbered steps with states, sub-steps, elapsed times
 * and a progress bar. When the plan changes, new steps fade in, removed ones fade out, moved ones slide, and
 * replaced ones are struck through. Optionally asks for approval before it runs, and collapses to one line.
 */
export function AgentPlan({
  steps: stepsProp = NO_STEPS,
  run,
  actor,
  title = "Plan",
  goal,
  approval,
  onApprove,
  onEdit,
  approveLabel,
  editLabel,
  onStepApprove,
  onStepDecline,
  labels: labelsProp,
  collapsed: collapsedProp,
  defaultCollapsed = false,
  onCollapsedChange,
  collapsible = true,
  announce = true,
  onStepToggle,
  now = Date.now,
  className,
}: AgentPlanProps) {
  const labels: Labels = {
    ...AGENT_PLAN_LABELS,
    ...labelsProp,
    ...(approveLabel ? { approvePlan: approveLabel } : {}),
    ...(editLabel ? { editPlan: editLabel } : {}),
    status: { ...STATUS_LABEL, ...labelsProp?.status },
  };
  const snap = useAgentSnapshot(run);
  const steps = useMemo(() => (snap ? mergeRun(stepsProp, snap.tasks, actor) : stepsProp), [snap, stepsProp, actor]);
  const reduced = useReducedMotion();
  const listRef = useRef<HTMLOListElement>(null);
  const rows = usePresence(steps, reduced);
  useFlip(listRef, reduced);

  // Steps that appear after the first render animate in; the first render does not.
  const [seen, setSeen] = useState(() => ({ known: new Set(steps.map((s) => s.id)), fresh: new Set<string>() }));
  const added = steps.filter((s) => !seen.known.has(s.id));
  if (added.length) {
    const known = new Set(seen.known);
    const fresh = new Set(seen.fresh);
    for (const s of added) {
      known.add(s.id);
      fresh.add(s.id);
    }
    setSeen({ known, fresh });
  }

  // Only a running or waiting step shows its sub-steps on its own; a step you open or close stays as you left it.
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  const setOpen = (id: string, open: boolean) => setOpened((o) => ({ ...o, [id]: open }));

  const [localCollapsed, setLocalCollapsed] = useState(defaultCollapsed);
  const collapsed = collapsedProp ?? localCollapsed;
  const toggle = () => {
    const next = !collapsed;
    if (collapsedProp === undefined) setLocalCollapsed(next);
    onCollapsedChange?.(next);
  };

  const progress = planProgress(steps);
  const state = planState(steps);
  const anyActive = steps.some((s) => statusOf(s) === "active" || s.steps?.some((x) => statusOf(x) === "active"));
  const waiting = steps.some((s) => !s.replacedBy && (statusOf(s) === "waiting" || s.steps?.some((x) => statusOf(x) === "waiting")));
  const t = useTick(anyActive, now);
  const message = useAnnouncement(steps, announce);
  const finished = usePlay(state, (a, b) => (b === "done" && a !== "done" ? "draw" : undefined));

  const pending = approval ? snap?.approvals.find((a) => a.id === approval && !a.decision) : undefined;
  const asking = approval ? Boolean(pending) : Boolean(onApprove) && state === "proposed";
  const decide = (decision: "approved" | "denied") => {
    if (pending && run) run.emit({ type: "approval.resolve", id: pending.id, decision });
    if (decision === "approved") onApprove?.();
    else onEdit?.();
  };

  const startedAt = Math.min(...steps.map((s) => s.startedAt ?? Infinity));
  const endedAt = state === "done" || state === "failed" ? Math.max(...steps.map((s) => s.endedAt ?? s.startedAt ?? 0)) : t;
  const total = Number.isFinite(startedAt) ? formatElapsed(endedAt - startedAt) : undefined;

  const bodyId = useId();
  const summary = planSummary(steps);
  let n = 0;

  const header = (
    <>
      {collapsible && <Chevron open={!collapsed} />}
      <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-foreground">{title}</span>
      {/* The plan finishing is rare: the Done badge pops once and its check draws (only on that change, never on mount). */}
      <span key={state} data-kn-m={finished} className="contents">
      <span
        className={cn(
          "kn-m-ring inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-px text-[11px] font-medium",
          state === "running" && !waiting && "bg-sky-500/10 text-sky-700 dark:text-sky-300",
          state === "running" && waiting && "bg-amber-500/12 text-amber-700 dark:text-amber-300",
          state === "done" && "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
          state === "failed" && "bg-red-500/10 text-red-700 dark:text-red-300",
          state === "proposed" && "bg-[color-mix(in_srgb,var(--foreground)_6%,transparent)] text-muted-foreground",
        )}
      >
        {finished && (
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="-ml-0.5 size-2.5">
            <path className="kn-m-stroke" pathLength={1} d="M3.5 8.5l3 3 6-7" />
          </svg>
        )}
        {asking ? labels.needsApproval : state === "running" && waiting ? labels.waiting : labels[state]}
      </span>
      </span>
      <span className="shrink-0 text-[12px] tabular-nums text-muted-foreground">
        {progress.done}/{progress.total}
        {total && <span className="ml-2">{total}</span>}
      </span>
    </>
  );

  return (
    <section
      aria-label={typeof title === "string" ? title : "Plan"}
      className={cn(
        "w-full rounded-[14px] bg-card text-card-foreground",
        "shadow-[0_0_0_1px_color-mix(in_srgb,var(--foreground)_8%,transparent),0_1px_2px_rgb(0_0_0/0.04),inset_0_1px_0_color-mix(in_srgb,white_4%,transparent)]",
        "dark:bg-[color-mix(in_srgb,var(--muted)_30%,var(--card))]",
        className,
      )}
    >
      <MotionStyle />
      <style href="kn-agent-plan" precedence="default">
        {CSS}
      </style>
      {collapsible ? (
        <button
          type="button"
          aria-expanded={!collapsed}
          aria-controls={bodyId}
          onClick={toggle}
          className={cn("box-content flex min-h-7 w-[calc(100%-2rem)] items-center gap-2 rounded-[14px] px-4 pt-4 text-left", collapsed ? "pb-4" : "pb-2", focusRing)}
        >
          {header}
        </button>
      ) : (
        <div className="box-content flex min-h-7 items-center gap-2 px-4 pt-4 pb-2">{header}</div>
      )}

      {/* Progress: a hairline track with a bar that grows by transform. */}
      <div
        role="progressbar"
        aria-label={labels.progress}
        aria-valuemin={0}
        aria-valuemax={progress.total}
        aria-valuenow={progress.done}
        aria-valuetext={summary}
        className="mx-4 h-[3px] overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--foreground)_8%,transparent)]"
      >
        <div
          className={cn(
            "h-full w-full origin-left rounded-full transition-transform duration-(--kn-dur-slow) ease-(--kn-ease-inout)",
            state === "failed" ? "bg-red-500/80" : state === "done" ? "bg-emerald-500/85" : "bg-foreground/70",
          )}
          style={{ transform: `scaleX(${progress.ratio})` }}
        />
      </div>

      <div id={bodyId}>
        {collapsed ? (
          <p className="flex items-center gap-2 px-4 pt-2.5 pb-3.5 text-[12.5px] text-muted-foreground">
            {state === "done" ? <Marker status="done" small /> : progress.current && <Marker status={statusOf(progress.current)} n={progress.index} small />}
            <span className="min-w-0 truncate">{summary}</span>
          </p>
        ) : (
          <>
            {goal && <p className="px-4 pt-2.5 text-[12.5px] leading-relaxed text-muted-foreground">{goal}</p>}
            <ol ref={listRef} className="relative flex flex-col px-4 pt-2 pb-3">
              {rows.map((row) => {
                const counted = !row.step.replacedBy && !row.leaving;
                if (counted) n++;
                return (
                  <StepRow
                    key={row.step.id}
                    row={row}
                    n={counted ? n : undefined}
                    now={t}
                    fresh={seen.fresh.has(row.step.id)}
                    open={opened[row.step.id] ?? isLive(row.step)}
                    onOpenChange={setOpen}
                    onToggle={onStepToggle}
                    onApprove={onStepApprove}
                    onDecline={onStepDecline}
                    labels={labels}
                  />
                );
              })}
              {rows.length === 0 && <li className="py-2 text-[12.5px] text-muted-foreground">{labels.noSteps}</li>}
            </ol>
          </>
        )}
        {asking && (
          <div className="flex items-center justify-end gap-2 border-t border-[color-mix(in_srgb,var(--foreground)_7%,transparent)] px-4 py-3">
            {(onEdit || pending) && (
              <Button variant="secondary" size="sm" onClick={() => decide("denied")}>
                {labels.editPlan}
              </Button>
            )}
            <Button size="sm" onClick={() => decide("approved")}>
              {labels.approvePlan}
            </Button>
          </div>
        )}
      </div>

      <span className="sr-only" aria-live="polite">
        {message}
      </span>
    </section>
  );
}

export default AgentPlan;
