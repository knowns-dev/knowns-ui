"use client";
/** @registry name="ghost-prompt-input" type="ui" title="Ghost Prompt Input" description="Chat and command input that displays inline follow-up prompt suggestions right after the caret with an inline clickable Tab key chip. Press Tab or click the inline chip to insert smoothly, cycle multiple prompts with arrow keys or category pills, or accept word-by-word." */

/**
 * Physical metaphor: a faint follow-up prompt resting right behind your caret with a tactile Tab key cap
 * sitting inline at its tail; pressing Tab inks the suggestion solid into the composer without shifting layout.
 * Minimal state invariant: `(value, activeIndex, dismissed)` determines the exact inline suffix and inline Tab chip
 * rendered by the metric-synced mirror layer.
 */
import {
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type Ref,
  type RefCallback,
} from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { EASE, MOTION } from "@/registry/knowns/lib/knowns/motion-utils";
import { Kbd } from "../kbd";
import {
  cycleSuggestionIndex,
  isCaretAtEnd,
  matchSuggestionForValue,
  nextGhostWord,
  normalizeSuggestions,
  type GhostPromptItem,
  type GhostPromptSuggestion,
} from "./ghost-prompt-utils";

export type { GhostPromptItem, GhostPromptSuggestion } from "./ghost-prompt-utils";

export const DEFAULT_GHOST_PROMPTS: GhostPromptSuggestion[] = [
  { label: "Summary", text: "Summarize the 3 failed eval cases and root cause" },
  { label: "Cost", text: "Compare token spend across models this week" },
  { label: "Diff", text: "Draft a changelog note from Monday's commits" },
  { label: "Audit", text: "List workspace tools still asking for approval" },
];

const CSS = `
@keyframes kn-gpi-in {
  from { opacity: 0; transform: translateY(2px); }
  to { opacity: 1; transform: translateY(0); }
}
@media (prefers-reduced-motion: reduce) {
  [data-kn-ghost-suffix] {
    animation: none !important;
  }
}
`;

const MIRROR_STYLES = [
  "fontFamily",
  "fontSize",
  "fontWeight",
  "fontStyle",
  "fontVariantLigatures",
  "fontFeatureSettings",
  "letterSpacing",
  "wordSpacing",
  "lineHeight",
  "textTransform",
  "textIndent",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
  "boxSizing",
] as const;

function useMergedRef<T>(a: Ref<T> | undefined, b: Ref<T> | undefined): RefCallback<T> {
  return useCallback(
    (el: T | null) => {
      for (const r of [a, b]) {
        if (typeof r === "function") r(el);
        else if (r) (r as { current: T | null }).current = el;
      }
    },
    [a, b],
  );
}

/* ── Icons ── */

const ChevronUp = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-3">
    <path d="M4.5 9.75 8 6.25l3.5 3.5" />
  </svg>
);

const ChevronDown = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-3">
    <path d="M4.5 6.25 8 9.75l3.5-3.5" />
  </svg>
);

const SendArrow = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-3.5">
    <path d="M8 12.5V3.5M4.25 7.25 8 3.5l3.75 3.75" />
  </svg>
);

/* ── Component ── */

export interface GhostPromptInputProps {
  /** Controlled prompt text. */
  value?: string;
  /** Uncontrolled starting text. Default "". */
  defaultValue?: string;
  /** Called whenever text changes (typing or accepting a suggestion). */
  onValueChange?: (value: string) => void;
  /** Ordered list of follow-up prompt suggestions to show as inline ghost text. */
  suggestions?: readonly GhostPromptItem[];
  /** Called when the user submits via Enter or the Send button. */
  onSubmit?: (value: string) => void;
  /** Called when the user accepts a suggestion (full via Tab/click or word via Cmd/Ctrl+Right). */
  onAccept?: (accepted: string, kind: "all" | "word") => void;
  /** Fallback placeholder when no suggestion is visible. Default "Ask a follow-up...". */
  placeholder?: string;
  /** Show the clickable inline Tab key chip next to the ghost text. Default true. */
  showTabChip?: boolean;
  /** Show the suggestion selector & cycle controls on the lower rail. Default true. */
  showCycleControls?: boolean;
  /** Submitting / waiting state. */
  loading?: boolean;
  /** Optional error text shown cleanly beneath the composer rail. */
  error?: string;
  /** Retry handler shown when error is set. */
  onRetry?: () => void;
  /** Disabled state. */
  disabled?: boolean;
  /** Accessible label for the prompt input. Default "Follow-up prompt". */
  "aria-label"?: string;
  id?: string;
  name?: string;
  className?: string;
  ref?: Ref<HTMLInputElement>;
}

