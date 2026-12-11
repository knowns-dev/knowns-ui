/** @registry part-of="logo-cloud" */
/**
 * The swap order of a cycling logo cloud: which cell changes next and which logo takes it. Pure, so it is tested
 * without rendering. Cells take turns in a fixed order, the even cells and then the odd ones (0, 2, 4, 1, 3, 5), so
 * every cell gets its turn before any repeats and, from five cells, two swaps in a row are never side by side.
 */

export interface CycleState {
  /** Index into the logo list shown in each cell. */
  shown: number[];
  /** Logos waiting off the grid, oldest first. */
  queue: number[];
  /** The cell that changed last, or -1 before the first swap. */
  last: number;
  /** How many swaps have run. */
  turn: number;
}

/** The order cells take turns in: evens, then odds. */
export function cellOrder(cells: number): number[] {
  const order: number[] = [];
  for (let i = 0; i < cells; i += 2) order.push(i);
  for (let i = 1; i < cells; i += 2) order.push(i);
  return order;
}

/** The first state: the first `cells` logos on the grid, the rest queued. `cells` is clamped to the logo count. */
export function cycleInit(count: number, cells: number): CycleState {
  const n = Math.max(0, Math.min(Math.floor(cells), count));
  return {
    shown: Array.from({ length: n }, (_, i) => i),
    queue: Array.from({ length: count - n }, (_, i) => n + i),
    last: -1,
    turn: 0,
  };
}

/** One swap: the next cell in turn order gives its logo to the back of the queue and takes the front one. */
export function cycleStep(state: CycleState): CycleState {
  const cells = state.shown.length;
  const incoming = state.queue[0];
  if (cells === 0 || incoming === undefined) return state;
  const cell = cellOrder(cells)[state.turn % cells] ?? 0;
  const outgoing = state.shown[cell];
  const shown = state.shown.slice();
  shown[cell] = incoming;
  const queue = state.queue.slice(1);
  if (outgoing !== undefined) queue.push(outgoing);
  return { shown, queue, last: cell, turn: state.turn + 1 };
}

/** Whether a cloud of `count` logos in `cells` cells has anything to swap. */
export const canCycle = (count: number, cells: number) => cells > 0 && count > cells;
