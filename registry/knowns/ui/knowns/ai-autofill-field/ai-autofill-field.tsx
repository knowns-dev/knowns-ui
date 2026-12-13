"use client";
/** @registry name="ai-autofill-field" type="ui" title="AI Autofill Field" description="Form input for AI-native workflows where every autofilled value looks like a provisional suggestion (dashed hairline, soft draft wash, quiet inline source label) until a person confirms it, dismisses it, or types over it directly. Includes AiAutofillGroup for staggered batch autofill and Accept all." */

/**
 * Physical metaphor: a provisional pencil draft penciled onto a form line inside a dashed hairline;
 * confirming inks it into a solid crisp field, dismissing clears it back, and typing claims it at frame 0.
 * Minimal state invariant: status ("empty" | "filling" | "suggested" | "accepted" | "edited" | "dismissed" | "error")
 * is the single source of truth driving surface chrome, hairline style, provenance text, and inline actions.
 */
import { useEffect, useId, useRef, useState, type ChangeEvent, type KeyboardEvent, type ReactNode } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { MOTION } from "@/registry/knowns/lib/knowns/motion-utils";
import { Button } from "../button";
import {
  acceptAllSuggestions,
  acceptFieldSuggestion,
  autofillDelay,
  autofillSummary,
  beginFieldFill,
  completeFieldFill,
  createAutofillField,
  dismissFieldSuggestion,
  editFieldValue,
  formatConfidence,
  provenanceText,
  type AutofillFieldInput,
  type AutofillFieldState,
  type AutofillStatus,
} from "./ai-autofill-utils";

export type { AutofillFieldInput, AutofillFieldState, AutofillStatus } from "./ai-autofill-utils";

const CSS = `
@keyframes kn-af-sweep {
  from { transform: translateX(-100%); }
  to { transform: translateX(250%); }
}
@keyframes kn-af-meta {
  from { opacity: 0; transform: translateY(2px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes kn-af-check {
  from { stroke-dashoffset: 1; }
  to { stroke-dashoffset: 0; }
}
@media (prefers-reduced-motion: reduce) {
  [data-kn-autofill-sweep],
  [data-kn-autofill-meta],
  [data-kn-autofill-check] {
    animation: none !important;
  }
}
`;

/* ── Icons (14px / 16px, uniform 1.6 stroke) ── */

const SparkleIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" className={cn("size-3", className)}>
    <path d="M8 2c.26 2.55 1.45 3.74 4 4-2.55.26-3.74 1.45-4 4-.26-2.55-1.45-3.74-4-4 2.55-.26 3.74-1.45 4-4Z" />
  </svg>
);

const CheckIcon = ({ className, draw = false }: { className?: string; draw?: boolean }) => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn("size-3.5", className)}>
    <path
      d="M3.5 8.5 6.5 11.5 12.5 4.75"
      pathLength={draw ? 1 : undefined}
      strokeDasharray={draw ? 1 : undefined}
      data-kn-autofill-check={draw ? "" : undefined}
      className={draw ? "motion-safe:animate-[kn-af-check_var(--kn-dur)_var(--kn-ease-out)_both]" : undefined}
    />
  </svg>
);

const CloseIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn("size-3.5", className)}>
    <path d="M4.75 4.75 11.25 11.25M11.25 4.75 4.75 11.25" />
  </svg>
);

const RetryIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn("size-3.5", className)}>
    <path d="M13 8a5 5 0 1 1-1.35-3.42M13 3.25v2.25h-2.25" />
  </svg>
);

/* ── Single Field ── */

export interface AiAutofillFieldProps {
  /** Field label. Default "Vendor". */
  label?: string;
  /** Controlled field value. */
  value?: string;
  /** Uncontrolled starting value. */
  defaultValue?: string;
  /** Value proposed by AI when suggested. Default "Northwind Freight LLC". */
  suggestedValue?: string;
  /** Controlled suggestion lifecycle state. */
  status?: AutofillStatus;
  /** Uncontrolled starting status. Default "suggested". */
  defaultStatus?: AutofillStatus;
  /** Where the suggestion came from, e.g. "Invoice #4108". */
  source?: string;
  /** Optional model confidence (0..1 or 0..100). */
  confidence?: number;
  /** Error message when status is "error". */
  error?: string;
  /** Input placeholder when empty. */
  placeholder?: string;
  /** Called whenever the user edits, accepts, or dismisses. */
  onValueChange?: (value: string, status: AutofillStatus) => void;
  /** Called specifically when Accept is triggered. */
  onAccept?: (value: string) => void;
  /** Called specifically when Dismiss is triggered. */
  onDismiss?: () => void;
  /** Called when Retry is clicked from an error state. */
  onRetry?: () => void;
  /** Optional stagger delay in ms during batch autofill (0..240). */
  staggerMs?: number;
  /** Disabled input state. */
  disabled?: boolean;
  id?: string;
  name?: string;
  className?: string;
}

