"use client";
/** @registry name="transfer-modal" type="block" title="Transfer modal" description="Review one outbound payment, send it, and land on a success state: Confirm glides to full width with cross-blurred status swaps while the card softens into a soft single-accent wash, then an upward luminous wave unveils the green success view and draws the Done check." */
/**
 * TransferModal: a 380px card over your own screen. Review the amount, from, to, rate and what the recipient
 * receives; Confirm sends it through `onConfirm`. Pressing Confirm gives immediate anticipation (the card pulls
 * gently inward, details soften by 2px, a single-accent wash rises from behind the button, Cancel leaves its slot,
 * and Confirm glides smoothly to full width as the status line cross-blurs through TRANSFER_STAGES). When the
 * promise resolves, a continuous luminous wave sweeps upward from the button to unveil the emerald success view
 * behind a feathered mask while the card swells and settles, and the full-width button cross-blurs into Done with
 * a drawn checkmark. A rejection returns smoothly to review with the error in place of the subtitle.
 *
 * Every press goes through one state machine: a second Confirm while sending does nothing, closing mid-flight
 * bumps the run's epoch so a late answer is dropped, and reopening starts clean. Escape closes before the money
 * is sent (not after), the close button always does, Enter submits, focus stays inside the card and returns to
 * where it was. Under reduced motion the wash appears at rest and never drifts, and every state changes at once.
 *
 * `fixed` (default) covers the viewport: use it at the app root. `fixed={false}` fills a positioned parent, as a
 * demo frame does.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { EASE, MOTION, MotionStyle, prefersReducedMotion, usePlay } from "@/registry/knowns/lib/knowns/motion";
import { Button } from "../../button";
import { Spinner } from "../../spinner";
import {
  INITIAL_TRANSFER_STATE,
  TRANSFER_STAGES,
  formatAmount,
  formatAmountValue,
  nextTransfer,
  type Transfer,
  type TransferState,
} from "./transfer-modal-utils";

export interface TransferModalLabels {
  title: string;
  subtitle: string;
  amountLabel: string;
  from: string;
  to: string;
  rate: string;
  receives: string;
  cancel: string;
  confirm: string;
  sentTitle: string;
  /** The success line; `to` is the recipient's name. */
  sentSubtitle: (to: string) => string;
  done: string;
  close: string;
  sending: string;
  verifying: string;
  /** Shown when `onConfirm` rejects with something that is not an Error. */
  error: string;
}

export const TRANSFER_MODAL_LABELS: TransferModalLabels = {
  title: "Confirm transfer",
  subtitle: "Review the payment details before sending.",
  amountLabel: "Transfer amount",
  from: "From",
  to: "To",
  rate: "Exchange rate",
  receives: "Recipient receives",
  cancel: "Cancel",
  confirm: "Confirm & Send",
  sentTitle: "Money sent",
  sentSubtitle: (to) => `Payment to ${to} is complete.`,
  done: "Done",
  close: "Close",
  sending: "Transferring money...",
  verifying: "Verifying recipient...",
  error: "The transfer did not go through. Try again.",
};

export interface TransferModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transfer: Transfer;
  /** Starts the transfer. Resolve when the money has left; reject with an Error whose message the person sees. */
  onConfirm: (transfer: Transfer) => Promise<void>;
  /** How long each status line shows while sending, in ms. Default 1500. */
  stageMs?: number;
  labels?: Partial<TransferModalLabels>;
  /** Cover the viewport (an app) or fill a positioned parent (a demo frame). Default true. */
  fixed?: boolean;
  className?: string;
}

/**
 * Motion choreography:
 * - Anticipation & wash: the card pulls subtly inward while a single-accent wash rises from behind the button and drifts.
 * - Upward luminous wave on sent: a feathered mask wipes the review layer from bottom to top in lockstep with a glowing
 *   arch crest and a soft edge rim that fades out; the card swells gently and settles.
 * - Cross-blur text swaps: outgoing lines exit -4px with 2px blur while incoming lines rise +4px -> 0 with 2px -> 0 blur,
 *   so no label ever hard-cuts or jolts.
 */
