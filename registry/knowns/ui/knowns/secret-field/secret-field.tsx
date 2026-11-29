"use client";
/** @registry name="secret-field" type="ui" title="Secret field" description="A read-only API key or token, masked to its prefix and last 4 characters. Reveal by press and hold or a toggle, copy without revealing, and the mask comes back on its own after a timeout, a copy, a blur or a hidden tab." */

/**
 * SecretField: shows a key the person already has (an API key, a signing secret, a token) without putting it on the
 * screen. Masked, it shows the type prefix and the last 4 characters ("kn_live_••••••••38f2") and the secret is not in
 * the DOM. Reveal is a press and hold (it hides again on release) or a toggle (it hides again after `revealTimeout`,
 * 10 seconds by default, with a hairline that drains with the clock). Copy writes the whole value without showing it.
 * The mask also comes back after a copy, when focus leaves the field, and when the tab is hidden or the window loses
 * focus. `onReveal` is called each time the value is shown, for an audit log. `actions` takes a Rotate button or a menu.
 */
import { useEffect, useId, useRef, useState, type FocusEvent, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { MotionStyle, useChangeCount, usePlay } from "@/registry/knowns/lib/knowns/motion";
import { cn, focusRing, writeClipboard } from "@/registry/knowns/lib/knowns/utils";
import { SURFACE } from "../field-class";
import { MASK_DOTS, isRevealKey, maskedLabel, revealTimeoutFor, splitSecret, type MaskCause, type RevealCause, type RevealMode, type SecretParts } from "./secret-field-utils";

export type { MaskCause, RevealCause, RevealMode, SecretParts } from "./secret-field-utils";

export type SecretFieldSize = "sm" | "md" | "lg";

export interface SecretFieldProps {
  /** The secret. It is only rendered while revealed. Leave it out and pass `parts` and `load` to fetch it on demand. */
  value?: string;
  /**
   * What the mask shows, e.g. { head: "kn_live_", tail: "38f2" } from your stored prefix and last 4. Needed without
   * `value`; with `value` it replaces the parts worked out from the secret.
   */
  parts?: Pick<SecretParts, "head" | "tail">;
  /**
   * Without `value`: fetch the secret when the person reveals or copies it. A hold shows it when it arrives (dropped if
   * they let go first), Copy writes it and keeps nothing, and the mask clears it. Resolve null when the key cannot be
   * shown again. `signal` aborts when the reveal ends first or the field unmounts.
   */
  load?: (signal: AbortSignal) => Promise<string | null>;
  /** Spoken when load resolves null. Default "This key can't be shown again." */
  unavailableLabel?: string;
  /** The field's name for screen readers, e.g. "Production key". Or point `aria-labelledby` at your own label. */
  label?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  /** "hold": shown while the eye is pressed. "toggle": the eye shows and hides it, and it hides again after revealTimeout. */
  revealMode?: RevealMode;
  /** Toggle mode: ms before the mask comes back. 0 or null keeps it shown until hidden by hand. Default 10000. */
  revealTimeout?: number | null;
  /** Whether the value is shown; leave unset to let the field manage it. */
  revealed?: boolean;
  /** Called when the value is shown or hidden, with why. */
  onRevealedChange?: (revealed: boolean, cause: RevealCause | MaskCause) => void;
  /** Called each time the value is shown, e.g. to write an audit entry. */
  onReveal?: (cause: RevealCause) => void;
  /** Called after the value is on the clipboard. */
  onCopy?: () => void;
  /** Kept in view while masked: "auto" (a type prefix like kn_live_), a number of characters, or a literal prefix. */
  prefix?: "auto" | number | string;
  /** Characters kept in view at the end. Default 4. */
  visibleEnd?: number;
  /** Show the Copy button. Default true. */
  copyable?: boolean;
  /** Spoken after a copy. Default "Copied". */
  copiedLabel?: string;
  /** Extra controls at the end of the field, e.g. a Rotate button. */
  actions?: ReactNode;
  size?: SecretFieldSize;
  disabled?: boolean;
  id?: string;
  className?: string;
}

// 28 / 32 / 36px, taller on touch screens; the same as Input so they line up in a form.
const SIZE: Record<SecretFieldSize, { frame: string; btn: string }> = {
  sm: { frame: "h-7 gap-1 rounded-[8px] pl-2.5 pr-1 text-[12px] pointer-coarse:h-9", btn: "size-5 rounded-[5px] [&_svg]:size-3.5 pointer-coarse:size-7" },
  md: { frame: "h-8 gap-1 rounded-[9px] pl-3 pr-1 text-[12.5px] pointer-coarse:h-10", btn: "size-6 rounded-[7px] [&_svg]:size-4 pointer-coarse:size-8" },
  lg: { frame: "h-9 gap-1 rounded-[10px] pl-3.5 pr-1.5 text-[13px] pointer-coarse:h-11", btn: "size-7 rounded-[8px] [&_svg]:size-4 pointer-coarse:size-9" },
};

// The turn of the text when it is shown or hidden (opacity and a 2px blur, gone as it lands) and the drain of the
// timeout hairline (linear, as long as the timeout). Both are catch-all `kn-` names, so reduced motion stops them.
const CSS = `
@keyframes kn-sf-turn { from { opacity: 0.35; filter: blur(2px); } to { opacity: 1; filter: none; } }
.kn-sf-turn { animation: kn-sf-turn var(--kn-dur, 180ms) var(--kn-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) backwards; }
@keyframes kn-sf-drain { from { transform: scaleX(1); } to { transform: scaleX(0); } }
.kn-sf-drain { animation-name: kn-sf-drain; animation-timing-function: linear; animation-fill-mode: both; }
.kn-sf-scroll { mask-image: linear-gradient(to right, transparent, #000 var(--kn-fade-l), #000 calc(100% - var(--kn-fade-r)), transparent); }
@supports (animation-timeline: scroll()) { .kn-sf-scroll { animation: kn-sf-fade linear both; animation-timeline: scroll(self inline); } }
@keyframes kn-sf-fade { 0% { --kn-fade-l: 0px; --kn-fade-r: 16px; } 8%, 92% { --kn-fade-l: 16px; --kn-fade-r: 16px; } 100% { --kn-fade-l: 16px; --kn-fade-r: 0px; } }
@media (prefers-reduced-motion: reduce) { .kn-sf-turn, .kn-sf-drain { animation: none; } .kn-sf-drain { opacity: 0; } }
`;

const svg = { viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
/**
 * The eye shows the action, not the state: open while masked (the action is reveal), slashed while revealed (the action
 * is hide). The slash draws in or out and the pupil shrinks under it. Stroke offset and transform only, --kn-dur ease-out.
 */
const Eye = ({ off }: { off: boolean }) => (
  <svg {...svg}>
    <path d="M1.75 8S4 3.75 8 3.75 14.25 8 14.25 8 12 12.25 8 12.25 1.75 8 1.75 8z" />
    <circle cx="8" cy="8" r="2" style={{ transformOrigin: "8px 8px" }} className={cn("transition-transform duration-(--kn-dur) ease-(--kn-ease-out) motion-reduce:transition-none", off && "scale-[0.6]")} />
    <path d="M2.5 2.5l11 11" pathLength={1} strokeDasharray="1" style={{ strokeDashoffset: off ? 0 : 1 }} className="transition-[stroke-dashoffset] duration-(--kn-dur) ease-(--kn-ease-out) motion-reduce:transition-none" />
  </svg>
);
const CopyIcon = () => (
  <svg {...svg}>
    <rect x="5.25" y="5.25" width="8" height="8" rx="1.75" />
    <path d="M10.75 5.25V4A1.75 1.75 0 0 0 9 2.25H4A1.75 1.75 0 0 0 2.25 4v5A1.75 1.75 0 0 0 4 10.75h1.25" />
  </svg>
);
const CheckIcon = () => (
  <svg {...svg}>
    <path d="m3.5 8.5 3 3 6-7" />
  </svg>
);

const COPIED_MS = 1600;

export interface MaskedSecretProps {
  /** The kept parts: the type prefix and the last characters. Build them with splitSecret, or from a stored prefix and last 4. */
  parts: Pick<SecretParts, "head" | "tail">;
  className?: string;
}

/**
 * The mask on its own, the same glyphs SecretField draws: the prefix, a fixed run of dots and the last characters, in
 * mono at the size of the text around it, and a spoken label that never holds the secret. Use it where a key is listed
 * but never revealed, so the list and the field look like one family. In a narrow box the dots give way first, then the
 * prefix; the last characters always show.
 */
export function MaskedSecret({ parts, className }: MaskedSecretProps) {
  return (
    <span data-slot="masked-secret" className={cn("flex min-w-0 font-mono tabular-nums", className)}>
      <span aria-hidden="true" className="flex min-w-0 whitespace-nowrap select-none">
        {parts.head && <span className="min-w-0 truncate text-muted-foreground">{parts.head}</span>}
        <span className="min-w-[3ch] shrink-[4] overflow-hidden tracking-[0.08em] text-muted-foreground/70">{"•".repeat(MASK_DOTS)}</span>
        {parts.tail && <span className="flex-none text-foreground">{parts.tail}</span>}
      </span>
      <span className="sr-only">{maskedLabel({ head: parts.head, hidden: "", tail: parts.tail })}</span>
    </span>
  );
}

export function SecretField({
  value,
  parts: partsProp,
  load,
  unavailableLabel = "This key can't be shown again.",
  label,
  "aria-labelledby": labelledBy,
  "aria-describedby": describedBy,
  revealMode = "hold",
  revealTimeout,
  revealed,
  onRevealedChange,
  onReveal,
  onCopy,
  prefix = "auto",
  visibleEnd,
  copyable = true,
  copiedLabel = "Copied",
  actions,
  size = "md",
  disabled,
  id,
  className,
}: SecretFieldProps) {
  const [ownShown, setOwnShown] = useState(false);
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState("");
  // A secret fetched by `load`, kept only while it is shown.
  const [loaded, setLoaded] = useState<string | null>(null);
  // A controlled hide forgets a loaded secret too, so the next reveal loads it again.
  if (revealed === false && loaded !== null) setLoaded(null);
  const secret = value ?? loaded;
  // Shown only with a secret to show: a controlled reveal waits for `load`.
  const shown = !disabled && (revealed ?? ownShown) && secret != null;
  const textRef = useRef<HTMLSpanElement>(null);
  // A pointer or key hold in progress, so the click that follows it is not read as a screen reader's click.
  const holding = useRef(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const valueId = useId();
  const turn = useChangeCount(shown);
  const pop = usePlay(copied, (_, next) => (next ? "pop" : undefined));
  const s = SIZE[size];
  const [busy, setBusy] = useState(false);
  const loadCtl = useRef<AbortController | null>(null);
  const parts = partsProp ? { head: partsProp.head ?? "", tail: partsProp.tail ?? "" } : value !== undefined ? splitSecret(value, { prefix, end: visibleEnd }) : { head: "", tail: "" };
  // A screen reader's click in hold mode (no pointer, no key hold) reveals like a toggle, so it gets the timeout.
  const [virtual, setVirtual] = useState(false);
  const timeout = revealTimeoutFor(virtual ? "toggle" : revealMode, revealTimeout);

  const set = (next: boolean, cause: RevealCause | MaskCause) => {
    // Hiding also drops a load in flight and forgets a loaded secret.
    if (!next) {
      loadCtl.current?.abort();
      if (value === undefined) setLoaded(null);
    }
    if (next === shown) return;
    if (!next) setVirtual(false);
    if (revealed === undefined) setOwnShown(next);
    onRevealedChange?.(next, cause);
    if (next) onReveal?.(cause as RevealCause);
  };
  // The timers and listeners below call the newest `set`, without re-arming on every render.
  const latest = useRef(set);
  useEffect(() => {
    latest.current = set;
  });

  useEffect(
    () => () => {
      clearTimeout(copyTimer.current);
      loadCtl.current?.abort();
    },
    [],
  );

  /** The secret: `value`, or one fetched by `load`. Undefined when there is none, the load failed or it was cut short. */
  const fetchSecret = async (): Promise<string | undefined> => {
    if (secret != null) return secret;
    if (!load) return undefined;
    loadCtl.current?.abort();
    const ctl = new AbortController();
    loadCtl.current = ctl;
    setBusy(true);
    try {
      const v = await load(ctl.signal);
      if (ctl.signal.aborted) return undefined;
      if (v == null) setStatus(unavailableLabel);
      return v ?? undefined;
    } catch {
      if (!ctl.signal.aborted) setStatus("Could not load the key. Try again.");
      return undefined;
    } finally {
      if (loadCtl.current === ctl) {
        loadCtl.current = null;
        setBusy(false);
      }
    }
  };

  /** Show the secret, loading it first when needed. A hold let go while it loads shows nothing. */
  const reveal = async (cause: RevealCause) => {
    if (secret != null) return set(true, cause);
    const v = await fetchSecret();
    if (v === undefined) return;
    setLoaded(v);
    latest.current(true, cause);
  };

  // Toggle mode: the mask comes back after the timeout. The hairline drains with the same clock.
  useEffect(() => {
    if (!shown || timeout === null) return;
    const t = setTimeout(() => latest.current(false, "timeout"), timeout);
    return () => clearTimeout(t);
  }, [shown, timeout]);

  // Revealed, a long key scrolls inside the field: start at the end, so the last characters, the ones people check, show.
  useEffect(() => {
    const el = textRef.current;
    if (shown && el) el.scrollLeft = el.scrollWidth;
  }, [shown, secret]);

  // A hidden tab or a window that loses focus puts the mask back.
  useEffect(() => {
    if (!shown) return;
    const hide = () => latest.current(false, "hidden");
    const vis = () => document.visibilityState === "hidden" && hide();
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("blur", hide);
    return () => {
      document.removeEventListener("visibilitychange", vis);
      window.removeEventListener("blur", hide);
    };
  }, [shown]);

  const startHold = () => {
    holding.current = true;
    void reveal("hold");
  };
  const endHold = () => {
    if (!holding.current) return;
    set(false, "release");
  };

  const onEyeClick = () => {
    if (revealMode === "toggle") return shown ? set(false, "toggle") : void reveal("toggle");
    if (holding.current) return void (holding.current = false);
    // No pointer and no key hold came first: a screen reader or switch access activated the button.
    if (shown) return set(false, "toggle");
    setVirtual(true);
    void reveal("toggle");
  };
  const onEyePointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (revealMode !== "hold" || e.button !== 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    startHold();
  };
  const onEyeKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (revealMode !== "hold" || (e.key !== " " && e.key !== "Enter")) return;
    e.preventDefault(); // no click, and no click per key repeat
    if (isRevealKey(e)) startHold();
  };
  const onEyeKeyUp = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (revealMode !== "hold" || (e.key !== " " && e.key !== "Enter")) return;
    e.preventDefault();
    endHold();
    holding.current = false;
  };

  const copy = async () => {
    const v = await fetchSecret();
    if (v === undefined) return;
    try {
      await writeClipboard(v);
    } catch {
      if (shown && textRef.current) {
        // Revealed: select it, so Cmd or Ctrl+C works.
        const range = document.createRange();
        range.selectNodeContents(textRef.current);
        window.getSelection()?.removeAllRanges();
        window.getSelection()?.addRange(range);
      }
      setStatus(shown ? "Copy was blocked. The key is selected, press Ctrl or Command and C." : "Copy was blocked. Reveal the key and copy it by hand.");
      return;
    }
    onCopy?.();
    set(false, "copy");
    setCopied(true);
    setStatus(copiedLabel);
    clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => (setCopied(false), setStatus("")), COPIED_MS);
  };

  const onBlur = (e: FocusEvent<HTMLDivElement>) => {
    const to = e.relatedTarget as Node | null;
    if (to && e.currentTarget.contains(to)) return;
    // Pointer holds keep the button focused; anything else moving focus out hides it.
    holding.current = false;
    set(false, "blur");
  };

  const btn = cn(
    "grid flex-none cursor-pointer place-items-center text-muted-foreground transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-50",
    s.btn,
    focusRing,
  );
  // The name says what a press does now, in line with the icon.
  const eyeLabel = shown ? (revealMode === "hold" && !virtual ? "Release to hide" : "Hide") : revealMode === "hold" ? "Hold to reveal" : "Reveal";

  return (
    <div
      role="group"
      id={id}
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      aria-disabled={disabled || undefined}
      aria-busy={busy || undefined}
      data-slot="secret-field"
      data-revealed={shown || undefined}
      onBlur={onBlur}
      className={cn("relative flex w-full min-w-0 items-center overflow-hidden", SURFACE, s.frame, disabled && "opacity-50", className)}
    >
      <MotionStyle />
      <style href="kn-secret-field" precedence="default">
        {CSS}
      </style>
      <span key={turn} id={valueId} className={cn("min-w-0 flex-1 font-mono tabular-nums", turn > 0 && "kn-sf-turn")}>
        {shown ? (
          <span
            ref={textRef}
            tabIndex={-1}
            className="kn-sf-scroll block overflow-x-auto whitespace-nowrap outline-none select-all [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {secret}
          </span>
        ) : (
          <MaskedSecret parts={parts} className={cn(busy && "opacity-60")} />
        )}
      </span>
      <button
        type="button"
        aria-label={eyeLabel}
        data-slot="secret-field-eye"
        aria-controls={valueId}
        title={eyeLabel}
        disabled={disabled}
        onClick={onEyeClick}
        onPointerDown={onEyePointerDown}
        onPointerUp={endHold}
        onPointerCancel={() => (endHold(), (holding.current = false))}
        onLostPointerCapture={endHold}
        onKeyDown={onEyeKeyDown}
        onKeyUp={onEyeKeyUp}
        onContextMenu={revealMode === "hold" ? (e) => e.preventDefault() : undefined}
        className={cn(btn, "touch-none select-none", busy && "cursor-progress")}
      >
        <Eye off={shown} />
      </button>
      {copyable && (
        <button type="button" aria-label={copied ? copiedLabel : "Copy"} title="Copy" disabled={disabled} onClick={() => void copy()} className={btn}>
          <span key={String(copied)} data-kn-m={pop} className="grid place-items-center">
            {copied ? <CheckIcon /> : <CopyIcon />}
          </span>
        </button>
      )}
      {actions && <span className="flex flex-none items-center gap-1">{actions}</span>}
      {shown && timeout !== null && <span aria-hidden="true" data-slot="secret-field-drain" style={{ animationDuration: `${timeout}ms` }} className="kn-sf-drain pointer-events-none absolute inset-x-2 bottom-0 h-px origin-left bg-foreground/35" />}
      <span role="status" aria-live="polite" className="sr-only">
        {status}
      </span>
    </div>
  );
}