export function AiAutofillField({
  label = "Vendor",
  value,
  defaultValue = "Northwind Freight LLC",
  suggestedValue = "Northwind Freight LLC",
  status,
  defaultStatus = "suggested",
  source = "Invoice #4108",
  confidence,
  error,
  placeholder = "Enter value...",
  onValueChange,
  onAccept,
  onDismiss,
  onRetry,
  staggerMs = 0,
  disabled = false,
  id: idProp,
  name,
  className,
}: AiAutofillFieldProps) {
  const autoId = useId();
  const id = idProp ?? autoId;
  const metaId = `${id}-meta`;
  const inputRef = useRef<HTMLInputElement>(null);

  const isControlledValue = value !== undefined;
  const isControlledStatus = status !== undefined;
  const [ownValue, setOwnValue] = useState(defaultValue);
  const [ownStatus, setOwnStatus] = useState<AutofillStatus>(defaultStatus);
  const [previousValue, setPreviousValue] = useState(defaultStatus === "suggested" ? "" : defaultValue);

  const currentValue = isControlledValue ? value : ownValue;
  const currentStatus: AutofillStatus = isControlledStatus ? status : ownStatus;

  const isSuggested = currentStatus === "suggested";
  const isFilling = currentStatus === "filling";
  const isAccepted = currentStatus === "accepted";
  const isEdited = currentStatus === "edited";
  const isError = currentStatus === "error";

  const commit = (nextValue: string, nextStatus: AutofillStatus) => {
    if (!isControlledValue) setOwnValue(nextValue);
    if (!isControlledStatus) setOwnStatus(nextStatus);
    onValueChange?.(nextValue, nextStatus);
  };

  const handleAccept = () => {
    if (!isSuggested || disabled) return;
    const accepted = currentValue || suggestedValue;
    commit(accepted, "accepted");
    onAccept?.(accepted);
  };

  const handleDismiss = () => {
    if ((!isSuggested && !isError) || disabled) return;
    const restored = previousValue;
    commit(restored, restored ? "edited" : "dismissed");
    onDismiss?.();
    inputRef.current?.focus();
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value;
    if (currentStatus === "suggested") setPreviousValue("");
    commit(next, next.length === 0 ? "empty" : "edited");
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!isSuggested || disabled) return;
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey || e.altKey)) {
      e.preventDefault();
      handleAccept();
    } else if (e.key === "Escape") {
      e.preventDefault();
      handleDismiss();
    }
  };

  const metaText = provenanceText(currentStatus, source);
  const pct = isSuggested ? formatConfidence(confidence) : null;
  const clampedDelay = Math.max(0, Math.min(240, Math.round(staggerMs)));

  return (
    <div className={cn("flex flex-col gap-2", className)} data-slot="ai-autofill-field" data-status={currentStatus}>
      <style href="kn-ai-autofill-field" precedence="default">
        {CSS}
      </style>

      {/* Dual-edge rail, single baseline (h-4 leading-4), 2 type sizes (13px label + 11.5px meta), zero pill soup */}
      <div className="flex h-4 items-baseline justify-between gap-2">
        <label htmlFor={id} className="shrink-0 text-[13px] leading-4 font-medium text-foreground">
          {label}
        </label>

        {metaText && (
          <span
            id={metaId}
            data-kn-autofill-meta=""
            style={isSuggested && clampedDelay > 0 ? { animationDelay: `${clampedDelay}ms` } : undefined}
            className={cn(
              "inline-flex min-w-0 items-center gap-1 truncate text-[11.5px] leading-4 transition-colors duration-(--kn-dur) ease-(--kn-ease-out)",
              isSuggested && "text-sky-700 dark:text-sky-300 motion-safe:animate-[kn-af-meta_var(--kn-dur)_var(--kn-ease-out)_both]",
              isFilling && "text-muted-foreground",
              isAccepted && "text-muted-foreground",
              isEdited && "text-muted-foreground",
              isError && "text-red-600 dark:text-red-400",
            )}
          >
            {isSuggested && <SparkleIcon className="shrink-0 text-sky-600 dark:text-sky-400" />}
            {isAccepted && <CheckIcon draw className="size-3 shrink-0 text-emerald-600 dark:text-emerald-400" />}
            <span className="truncate">{metaText}</span>
            {pct && <span className="shrink-0 text-muted-foreground tabular-nums">{pct}</span>}
          </span>
        )}
      </div>

      {/* Field chrome: provisional dashed hairline + soft 6% sky draft wash vs solid hairline confirmed field */}
      <div
        className={cn(
          "relative flex h-9 w-full min-w-0 items-center gap-1.5 overflow-hidden rounded-[9px] px-3 text-[13.5px] pointer-coarse:h-11",
          "transition-[background-color,border-color,box-shadow] duration-(--kn-dur) ease-(--kn-ease-out) motion-reduce:transition-none",
          isSuggested
            ? "border border-dashed border-sky-500/50 bg-sky-500/[0.055] dark:border-sky-400/45 dark:bg-sky-400/[0.08]"
            : isError
              ? "border border-red-500/60 bg-red-500/[0.04]"
              : isFilling
                ? "border border-border bg-muted/50"
                : "border border-border bg-background",
          "has-[input:focus-visible]:border-solid has-[input:focus-visible]:border-[color-mix(in_srgb,var(--ring)_85%,var(--border))]",
          disabled && "cursor-not-allowed opacity-50",
        )}
      >
        {isFilling && (
          <span
            aria-hidden="true"
            data-kn-autofill-sweep=""
            className="pointer-events-none absolute inset-y-0 left-0 w-2/5 bg-[linear-gradient(90deg,transparent,color-mix(in_srgb,var(--foreground)_7%,transparent),transparent)] [animation:kn-af-sweep_1.2s_linear_infinite]"
          />
        )}

        <input
          ref={inputRef}
          id={id}
          name={name}
          type="text"
          value={isFilling ? "" : currentValue}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          disabled={disabled || isFilling}
          placeholder={isFilling ? "Reading source..." : placeholder}
          aria-describedby={metaText || error ? metaId : undefined}
          aria-invalid={isError || undefined}
          aria-busy={isFilling || undefined}
          className={cn(
            "relative z-[1] h-full w-full min-w-0 flex-1 bg-transparent font-normal outline-none placeholder:text-muted-foreground/70 disabled:cursor-not-allowed",
            isSuggested ? "text-foreground/85" : "text-foreground",
          )}
        />

        {/* Quiet tactile inline actions (h-6 controls, uniform rounded-[6px], no heavy solid pill clutter) */}
        <div className="relative z-[1] -mr-1.5 flex shrink-0 items-center gap-0.5">
          {isSuggested && (
            <>
              <button
                type="button"
                onClick={handleAccept}
                disabled={disabled}
                aria-label={`Accept AI suggestion for ${label}`}
                title="Accept suggestion (Cmd/Ctrl+Enter)"
                className={cn(
                  "grid size-6 cursor-pointer place-items-center rounded-[6px] text-sky-700 dark:text-sky-300",
                  "transition-[background-color,color,transform] duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-sky-500/14 active:scale-[.97] disabled:pointer-events-none",
                  focusRing,
                )}
              >
                <CheckIcon />
              </button>
              <button
                type="button"
                onClick={handleDismiss}
                disabled={disabled}
                aria-label={`Dismiss AI suggestion for ${label}`}
                title="Dismiss suggestion (Esc)"
                className={cn(
                  "grid size-6 cursor-pointer place-items-center rounded-[6px] text-muted-foreground",
                  "transition-[background-color,color,transform] duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-muted hover:text-foreground active:scale-[.97] disabled:pointer-events-none",
                  focusRing,
                )}
              >
                <CloseIcon />
              </button>
            </>
          )}

          {isError && onRetry && (
            <button
              type="button"
              onClick={onRetry}
              disabled={disabled}
              aria-label={`Retry autofill for ${label}`}
              className={cn(
                "inline-flex h-6 cursor-pointer items-center gap-1 rounded-[6px] px-2 text-[11.5px] font-medium text-foreground",
                "transition-[background-color,transform] duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-muted active:scale-[.97] disabled:pointer-events-none",
                focusRing,
              )}
            >
              <RetryIcon className="size-3" />
              <span>Retry</span>
            </button>
          )}
        </div>
      </div>

      {isError && error && (
        <p className="text-[12px] leading-4 text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/* ── Batch Group Orchestrator ── */

export const DEFAULT_AUTOFILL_FIELDS: AutofillFieldInput[] = [
  { id: "vendor", label: "Vendor", suggestedValue: "Northwind Freight LLC", source: "Invoice #4108", confidence: 0.98, status: "suggested" },
  { id: "amount", label: "Total amount", suggestedValue: "$4,280.00", source: "Line 4", confidence: 0.96, status: "suggested" },
  { id: "due", label: "Due date", suggestedValue: "2026-12-30", source: "Net 30", confidence: 0.92, status: "suggested" },
  { id: "cost-center", label: "Cost center", suggestedValue: "Logistics · EU-West", source: "Prior 3 bills", confidence: 0.87, status: "suggested" },
];

export interface AiAutofillGroupProps {
  /** Heading for the autofill form card. Default "Invoice details". */
  title?: string;
  /** Subtitle describing the source document. Default "invoice-4108.pdf · 4 fields extracted". */
  subtitle?: string;
  /** Field definitions (uncontrolled). Defaults to a 4-field invoice example. */
  defaultFields?: AutofillFieldInput[];
  /** Controlled field states. */
  fields?: AutofillFieldState[];
  /** Called whenever any field state updates. */
  onFieldsChange?: (fields: AutofillFieldState[]) => void;
  /** Optional field id that simulates an extraction failure on "Run AI autofill". */
  failFieldId?: string;
  /** Custom footer slot below the fields. */
  footer?: ReactNode;
  className?: string;
}

export function AiAutofillGroup({
  title = "Invoice details",
  subtitle = "invoice-4108.pdf",
  defaultFields = DEFAULT_AUTOFILL_FIELDS,
  fields: controlledFields,
  onFieldsChange,
  failFieldId,
  footer,
  className,
}: AiAutofillGroupProps) {
  const controlled = controlledFields !== undefined;
  const [ownFields, setOwnFields] = useState<AutofillFieldState[]>(() => defaultFields.map(createAutofillField));
  const [announcement, setAnnouncement] = useState("");
  const timers = useRef<number[]>([]);

  const items = controlled ? controlledFields : ownFields;
  const setItems = (updater: (prev: AutofillFieldState[]) => AutofillFieldState[]) => {
    if (controlled) {
      onFieldsChange?.(updater(controlledFields));
    } else {
      setOwnFields((prev) => {
        const next = updater(prev);
        onFieldsChange?.(next);
        return next;
      });
    }
  };

  const clearTimers = () => {
    for (const t of timers.current) window.clearTimeout(t);
    timers.current = [];
  };

  useEffect(() => clearTimers, []);

  const summary = autofillSummary(items);
  const running = summary.filling > 0;
  const progress = summary.total > 0 ? summary.confirmed / summary.total : 0;

  const runAutofill = () => {
    clearTimers();
    const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setItems((prev) =>
        prev.map((f) =>
          completeFieldFill(
            beginFieldFill(f),
            f.suggestedValue,
            failFieldId && f.id === failFieldId ? "Line item was unreadable. Edit manually or retry." : undefined,
          ),
        ),
      );
      setAnnouncement("AI autofill complete.");
      return;
    }

    setItems((prev) => prev.map(beginFieldFill));
    setAnnouncement("Running AI autofill across fields.");

    items.forEach((field, idx) => {
      const delay = MOTION.slow + autofillDelay(idx, items.length);
      const t = window.setTimeout(() => {
        setItems((prev) =>
          prev.map((f) =>
            f.id === field.id
              ? completeFieldFill(
                  f,
                  f.suggestedValue,
                  failFieldId && f.id === failFieldId ? "Line item was unreadable. Edit manually or retry." : undefined,
                )
              : f,
          ),
        );
        if (idx === items.length - 1) setAnnouncement("AI autofill complete. Review suggestions or accept all.");
      }, delay);
      timers.current.push(t);
    });
  };

  const acceptAll = () => {
    if (summary.suggested === 0) return;
    setItems((prev) => acceptAllSuggestions(prev));
    setAnnouncement(`Confirmed ${summary.suggested} suggested fields.`);
  };

  const retryField = (id: string) => {
    setItems((prev) => prev.map((f) => (f.id === id ? beginFieldFill(f) : f)));
    const t = window.setTimeout(() => {
      setItems((prev) => prev.map((f) => (f.id === id ? completeFieldFill(f, f.suggestedValue) : f)));
      setAnnouncement("Field suggestion restored.");
    }, MOTION.slow);
    timers.current.push(t);
  };

  return (
    <div
      data-slot="ai-autofill-group"
      className={cn("w-full overflow-hidden rounded-2xl border border-border bg-card text-foreground shadow-xs", className)}
    >
      {/* Header on shared x=0..100% rails (px-5 py-4, 4px title/subtitle coupling, uniform h-8 buttons) */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] leading-5 font-semibold tracking-tight text-foreground">{title}</p>
          <p className="mt-1 truncate text-[12.5px] leading-4 text-muted-foreground">{subtitle}</p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="md"
            loading={running}
            onClick={runAutofill}
            icon={<SparkleIcon className="size-3.5 text-sky-600 dark:text-sky-400" />}
            className="min-w-[132px]"
          >
            Run AI autofill
          </Button>
          <Button
            type="button"
            variant="primary"
            size="md"
            disabled={summary.suggested === 0 || running}
            onClick={acceptAll}
            className="min-w-[112px] tabular-nums"
          >
            {summary.suggested > 0 ? `Accept all (${summary.suggested})` : "All confirmed"}
          </Button>
        </div>
      </div>

      {/* Hairline progress divider (1px base + scaleX state-truth bar) */}
      <div className="relative h-px w-full bg-border">
        <span
          aria-hidden="true"
          style={{ transform: `scaleX(${progress})`, transformOrigin: "left center" }}
          className={cn(
            "absolute inset-0 block transition-transform duration-(--kn-dur-slow) ease-(--kn-ease-inout) motion-reduce:transition-none",
            progress === 1 ? "bg-emerald-500" : "bg-sky-500",
          )}
        />
      </div>

      {/* Form fields: clean 16px vertical rhythm (gap-4), asymmetric 1-2-1 editorial structure when 4 fields */}
      <div className="grid grid-cols-1 gap-4 px-5 py-4 sm:grid-cols-2">
        {items.map((field, index) => {
          const fullSpan = items.length === 4 && (index === 0 || index === 3);
          return (
            <AiAutofillField
              key={field.id}
              label={field.label}
              value={field.value}
              suggestedValue={field.suggestedValue}
              status={field.status}
              source={field.source}
              confidence={field.confidence}
              error={field.error}
              staggerMs={autofillDelay(index, items.length)}
              className={fullSpan ? "sm:col-span-2" : undefined}
              onValueChange={(nextVal, nextStatus) => {
                setItems((prev) =>
                  prev.map((f) => {
                    if (f.id !== field.id) return f;
                    if (nextStatus === "accepted") return acceptFieldSuggestion(f);
                    if (nextStatus === "dismissed") return dismissFieldSuggestion(f);
                    return editFieldValue(f, nextVal);
                  }),
                );
              }}
              onRetry={() => retryField(field.id)}
            />
          );
        })}
      </div>

      {/* Flat hairline footer band on shared x=0..100% rails (no nested tinted box) */}
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-t border-border/70 px-5 py-3 text-[12px] leading-4 text-muted-foreground">
        <span className="tabular-nums">
          {summary.suggested > 0
            ? `${summary.suggested} pending · ${summary.confirmed} of ${summary.total} confirmed`
            : summary.errors > 0
              ? `${summary.errors} field needs attention`
              : `${summary.confirmed} of ${summary.total} fields confirmed`}
        </span>
        {footer ?? <span>Type in any field to edit directly</span>}
      </div>

      <span className="sr-only" aria-live="polite">
        {announcement}
      </span>
    </div>
  );
}

export default AiAutofillField;
