/** @registry part-of="funnel-chart" */
/** Pure helpers for the Funnel chart: each step with its share of the first, the share that moved on from the step before, the people lost and the largest drop. No React. */

export interface FunnelStep {
  label: string;
  /** How many reached this step (people, leads, deals). */
  n: number;
}

export interface FunnelRow extends FunnelStep {
  /** Share of the first step, 0 to 100, one decimal. */
  share: number;
  /** Share of the step before that reached this one, 0 to 100, whole number (100 on the first step). */
  step: number;
  /** Lost since the step before (0 on the first step). */
  lost: number;
  /** True on the step that loses the most. Only one step is marked, the first on a tie. */
  worst: boolean;
}

/** Each step with its share of the first step, its step conversion, the count lost since the step before and the step with the largest drop. */
export function funnelRows(steps: FunnelStep[]): FunnelRow[] {
  const top = steps[0]?.n ?? 0;
  const lost = steps.map((s, i) => (i ? Math.max(0, steps[i - 1]!.n - s.n) : 0));
  const most = Math.max(0, ...lost);
  const worst = most > 0 ? lost.indexOf(most) : -1;
  return steps.map((s, i) => {
    const prev = i ? steps[i - 1]!.n : s.n;
    return { ...s, share: top ? Math.round((s.n / top) * 1000) / 10 : 0, step: prev ? Math.round((s.n / prev) * 100) : 0, lost: lost[i]!, worst: i === worst };
  });
}

/** The rate from the first step to the last, 0 to 100, one decimal. */
export function conversion(steps: FunnelStep[]): number {
  const top = steps[0]?.n ?? 0;
  const end = steps[steps.length - 1]?.n ?? 0;
  return top ? Math.round((end / top) * 1000) / 10 : 0;
}
