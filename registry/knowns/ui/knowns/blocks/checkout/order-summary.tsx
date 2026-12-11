"use client";
/** @registry name="order-summary" type="block" title="Order summary" description="What the person is about to pay for: line items with quantity, an offer code field and what it takes off, the tax line and the total due, with a note on what renews." */
/**
 * OrderSummary: the lines of an order and what they add up to. A promo code opens from a quiet link, is checked by
 * your `onApplyPromo(code, signal)` (throw to show why it was refused) and shows as a removable chip with its
 * discount row. Tax is a line you pass (a rate or an amount, added or included), or a note that it comes later.
 * All amounts are cents. Keyboard: Enter in the code field applies it, Escape closes the field.
 */
import { useId, useRef, useState, type ReactNode } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { Fold } from "@/registry/knowns/lib/knowns/motion";
import { useAbortable } from "@/registry/knowns/lib/knowns/use-abortable";
import { Button } from "../../button";
import { Input } from "../../input";
import { formatMoney, orderTotals, promoText, type OrderLine, type Promo, type TaxLine } from "./checkout-utils";

export interface OrderSummaryProps {
  lines: OrderLine[];
  currency?: string;
  locale?: string;
  /** The applied promo (controlled). Leave it out and the summary keeps the one it applied. */
  promo?: Promo | null;
  onPromoChange?: (promo: Promo | null) => void;
  /** Checks a code and resolves with the promo; throw an Error with the reason to refuse it. Without it there is no code field. */
  onApplyPromo?: (code: string, signal: AbortSignal) => Promise<Promo>;
  /** The tax line. Leave it out and `taxNote` shows instead. */
  tax?: TaxLine | null;
  /** Shown in the tax row when there is no tax line. Default "Calculated at payment". */
  taxNote?: ReactNode;
  /** Default "Due today". */
  totalLabel?: string;
  /** Under the total: what renews and when. */
  note?: ReactNode;
  /** Default "Order summary". null hides the heading. */
  title?: ReactNode | null;
  /** Draw its own card. Default true; false when it sits inside another surface. */
  surface?: boolean;
  className?: string;
}

const Tag = () => (
  <svg viewBox="0 0 16 16" aria-hidden className="size-3.5 flex-none" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8.6 2.5H13.5v4.9l-6 6a1 1 0 0 1-1.4 0L2.6 9.9a1 1 0 0 1 0-1.4z" />
    <circle cx="10.9" cy="5.1" r="0.9" fill="currentColor" stroke="none" />
  </svg>
);

const X = () => (
  <svg viewBox="0 0 16 16" aria-hidden className="size-3" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
    <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
  </svg>
);

