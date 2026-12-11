/** @registry part-of="onboarding-steps" */
/**
 * Pure state machine for the Onboarding Steps card: every open task moves
 * idle -> checking -> verifying -> done -> committed. No React, so tests can drive it.
 *
 * `start` only leaves idle, so a second press on a running row is dropped instead of queued, and two
 * rows can run at once. `commit` is the beat after the check pops, when the row joins the completed
 * list; the order it was committed in is kept so the completed group appends newest last.
 */

export type TaskPhase = "idle" | "checking" | "verifying" | "done";

export interface TaskRun {
  phase: TaskPhase;
  /** Moved into the completed group. */
  committed: boolean;
}

export interface OnboardingState {
  runs: Record<string, TaskRun>;
  /** Ids in the order they were committed. */
  order: string[];
}

export type OnboardingAction =
  | { type: "start"; id: string }
  | { type: "verify"; id: string }
  | { type: "finish"; id: string }
  | { type: "commit"; id: string }
  | { type: "reset"; ids: readonly string[] };

/** The step each phase moves to, when its beat is over. `done` has no next phase: it waits for `commit`. */
export const NEXT_PHASE: Record<TaskPhase, TaskPhase | null> = { idle: null, checking: "verifying", verifying: "done", done: null };

export const IDLE: TaskRun = { phase: "idle", committed: false };

/** A fresh run for every id. */
export function initialState(ids: readonly string[]): OnboardingState {
  const runs: Record<string, TaskRun> = {};
  for (const id of ids) runs[id] = IDLE;
  return { runs, order: [] };
}

/** The run for an id, or a fresh idle one if the task is new to this state. */
export const runOf = (state: OnboardingState, id: string): TaskRun => state.runs[id] ?? IDLE;

/** True while a row is working: the label says Checking… or Verifying… and the button is latched. */
export const isWorking = (phase: TaskPhase) => phase === "checking" || phase === "verifying";

/** What the Start button reads in each phase. */
export const PHASE_LABEL: Record<TaskPhase, string> = { idle: "Start", checking: "Checking...", verifying: "Verifying...", done: "Done" };

export function taskReducer(state: OnboardingState, action: OnboardingAction): OnboardingState {
  if (action.type === "reset") return initialState(action.ids);
  const run = state.runs[action.id];
  if (!run) return state;
  const set = (next: TaskRun, order = state.order): OnboardingState => ({ runs: { ...state.runs, [action.id]: next }, order });
  switch (action.type) {
    case "start":
      // Latch: a press on a row that is already running is ignored, never queued.
      return run.phase === "idle" && !run.committed ? set({ phase: "checking", committed: false }) : state;
    case "verify":
      return run.phase === "checking" ? set({ phase: "verifying", committed: false }) : state;
    case "finish":
      return run.phase === "verifying" ? set({ phase: "done", committed: false }) : state;
    case "commit":
      if (run.phase !== "done" || run.committed) return state;
      // Keep the first commit only, so a repeated action can never list a task twice.
      return set({ phase: "done", committed: true }, state.order.includes(action.id) ? state.order : [...state.order, action.id]);
    default:
      return state;
  }
}

/** Tasks not yet committed, in their original order: the open list. */
export function openTasks<T extends { id: string }>(tasks: readonly T[], state: OnboardingState): T[] {
  return tasks.filter((task) => !runOf(state, task.id).committed);
}

/** The tasks that were committed, newest last, resolved back to their data. */
export function committedTasks<T extends { id: string }>(tasks: readonly T[], order: readonly string[]): T[] {
  const byId = new Map(tasks.map((task) => [task.id, task]));
  return order.flatMap((id) => {
    const task = byId.get(id);
    return task ? [task] : [];
  });
}

export interface ProgressCounts {
  done: number;
  total: number;
  complete: boolean;
}

/** Counts for the ring and the header: tasks already done at mount plus the ones committed since. */
export function progressCounts(taskCount: number, initialCompleted: number, committed: number): ProgressCounts {
  const total = taskCount + initialCompleted;
  const done = initialCompleted + committed;
  return { done, total, complete: total > 0 && done >= total };
}

/** "2 of 5 complete". */
export const countLabel = (done: number, total: number) => `${done} of ${total} complete`;
