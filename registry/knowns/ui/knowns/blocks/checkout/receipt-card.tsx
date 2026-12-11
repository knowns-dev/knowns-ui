"use client";
/** @registry name="receipt-card" type="block" title="Receipt card" description="The bill after a payment: the amount paid, receipt number, date and the card or method that paid, the line items with any code taken off, tax and total, and actions to download the PDF or email it." */
/**
 * ReceiptCard: what the person keeps after paying. The amount and a Paid check lead; the receipt number, date and
 * method sit in one panel; the lines add up underneath with the same discount and tax rules as the order summary.
 * Download is a link (`downloadHref`) or a callback; Email calls `onEmail(email)` and shows Sent, or the reason it
 * failed with a retry. A slot for the next step (Open workspace) goes last. All amounts are cents.
 */
import { useState, type ReactNode } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { Button, buttonClass } from "../../button";
import { CardBrandGlyph } from "../../card-input/card-brand-glyph";
import { formatMoney, orderTotals, promoText, receiptDate, type OrderLine, type PaymentResult, type Promo, type TaxLine } from "./checkout-utils";

export interface ReceiptCardProps {
  lines: OrderLine[];
  promo?: Promo | null;
  tax?: TaxLine | null;
  currency?: string;
  locale?: string;
  /** Receipt number, date and method, as the payment resolved them. */
  result: PaymentResult;
  /** Who sold it, top right: "Lumen Studio". */
  merchant?: ReactNode;
  /** Where the receipt was sent, shown under the actions and used by Email. */
  email?: string;
  /** Default "Payment received". */
  title?: ReactNode;
  /** A PDF or hosted receipt page. */
  downloadHref?: string;
  /** Used when there is no downloadHref. */
  onDownload?: () => void;
  /** Sends the receipt again. Throw an Error to show why it failed. */
  onEmail?: (email: string) => Promise<void>;
  /** The next step, after the actions: a primary button such as Open workspace. */
  action?: ReactNode;
  /** Under the total: "Renews on 30 Dec 2026 at $24". */
  note?: ReactNode;
  className?: string;
}

const Check = () => (
  <svg viewBox="0 0 16 16" aria-hidden className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3.5 8.4l3 3 6-6.6" />
  </svg>
);

const Down = () => (
  <svg viewBox="0 0 16 16" aria-hidden className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8 2.5v8M4.8 7.5L8 10.7l3.2-3.2M3 13.5h10" />
  </svg>
);

const Mail = () => (
  <svg viewBox="0 0 16 16" aria-hidden className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
    <rect x="2" y="3.5" width="12" height="9" rx="1.6" />
    <path d="M2.5 4.5L8 8.7l5.5-4.2" />
  </svg>
);