export function OrderSummary({
  lines,
  currency = "usd",
  locale = "en-US",
  promo: promoProp,
  onPromoChange,
  onApplyPromo,
  tax,
  taxNote = "Calculated at payment",
  totalLabel = "Due today",
  note,
  title = "Order summary",
  surface = true,
  className,
}: OrderSummaryProps) {
  const [ownPromo, setOwnPromo] = useState<Promo | null>(null);
  const promo = promoProp === undefined ? ownPromo : promoProp;
  const setPromo = (p: Promo | null) => {
    setOwnPromo(p);
    onPromoChange?.(p);
  };
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abort = useAbortable();
  const input = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const id = useId();
  const t = orderTotals(lines, promo, tax);
  const m = (c: number) => formatMoney(c, currency, locale);
  // When any line has a photo, the others keep its column so the names line up.
  const thumbs = lines.some((l) => l.image);

  const apply = async () => {
    const c = code.trim();
    if (!c || !onApplyPromo || busy) return;
    const signal = abort.next();
    setBusy(true);
    setError(null);
    try {
      const p = await onApplyPromo(c, signal);
      if (signal.aborted) return;
      setPromo(p);
      setOpen(false);
      setCode("");
    } catch (e) {
      if (signal.aborted) return;
      setError(e instanceof Error && e.message ? e.message : "That code did not work.");
      input.current?.focus();
    } finally {
      if (!signal.aborted) setBusy(false);
    }
  };
  const close = () => {
    abort.cancel();
    setBusy(false);
    setOpen(false);
    setError(null);
    opener.current?.focus();
  };

  return (
    <section aria-label={typeof title === "string" ? title : "Order summary"} className={cn("min-w-0 text-[13px]", surface && "rounded-2xl border border-border bg-card px-5 py-4 text-card-foreground shadow-xs", className)}>
      {title !== null && <h3 className="mb-3 text-[15px] font-semibold tracking-tight">{title}</h3>}
      <ul className="flex flex-col gap-3">
        {lines.map((l) => (
          <li key={l.id} className="flex items-start justify-between gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element -- the kit is framework-neutral; a Next app can pass an optimized URL */}
            {l.image ? <img src={l.image} alt="" width={40} height={40} loading="lazy" decoding="async" className="size-10 flex-none rounded-[8px] bg-muted object-cover ring-1 ring-border" /> : thumbs && <span aria-hidden="true" className="size-10 flex-none" />}
            <div className="min-w-0 flex-1">
              <div className="font-medium leading-snug">
                {l.href ? (
                  <a href={l.href} className="rounded-[3px] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
                    {l.name}
                  </a>
                ) : (
                  l.name
                )}
                {(l.quantity ?? 1) > 1 && <span className="ml-1.5 font-normal text-muted-foreground tabular-nums">{`× ${l.quantity}`}</span>}
              </div>
              {(l.detail || l.sku) && <div className="mt-0.5 text-[12.5px] leading-snug text-muted-foreground">{[l.detail, l.sku].filter(Boolean).join(" · ")}</div>}
            </div>
            <div className="flex-none font-medium tabular-nums">{m(l.amount * (l.quantity ?? 1))}</div>
          </li>
        ))}
      </ul>

      {onApplyPromo && !promo && (
        <div className="mt-3">
          {!open && (
            <button
              ref={opener}
              type="button"
              onClick={() => {
                setOpen(true);
                requestAnimationFrame(() => input.current?.focus());
              }}
              className={cn("inline-flex items-center gap-1.5 rounded-[7px] text-[12.5px] font-medium text-muted-foreground transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:text-foreground", focusRing)}
            >
              <Tag />
              Add promo code
            </button>
          )}
          <Fold open={open}>
            <form
              className="flex items-start gap-2 pt-0.5"
              onSubmit={(e) => {
                e.preventDefault();
                void apply();
              }}
            >
              <div className="min-w-0 flex-1">
                <Input
                  ref={input}
                  size="sm"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value.toUpperCase());
                    setError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      e.preventDefault();
                      close();
                    }
                  }}
                  placeholder="Promo code"
                  aria-label="Promo code"
                  autoComplete="off"
                  spellCheck={false}
                  invalid={!!error}
                  aria-describedby={error ? `${id}-err` : undefined}
                  className="font-mono uppercase tracking-wide"
                />
                {error && (
                  <p id={`${id}-err`} role="alert" className="mt-1.5 text-[12px] text-red-600 dark:text-red-400">
                    {error}
                  </p>
                )}
              </div>
              <Button type="submit" size="sm" variant="secondary" loading={busy} disabled={!code.trim()}>
                Apply
              </Button>
            </form>
          </Fold>
        </div>
      )}

      <dl className="mt-4 flex flex-col gap-2 border-t border-border pt-3.5 text-[13px]">
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Subtotal</dt>
          <dd className="tabular-nums">{m(t.subtotal)}</dd>
        </div>
        {promo && (
          <div className="flex items-center justify-between gap-4">
            <dt className="flex min-w-0 items-center gap-2 text-muted-foreground">
              <span className="inline-flex h-5 min-w-0 items-center gap-1 rounded-[5px] bg-muted pl-1.5 pr-0.5 font-mono text-[11px] font-medium tracking-wide text-foreground">
                <Tag />
                <span className="truncate">{promo.code}</span>
                <button
                  type="button"
                  aria-label={`Remove ${promo.code}`}
                  onClick={() => setPromo(null)}
                  className={cn("grid size-4 place-items-center rounded-[4px] text-muted-foreground transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-background hover:text-foreground", focusRing)}
                >
                  <X />
                </button>
              </span>
              <span className="truncate">{promo.label ?? promoText(promo, currency, locale)}</span>
            </dt>
            <dd className="flex-none text-emerald-700 tabular-nums dark:text-emerald-400">{`-${m(t.discount)}`}</dd>
          </div>
        )}
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">{tax ? tax.label : "Tax"}</dt>
          <dd className={cn("tabular-nums", !tax && "text-muted-foreground")}>{tax ? (tax.inclusive ? `Included, ${m(t.tax)}` : m(t.tax)) : taxNote}</dd>
        </div>
        <div className="mt-1 flex items-baseline justify-between gap-4 border-t border-border pt-3">
          <dt className="text-[13.5px] font-medium">{totalLabel}</dt>
          <dd className="text-[16px] font-semibold tracking-tight tabular-nums">{m(t.total)}</dd>
        </div>
      </dl>
      {note && <p className="mt-2 text-[12px] leading-snug text-muted-foreground">{note}</p>}
    </section>
  );
}