const MODAL_CSS = `
@keyframes kn-tm-drift{from{translate:0 0;scale:1}to{translate:2.5% -6%;scale:1.06}}
@keyframes kn-tm-swell{0%{scale:.988}45%{scale:1.012}100%{scale:1}}
@keyframes kn-tm-wipe{from{-webkit-mask-position:0% 0%;mask-position:0% 0%}to{-webkit-mask-position:0% 100%;mask-position:0% 100%}}
@keyframes kn-tm-reveal{from{opacity:.4;filter:blur(2px);translate:0 4px}to{opacity:1;filter:blur(0px);translate:0 0}}
@keyframes kn-tm-crest{0%{opacity:0;translate:0 72%;scale:.94}26%{opacity:.95}68%{opacity:.55}100%{opacity:0;translate:0 -96%;scale:1.12}}
@keyframes kn-tm-rim{0%{opacity:0}32%{opacity:1}100%{opacity:0}}
@keyframes kn-tm-txt-out{from{opacity:1;translate:0 0;filter:blur(0px)}to{opacity:0;translate:0 -4px;filter:blur(2px)}}
@keyframes kn-tm-txt-in{from{opacity:0;translate:0 4px;filter:blur(2px)}to{opacity:1;translate:0 0;filter:blur(0px)}}
.kn-tm-glow{opacity:0;translate:0 64%;transition:opacity var(--kn-dur-travel,420ms) var(--kn-ease-out,cubic-bezier(.22,1,.36,1)),translate var(--kn-dur-travel,420ms) var(--kn-ease-out,cubic-bezier(.22,1,.36,1))}
.kn-tm-glow[data-state="active"]{opacity:1;translate:0 0}
.kn-tm-glow[data-state="leaving"]{opacity:0;translate:0 -42%;transition-duration:var(--kn-dur-travel,420ms)}
.kn-tm-glow[data-state="active"] .kn-tm-drift{animation:kn-tm-drift 7s var(--kn-ease-inout,cubic-bezier(.65,0,.35,1)) infinite alternate}
.kn-tm-wash{background:radial-gradient(72% 64% at 50% 88%,color-mix(in oklab,var(--primary) 34%,transparent) 0%,color-mix(in oklab,var(--primary) 14%,transparent) 44%,transparent 76%)}
.kn-tm-crest{background:radial-gradient(110% 48% at 50% 54%,color-mix(in oklab,#10b981 28%,transparent) 0%,color-mix(in oklab,var(--primary) 24%,transparent) 34%,color-mix(in oklab,#10b981 10%,transparent) 54%,transparent 76%);animation:kn-tm-crest var(--kn-dur-celebrate,760ms) var(--kn-ease-out,cubic-bezier(.22,1,.36,1)) forwards}
.kn-tm-rim{box-shadow:inset 0 0 0 1px color-mix(in oklab,#10b981 30%,transparent),inset 0 0 24px -10px color-mix(in oklab,#10b981 26%,transparent);animation:kn-tm-rim var(--kn-dur-celebrate,760ms) var(--kn-ease-out,cubic-bezier(.22,1,.36,1)) forwards}
.kn-tm-swell{animation:kn-tm-swell var(--kn-dur-travel,420ms) var(--kn-ease-out,cubic-bezier(.22,1,.36,1)) both}
.kn-tm-wipe-out{-webkit-mask-image:linear-gradient(to top,transparent 0%,transparent 33%,#000 56%,#000 100%);mask-image:linear-gradient(to top,transparent 0%,transparent 33%,#000 56%,#000 100%);-webkit-mask-size:100% 300%;mask-size:100% 300%;-webkit-mask-position:0% 0%;mask-position:0% 0%;animation:kn-tm-wipe var(--kn-dur-travel,420ms) var(--kn-ease-out,cubic-bezier(.22,1,.36,1)) forwards}
.kn-tm-reveal{animation:kn-tm-reveal var(--kn-dur-travel,420ms) var(--kn-ease-out,cubic-bezier(.22,1,.36,1)) both}
.kn-tm-txt-out{animation:kn-tm-txt-out var(--kn-dur-fast,120ms) var(--kn-ease-inout,cubic-bezier(.65,0,.35,1)) forwards}
.kn-tm-txt-in{animation:kn-tm-txt-in var(--kn-dur,180ms) var(--kn-ease-out,cubic-bezier(.22,1,.36,1)) both}
.kn-tm-txt-in-gap{animation:kn-tm-txt-in var(--kn-dur,180ms) var(--kn-ease-out,cubic-bezier(.22,1,.36,1)) 50ms both}
.kn-tm-sizer::after{content:attr(data-sizer);display:block;height:0;overflow:hidden;visibility:hidden;pointer-events:none}
.kn-tm-ghost::before{content:attr(data-out);grid-area:1/1;pointer-events:none;white-space:nowrap;animation:kn-tm-txt-out var(--kn-dur-fast,120ms) var(--kn-ease-inout,cubic-bezier(.65,0,.35,1)) forwards}
@media (prefers-reduced-motion:reduce){.kn-tm-glow,.kn-tm-glow[data-state="leaving"]{transition-duration:0s!important}.kn-tm-glow .kn-tm-drift,.kn-tm-crest,.kn-tm-rim,.kn-tm-swell,.kn-tm-wipe-out,.kn-tm-reveal,.kn-tm-txt-out,.kn-tm-txt-in,.kn-tm-txt-in-gap,.kn-tm-ghost::before{animation:none!important}.kn-tm-wipe-out,.kn-tm-crest,.kn-tm-rim,.kn-tm-ghost::before{display:none!important}}
`;

