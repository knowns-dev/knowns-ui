"use client";
/** @registry name="card-input" type="ui" title="Card input" description="A card field for number, expiry and security code: the number groups as it is typed for its brand with the caret kept, a neutral brand glyph, Luhn and expiry checks with per-field errors, autofill names, and a split or a one-row inline layout where expiry and code fold in after a valid number." */
/**
 * CardInput: the three card fields, on their own or inside a payment form. Two layouts: "split" (the number, then
 * expiry and security code side by side, each with its label and error) and "inline" (one framed row: the glyph and
 * number grow, expiry and code fold in from the right once the number checks out). Controlled (`value`) or not
 * (`defaultValue`); `onChange` gets the formatted text and the parsed details (brand, digits, last 4, expiry,
 * complete, errors), `onComplete` fires once when every field checks out. Errors show once a field with text is left,
 * with `showErrors` (after a submit), or as you pass them in `errors`. Focus moves on to the next field when the
 * number or the expiry is done (`autoAdvance`), and `ref.focus(field)` puts it on any field. Keyboard: Tab between
 * fields; Backspace and Delete step over the spaces and the slash. Card data stays in your form: hand it to your
 * provider's tokeniser, never to your own server.
 */
import { useId, useImperativeHandle, useLayoutEffect, useRef, useState, type ChangeEvent, type MouseEvent, type ReactNode, type Ref } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { SURFACE } from "../field-class";
import { Field, Input, type InputSize } from "../input";
import { CardBrandGlyph } from "./card-brand-glyph";
import {
  CARD_FIELDS,
  EMPTY_CARD_INPUT,
  cardFieldErrors,
  cardInputDetails,
  detectBrand,
  editCardNumber,
  editCvc,
  editExpiry,
  numberDone,
  parseExpiry,
  type CardInputDetails,
  type CardInputErrors,
  type CardInputField,
  type CardInputValue,
} from "./card-input-utils";

export type { CardInputDetails, CardInputErrors, CardInputField, CardInputValue } from "./card-input-utils";
export { EMPTY_CARD_INPUT } from "./card-input-utils";

export type CardInputLayout = "split" | "inline";

export interface CardInputHandle {
  /** Focus a field, or the first one with an error (else the number). Opens the inline fold when it is closed. */
  focus: (field?: CardInputField) => void;
}

export interface CardInputProps {
  /** Controlled value: the formatted text of each field. */
  value?: CardInputValue;
  /** Starting value when uncontrolled. */
  defaultValue?: CardInputValue;
  /** Every edit, with the parsed details. */
  onChange?: (value: CardInputValue, details: CardInputDetails) => void;
  /** Once, when an edit makes every field check out. */
  onComplete?: (details: CardInputDetails) => void;
  /** A field lost focus. */
  onFieldBlur?: (field: CardInputField) => void;
  /** Default "split". */
  layout?: CardInputLayout;
  /** 28, 32 or 36px fields, the same as Input. Default "md". */
  size?: InputSize;
  disabled?: boolean;
  /** Ask for the name on the card too (autocomplete cc-name). Default false. */
  askName?: boolean;
  /** The errors to show, field by field, in place of the field's own timing (e.g. from your form or a decline). */
  errors?: CardInputErrors;
  /** Show every current error now, e.g. after a submit. Default false. */
  showErrors?: boolean;
  /** Move focus to the expiry when the number is done, and to the code when the expiry is. Default true. */
  autoAdvance?: boolean;
  /** Inline: the label above the row, default "Card". Split: the group's name for screen readers. null hides it. */
  label?: ReactNode | null;
  /** Field labels in place of "Card number", "Expiry", "Security code", "Name on card". */
  labels?: Partial<Record<CardInputField, ReactNode>>;
  /** For the expiry check; defaults to now. */
  now?: number;
  /** Prefix for the fields' ids. Default a generated one. */
  id?: string;
  className?: string;
  ref?: Ref<CardInputHandle>;
}

const LABELS: Record<CardInputField, string> = { number: "Card number", expiry: "Expiry", cvc: "Security code", name: "Name on card" };