export function GhostPromptInput({
  value: controlledValue,
  defaultValue = "",
  onValueChange,
  suggestions: suggestionsProp = DEFAULT_GHOST_PROMPTS,
  onSubmit,
  onAccept,
  placeholder = "Ask a follow-up...",
  showTabChip = true,
  showCycleControls = true,
  loading = false,
  error,
  onRetry,
  disabled = false,
  "aria-label": ariaLabel = "Follow-up prompt",
  id,
  name,
  className,
  ref,
}: GhostPromptInputProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const mirrorRef = useRef<HTMLDivElement>(null);
  const setRef = useMergedRef(inputRef, ref);
  const hintId = useId();

  const isControlled = controlledValue !== undefined;
  const [ownValue, setOwnValue] = useState(defaultValue);
  const value = isControlled ? controlledValue : ownValue;

  const items = normalizeSuggestions(suggestionsProp);
  const [activeIndex, setActiveIndex] = useState(0);
  const [dismissed, setDismissed] = useState(false);
  const [focused, setFocused] = useState(false);
  const [atEnd, setAtEnd] = useState(true);
  const [announcement, setAnnouncement] = useState("");

  const safeIndex = cycleSuggestionIndex(activeIndex, 0, items.length);
  const match = dismissed || disabled || loading ? null : matchSuggestionForValue(value, items, safeIndex);
  const caretOk = !focused || atEnd;
  const ghostVisible = Boolean(match?.suffix) && caretOk;
  const canCycle = items.length > 1 && value.length === 0 && !disabled && !loading;

  const commitValue = (next: string) => {
    if (!isControlled) setOwnValue(next);
    onValueChange?.(next);
  };

  const syncCaret = () => {
    const el = inputRef.current;
    if (el) setAtEnd(isCaretAtEnd(el.value, el.selectionStart, el.selectionEnd));
  };

  useLayoutEffect(() => {
    const el = inputRef.current;
    const mirror = mirrorRef.current;
    if (!el || !mirror) return;
    const measure = () => {
      const cs = getComputedStyle(el);
      for (const k of MIRROR_STYLES) (mirror.style as unknown as Record<string, string>)[k] = cs[k];
      mirror.scrollLeft = el.scrollLeft;
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    const el = inputRef.current;
    const mirror = mirrorRef.current;
    if (el && mirror) mirror.scrollLeft = el.scrollLeft;
  });

  const acceptGhost = (kind: "all" | "word" = "all") => {
    if (!match || !ghostVisible || disabled || loading) return;
    const chunk = kind === "word" ? nextGhostWord(match.suffix) : match.suffix;
    const nextValue = value.length === 0 ? chunk : value + chunk;
    commitValue(nextValue);
    setAnnouncement(kind === "all" ? "Suggestion inserted." : "Word inserted.");
    onAccept?.(chunk, kind);
    const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduced && typeof shellRef.current?.animate === "function") {
      shellRef.current.animate(
        [
          { borderColor: "color-mix(in srgb, var(--ring) 70%, var(--border))" },
          { borderColor: "var(--border)" },
        ],
        { duration: MOTION.slow, easing: EASE.out },
      );
    }
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(nextValue.length, nextValue.length);
      setAtEnd(true);
    });
  };

  const selectPrompt = (nextIdx: number) => {
    if (items.length === 0 || disabled || loading) return;
    const clamped = cycleSuggestionIndex(nextIdx, 0, items.length);
    setActiveIndex(clamped);
    setDismissed(false);
    setAnnouncement(`Suggestion ${clamped + 1} of ${items.length}: ${items[clamped]?.text ?? ""}`);
  };

  const cyclePrompt = (delta: number) => {
    if (items.length <= 1 || disabled || loading) return;
    selectPrompt(safeIndex + delta);
  };

  const handleSubmit = () => {
    const trimmed = value.trim();
    if (!trimmed || disabled || loading) return;
    onSubmit?.(trimmed);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing || disabled || loading) return;
    const mod = e.ctrlKey || e.metaKey;

    if (e.key === "Tab" && !e.shiftKey && !e.altKey && !mod && ghostVisible) {
      e.preventDefault();
      acceptGhost("all");
      return;
    }
    if (e.key === "ArrowRight" && mod && !e.shiftKey && !e.altKey && ghostVisible && atEnd) {
      e.preventDefault();
      acceptGhost("word");
      return;
    }
    if (e.key === "ArrowDown" && canCycle) {
      e.preventDefault();
      cyclePrompt(1);
      return;
    }
    if (e.key === "ArrowUp" && canCycle) {
      e.preventDefault();
      cyclePrompt(-1);
      return;
    }
    if (e.key === "Escape" && ghostVisible) {
      e.preventDefault();
      e.stopPropagation();
      setDismissed(true);
      setAnnouncement("Suggestion dismissed.");
      return;
    }
    if (e.key === "Enter" && !e.shiftKey) {
      if (value.trim()) {
        e.preventDefault();
        handleSubmit();
      }
    }
  };

  const currentIdx = match ? match.index : safeIndex;
  const hasLabels = items.some((it) => Boolean(it.label));

  return (
    <div className={cn("w-full", className)} data-slot="ghost-prompt-input" data-ghost={ghostVisible ? "visible" : "hidden"}>
      <style href="kn-ghost-prompt-input" precedence="default">
        {CSS}
      </style>

      {/* Main composer card: Level 2 surface with crisp hairline border */}
      <div
        ref={shellRef}
        className={cn(
          "relative flex flex-col rounded-2xl border border-border bg-card shadow-xs",
          "transition-[border-color,box-shadow] duration-(--kn-dur-fast) ease-(--kn-ease-out) motion-reduce:transition-none",
          "has-[input:focus-visible]:border-[color-mix(in_srgb,var(--ring)_80%,var(--border))]",
          error && "border-red-500/60",
          disabled && "opacity-60",
        )}
      >
        {/* Input rail + metric-synced inline ghost prompt + inline floating Tab chip */}
        <div className="relative flex min-h-[52px] w-full items-center gap-2.5 px-4 py-2.5">
          <div className="relative flex w-full min-w-0 flex-1 items-center">
            <input
              ref={setRef}
              id={id}
              name={name}
              type="text"
              value={value}
              disabled={disabled || loading}
              placeholder={ghostVisible ? undefined : placeholder}
              autoComplete="off"
              aria-label={ariaLabel}
              aria-describedby={hintId}
              aria-invalid={error ? true : undefined}
              aria-busy={loading || undefined}
              onChange={(e) => {
                const next = e.target.value;
                if (dismissed && next.length === 0) setDismissed(false);
                commitValue(next);
                syncCaret();
              }}
              onKeyDown={handleKeyDown}
              onSelect={syncCaret}
              onFocus={() => {
                setFocused(true);
                syncCaret();
              }}
              onBlur={() => setFocused(false)}
              onScroll={() => {
                const el = inputRef.current;
                if (el && mirrorRef.current) mirrorRef.current.scrollLeft = el.scrollLeft;
              }}
              className="relative z-[1] h-8 w-full min-w-0 bg-transparent text-[13.5px] leading-8 text-foreground outline-none placeholder:text-muted-foreground/70 disabled:cursor-not-allowed"
            />

            {/* Metric-synced mirror: transparent real text + faint ghost suffix + inline clickable Tab chip right at the tail */}
            <div
              ref={mirrorRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center overflow-hidden whitespace-pre text-[13.5px] leading-8 text-transparent"
              style={{ right: 0 } as CSSProperties}
            >
              <span className="inline-flex shrink-0 items-center">
                <span>{value}</span>
                {ghostVisible && match && (
                  <span
                    key={`${match.index}-${match.suffix.slice(0, 12)}`}
                    className="inline-flex items-center text-muted-foreground/65 motion-safe:animate-[kn-gpi-in_var(--kn-dur-fast)_var(--kn-ease-out)_both]"
                  >
                    <span data-kn-ghost-suffix="">{match.suffix}</span>
                    {showTabChip && (
                      <button
                        type="button"
                        tabIndex={-1}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => acceptGhost("all")}
                        aria-label="Accept ghost prompt with Tab"
                        className="pointer-events-auto relative z-[2] ml-2 inline-flex cursor-pointer items-center align-middle transition-[opacity,transform] duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:opacity-100 active:scale-[.94]"
                      >
                        <Kbd size="sm" className="bg-muted/90 px-1.5 text-muted-foreground">
                          Tab
                        </Kbd>
                      </button>
                    )}
                  </span>
                )}
              </span>
            </div>
          </div>

          {/* Send action button (uniform h-8) */}
          <button
            type="button"
            onClick={handleSubmit}
            disabled={disabled || loading || value.trim().length === 0}
            aria-label={loading ? "Sending prompt" : "Send prompt"}
            className={cn(
              "grid size-8 shrink-0 cursor-pointer place-items-center rounded-[9px] bg-foreground text-background",
              "transition-[opacity,transform,background-color] duration-(--kn-dur-fast) ease-(--kn-ease-out) active:scale-[.97] motion-reduce:transition-none",
              "disabled:cursor-not-allowed disabled:opacity-25",
              focusRing,
            )}
          >
            {loading ? (
              <span aria-hidden="true" className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
            ) : (
              <SendArrow />
            )}
          </button>
        </div>

        {/* Lower rail: topic selector pills + keyboard hint + tabular-nums pager */}
        {(showCycleControls || showTabChip) && (
          <div className="flex min-h-[38px] flex-wrap items-center justify-between gap-2 border-t border-border/70 px-4 py-1.5 text-[12px] text-muted-foreground">
            <div className="flex min-w-0 flex-wrap items-center gap-1">
              {showCycleControls && hasLabels ? (
                items.map((item, idx) => {
                  const selected = idx === currentIdx && ghostVisible;
                  return (
                    <button
                      key={`${idx}-${item.label ?? item.text}`}
                      type="button"
                      disabled={disabled || loading || value.length > 0}
                      onClick={() => selectPrompt(idx)}
                      className={cn(
                        "inline-flex h-6 cursor-pointer items-center rounded-[6px] px-2 text-[11.5px] font-medium",
                        "transition-[background-color,color,transform] duration-(--kn-dur-fast) ease-(--kn-ease-out) active:scale-[.94] motion-reduce:transition-none",
                        selected
                          ? "bg-muted text-foreground"
                          : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                        "disabled:pointer-events-none disabled:opacity-40",
                        focusRing,
                      )}
                    >
                      {item.label ?? `#${idx + 1}`}
                    </button>
                  );
                })
              ) : showTabChip ? (
                <button
                  type="button"
                  onClick={() => acceptGhost("all")}
                  disabled={!ghostVisible}
                  aria-label="Accept ghost prompt with Tab"
                  className={cn(
                    "inline-flex h-6 cursor-pointer items-center gap-1.5 rounded-[6px] px-1.5 text-[11.5px] font-medium text-muted-foreground",
                    "transition-[background-color,color,opacity,transform] duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-muted hover:text-foreground active:scale-[.94] motion-reduce:transition-none",
                    "disabled:pointer-events-none disabled:opacity-40",
                    focusRing,
                  )}
                >
                  <Kbd size="sm">Tab</Kbd>
                  <span>{ghostVisible ? "Accept prompt" : "No suggestion"}</span>
                </button>
              ) : null}
            </div>

            {showCycleControls && items.length > 1 && (
              <div className="flex shrink-0 items-center gap-1">
                <span className="mr-1 text-[11.5px] text-muted-foreground tabular-nums">
                  {currentIdx + 1} / {items.length}
                </span>
                <button
                  type="button"
                  onClick={() => cyclePrompt(-1)}
                  disabled={disabled || loading || value.length > 0}
                  aria-label="Previous prompt suggestion"
                  title="Previous suggestion (Up arrow)"
                  className={cn(
                    "grid size-6 cursor-pointer place-items-center rounded-[6px] border border-border/80 bg-background text-muted-foreground",
                    "transition-[background-color,color,transform] duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-muted hover:text-foreground active:scale-[.94] motion-reduce:transition-none",
                    "disabled:pointer-events-none disabled:opacity-40",
                    focusRing,
                  )}
                >
                  <ChevronUp />
                </button>
                <button
                  type="button"
                  onClick={() => cyclePrompt(1)}
                  disabled={disabled || loading || value.length > 0}
                  aria-label="Next prompt suggestion"
                  title="Next suggestion (Down arrow)"
                  className={cn(
                    "grid size-6 cursor-pointer place-items-center rounded-[6px] border border-border/80 bg-background text-muted-foreground",
                    "transition-[background-color,color,transform] duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-muted hover:text-foreground active:scale-[.94] motion-reduce:transition-none",
                    "disabled:pointer-events-none disabled:opacity-40",
                    focusRing,
                  )}
                >
                  <ChevronDown />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Error + retry row */}
      {error && (
        <div className="mt-2 flex items-center justify-between gap-2 text-[12px] text-red-600 dark:text-red-400" role="alert">
          <span>{error}</span>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className={cn(
                "shrink-0 cursor-pointer rounded-md px-2 py-0.5 font-medium underline underline-offset-2 transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:text-foreground",
                focusRing,
              )}
            >
              Retry
            </button>
          )}
        </div>
      )}

      <span id={hintId} className="sr-only">
        {ghostVisible
          ? `Suggested prompt: ${match?.suggestion.text}. Press Tab to accept, Control or Command plus Right Arrow for one word, Up or Down Arrow to cycle suggestions, or Escape to dismiss.`
          : "Type your prompt and press Enter to send."}
      </span>
      <span className="sr-only" aria-live="polite">
        {announcement}
      </span>
    </div>
  );
}

export default GhostPromptInput;
