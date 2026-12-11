/**
 * Pure card helpers, the one home for them: brand from the first digits, number, expiry and security code formatting
 * as they are typed (with the caret kept where the person was editing), the Luhn check, the expiry check and the
 * per-field words for what is wrong. No React, so tests, servers and the checkout blocks share them. Card data never
 * leaves the caller's own form: send it to your payment provider's tokeniser, not to your server.
 */

export type CardBrand = "visa" | "mastercard" | "amex" | "discover" | "jcb" | "unionpay" | "diners" | "unknown";

export interface CardBrandSpec {
  brand: CardBrand;
  /** The brand's name, for text and screen readers. */
  label: string;
  /** Two to four letters for the neutral glyph: no brand marks, just text. */
  short: string;
  /** Valid lengths of the number, in digits. */
  lengths: readonly number[];
  /** Where the spaces go, as digit counts per group. */
  groups: readonly number[];
  /** Digits in the security code. */
  cvc: number;
}

const G4 = [4, 4, 4, 4, 3] as const;
const BRANDS: readonly { test: RegExp; spec: CardBrandSpec }[] = [
  { test: /^3[47]/, spec: { brand: "amex", label: "American Express", short: "AMEX", lengths: [15], groups: [4, 6, 5], cvc: 4 } },
  { test: /^3(?:0[0-5]|[689])/, spec: { brand: "diners", label: "Diners Club", short: "DC", lengths: [14, 16, 19], groups: [4, 6, 4], cvc: 3 } },
  { test: /^35(?:2[89]|[3-8])/, spec: { brand: "jcb", label: "JCB", short: "JCB", lengths: [16, 17, 18, 19], groups: G4, cvc: 3 } },
  { test: /^62/, spec: { brand: "unionpay", label: "UnionPay", short: "UP", lengths: [16, 17, 18, 19], groups: G4, cvc: 3 } },
  { test: /^(?:6011|65|64[4-9])/, spec: { brand: "discover", label: "Discover", short: "DISC", lengths: [16, 19], groups: G4, cvc: 3 } },
  { test: /^(?:5[1-5]|2(?:2[2-9]|[3-6]\d|7[01]|720))/, spec: { brand: "mastercard", label: "Mastercard", short: "MC", lengths: [16], groups: G4, cvc: 3 } },
  { test: /^4/, spec: { brand: "visa", label: "Visa", short: "VISA", lengths: [13, 16, 19], groups: G4, cvc: 3 } },
];
const UNKNOWN: CardBrandSpec = { brand: "unknown", label: "Card", short: "", lengths: [16], groups: G4, cvc: 3 };

/** Only the digits of a value. */
export const digitsOnly = (s: string) => s.replace(/\D+/g, "");

/** The brand of a card number from its first digits, or "unknown" until it is clear. */
export function detectBrand(number: string): CardBrandSpec {
  const d = digitsOnly(number);
  return BRANDS.find((b) => b.test.test(d))?.spec ?? UNKNOWN;
}

/** The spec for a brand id ("visa", "amex"), e.g. for a saved card. Unknown ids keep their own text as the label. */
export function brandSpec(brand: string): CardBrandSpec {
  const hit = BRANDS.find((b) => b.spec.brand === brand.toLowerCase());
  return hit ? hit.spec : { ...UNKNOWN, label: brand || UNKNOWN.label, short: brand.slice(0, 4).toUpperCase() };
}

/** The longest number a brand takes. */
export const maxDigits = (spec: CardBrandSpec) => Math.max(...spec.lengths);

/** A card number with spaces where the brand puts them, cut at the brand's longest length: "4242 4242 4242 4242". */
export function formatCardNumber(input: string): string {
  const spec = detectBrand(input);
  const d = digitsOnly(input).slice(0, maxDigits(spec));
  const out: string[] = [];
  let i = 0;
  for (const g of spec.groups) {
    if (i >= d.length) break;
    out.push(d.slice(i, i + g));
    i += g;
  }
  if (i < d.length) out.push(d.slice(i));
  return out.join(" ");
}