/** Softens the review details smoothly while money is in flight (2px blur, within the motion budget). */
const BODY_MOTION =
  "transition-[opacity,filter,transform] duration-(--kn-dur-slow) ease-(--kn-ease-out) motion-reduce:transition-none";
/** Cancel leaves its slot as Confirm glides into the full rail. */
const CANCEL_MORPH = "transition-[opacity,translate] duration-(--kn-dur-fast) ease-(--kn-ease-out) motion-reduce:transition-none";

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Cross-blur stage text inside a CSS pseudo-element sizer so the spinner beside it never shifts and textContent stays clean. */
function StageLine({ stage, sendingLabel, verifyingLabel }: { stage: number; sendingLabel: string; verifyingLabel: string }) {
  const text = stage === 0 ? sendingLabel : verifyingLabel;
  const sizer = sendingLabel.length >= verifyingLabel.length ? sendingLabel : verifyingLabel;
  const [shown, setShown] = useState<{ text: string; out: string | null; key: number }>({ text, out: null, key: 0 });

  if (text !== shown.text) {
    setShown({ text, out: shown.text, key: shown.key + 1 });
  }

  return (
    <span data-sizer={sizer} className="kn-tm-sizer relative inline-grid place-items-center whitespace-nowrap">
      {shown.out ? (
        <span key={`out-${shown.key}`} data-out={shown.out} aria-hidden="true" className="kn-tm-ghost col-start-1 row-start-1 inline-grid place-items-center" />
      ) : null}
      <span key={`in-${shown.key}`} className={cn("col-start-1 row-start-1", shown.key > 0 && "kn-tm-txt-in")}>
        {shown.text}
      </span>
    </span>
  );
}

/**
 * One outbound payment, from review to sent. Controlled by `open`; the run inside starts fresh every time it opens.
 * The parent owns the data and the money: `onConfirm` is the only thing that makes the transfer happen.
 */
