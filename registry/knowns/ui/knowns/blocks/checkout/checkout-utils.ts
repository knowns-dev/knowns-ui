/**
 * Pure helpers for the checkout blocks: the card checks (re-exported from the card field's own helpers), the order
 * totals (promo, tax), the words for a declined payment, and the checkout state machine. No React, so tests and
 * servers can use them. Card data never leaves the caller's own form: send it to your payment
 * provider's tokeniser, not to your server.
 */
import { cardFieldErrors } from "../../card-input/card-input-utils";

/* ── Money ── */

/** Cents as money: "$89", "$12.50", "€1.234,00" for de-DE. Whole amounts drop the cents. */
export function formatMoney(cents: number, currency = "usd", locale = "en-US"): string {
  const whole = Math.round(cents) % 100 === 0;
  return new Intl.NumberFormat(locale, { style: "currency", currency: currency.toUpperCase(), minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 }).format(cents / 100);
}

/* ── Cards ── */

// The card helpers live with the card field; they are re-exported here so the checkout imports stay in one place.
export {
  brandSpec,
  cardFieldErrors,
  detectBrand,
  digitsOnly,
  editCardNumber,
  editCvc,
  editExpiry,
  expiryOk,
  formatCardNumber,
  formatExpiry,
  lastFour,
  luhn,
  maxDigits,
  parseExpiry,
} from "../../card-input/card-input-utils";
export type { CardBrand, CardBrandSpec } from "../../card-input/card-input-utils";

export interface CardDraft {
  email: string;
  number: string;
  expiry: string;
  cvc: string;
  name: string;
  /** Only when the form asks for it. */
  postal?: string;
}

export const EMPTY_CARD: CardDraft = { email: "", number: "", expiry: "", cvc: "", name: "" };

export type CardField = keyof CardDraft;

/** Field errors for a draft, worded for the person. Empty when it can be sent. */
export function validateCard(draft: CardDraft, opts: { now: number; askEmail?: boolean; askPostal?: boolean }): Partial<Record<CardField, string>> {
  const e: Partial<Record<CardField, string>> = {};
  if (opts.askEmail !== false) {
    if (!draft.email.trim()) e.email = "Enter your email for the receipt.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) e.email = "That email looks incomplete.";
  }
  Object.assign(e, cardFieldErrors(draft, { now: opts.now }));
  if (!draft.name.trim()) e.name = "Enter the name on the card.";
  if (opts.askPostal && !(draft.postal ?? "").trim()) e.postal = "Enter the postal code.";
  return e;
}

/* ── Order ── */

export interface OrderLine {
  id: string;
  name: string;
  /** A second line: "Billed yearly", "5 seats". */
  detail?: string;
  /** Price of one, in cents. */
  amount: number;
  quantity?: number;
  /** A product picture, shown as a 40px square before the name. */
  image?: string;
  /** Stock keeping unit, shown after the detail line. */
  sku?: string;
  /** Makes the name a link, e.g. to the product in an admin. */
  href?: string;
}

export interface Promo {
  code: string;
  /** What the person reads: "Launch week, 40% off". Default the code. */
  label?: string;
  /** 0 to 100. */
  percentOff?: number;
  /** In cents. Used when percentOff is not set. */
  amountOff?: number;
}

export interface TaxLine {
  /** "VAT 20%", "Sales tax (CA)". */
  label: string;
  /** A rate (0.2 for 20%) applied to the subtotal after the promo. */
  rate?: number;
  /** A fixed amount in cents, when your provider already worked it out. */
  amount?: number;
  /** Prices already include the tax: it is shown, not added. */
  inclusive?: boolean;
}

export interface OrderTotals {
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
}

/** The order's numbers in cents: subtotal, discount (never more than the subtotal), tax and what is charged. */
export function orderTotals(lines: readonly OrderLine[], promo?: Promo | null, tax?: TaxLine | null): OrderTotals {
  const subtotal = lines.reduce((s, l) => s + Math.round(l.amount) * Math.max(0, l.quantity ?? 1), 0);
  let discount = 0;
  if (promo?.percentOff) discount = Math.round((subtotal * Math.min(100, Math.max(0, promo.percentOff))) / 100);
  else if (promo?.amountOff) discount = Math.round(promo.amountOff);
  discount = Math.min(subtotal, Math.max(0, discount));
  const base = subtotal - discount;
  let t = 0;
  if (tax) {
    if (tax.amount != null) t = Math.max(0, Math.round(tax.amount));
    else if (tax.rate) t = tax.inclusive ? Math.round(base - base / (1 + tax.rate)) : Math.round(base * tax.rate);
  }
  const total = tax?.inclusive ? base : base + t;
  return { subtotal, discount, tax: t, total };
}

