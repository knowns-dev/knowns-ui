/** @registry part-of="ai-autofill-field" */
/**
 * Pure state machine and helpers for AI Autofill Field: tracks suggestion provenance,
 * transitions (empty -> filling -> suggested -> accepted / edited / dismissed / error),
 * batch stagger timing, and summary counts. No React or DOM.
 */

export type AutofillStatus = "empty" | "filling" | "suggested" | "accepted" | "edited" | "dismissed" | "error";

export interface AutofillFieldState {
  id: string;
  label: string;
  value: string;
  suggestedValue: string;
  previousValue: string;
  source?: string;
  confidence?: number;
  status: AutofillStatus;
  error?: string;
}

export interface AutofillFieldInput {
  id: string;
  label: string;
  value?: string;
  suggestedValue: string;
  source?: string;
  confidence?: number;
  status?: AutofillStatus;
  error?: string;
}

/** Per-field stagger step for batch autofill, in ms (stays under motion-guard's 55ms step and 240ms total cap). */
export const AUTOFILL_STAGGER_STEP = 45;
export const AUTOFILL_STAGGER_CAP = 240;

/** Computes bounded stagger delay in ms for field `index` out of `total`. */
export function autofillDelay(index: number, total: number, step = AUTOFILL_STAGGER_STEP, cap = AUTOFILL_STAGGER_CAP): number {
  if (index <= 0 || total <= 1) return 0;
  const each = Math.min(step, cap / Math.max(1, total - 1));
  return Math.round(index * each);
}

/** Clamps confidence into [0, 100] integer percent, or null when missing/NaN. */
export function formatConfidence(confidence: number | undefined): string | null {
  if (confidence === undefined || !Number.isFinite(confidence)) return null;
  const pct = confidence <= 1 && confidence >= 0 ? Math.round(confidence * 100) : Math.round(confidence);
  return `${Math.min(100, Math.max(0, pct))}%`;
}

/** Builds a clean chip label like "Suggested · Invoice #4108" without em dashes. */
export function provenanceText(status: AutofillStatus, source?: string): string {
  if (status === "filling") return source ? `Reading ${source}` : "Drafting suggestion";
  if (status === "suggested") return source ? `Suggested · ${source}` : "Suggested by AI";
  if (status === "accepted") return "Confirmed";
  if (status === "edited") return "Edited";
  if (status === "error") return "Could not autofill";
  return "";
}

/** Creates initial state for a field. */
export function createAutofillField(input: AutofillFieldInput): AutofillFieldState {
  const initialValue = input.value ?? "";
  const status: AutofillStatus = input.status ?? (initialValue ? "accepted" : "empty");
  return {
    id: input.id,
    label: input.label,
    value: status === "suggested" && !initialValue ? input.suggestedValue : initialValue,
    suggestedValue: input.suggestedValue,
    previousValue: initialValue,
    source: input.source,
    confidence: input.confidence,
    status,
    error: input.error,
  };
}

/** Transitions a single field into filling state prior to landing its AI suggestion. */
export function beginFieldFill(field: AutofillFieldState): AutofillFieldState {
  return {
    ...field,
    previousValue: field.status === "suggested" ? field.previousValue : field.value,
    status: "filling",
    error: undefined,
  };
}

/** Lands a suggestion on a field, or marks an error if extraction failed. */
export function completeFieldFill(field: AutofillFieldState, nextSuggestion?: string, error?: string): AutofillFieldState {
  if (error) {
    return {
      ...field,
      status: "error",
      error,
    };
  }
  const suggested = nextSuggestion ?? field.suggestedValue;
  return {
    ...field,
    suggestedValue: suggested,
    value: suggested,
    status: "suggested",
    error: undefined,
  };
}

/** Accepts the active AI suggestion as a confirmed user value. */
export function acceptFieldSuggestion(field: AutofillFieldState): AutofillFieldState {
  if (field.status !== "suggested") return field;
  return {
    ...field,
    value: field.value || field.suggestedValue,
    status: "accepted",
    error: undefined,
  };
}

/** Dismisses the active AI suggestion and restores the previous user value. */
export function dismissFieldSuggestion(field: AutofillFieldState): AutofillFieldState {
  if (field.status !== "suggested" && field.status !== "error") return field;
  const restored = field.previousValue;
  return {
    ...field,
    value: restored,
    status: restored ? "edited" : "dismissed",
    error: undefined,
  };
}

/** Applies direct user typing, immediately switching out of suggested/filling/error states. */
export function editFieldValue(field: AutofillFieldState, nextValue: string): AutofillFieldState {
  const nextStatus: AutofillStatus = nextValue.length === 0 ? "empty" : "edited";
  return {
    ...field,
    value: nextValue,
    status: nextStatus,
    error: undefined,
  };
}

/** Accepts all currently suggested fields in a batch. */
export function acceptAllSuggestions(fields: readonly AutofillFieldState[]): AutofillFieldState[] {
  return fields.map((f) => (f.status === "suggested" ? acceptFieldSuggestion(f) : f));
}

/** Counts fields by lifecycle bucket for stable toolbar readouts. */
export function autofillSummary(fields: readonly AutofillFieldState[]): {
  total: number;
  suggested: number;
  confirmed: number;
  filling: number;
  errors: number;
} {
  let suggested = 0;
  let confirmed = 0;
  let filling = 0;
  let errors = 0;
  for (const f of fields) {
    if (f.status === "suggested") suggested++;
    else if (f.status === "accepted" || f.status === "edited") confirmed++;
    else if (f.status === "filling") filling++;
    else if (f.status === "error") errors++;
  }
  return { total: fields.length, suggested, confirmed, filling, errors };
}
