"use client";
/** @registry name="math" type="ui" title="Math" description="LaTeX formulas rendered with lazily loaded KaTeX (HTML and accessible MathML): inline and display view, formula syntax rules that ignore money and shell variables, and a remark helper for Markdown." */
/**
 * MathView: renders a LaTeX formula with KaTeX (HTML + MathML). KaTeX and its stylesheet load
 * only when a formula first renders, so pages without math pay nothing. Uses `useSyncExternalStore`
 * with a server snapshot of `false` so SSR and hydration always agree on the fallback markup.
 */
import { useEffect, useSyncExternalStore } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { isKatexLoaded, loadKatex, renderMathSync, subscribeKatex } from "./katex";

export { isKatexLoaded, loadKatex, renderMath, renderMathSync, subscribeKatex, type RenderMathOptions } from "./katex";
export { blockMathAt, findMath, inlineMathAt, type Formula } from "./syntax";
export { liftMath, remarkLiftedMath } from "./remark";

const serverSnapshot = () => false;

export interface MathViewProps {
  /** LaTeX source, without the dollar signs. */
  src: string;
  /** Block (centred, scrollable) or inline. Default false (inline). */
  display?: boolean;
  /** Text shown while KaTeX loads or on fallback (e.g. "$E = mc^2$"). Defaults to `src`. */
  fallback?: string;
  /**
   * How invalid LaTeX is shown: `"error"` (default) shows KaTeX's inline error highlight,
   * `"source"` falls back to the plain source text in monospace.
   */
  onError?: "error" | "source";
  /** Make a display formula a keyboard tab stop so wide equations scroll with arrow keys. Default `display`. */
  focusable?: boolean;
  className?: string;
}

export function MathView({ src, display = false, fallback, onError = "error", focusable, className }: MathViewProps) {
  const trimmed = src.trim();
  const throwOnError = onError === "source";
  const ready = useSyncExternalStore(subscribeKatex, isKatexLoaded, serverSnapshot);

  useEffect(() => {
    if (trimmed) void loadKatex();
  }, [trimmed]);

  const html = ready && trimmed ? renderMathSync(trimmed, { display, throwOnError }) : undefined;
  const tabbable = focusable ?? display;
  const box = display
    ? "block max-w-full overflow-x-auto overflow-y-hidden py-1 focus-visible:rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    : "inline-block max-w-full align-baseline";

  if (typeof html === "string") {
    return (
      <span
        data-math={display ? "block" : "inline"}
        role="math"
        aria-label={trimmed}
        {...(tabbable ? { tabIndex: 0 } : {})}
        className={cn(box, className)}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  return (
    <code data-math-fallback="" className={cn("font-mono text-[0.9em]", display && "block py-1", className)}>
      {fallback ?? (trimmed || "x^2")}
    </code>
  );
}

export default MathView;
