/** @registry part-of="clarify-choice" */
/** Pure helpers for ClarifyChoice: keyboard moves over the options and the number-key shortcuts. No React. */

/** The option index an arrow, Home or End key moves to from `current`, wrapping; null for any other key. Columns make Up and Down move by a row. */
export function moveIndex(count: number, current: number, key: string, columns = 1): number | null {
  if (count <= 0) return null;
  const cols = Math.max(1, Math.min(columns, count));
  const at = current < 0 ? 0 : current;
  const wrap = (i: number) => ((i % count) + count) % count;
  if (key === "ArrowRight") return wrap(at + 1);
  if (key === "ArrowLeft") return wrap(at - 1);
  if (key === "ArrowDown") return cols === 1 ? wrap(at + 1) : at + cols < count ? at + cols : at % cols;
  if (key === "ArrowUp") {
    if (cols === 1) return wrap(at - 1);
    if (at - cols >= 0) return at - cols;
    const last = count - 1 - ((count - 1 - (at % cols)) % cols);
    return last;
  }
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}

/** The option a number key picks ("1" is the first), or null when the key is not a digit for an option. Only the first nine options have a key. */
export function shortcutIndex(key: string, count: number): number | null {
  if (!/^[1-9]$/.test(key)) return null;
  const i = Number(key) - 1;
  return i < count ? i : null;
}