export function TransferModal({ open, onOpenChange, transfer, onConfirm, stageMs = 1500, labels: labelsProp, fixed = true, className }: TransferModalProps) {
  const labels = { ...TRANSFER_MODAL_LABELS, ...labelsProp };
  const [state, setState] = useState<TransferState>(INITIAL_TRANSFER_STATE);
  const [seenOpen, setSeenOpen] = useState(open);
  const [collapsing, setCollapsing] = useState(false);
  const [wiping, setWiping] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const innerRef = useRef<HTMLSpanElement>(null);
  const reviewWidthRef = useRef(0);
  const wasExpandedRef = useRef(false);
  const collapseAnimsRef = useRef<Animation[]>([]);
  // A synchronous latch, so two presses in one tick cannot start the transfer twice before the phase commits.
  // The run number lets an old answer clear the latch only if it is still the current run.
  const pendingRef = useRef(false);
  const runRef = useRef(0);
  const titleId = useId();
  const subtitleId = useId();

  // A new open starts clean. Adjusted during render, before the first paint of the reopened card, so no reset
  // flashes while the old one is still fading out. The previous run's promise is dropped by its old epoch.
  if (open !== seenOpen) {
    setSeenOpen(open);
    if (open) {
      setState(INITIAL_TRANSFER_STATE);
      setCollapsing(false);
      setWiping(false);
    } else {
      if (collapsing) setCollapsing(false);
      if (wiping) setWiping(false);
    }
  }

  const sending = state.phase === "sending";
  const sent = state.phase === "sent";
  const expanded = sending || sent;
  const [seenExpanded, setSeenExpanded] = useState(expanded);
  if (expanded !== seenExpanded) {
    setSeenExpanded(expanded);
    if (expanded) {
      if (collapsing) setCollapsing(false);
    } else if (open && !prefersReducedMotion() && typeof Element !== "undefined" && typeof Element.prototype.animate === "function") {
      setCollapsing(true);
    }
  }
  const [seenSent, setSeenSent] = useState(sent);
  if (sent !== seenSent) {
    setSeenSent(sent);
    if (sent && open && !prefersReducedMotion()) setWiping(true);
    else if (!sent && wiping) setWiping(false);
  }
  const donePlay = usePlay(sent, (_, next) => (next ? "draw" : undefined));
  const stageText = state.stage === 0 ? labels.sending : labels.verifying;
  const currentCtaLabel = sent ? labels.done : sending ? stageText : labels.confirm;
  const amountValue = formatAmountValue(transfer.amount);
  const announcement = sending ? stageText : sent ? `${labels.sentTitle}. ${labels.sentSubtitle(transfer.to.name)}` : (state.error ?? "");

  const [ctaTransition, setCtaTransition] = useState<{ phase: TransferState["phase"]; label: string; out: string | null; key: number }>({
    phase: state.phase,
    label: currentCtaLabel,
    out: null,
    key: 0,
  });
  if (open && state.phase !== ctaTransition.phase) {
    setCtaTransition({ phase: state.phase, label: currentCtaLabel, out: ctaTransition.label, key: ctaTransition.key + 1 });
  } else if (open && currentCtaLabel !== ctaTransition.label) {
    setCtaTransition({ ...ctaTransition, label: currentCtaLabel });
  } else if (!open && ctaTransition.out !== null) {
    setCtaTransition({ phase: "review", label: labels.confirm, out: null, key: 0 });
  }

  // Drop the temporary review wipe overlay once the luminous wave finishes crossing the card.
  useEffect(() => {
    if (!wiping) return;
    const t = setTimeout(() => setWiping(false), MOTION.celebrate + 20);
    return () => clearTimeout(t);
  }, [wiping]);

  const close = () => {
    if (!open) return;
    pendingRef.current = false;
    runRef.current += 1;
    setState((s) => nextTransfer(s, { type: "close" }));
    onOpenChange(false);
  };

  const confirm = () => {
    if (state.phase !== "review" || pendingRef.current) return;
    pendingRef.current = true;
    const run = ++runRef.current;
    const epoch = state.epoch;
    setState((s) => nextTransfer(s, { type: "confirm" }));
    Promise.resolve()
      .then(() => onConfirm(transfer))
      .then(
        () => {
          if (run === runRef.current) pendingRef.current = false;
          setState((s) => nextTransfer(s, { type: "sent", epoch }));
        },
        (e: unknown) => {
          if (run === runRef.current) pendingRef.current = false;
          setState((s) =>
            nextTransfer(s, { type: "failed", epoch, message: e instanceof Error && e.message ? e.message : labels.error }),
          );
        },
      );
  };

  // The status line changes while the money is in flight. A timer that only advances the label; the promise decides
  // the outcome, so a slow network never leaves the words behind.
  useEffect(() => {
    if (!sending) return;
    const t = setInterval(() => {
      setState((s) => (s.phase === "sending" ? nextTransfer(s, { type: "stage", stage: (s.stage + 1) % TRANSFER_STAGES.length }) : s));
    }, Math.max(600, stageMs));
    return () => clearInterval(t);
  }, [sending, stageMs]);

  // Focus enters on the safe action and goes back where it came from. DOM only, no state.
  useEffect(() => {
    if (!open) return;
    // A fresh open is a fresh run: an answer still arriving from the closed one can no longer touch anything.
    pendingRef.current = false;
    runRef.current += 1;
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const t = setTimeout(() => cardRef.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus(), 0);
    return () => {
      clearTimeout(t);
      before?.focus();
    };
  }, [open]);

  // The success state moves focus to the way out, so Enter finishes the moment the money lands. While sending,
  // focus stays on the card, so the keyboard never falls back to the page behind.
  useEffect(() => {
    if (sent) primaryRef.current?.focus();
    else if (sending) cardRef.current?.focus();
  }, [sent, sending]);

  // Measure the resting Confirm width so the pill glides from its exact right-aligned edge to full width (and back
  // on error) with compositor-only clip-path + translateX: zero layout reflow and zero flash on collapse.
  useLayoutEffect(() => {
    if (!collapsing && collapseAnimsRef.current.length) {
      for (const a of collapseAnimsRef.current) a.cancel();
      collapseAnimsRef.current = [];
    }
    const btn = primaryRef.current;
    if (!open || expanded || collapsing || !btn) return;
    if (btn.offsetWidth > 0) reviewWidthRef.current = btn.offsetWidth;
  }, [open, expanded, collapsing, labels.confirm]);

  useLayoutEffect(() => {
    const was = wasExpandedRef.current;
    wasExpandedRef.current = expanded;
    if (!open || was === expanded || prefersReducedMotion()) return;
    const btn = primaryRef.current;
    const inner = innerRef.current;
    if (!btn || !inner || typeof btn.animate !== "function") return;
    const fullW = btn.offsetWidth;
    const insetLeft = Math.max(0, fullW - reviewWidthRef.current);
    if (insetLeft < 2) return;
    const r = getComputedStyle(btn).borderRadius || "10px";
    const fromClip = `inset(0 0 0 ${insetLeft}px round ${r})`;
    const toClip = `inset(0 0 0 0px round ${r})`;
    const fromX = `translateX(${insetLeft / 2}px)`;
    if (expanded) {
      const a1 = btn.animate([{ clipPath: fromClip }, { clipPath: toClip }], { duration: MOTION.glide, easing: EASE.glide });
      const a2 = inner.animate([{ transform: fromX }, { transform: "translateX(0px)" }], { duration: MOTION.glide, easing: EASE.glide });
      a1.finished?.catch(() => {});
      a2.finished?.catch(() => {});
      return () => {
        a1.cancel();
        a2.cancel();
      };
    }
    const a1 = btn.animate([{ clipPath: toClip }, { clipPath: fromClip }], { duration: MOTION.base, easing: EASE.out, fill: "forwards" });
    const a2 = inner.animate([{ transform: "translateX(0px)" }, { transform: fromX }], { duration: MOTION.base, easing: EASE.out, fill: "forwards" });
    a1.finished?.catch(() => {});
    a2.finished?.catch(() => {});
    collapseAnimsRef.current = [a1, a2];
    a1.onfinish = () => setCollapsing(false);
    return () => {
      a1.onfinish = null;
      a1.cancel();
      a2.cancel();
      if (collapseAnimsRef.current[0] === a1) collapseAnimsRef.current = [];
    };
  }, [expanded, open]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      if (state.phase === "sent") return;
      e.preventDefault();
      close();
      return;
    }
    if (e.key !== "Tab") return;
    const root = cardRef.current;
    if (!root) return;
    const items = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => !el.closest("[inert]") && el.getClientRects().length > 0);
    if (!items.length) return;
    const first = items[0]!;
    const last = items[items.length - 1]!;
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === root)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const glowState = sending ? "active" : sent ? "leaving" : "idle";
  const row = (label: string, value: ReactNode, strong = false) => (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="flex-none text-muted-foreground">{label}</dt>
      <dd className={cn("min-w-0 text-right", strong ? "font-medium tabular-nums" : "text-foreground")}>{value}</dd>
    </div>
  );

  const renderDetails = (isSent: boolean) => (
    <div className="bg-card">
      <div className="pr-8">
        <h2 aria-hidden="true" className="text-[15px] font-semibold tracking-tight">{isSent ? labels.sentTitle : labels.title}</h2>
        <p aria-hidden="true" className={cn("mt-1 text-[12.5px] leading-relaxed", state.error && !isSent ? "text-red-600 dark:text-red-400" : "text-muted-foreground")}>
          {state.error && !isSent ? state.error : isSent ? labels.sentSubtitle(transfer.to.name) : labels.subtitle}
        </p>
      </div>

      <div className="mt-4">
        <p className="text-[12px] text-muted-foreground">{labels.amountLabel}</p>
        <p className="mt-1 flex items-baseline gap-2">
          <span className={cn("text-[26px] font-semibold leading-none tracking-[-0.02em] tabular-nums", isSent ? "text-emerald-600 dark:text-emerald-400" : "text-foreground")}>{amountValue}</span>
          <span className="text-[13px] font-medium text-muted-foreground">{transfer.currency.toUpperCase()}</span>
        </p>
      </div>

      <dl className="mt-4 grid gap-2 border-t border-border pt-4 text-[12.5px]">
        {row(labels.from, <span>{transfer.from.name}</span>)}
        {row(labels.to, <span>{transfer.to.name}</span>)}
        {transfer.rate ? row(labels.rate, <span className="tabular-nums">{transfer.rate}</span>) : null}
        {transfer.recipientReceives
          ? row(labels.receives, <span>{formatAmount(transfer.recipientReceives.amount, transfer.recipientReceives.currency)}</span>, true)
          : null}
      </dl>
    </div>
  );

  return (
    <>
      <MotionStyle />
      <style href="kn-transfer-modal" precedence="default">
        {MODAL_CSS}
      </style>
      <div
        data-kn-tm=""
        inert={!open}
        aria-hidden={!open || undefined}
        className={cn("isolate z-50 text-[13.5px]", fixed ? "fixed inset-0" : "absolute inset-0", !open && "pointer-events-none", className)}
      >
        <div
          aria-hidden="true"
          onClick={() => state.phase === "review" && close()}
          className={cn(
            "absolute inset-0 bg-black/45 transition-opacity ease-(--kn-ease-out) motion-reduce:transition-none",
            open ? "opacity-100 duration-(--kn-dur)" : "opacity-0 duration-(--kn-dur-fast)",
          )}
        />
        <div className="absolute inset-0 grid place-items-center p-4">
          <div
            ref={cardRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={subtitleId}
            aria-busy={sending || undefined}
            data-kn-tm-phase={state.phase}
            tabIndex={-1}
            onKeyDown={onKeyDown}
            className={cn(
              "relative w-full max-w-[380px] overflow-hidden rounded-2xl bg-card text-card-foreground outline-none will-change-[transform,opacity]",
              "shadow-[0_0_0_1px_var(--border),0_28px_70px_-26px_rgb(0_0_0/0.45)]",
              "transition-[opacity,scale] ease-(--kn-ease-out) motion-reduce:transition-none",
              open ? "scale-100 opacity-100 duration-(--kn-dur)" : "scale-[0.96] opacity-0 duration-(--kn-dur-fast)",
              open && sending && "scale-[0.988] duration-(--kn-dur-slow)",
              open && wiping && "kn-tm-swell",
            )}
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                confirm();
              }}
            >
              <div className="relative p-5">
                <h2 id={titleId} className="sr-only">
                  {sent ? labels.sentTitle : labels.title}
                </h2>
                <p id={subtitleId} className="sr-only">
                  {state.error ?? (sent ? labels.sentSubtitle(transfer.to.name) : labels.subtitle)}
                </p>

                <div className="relative z-0 grid">
                  {/* Live layer: review while reviewing/sending (softens smoothly by 2px), emerald sent view once resolved. */}
                  <div
                    className={cn(
                      "col-start-1 row-start-1 will-change-[opacity,filter,transform]",
                      BODY_MOTION,
                      sending ? "scale-[0.992] opacity-45 blur-[2px]" : "scale-100 opacity-100 blur-0",
                      sent && wiping && "kn-tm-reveal",
                    )}
                  >
                    {renderDetails(sent)}
                  </div>

                  {/* Outgoing review snapshot wiped smoothly bottom-to-top behind the luminous wave crest on sent. */}
                  {sent && wiping ? (
                    <div
                      key={`wipe-${state.epoch}`}
                      aria-hidden="true"
                      data-kn-tm-wipe=""
                      className="kn-tm-wipe-out pointer-events-none col-start-1 row-start-1 z-10 opacity-45 blur-[2px]"
                    >
                      {renderDetails(false)}
                    </div>
                  ) : null}
                </div>

                <div className="relative z-20 mt-4 flex h-9 items-center justify-end pointer-coarse:h-11">
                  <div
                    aria-hidden={expanded || undefined}
                    inert={expanded || undefined}
                    className={cn(
                      "absolute inset-y-0 left-0 z-10 h-full",
                      CANCEL_MORPH,
                      expanded ? "pointer-events-none -translate-x-1 opacity-0" : "translate-x-0 opacity-100",
                    )}
                  >
                    <Button type="button" variant="secondary" size="lg" data-autofocus onClick={close} className="h-full">
                      {labels.cancel}
                    </Button>
                  </div>
                  <Button
                    ref={primaryRef}
                    type={sent ? "button" : "submit"}
                    variant="primary"
                    size="lg"
                    aria-busy={sending || undefined}
                    onClick={(e) => {
                      if (sending) {
                        e.preventDefault();
                        return;
                      }
                      if (sent) close();
                    }}
                    className={cn("h-full", expanded || collapsing ? "w-full" : "w-auto", sending && "cursor-progress")}
                  >
                    {/* Cross-blurred CTA label: outgoing text exits up via ::before (zero textContent pollution), incoming rises cleanly. */}
                    <span ref={innerRef} className="relative inline-grid place-items-center">
                      {ctaTransition.out ? (
                        <span
                          key={`cta-out-${ctaTransition.key}`}
                          data-out={ctaTransition.out}
                          aria-hidden="true"
                          className="kn-tm-ghost col-start-1 row-start-1 inline-grid place-items-center"
                        />
                      ) : null}

                      {state.phase === "review" ? (
                        <span key={`cta-review-${ctaTransition.key}`} className={cn("col-start-1 row-start-1 inline-flex items-center justify-center", ctaTransition.key > 0 && "kn-tm-txt-in")}>
                          {labels.confirm}
                        </span>
                      ) : sending ? (
                        <span key={`cta-sending-${ctaTransition.key}`} className="kn-tm-txt-in-gap col-start-1 row-start-1 inline-flex items-center justify-center gap-2">
                          <Spinner className="size-[1.05em]" label="" />
                          <StageLine stage={state.stage} sendingLabel={labels.sending} verifyingLabel={labels.verifying} />
                        </span>
                      ) : (
                        <span key={`cta-sent-${ctaTransition.key}`} className="kn-tm-txt-in col-start-1 row-start-1 inline-flex items-center justify-center gap-2">
                          <span key="done" data-kn-m={donePlay} className="inline-flex">
                            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path className="kn-m-stroke" pathLength={1} d="m3.5 8.5 3 3 6-6.5" />
                            </svg>
                          </span>
                          <span>{labels.done}</span>
                        </span>
                      )}
                    </span>
                  </Button>
                </div>

                {/* Single-accent wash rising from behind the button while sending, lifting up and out on sent. */}
                <div aria-hidden="true" data-kn-tm-glow="" data-state={glowState} className="kn-tm-glow pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[66%]">
                  <div className="kn-tm-wash kn-tm-drift absolute inset-x-[-10%] -bottom-12 h-[128%] opacity-85 [mask-image:linear-gradient(to_top,#000_48%,transparent_98%)]" />
                </div>

                {/* Luminous upward wave crest & subtle edge rim on sent. */}
                {sent && wiping ? (
                  <>
                    <div
                      key={`crest-${state.epoch}`}
                      aria-hidden="true"
                      data-kn-tm-wave=""
                      className="kn-tm-crest pointer-events-none absolute inset-x-[-18%] bottom-0 z-10 h-[78%]"
                    />
                    <div
                      key={`rim-${state.epoch}`}
                      aria-hidden="true"
                      className="kn-tm-rim pointer-events-none absolute inset-0 z-30 rounded-[inherit]"
                    />
                  </>
                ) : null}

                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={labels.close}
                  onClick={close}
                  className="absolute right-3 top-3 z-30"
                  icon={
                    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true" className="size-3.5">
                      <path d="M4 4l8 8M12 4l-8 8" />
                    </svg>
                  }
                />
              </div>
            </form>

            <p className="sr-only" aria-live="polite">
              {announcement}
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