/** The Luhn check digit test every card number passes. */
export function luhn(number: string): boolean {
  const d = digitsOnly(number);
  if (d.length < 12) return false;
  let sum = 0;
  for (let i = 0; i < d.length; i++) {
    let n = Number(d[d.length - 1 - i]);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  return sum % 10 === 0;
}

/** "MM / YY" from up to four digits. A lone 2 to 9 is a month ("04"); "13" reads as "01 / 3". */
function expiryText(digits: string, deleting: boolean): string {
  let d = digits.slice(0, 4);
  if (d.length === 1 && Number(d) > 1) d = `0${d}`;
  else if (!deleting && d.length >= 2 && d[0] === "1" && Number(d[1]) > 2) d = `01${d.slice(1)}`.slice(0, 4);
  if (d.length === 2 && !deleting) return `${d} / `;
  if (d.length <= 2) return d;
  return `${d.slice(0, 2)} / ${d.slice(2)}`;
}

/** An autofilled or pasted expiry with a four digit year ("12/2027", "12 / 2027", "122027") as its four digits. */
function expiryDigits(input: string): string {
  const m = /^\s*(\d{1,2})\s*[/.\-\s]\s*(\d{4})\s*$/.exec(input);
  if (m) return `${m[1]!.padStart(2, "0")}${m[2]!.slice(2)}`;
  const d = digitsOnly(input);
  if (d.length === 6 && d.slice(2, 4) === "20") return `${d.slice(0, 2)}${d.slice(4)}`;
  return d.slice(0, 4);
}

/** Expiry as it is typed: "4" becomes "04 / ", "1225" becomes "12 / 25". Deleting past the slash works. */
export function formatExpiry(input: string, previous = ""): string {
  const deleting = input.length < previous.length;
  let d = expiryDigits(input);
  // A backspace that only took a separator character takes the digit before it too.
  if (deleting && previous.endsWith(" / ") && digitsOnly(previous).length === d.length) d = d.slice(0, -1);
  return expiryText(d, deleting);
}

/** Month and full year from "MM / YY", or null. */
export function parseExpiry(s: string): { month: number; year: number } | null {
  const d = digitsOnly(s);
  if (d.length !== 4) return null;
  const month = Number(d.slice(0, 2));
  const year = 2000 + Number(d.slice(2));
  if (month < 1 || month > 12) return null;
  return { month, year };
}

/** Whether a card is still good in the month of `now`. */
export function expiryOk(month: number, year: number, now: number): boolean {
  const d = new Date(now);
  return year > d.getFullYear() || (year === d.getFullYear() && month >= d.getMonth() + 1);
}

/** The last four digits of a number. */
export const lastFour = (number: string) => digitsOnly(number).slice(-4);

/* ── Editing with the caret kept ── */

/** A field's next text and where the caret goes in it. */
export interface CardEdit {
  value: string;
  caret: number;
}

/** Digits in `s` before index `at`. */
const digitsBefore = (s: string, at: number) => digitsOnly(s.slice(0, at)).length;

/** The index in `s` just after its `n`th digit (0 for none). */
export function caretAfterDigits(s: string, n: number): number {
  if (n <= 0) return 0;
  let seen = 0;
  for (let i = 0; i < s.length; i++) {
    if (/\d/.test(s[i]!)) seen++;
    if (seen === n) return i + 1;
  }
  return s.length;
}

/**
 * The digits after an edit, and how many sit before the caret. A delete that only took a space or a slash takes the
 * digit next to it too (the one before for Backspace, the one after for Delete), so the caret never sticks on a
 * separator.
 */
function editDigits(previous: string, input: string, caret: number, forward: boolean): { digits: string; before: number } {
  let digits = digitsOnly(input);
  let before = digitsBefore(input, caret);
  if (input.length < previous.length && digits === digitsOnly(previous)) {
    if (forward) digits = digits.slice(0, before) + digits.slice(before + 1);
    else if (before > 0) {
      digits = digits.slice(0, before - 1) + digits.slice(before);
      before -= 1;
    }
  }
  return { digits, before };
}

export interface EditOptions {
  /** Where the caret was after the browser applied the edit (`selectionStart`). Null means the end. */
  caret?: number | null;
  /** The input event's `inputType`, to tell Delete ("deleteContentForward") from Backspace. */
  inputType?: string;
}

/** A card number after a keystroke, paste or cut: regrouped for its brand, with the caret after the same digit. */
export function editCardNumber(previous: string, input: string, opts: EditOptions = {}): CardEdit {
  const caret = opts.caret ?? input.length;
  const { digits, before } = editDigits(previous, input, caret, opts.inputType === "deleteContentForward");
  const value = formatCardNumber(digits);
  const kept = digitsOnly(value).length;
  return { value, caret: caretAfterDigits(value, Math.min(before, kept)) };
}

/** An expiry after a keystroke, paste or autofill: "MM / YY", with the caret after the same digit (or at the end). */
export function editExpiry(previous: string, input: string, opts: EditOptions = {}): CardEdit {
  const caret = opts.caret ?? input.length;
  if (caret >= input.length) {
    // Typing, pasting or autofill at the end keeps formatExpiry's own rules, including the slash backspace.
    const value = formatExpiry(input, previous);
    return { value, caret: value.length };
  }
  const { digits, before } = editDigits(previous, input, caret, opts.inputType === "deleteContentForward");
  const value = expiryText(digits, true);
  // A month padded with a 0 moved every digit: the caret goes to the end.
  const padded = digitsOnly(value).length !== Math.min(4, digits.length);
  return { value, caret: padded ? value.length : caretAfterDigits(value, before) };
}

/** A security code after an edit: digits only, cut at the brand's length, the caret after the same digit. */
export function editCvc(input: string, length: number, opts: EditOptions = {}): CardEdit {
  const caret = opts.caret ?? input.length;
  const value = digitsOnly(input).slice(0, length);
  return { value, caret: Math.min(digitsBefore(input, caret), value.length) };
}

/* ── Checks ── */

/** What a card field holds. `number` and `expiry` are the formatted text ("4242 4242 4242 4242", "12 / 28"). */
export interface CardInputValue {
  number: string;
  expiry: string;
  cvc: string;
  /** Only when the field asks for the name on the card. */
  name?: string;
}

export const EMPTY_CARD_INPUT: CardInputValue = { number: "", expiry: "", cvc: "" };

export type CardInputField = "number" | "expiry" | "cvc" | "name";

export type CardInputErrors = Partial<Record<CardInputField, string>>;

/** The order the fields are filled in, and checked in. */
export const CARD_FIELDS: readonly CardInputField[] = ["number", "expiry", "cvc", "name"];

/** The words for what is wrong with each card field, for the person. Empty when the card can be sent. */
export function cardFieldErrors(value: CardInputValue, opts: { now: number; askName?: boolean }): CardInputErrors {
  const e: CardInputErrors = {};
  const spec = detectBrand(value.number);
  const d = digitsOnly(value.number);
  if (!d) e.number = "Enter the card number.";
  else if (!spec.lengths.includes(d.length)) e.number = "The card number is incomplete.";
  else if (!luhn(d)) e.number = "Check the card number, a digit is off.";
  const exp = parseExpiry(value.expiry);
  if (!value.expiry.trim()) e.expiry = "Enter the expiry date.";
  else if (!exp) e.expiry = "Use MM / YY.";
  else if (!expiryOk(exp.month, exp.year, opts.now)) e.expiry = "This card has expired.";
  const cvc = digitsOnly(value.cvc);
  if (!cvc) e.cvc = "Enter the security code.";
  else if (cvc.length !== spec.cvc) e.cvc = `The code is ${spec.cvc} digits${spec.brand === "amex" ? ", on the front" : ", on the back"}.`;
  if (opts.askName && !(value.name ?? "").trim()) e.name = "Enter the name on the card.";
  return e;
}

/** What the card field tells its owner on each change. */
export interface CardInputDetails {
  brand: CardBrandSpec;
  /** The number as digits only. */
  digits: string;
  last4: string;
  expiry: { month: number; year: number } | null;
  /** Every field checks out. */
  complete: boolean;
  /** What is wrong right now, field by field, whether or not it is shown yet. */
  errors: CardInputErrors;
}

export function cardInputDetails(value: CardInputValue, opts: { now: number; askName?: boolean }): CardInputDetails {
  const errors = cardFieldErrors(value, opts);
  return {
    brand: detectBrand(value.number),
    digits: digitsOnly(value.number),
    last4: lastFour(value.number),
    expiry: parseExpiry(value.expiry),
    complete: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Whether a finished number should move focus on to the expiry: it checks out and is as long as the brand goes, or
 * 16 digits (a 13 digit Visa that passes Luhn is more often the start of a 16 digit one).
 */
export function numberDone(number: string): boolean {
  const spec = detectBrand(number);
  const d = digitsOnly(number);
  if (!spec.lengths.includes(d.length) || !luhn(d)) return false;
  return d.length === maxDigits(spec) || d.length === 16 || spec.lengths.length === 1;
}
