/** @registry part-of="agent-cli-grok" */

/** Time as the grok-like look prints it: tenths under ten seconds (3.3s), then whole seconds, then 1m17s. */
export function grokTime(ms: number): string {
  const s = Math.max(0, ms) / 1000;
  if (s < 10) return `${s.toFixed(1)}s`;
  if (s < 60) return `${Math.round(s)}s`;
  return `${Math.floor(s / 60)}m${String(Math.round(s % 60)).padStart(2, "0")}s`;
}
