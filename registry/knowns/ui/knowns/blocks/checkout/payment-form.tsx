"use client";
/** @registry name="payment-form" type="block" title="Payment form" description="The pay step of a checkout: email for the receipt, card number with brand detection, expiry and security code, a slot for wallet buttons, a pay button with the total, a processing state and a declined payment with a retry that keeps what was typed." */
/**
 * PaymentForm: the card fields and the pay button. Controlled: `value` and `onChange` hold the draft, `onSubmit`
 * gets it only once every field checks out (the first wrong field takes focus otherwise). `status` drives the rest:
 * "processing" disables the fields and spins the button, "failed" shows the decline above it with Try again, and
 * Use another card when the bank says a new card is the way out. Field errors show once a field has been left or
 * the form sent. Card data stays in your form: hand it to your provider's tokeniser, never to your own server.
 */
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { Alert } from "../../alert";
import { Button } from "../../button";
import { Field, Input } from "../../input";
import { CardInput, type CardInputField, type CardInputHandle } from "../../card-input/card-input";
import { declineInfo, validateCard, type CardDraft, type CardField, type PaymentError } from "./checkout-utils";

export type PaymentFormStatus = "form" | "processing" | "failed";

export interface PaymentFormProps {
  value: CardDraft;
  onChange: (draft: CardDraft) => void;
  /** Called with a draft that passed every check. Start the payment here and move `status` to "processing". */
  onSubmit: (draft: CardDraft) => void;
  /** Default "form". */
  status?: PaymentFormStatus;
  /** The decline, when `status` is "failed". */
  error?: PaymentError | null;
  /** The total as it should read on the button: "$53.40". */
  amount?: string;
  /** Replaces "Pay {amount}". */
  payLabel?: string;
  /** Wallet or saved-method buttons above the card fields, with an "or pay with card" rule under them. */
  wallets?: ReactNode;
  /** Ask for an email for the receipt. Default true. */
  askEmail?: boolean;
  /** Ask for a postal code. Default false. */
  askPostal?: boolean;
  /** Under the button. Default a line on where the card goes. null hides it. */
  footnote?: ReactNode | null;
  /** Default "Payment". null hides the heading. */
  title?: ReactNode | null;
  /** Draw its own card. Default true. */
  surface?: boolean;
  /** For the expiry check; defaults to now. */
  now?: number;
  className?: string;
}

const Lock = () => (
  <svg viewBox="0 0 16 16" aria-hidden className="size-3.5 flex-none" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
    <rect x="3.25" y="7" width="9.5" height="6.5" rx="1.6" />
    <path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7" />
  </svg>
);

const ORDER: CardField[] = ["email", "number", "expiry", "cvc", "name", "postal"];
const ON_CARD = new Set<CardField>(["number", "expiry", "cvc"]);