/** The inline row looks like an Input: the same surface, focus ring and red ring, lit by whichever field has focus. */
const FRAME = cn(
  "relative flex w-full min-w-0 cursor-text items-center",
  SURFACE,
  "has-[input:focus-visible]:shadow-[0_0_0_1px_color-mix(in_srgb,var(--ring)_80%,transparent),0_0_0_4px_color-mix(in_srgb,var(--ring)_22%,transparent)]",
  "has-[input[aria-invalid=true]]:shadow-[0_0_0_1px_rgb(239_68_68/0.6),0_0_0_4px_rgb(239_68_68/0.12)]",
  "has-[input:disabled]:cursor-not-allowed has-[input:disabled]:opacity-50",
);
const FRAME_SIZE: Record<InputSize, string> = {
  sm: "h-7 gap-2 rounded-[8px] px-2.5 text-[12.5px] pointer-coarse:h-9",
  md: "h-8 gap-2 rounded-[9px] px-3 text-[13.5px] pointer-coarse:h-10",
  lg: "h-9 gap-2.5 rounded-[10px] px-3.5 text-sm pointer-coarse:h-11",
};
const BARE = "h-full min-w-0 bg-transparent tabular-nums outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed";

export function CardInput({
  value: controlled,
  defaultValue,
  onChange,
  onComplete,
  onFieldBlur,
  layout = "split",
  size = "md",
  disabled,
  askName = false,
  errors,
  showErrors = false,
  autoAdvance = true,
  label,
  labels,
  now,
  id: idProp,
  className,
  ref,
}: CardInputProps) {
  const autoId = useId();
  const id = idProp ?? autoId;
  const [own, setOwn] = useState<CardInputValue>(() => defaultValue ?? EMPTY_CARD_INPUT);
  const value = controlled ?? own;
  const [clock] = useState(() => Date.now());
  const opts = { now: now ?? clock, askName };
  const live = cardFieldErrors(value, opts);
  const [touched, setTouched] = useState<ReadonlySet<CardInputField>>(() => new Set());
  const [forced, setForced] = useState(false);
  const [numberFocused, setNumberFocused] = useState(false);
  const [, bump] = useState(0);
  // The caret or focus to put back after the render that shows the new text (a controlled input resets it).
  const pending = useRef<{ field: CardInputField; caret?: number; focus?: boolean } | null>(null);

  const fid = (f: CardInputField) => `${id}-${f}`;
  const fields = CARD_FIELDS.filter((f) => f !== "name" || askName);
  const shown: CardInputErrors = errors ?? Object.fromEntries(fields.filter((f) => live[f] && (showErrors || touched.has(f))).map((f) => [f, live[f]]));
  const brand = detectBrand(value.number);
  const inline = layout === "inline";
  // Inline: expiry and code fold in once the number checks out, and stay while they hold text or an error.
  const revealed = !inline || forced || !live.number || !!value.expiry || !!value.cvc || !!shown.expiry || !!shown.cvc;

  useLayoutEffect(() => {
    const p = pending.current;
    if (!p) return;
    pending.current = null;
    const el = document.getElementById(fid(p.field)) as HTMLInputElement | null;
    if (!el) return;
    if (p.focus) el.focus();
    if (p.caret != null && el.ownerDocument.activeElement === el) el.setSelectionRange(p.caret, p.caret);
  });

  const focusField = (f: CardInputField) => {
    if (inline && !revealed && (f === "expiry" || f === "cvc")) {
      setForced(true);
      pending.current = { field: f, focus: true };
      return;
    }
    (document.getElementById(fid(f)) as HTMLInputElement | null)?.focus();
  };
  useImperativeHandle(ref, () => ({
    focus: (f) => focusField(f ?? fields.find((x) => shown[x]) ?? fields.find((x) => live[x]) ?? "number"),
  }));

  const commit = (next: CardInputValue, field: CardInputField, caret: number, advance?: CardInputField) => {
    pending.current = advance ? { field: advance, focus: true } : { field, caret };
    if (controlled === undefined) setOwn(next);
    bump((n) => n + 1);
    const details = cardInputDetails(next, opts);
    onChange?.(next, details);
    if (details.complete && !cardInputDetails(value, opts).complete) onComplete?.(details);
  };

  const edit = (field: CardInputField) => (e: ChangeEvent<HTMLInputElement>) => {
    const el = e.target;
    const caret = el.selectionStart;
    const inputType = (e.nativeEvent as InputEvent).inputType;
    const atEnd = caret == null || caret >= el.value.length;
    if (field === "number") {
      const r = editCardNumber(value.number, el.value, { caret, inputType });
      const done = autoAdvance && atEnd && numberDone(r.value) && !numberDone(value.number) && !value.expiry;
      if (forced) setForced(false);
      commit({ ...value, number: r.value }, field, r.caret, done ? "expiry" : undefined);
    } else if (field === "expiry") {
      const r = editExpiry(value.expiry, el.value, { caret, inputType });
      const done = autoAdvance && atEnd && !!parseExpiry(r.value) && !parseExpiry(value.expiry) && !value.cvc;
      commit({ ...value, expiry: r.value }, field, r.caret, done ? "cvc" : undefined);
    } else if (field === "cvc") {
      const r = editCvc(el.value, brand.cvc, { caret });
      commit({ ...value, cvc: r.value }, field, r.caret);
    } else {
      commit({ ...value, name: el.value }, field, caret ?? el.value.length);
    }
  };

  const leave = (f: CardInputField) => () => {
    if ((f === "name" ? value.name : value[f])?.trim()) setTouched((s) => (s.has(f) ? s : new Set(s).add(f)));
    onFieldBlur?.(f);
  };

  const eid = (f: CardInputField) => `${id}-${f}-error`;
  // The brand, said after the number's name (the glyph itself is hidden from screen readers).
  const brandId = `${id}-brand`;
  const brandNote = brand.brand !== "unknown" && (
    <span id={brandId} className="sr-only">
      {brand.label}
    </span>
  );
  const numberDescribed = [shown.number && eid("number"), brand.brand !== "unknown" && brandId].filter(Boolean).join(" ") || undefined;
  const bind = (f: CardInputField) => ({
    id: fid(f),
    value: f === "name" ? (value.name ?? "") : value[f],
    onChange: edit(f),
    onBlur: leave(f),
    disabled,
    "aria-invalid": shown[f] ? true : undefined,
  });
  const numeric = { inputMode: "numeric" as const, autoCorrect: "off", spellCheck: false };
  const fieldLabel = (f: CardInputField) => labels?.[f] ?? LABELS[f];
  const ariaName = (f: CardInputField) => (typeof labels?.[f] === "string" ? (labels[f] as string) : LABELS[f]);

  const nameField = askName && (
    <Field id={fid("name")} label={fieldLabel("name")} error={shown.name}>
      <Input {...bind("name")} size={size} autoComplete="cc-name" placeholder="Dana Okafor" invalid={!!shown.name} />
    </Field>
  );

  if (!inline) {
    return (
      <div data-slot="card-input" data-layout="split" role="group" aria-label={typeof label === "string" ? label : "Card details"} className={cn("flex min-w-0 flex-col gap-3.5", className)}>
        <Field id={fid("number")} label={fieldLabel("number")} error={shown.number}>
          <Input
            {...bind("number")}
            {...numeric}
            size={size}
            autoComplete="cc-number"
            placeholder="1234 1234 1234 1234"
            invalid={!!shown.number}
            trailing={<CardBrandGlyph brand={brand.brand} />}
            aria-describedby={numberDescribed}
          />
        </Field>
        {brandNote}
        <div className="grid grid-cols-2 gap-3">
          <Field id={fid("expiry")} label={fieldLabel("expiry")} error={shown.expiry}>
            <Input {...bind("expiry")} {...numeric} size={size} autoComplete="cc-exp" placeholder="MM / YY" invalid={!!shown.expiry} />
          </Field>
          <Field id={fid("cvc")} label={fieldLabel("cvc")} error={shown.cvc}>
            <Input {...bind("cvc")} {...numeric} size={size} autoComplete="cc-csc" placeholder={brand.cvc === 4 ? "4 digits" : "3 digits"} invalid={!!shown.cvc} />
          </Field>
        </div>
        {nameField}
      </div>
    );
  }

  const labelId = `${id}-label`;
  // A press on the frame's padding or the glyph puts the caret in the number, as Input does.
  const toNumber = (e: MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("input")) return;
    e.preventDefault();
    (document.getElementById(fid("number")) as HTMLInputElement | null)?.focus();
  };
  const described = (f: CardInputField) => (shown[f] ? eid(f) : undefined);
  // In a narrow row a checked number steps aside for the expiry and code: it shows as its last 4 until it has focus again.
  const compact = revealed && !numberFocused && !live.number;
  const errorList = fields.filter((f) => f !== "name" && shown[f]);

  return (
    <div data-slot="card-input" data-layout="inline" className={cn("@container flex min-w-0 flex-col gap-1.5", className)}>
      {label !== null && (
        <span id={labelId} className="text-[13px] font-medium">
          {label ?? "Card"}
        </span>
      )}
      <div role="group" aria-labelledby={label !== null ? labelId : undefined} aria-label={label === null ? "Card details" : undefined} className={cn(FRAME, FRAME_SIZE[size])} onMouseDown={toNumber}>
        <CardBrandGlyph brand={brand.brand} className="flex-none" />
        <span className="relative flex h-full min-w-0 flex-1 items-center">
          <input
            {...bind("number")}
            {...numeric}
            onFocus={() => setNumberFocused(true)}
            onBlur={() => (setNumberFocused(false), leave("number")())}
            autoComplete="cc-number"
            placeholder="1234 1234 1234 1234"
            aria-label={ariaName("number")}
            aria-describedby={numberDescribed}
            className={cn(BARE, "w-full", compact && "@max-[22rem]:text-transparent")}
          />
          {brandNote}
          {compact && (
            <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 hidden items-center tabular-nums @max-[22rem]:flex">
              <span className="text-muted-foreground">•••• </span>
              {value.number.slice(-4)}
            </span>
          )}
        </span>
        {/* Expiry and code fold in on the grid column (0fr to 1fr, no measuring) with a 6px slide: they arrive where the person types next. */}
        <div
          data-kn-m=""
          data-open={revealed || undefined}
          className={cn(
            "grid h-full transition-[grid-template-columns,opacity] ease-(--kn-ease-out) motion-reduce:transition-none",
            revealed ? "grid-cols-[1fr] opacity-100 duration-(--kn-dur)" : "grid-cols-[0fr] opacity-0 duration-(--kn-dur-fast)",
          )}
        >
          {/* Anchored right, so the fields enter from the row's end and the opening column uncovers them right to left. */}
          <div className="flex min-w-0 justify-end overflow-hidden">
            <div
              inert={!revealed}
              className={cn(
                "flex h-full flex-none items-center gap-3 pl-1 transition-transform ease-(--kn-ease-out) motion-reduce:transition-none",
                revealed ? "translate-x-0 duration-(--kn-dur)" : "translate-x-1.5 duration-(--kn-dur-fast)",
              )}
            >
              <input
                {...bind("expiry")}
                {...numeric}
                autoComplete="cc-exp"
                placeholder="MM / YY"
                aria-label={`${ariaName("expiry")}, MM / YY`}
                aria-describedby={described("expiry")}
                className={cn(BARE, "w-[7.5ch]")}
              />
              <input
                {...bind("cvc")}
                {...numeric}
                autoComplete="cc-csc"
                placeholder="CVC"
                aria-label={`${ariaName("cvc")}, ${brand.cvc} digits`}
                aria-describedby={described("cvc")}
                className={cn(BARE, "w-[4.5ch]")}
              />
            </div>
          </div>
        </div>
      </div>
      {errorList.length > 0 && (
        <div className="flex flex-col gap-0.5">
          {errorList.map((f) => (
            <p key={f} id={eid(f)} className="text-xs text-red-600 dark:text-red-400">
              {shown[f]}
            </p>
          ))}
        </div>
      )}
      {nameField && <div className="mt-2">{nameField}</div>}
    </div>
  );
}
