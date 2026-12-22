/**
 * Pure helpers for the transfer modal: the transfer shape, money formatting and the three-step state machine.
 * No React, so tests and a server can read the same rules.
 *
 * A transfer is one payment out: the amount in cents, the source and destination parties, the rate shown to the
 * person and what the recipient receives. The modal only shows and sends it; your `onConfirm` moves the money.
 */

export interface TransferParty {
  /** "Ops USD account", "Northwind Studio GmbH". */
  name: string;
  /** A masked account or bank line under the name. */
  detail?: string;
}

export interface Transfer {
  /** In cents, in `currency`. */
  amount: number;
  /** ISO code of the amount sent, e.g. "USD". */
  currency: string;
  from: TransferParty;
  to: TransferParty;
  /** The rate as a person reads it: "1 USD = 0.9190 EUR". */
  rate?: string;
  /** What lands on the other side, in its own currency. */
  recipientReceives?: { amount: number; currency: string };
}

/** The words under the spinner, in order. `sending` and `verifying` in the labels map onto these. */
export const TRANSFER_STAGES = ["sending", "verifying"] as const;
export type TransferStage = (typeof TRANSFER_STAGES)[number];

export type TransferPhase = "review" | "sending" | "sent";

export interface TransferState {
  phase: TransferPhase;
  /** Which status line shows while sending. Index into TRANSFER_STAGES. */
  stage: number;
  /** Why the last attempt did not go through. It replaces the subtitle until the next try. */
  error: string | null;
  /** Bumped when the modal closes. A late answer from a closed run carries an older epoch and is dropped. */
  epoch: number;
}

export const INITIAL_TRANSFER_STATE: TransferState = { phase: "review", stage: 0, error: null, epoch: 0 };

export type TransferAction =
  | { type: "confirm" }
  | { type: "stage"; stage: number }
  | { type: "sent"; epoch: number }
  | { type: "failed"; epoch: number; message: string }
  /** The modal closed: keep the last content for its exit, but stop accepting the answer to this run. */
  | { type: "close" }
  /** A new open starts clean. */
  | { type: "reset" };

/** One step of the machine. Everything not listed as a transition is a no-op, so a double press cannot skip a step. */
export function nextTransfer(state: TransferState, action: TransferAction): TransferState {
  switch (action.type) {
    case "confirm":
      return state.phase === "review" ? { phase: "sending", stage: 0, error: null, epoch: state.epoch } : state;
    case "stage":
      if (state.phase !== "sending") return state;
      return { ...state, stage: Math.max(0, Math.min(TRANSFER_STAGES.length - 1, action.stage)) };
    case "sent":
      if (state.phase !== "sending" || action.epoch !== state.epoch) return state;
      return { phase: "sent", stage: 0, error: null, epoch: state.epoch };
    case "failed":
      if (state.phase !== "sending" || action.epoch !== state.epoch) return state;
      return { phase: "review", stage: 0, error: action.message, epoch: state.epoch };
    case "close":
      return { ...state, epoch: state.epoch + 1 };
    case "reset":
      return { phase: "review", stage: 0, error: null, epoch: state.epoch + 1 };
  }
}

/** "100,000.00" for the big amount, without the code. Two decimals always, so the column never jumps. */
export function formatAmountValue(cents: number, locale = "en-US"): string {
  return new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Math.round(cents) / 100);
}

/** "100,000.00 USD". Two decimals always, the code after the number. */
export function formatAmount(cents: number, currency = "USD", locale = "en-US"): string {
  return `${formatAmountValue(cents, locale)} ${currency.toUpperCase()}`;
}

/** Deterministic tabular receipt reference derived from transfer fields (SSR-safe, never flickers). */
export function transferReference(transfer: Transfer): string {
  const raw = `${transfer.amount}|${transfer.currency}|${transfer.from.name}|${transfer.to.name}`;
  let h = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const code = ((h >>> 0) % 9000) + 1000;
  return `KN-${code}`;
}