export function PaymentForm({
  value,
  onChange,
  onSubmit,
  status = "form",
  error,
  amount,
  payLabel,
  wallets,
  askEmail = true,
  askPostal = false,
  footnote = "Card details go straight to the payment provider. They are never stored here.",
  title = "Payment",
  surface = true,
  now,
  className,
}: PaymentFormProps) {
  const id = useId();
  const [touched, setTouched] = useState<Set<CardField>>(() => new Set());
  const refs = useRef<Partial<Record<CardField, HTMLInputElement | null>>>({});
  const card = useRef<CardInputHandle>(null);
  // The card fields sit in CardInput; the rest are this form's own inputs.
  const focus = (f: CardField) => (ON_CARD.has(f) ? card.current?.focus(f as CardInputField) : refs.current[f]?.focus());
  const [clock] = useState(() => Date.now());
  const errors = validateCard(value, { now: now ?? clock, askEmail, askPostal });
  const shown = (f: CardField) => (touched.has(f) ? errors[f] : undefined);
  const busy = status === "processing";
  const decline = status === "failed" ? declineInfo(error) : null;
  const set = (patch: Partial<CardDraft>) => onChange({ ...value, ...patch });
  const leave = (f: CardField) => setTouched((s) => (s.has(f) ? s : new Set(s).add(f)));

  // A decline that points at one field (a wrong code, an expired card) puts focus there.
  const declineField = decline?.field;
  useEffect(() => {
    if (status === "failed" && declineField) focus(declineField);
  }, [status, declineField]);

  const submit = () => {
    if (busy) return;
    const bad = ORDER.filter((f) => errors[f]);
    if (bad.length) {
      setTouched(new Set(ORDER));
      const first = bad[0];
      if (first) focus(first);
      return;
    }
    onSubmit(value);
  };
  const anotherCard = () => {
    onChange({ ...value, number: "", expiry: "", cvc: "" });
    setTouched((s) => {
      const n = new Set(s);
      n.delete("number");
      n.delete("expiry");
      n.delete("cvc");
      return n;
    });
    requestAnimationFrame(() => focus("number"));
  };

  const label = payLabel ?? (amount ? `Pay ${amount}` : "Pay");
  const fid = (f: CardField) => `${id}-${f}`;

  return (
    <form
      noValidate
      aria-label={typeof title === "string" ? title : "Payment"}
      aria-busy={busy || undefined}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className={cn("@container flex min-w-0 flex-col gap-4 text-[13px]", surface && "rounded-2xl border border-border bg-card px-5 py-5 text-card-foreground shadow-xs", className)}
    >
      {title !== null && <h3 className="text-[15px] font-semibold tracking-tight">{title}</h3>}

      {wallets && (
        <div className="flex flex-col gap-3">
          <div className="grid gap-2 @md:grid-cols-2">{wallets}</div>
          <div className="flex items-center gap-3 text-[11.5px] text-muted-foreground" aria-hidden="true">
            <span className="h-px flex-1 bg-border" />
            or pay with card
            <span className="h-px flex-1 bg-border" />
          </div>
        </div>
      )}

      <fieldset disabled={busy} className="flex min-w-0 flex-col gap-3.5 disabled:opacity-70">
        <legend className="sr-only">Card details</legend>
        {askEmail && (
          <Field id={fid("email")} label="Email" hint="The receipt goes here." error={shown("email")}>
            <Input
              ref={(el) => {
                refs.current.email = el;
              }}
              id={fid("email")}
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder="dana@lumen.studio"
              value={value.email}
              onChange={(e) => set({ email: e.target.value })}
              onBlur={() => leave("email")}
              invalid={!!shown("email")}
            />
          </Field>
        )}
        <CardInput
          ref={card}
          id={id}
          value={{ number: value.number, expiry: value.expiry, cvc: value.cvc }}
          onChange={(v) => set({ number: v.number, expiry: v.expiry, cvc: v.cvc })}
          onFieldBlur={(f) => leave(f)}
          errors={{ number: shown("number"), expiry: shown("expiry"), cvc: shown("cvc") }}
          disabled={busy}
          now={now ?? clock}
        />
        <div className={cn("grid gap-3", askPostal && "grid-cols-[1fr_7.5rem]")}>
          <Field id={fid("name")} label="Name on card" error={shown("name")}>
            <Input
              ref={(el) => {
                refs.current.name = el;
              }}
              id={fid("name")}
              autoComplete="cc-name"
              placeholder="Dana Okafor"
              value={value.name}
              onChange={(e) => set({ name: e.target.value })}
              onBlur={() => leave("name")}
              invalid={!!shown("name")}
            />
          </Field>
          {askPostal && (
            <Field id={fid("postal")} label="Postal code" error={shown("postal")}>
              <Input
                ref={(el) => {
                  refs.current.postal = el;
                }}
                id={fid("postal")}
                autoComplete="postal-code"
                placeholder="10115"
                value={value.postal ?? ""}
                onChange={(e) => set({ postal: e.target.value.toUpperCase().slice(0, 10) })}
                onBlur={() => leave("postal")}
                invalid={!!shown("postal")}
              />
            </Field>
          )}
        </div>
      </fieldset>

      {decline && (
        <Alert tone="danger" title="Payment did not go through" action={decline.newCard ? { label: "Use another card", onClick: anotherCard } : undefined}>
          {decline.message}
        </Alert>
      )}

      <div className="flex flex-col gap-2.5">
        <Button type="submit" size="lg" loading={busy} icon={busy ? undefined : <Lock />} className="w-full">
          {busy ? "Processing payment" : decline ? `Try again${amount ? `, ${amount}` : ""}` : label}
        </Button>
        {footnote !== null && <p className="text-center text-[11.5px] leading-snug text-muted-foreground">{footnote}</p>}
      </div>
    </form>
  );
}