export function ReceiptCard({
  lines,
  promo,
  tax,
  currency = "usd",
  locale = "en-US",
  result,
  merchant,
  email,
  title = "Payment received",
  downloadHref,
  onDownload,
  onEmail,
  action,
  note,
  className,
}: ReceiptCardProps) {
  const t = orderTotals(lines, promo, tax);
  const m = (c: number) => formatMoney(c, currency, locale);
  // When any line has a photo, the others keep its column so the names line up.
  const thumbs = lines.some((l) => l.image);
  const [mail, setMail] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  const [mailError, setMailError] = useState<string | null>(null);
  const method = result.method;

  const send = async () => {
    if (!onEmail || !email || mail === "sending") return;
    setMail("sending");
    setMailError(null);
    try {
      await onEmail(email);
      setMail("sent");
    } catch (e) {
      setMail("failed");
      setMailError(e instanceof Error && e.message ? e.message : "The email could not be sent.");
    }
  };

  return (
    <article aria-label="Receipt" className={cn("flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-card px-5 py-5 text-[13px] text-card-foreground shadow-xs", className)}>
      <header className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-2">
          <span className="grid size-8 place-items-center rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
            <Check />
          </span>
          <div>
            <h3 className="text-[13px] font-medium text-muted-foreground">{title}</h3>
            <p className="mt-0.5 text-[22px] font-semibold tracking-tight tabular-nums">{m(t.total)}</p>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1.5 text-right">
          {merchant && <span className="text-[12.5px] font-medium">{merchant}</span>}
          <span className="inline-flex h-5 items-center rounded-[5px] bg-emerald-500/12 px-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">Paid</span>
        </div>
      </header>

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-xl bg-muted/60 px-3.5 py-3 text-[12.5px]">
        <dt className="text-muted-foreground">Receipt</dt>
        <dd className="text-right font-mono text-[12px] tabular-nums">{result.receiptNumber}</dd>
        <dt className="text-muted-foreground">Date</dt>
        <dd className="text-right tabular-nums">{receiptDate(result.paidAt)}</dd>
        <dt className="text-muted-foreground">Paid with</dt>
        <dd className="flex items-center justify-end gap-1.5">
          {"last4" in method ? (
            <>
              <CardBrandGlyph brand={method.brand} />
              <span className="tabular-nums">{`•••• ${method.last4}`}</span>
            </>
          ) : (
            method.label
          )}
        </dd>
      </dl>

      <div>
        <ul className="flex flex-col gap-2.5">
          {lines.map((l) => (
            <li key={l.id} className="flex items-start justify-between gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element -- the kit is framework-neutral; a Next app can pass an optimized URL */}
              {l.image ? <img src={l.image} alt="" width={40} height={40} loading="lazy" decoding="async" className="size-10 flex-none rounded-[8px] bg-muted object-cover ring-1 ring-border" /> : thumbs && <span aria-hidden="true" className="size-10 flex-none" />}
              <div className="min-w-0 flex-1">
                <div className="leading-snug">
                  {l.href ? (
                    <a href={l.href} className="rounded-[3px] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
                      {l.name}
                    </a>
                  ) : (
                    l.name
                  )}
                  {(l.quantity ?? 1) > 1 && <span className="ml-1.5 text-muted-foreground tabular-nums">{`× ${l.quantity}`}</span>}
                </div>
                {(l.detail || l.sku) && <div className="mt-0.5 text-[12px] leading-snug text-muted-foreground">{[l.detail, l.sku].filter(Boolean).join(" · ")}</div>}
              </div>
              <div className="flex-none tabular-nums">{m(l.amount * (l.quantity ?? 1))}</div>
            </li>
          ))}
        </ul>
        <dl className="mt-3 flex flex-col gap-1.5 border-t border-border pt-3 text-[12.5px]">
          {(t.discount > 0 || tax) && (
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Subtotal</dt>
              <dd className="tabular-nums">{m(t.subtotal)}</dd>
            </div>
          )}
          {promo && t.discount > 0 && (
            <div className="flex justify-between gap-4">
              <dt className="min-w-0 truncate text-muted-foreground">{`${promo.code}, ${promo.label ?? promoText(promo, currency, locale)}`}</dt>
              <dd className="flex-none tabular-nums">{`-${m(t.discount)}`}</dd>
            </div>
          )}
          {tax && (
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">{tax.label}</dt>
              <dd className="tabular-nums">{tax.inclusive ? `Included, ${m(t.tax)}` : m(t.tax)}</dd>
            </div>
          )}
          <div className="flex justify-between gap-4 text-[13px] font-medium">
            <dt>Total paid</dt>
            <dd className="tabular-nums">{m(t.total)}</dd>
          </div>
        </dl>
        {note && <p className="mt-2 text-[12px] leading-snug text-muted-foreground">{note}</p>}
      </div>

      {(downloadHref || onDownload || (onEmail && email)) && (
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-2 gap-2">
            {downloadHref ? (
              <a href={downloadHref} download className={buttonClass("secondary", "md", false, "w-full")}>
                <Down />
                Download PDF
              </a>
            ) : onDownload ? (
              <Button variant="secondary" icon={<Down />} onClick={onDownload} className="w-full">
                Download PDF
              </Button>
            ) : null}
            {onEmail && email && (
              <Button variant="secondary" icon={mail === "sending" ? undefined : <Mail />} loading={mail === "sending"} onClick={() => void send()} className={cn("w-full", !(downloadHref || onDownload) && "col-span-2")}>
                {mail === "sent" ? "Sent" : mail === "failed" ? "Try again" : "Email receipt"}
              </Button>
            )}
          </div>
          {email && (
            <p role="status" className={cn("text-center text-[11.5px] leading-snug", mail === "failed" ? "text-red-600 dark:text-red-400" : "text-muted-foreground")}>
              {mail === "failed" ? mailError : mail === "sent" ? `Sent again to ${email}` : `A copy went to ${email}`}
            </p>
          )}
        </div>
      )}
      {action}
    </article>
  );
}
