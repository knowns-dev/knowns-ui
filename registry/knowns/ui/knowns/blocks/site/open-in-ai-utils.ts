/** @registry part-of="open-in-ai" */
/**
 * Pure helpers for OpenInAi: the prefill links of the chat apps, the length check that decides between a link and
 * copy-then-open, the fold of a long prompt, and masking a secret in the preview.
 */

export type OpenInPresetId = "claude" | "chatgpt" | "cursor";

/** Prefill endpoints (checked 2026-11-06). The prompt is appended URL-encoded. */
export const OPEN_IN_ENDPOINTS: Record<OpenInPresetId, string> = {
  claude: "https://claude.ai/new?q=",
  chatgpt: "https://chatgpt.com/?q=",
  cursor: "https://cursor.com/link/prompt?text=",
};

/** The longest link we hand out: under what browsers, proxies and these apps accept. */
export const MAX_URL = 6000;

/** A prefilled-chat link for a preset. */
export function openInUrl(id: OpenInPresetId, text: string): string {
  return OPEN_IN_ENDPOINTS[id] + encodeURIComponent(text);
}

/** The app's start page, for copy-then-open when the prompt is too long for a link. */
export function openInHome(id: OpenInPresetId): string {
  const u = new URL(OPEN_IN_ENDPOINTS[id]);
  return `${u.origin}${u.pathname}`;
}

/** Whether a built link is short enough to hand out. */
export function fitsUrl(url: string, max = MAX_URL): boolean {
  return url.length <= max;
}

/** The first `lines` lines and how many are left. A prompt at or under the limit is not folded. */
export function foldText(text: string, lines: number): { head: string; tail: string; hidden: number } {
  const all = text.split("\n");
  if (lines <= 0 || all.length <= lines) return { head: text, tail: "", hidden: 0 };
  return { head: all.slice(0, lines).join("\n"), tail: all.slice(lines).join("\n"), hidden: all.length - lines };
}

/** Every copy of `secret` in `text` masked down to its last 4 characters. A secret under 8 characters is fully masked. */
export function maskSecret(text: string, secret?: string | null): string {
  if (!secret) return text;
  const tail = secret.length >= 8 ? secret.slice(-4) : "";
  return text.split(secret).join(`${"•".repeat(8)}${tail}`);
}

/** "42 lines" / "1 line". */
export function linesLabel(n: number): string {
  return `${n} ${n === 1 ? "line" : "lines"}`;
}
