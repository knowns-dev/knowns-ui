/** @registry part-of="setup-wizard" */
/**
 * Pure helpers for the Setup Wizard: which screen is showing and how a step maps to the URL.
 * No React, so tests and servers can use them.
 */

/** Keeps a step index inside 0..count-1 (0 when there are no steps or the value is not a number). */
export function clampStep(index: number, count: number): number {
  if (!Number.isFinite(index)) return 0;
  return Math.min(Math.max(Math.trunc(index), 0), Math.max(count - 1, 0));
}

/** The index a URL value names (`?step=model`), or null when it names nothing. */
export function stepFromParam(value: string | null | undefined, ids: readonly string[]): number | null {
  if (!value) return null;
  const i = ids.indexOf(value);
  return i === -1 ? null : i;
}

/** What to show next to the steps: the wizard's own steps, a review screen, or the final success screen. */
export type WizardPhase = "step" | "review" | "success";

/** `count` steps, then an optional review screen at index `count`. `finished` wins. */
export function wizardPhase(index: number, count: number, hasReview: boolean, finished: boolean): WizardPhase {
  if (finished) return "success";
  return hasReview && index >= count ? "review" : "step";
}

/** The last screen's index: the last step, or the review screen after it. */
export const lastIndex = (count: number, hasReview: boolean) => Math.max(count - 1, 0) + (hasReview ? 1 : 0);

/** "Step 2 of 4". Counts the review screen as a step when there is one. */
export const stepCaption = (index: number, count: number, hasReview: boolean) => `Step ${index + 1} of ${count + (hasReview ? 1 : 0)}`;

/** The URL value for a screen: the step's id, or null on the review screen (it has no id of its own). */
export const paramForStepId = (ids: readonly string[], index: number): string | null => ids[index] ?? null;

/** What a line says about its step: not reached yet, open now, answered, or passed over with Skip. */
export type LineState = "ahead" | "open" | "done" | "skipped";

/** Which steps the person has answered or skipped so far, by step id. */
export type Answers = Readonly<Record<string, "done" | "skipped">>;

/**
 * The state of step `at` while `index` is open. A step before the open one counts as done even when it was not
 * answered here (a setup resumed on a later step); one after it keeps its answer when the person went back.
 */
export function lineState(at: number, index: number, id: string, answers: Answers): LineState {
  if (at === index) return "open";
  return answers[id] ?? (at < index ? "done" : "ahead");
}

/** What a line reads when its summary is empty. */
export const NOT_SET = "Not set";

/**
 * The words on a finished line. No `summary` prop reads "Done"; a summary that is empty (null, false or "") reads
 * "Not set", so a line never claims an answer that is not there.
 */
export function lineAnswer<T>(state: LineState, summary: T | undefined): T | string | null {
  if (state === "skipped") return "Skipped";
  if (state !== "done") return null;
  if (summary === undefined) return "Done";
  return summary === null || summary === false || summary === "" ? NOT_SET : summary;
}