/** "40% off" or "$10 off" for a promo. */
export function promoText(p: Promo, currency = "usd", locale = "en-US"): string {
  if (p.percentOff) return `${p.percentOff}% off`;
  if (p.amountOff) return `${formatMoney(p.amountOff, currency, locale)} off`;
  return "Applied";
}

/* ── Declines ── */

/** A decline as your provider reports it. `code` picks the words; `message` replaces them. */
export interface PaymentError {
  code?: string;
  message?: string;
}

const DECLINES: Record<string, { message: string; field?: CardField; newCard?: boolean }> = {
  card_declined: { message: "Your bank declined the payment. Try again, or use another card.", newCard: true },
  insufficient_funds: { message: "The card does not have enough funds for this payment.", newCard: true },
  expired_card: { message: "This card has expired. Use another card.", field: "expiry", newCard: true },
  incorrect_cvc: { message: "The security code does not match the card.", field: "cvc" },
  incorrect_number: { message: "The card number is not right.", field: "number" },
  processing_error: { message: "Something went wrong on our side. Nothing was charged, try again." },
  authentication_required: { message: "Your bank needs you to confirm this payment. Try again to open the check." },
  network: { message: "The connection dropped before the payment went through. Nothing was charged, try again." },
};

/** The words for a decline, the field it points at (to focus it) and whether a new card is the way out. */
export function declineInfo(err: PaymentError | null | undefined): { message: string; field?: CardField; newCard: boolean } {
  const hit = err?.code ? DECLINES[err.code] : undefined;
  return {
    message: err?.message || hit?.message || "The payment did not go through. Nothing was charged, try again.",
    field: hit?.field,
    newCard: hit?.newCard ?? false,
  };
}

/** Anything thrown by an onPay callback, as a PaymentError. */
export function toPaymentError(e: unknown): PaymentError {
  if (e && typeof e === "object") {
    const o = e as { code?: unknown; message?: unknown };
    return { code: typeof o.code === "string" ? o.code : undefined, message: typeof o.message === "string" && o.message ? o.message : undefined };
  }
  return { message: typeof e === "string" ? e : undefined };
}

/* ── The checkout state machine ── */

export type CheckoutStatus = "form" | "processing" | "paid" | "failed";

export interface PaymentResult {
  /** "R-2048-1193". */
  receiptNumber: string;
  paidAt: Date | string | number;
  /** The card or method as it should show on the receipt. */
  method: { brand: string; last4: string } | { label: string };
}

export interface CheckoutState {
  status: CheckoutStatus;
  error: PaymentError | null;
  /** Tries so far, for the "Try again" wording and analytics. */
  attempts: number;
  result: PaymentResult | null;
}

export type CheckoutEvent = { type: "submit" } | { type: "paid"; result: PaymentResult } | { type: "failed"; error: PaymentError } | { type: "edit" } | { type: "reset" };

export const CHECKOUT_START: CheckoutState = { status: "form", error: null, attempts: 0, result: null };

/**
 * One step of the checkout. Submit only from the form or a failure (a double press while it is processing does
 * nothing); paid and failed only while processing (a late answer after a reset is dropped); edit clears a failure
 * back to the form with the fields kept; reset starts over.
 */
export function checkoutReducer(s: CheckoutState, e: CheckoutEvent): CheckoutState {
  switch (e.type) {
    case "submit":
      return s.status === "form" || s.status === "failed" ? { ...s, status: "processing", error: null, attempts: s.attempts + 1 } : s;
    case "paid":
      return s.status === "processing" ? { ...s, status: "paid", result: e.result, error: null } : s;
    case "failed":
      return s.status === "processing" ? { ...s, status: "failed", error: e.error } : s;
    case "edit":
      return s.status === "failed" ? { ...s, status: "form" } : s;
    case "reset":
      return CHECKOUT_START;
  }
}

/** Dates on a receipt: "30 Nov 2026, 14:05". */
export function receiptDate(d: Date | string | number, locale = "en-GB"): string {
  const date = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(date);
}
