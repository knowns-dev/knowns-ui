"use client";
/** @registry name="settings-license-key" type="block" title="Settings: license key" description="License keys that can be shown again, with copy, regenerate behind a confirm, status and dates, and a usage meter." */
/**
 * License key settings: the keys a customer owns, each in a Secret Field (masked until revealed, copied without being
 * shown, masked again after 10 seconds, on copy, when focus leaves or the tab is hidden). The field row holds the eye,
 * Copy and a Regenerate icon behind a confirm (the old key stops at once); a status badge, dates, and an optional
 * usage meter sit around it. Unlike API keys (shown once), a license key can be revealed again. A key fetched through onReveal is loaded on each reveal or copy and
 * forgotten when it is masked. Callbacks only.
 */
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { useId, useRef, useState, type ReactNode } from "react";
import { MaskedSecret, SecretField, type MaskCause, type RevealCause } from "../../secret-field/secret-field";
import { Badge, type BadgeTone } from "../../badge";
import { Button } from "../../button";
import { Dialog } from "../../dialog";
import { Progress } from "../../progress";
import { Tooltip } from "../../tooltip";
import { SettingsSection } from "./settings-layout";
import { displayParts, settleResult, shortDate, usageRatio, type SettingsResult } from "./settings-utils";

/** How a key left its mask: revealed with the eye ("toggle", or "hold") or copied. */
export type LicenseRevealCause = RevealCause | "copy";

export type LicenseKeyStatus = "active" | "revoked" | "disabled" | "expired";

export interface LicenseKey {
  id: string;
  /** The full key. Leave it out if your backend only reveals it on request (then pass onReveal). */
  key?: string;
  /** What shows while hidden, e.g. "****-7F3A": the characters around the stars stay in view. */
  display: string;
  status: LicenseKeyStatus;
  createdAt: Date | string | number;
  expiresAt?: Date | string | number | null;
  /** e.g. "Pro lifetime". */
  label?: string;
}

export interface LicenseUsage {
  label: string;
  used: number;
  limit: number | null;
  /** e.g. "Resets at 07:00". */
  note?: ReactNode;
  /** Featured layout: a few more numbers under the meter, e.g. Pro installs in 30 days. */
  stats?: { label: string; value: ReactNode }[];
}

export interface LicenseKeySettingsProps {
  keys: LicenseKey[];
  title?: ReactNode;
  description?: ReactNode;
  /** Fetch the full key when it isn't in `keys` (e.g. a server action). */
  onReveal?: (id: string) => Promise<{ ok: true; key: string } | { ok: false; error: string }>;
  /** Issue a new key in place of this one; resolve with the new key to show it right away. */
  onRegenerate?: (id: string) => Promise<{ ok: true; key: string; message?: string } | { ok: false; error: string }>;
  /**
   * Called with the key when it is shown, and with nulls when it is hidden by hand, e.g. to fill setup snippets with it.
   * The automatic mask (timeout, copy, focus leaving, a hidden tab) does not clear it, so filled snippets keep working.
   */
  onVisibleChange?: (id: string | null, key: string | null) => void;
  /** Called each time a key is revealed or copied, with how, e.g. to write an audit entry. */
  onKeyRevealed?: (id: string, cause: LicenseRevealCause) => void;
  usage?: LicenseUsage | null;
  /** Shown when there are no keys (e.g. a link to pricing). */
  empty?: ReactNode;
  /** A notice above the list, e.g. "Thanks for buying". */
  notice?: ReactNode;
  /**
   * "list" (default): every key as a row in a settings section. "featured": the first key large in its own card, with
   * its eye, Copy and Regenerate icons in the field row and the usage meter in a side panel; any other keys follow as rows.
   */
  layout?: "list" | "featured";
  /** Featured layout: the plan beside the status, e.g. "Pro lifetime". */
  plan?: ReactNode;
  /** Featured layout: a line under the actions, e.g. where to keep the key. */
  hint?: ReactNode;
  locale?: string;
}

/** Two arcs turning: a new key in place of this one. */
const RotateIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M13.25 8A5.25 5.25 0 0 1 4 11.4M2.75 8A5.25 5.25 0 0 1 12 4.6" />
    <path d="M12.25 2.25v2.5h-2.5M3.75 13.75v-2.5h2.5" />
  </svg>
);

const STATUS: Record<LicenseKeyStatus, { label: string; tone: BadgeTone }> = {
  active: { label: "Active", tone: "success" },
  revoked: { label: "Revoked", tone: "danger" },
  disabled: { label: "Disabled", tone: "warning" },
  expired: { label: "Expired", tone: "neutral" },
};

export function LicenseKeySettings({ keys, title = "License key", description, onReveal, onRegenerate, onVisibleChange, onKeyRevealed, usage, empty, notice, layout = "list", plan, hint, locale = "en-US" }: LicenseKeySettingsProps) {
  // Keys issued by Regenerate, until the app passes the new list.
  const [fresh, setFresh] = useState<Record<string, string>>({});
  const [shown, setShown] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<LicenseKey | null>(null);
  const [result, setResult] = useState<SettingsResult | null>(null);
  const uid = useId();
  const [usedNow, setUsedNow] = useState(usage?.used ?? 0);
  // The key a reveal just loaded, handed to onVisibleChange; never rendered or kept after.
  const loadedFor = useRef<{ id: string; key: string } | null>(null);
  // A new count from the app replaces the local one.
  const usedProp = usage?.used;
  const [usedFor, setUsedFor] = useState(usedProp);
  if (usedFor !== usedProp) {
    setUsedFor(usedProp);
    setUsedNow(usedProp ?? 0);
  }

  /** The full key when the block has it: from `keys`, or just issued by Regenerate. */
  const given = (k: LicenseKey) => fresh[k.id] ?? k.key;
  // A revoked or expired key no longer works, so it shows its mask only: no reveal, no copy.
  const canSee = (k: LicenseKey) => k.status !== "revoked" && k.status !== "expired" && Boolean(given(k) || onReveal);

  /** Ask the app for a key it did not pass. Errors show in the result line; nothing is kept. */
  const fetchKey = async (k: LicenseKey): Promise<string | null> => {
    if (!onReveal) return null;
    setResult(null);
    const r = await settleResult(onReveal(k.id));
    if (!r.ok) {
      setResult(r);
      return null;
    }
    const key = (r as { key: string }).key;
    loadedFor.current = { id: k.id, key };
    return key;
  };

  const onShownChange = (k: LicenseKey) => (next: boolean, cause: RevealCause | MaskCause) => {
    if (next) {
      const key = given(k) ?? (loadedFor.current?.id === k.id ? loadedFor.current.key : null);
      loadedFor.current = null;
      setShown(k.id);
      if (key) onVisibleChange?.(k.id, key);
      return;
    }
    setShown((s) => (s === k.id ? null : s));
    if (cause === "toggle") onVisibleChange?.(null, null);
  };

  const regenerate = async () => {
    if (!confirm || !onRegenerate) return;
    const k = confirm;
    setBusy(`g:${k.id}`);
    const r = await settleResult(onRegenerate(k.id));
    setBusy(null);
    if (r.ok) {
      const key = (r as { key: string }).key;
      setFresh((f) => ({ ...f, [k.id]: key }));
      setShown(k.id);
      onVisibleChange?.(k.id, key);
      setUsedNow(0); // usage is per key, so a new key starts at 0
      setConfirm(null);
      setResult({ ok: true, message: r.message ?? "New key issued. Update it everywhere you used the old one." });
    } else setResult(r);
  };

  const meta = (k: LicenseKey) => {
    const expires = shortDate(k.expiresAt, locale);
    return [k.label, `Created ${shortDate(k.createdAt, locale)}`, expires ? `expires ${expires}` : "no expiry"].filter(Boolean).join(" · ");
  };

  /** Regenerate as an icon in the key's own row, active keys only; it opens the confirm. */
  const regen = (k: LicenseKey, size: "sm" | "lg") =>
    onRegenerate && k.status === "active" ? (
      <Tooltip content="Regenerate">
        <Button
          variant="ghost"
          size={size === "sm" ? "xs" : "sm"}
          aria-label="Regenerate key"
          icon={<RotateIcon />}
          onClick={() => (setResult(null), setConfirm(k))}
          className={cn("text-muted-foreground hover:text-foreground", size === "sm" ? "size-5 rounded-[5px] pointer-coarse:size-7" : "rounded-[8px]")}
        />
      </Tooltip>
    ) : null;

  /** A key in a Secret Field with its row actions, or only its mask (and the actions) when it cannot be shown. */
  const field = (k: LicenseKey, opts: { size: "sm" | "lg"; label: string; actions?: ReactNode; className?: string; maskClass?: string }) => {
    if (!canSee(k))
      return opts.actions ? (
        <div className={cn("flex min-w-0 items-center gap-1", opts.maskClass)}>
          <MaskedSecret parts={displayParts(k.display)} className="min-w-0 flex-1" />
          {opts.actions}
        </div>
      ) : (
        <MaskedSecret parts={displayParts(k.display)} className={opts.maskClass} />
      );
    const key = given(k);
    return (
      <SecretField
        size={opts.size}
        revealMode="toggle"
        label={opts.label}
        value={key}
        parts={displayParts(k.display)}
        load={key ? undefined : () => fetchKey(k)}
        unavailableLabel=""
        revealed={shown === k.id}
        onRevealedChange={onShownChange(k)}
        onReveal={(cause) => onKeyRevealed?.(k.id, cause)}
        onCopy={() => onKeyRevealed?.(k.id, "copy")}
        actions={opts.actions}
        className={opts.className}
      />
    );
  };

  const row = (k: LicenseKey) => {
    const st = STATUS[k.status];
    return (
      <li key={k.id} className="rounded-lg border border-border p-3">
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-2">
            {field(k, { size: "sm", label: k.label ? `${k.label} license key` : "License key", actions: regen(k, "sm"), className: "max-w-[22rem]", maskClass: "min-w-0 text-[13px]" })}
            <Badge tone={st.tone} size="sm" dot className="flex-none">
              {st.label}
            </Badge>
          </div>
          <p className="mt-1.5 text-[12.5px] text-muted-foreground">{meta(k)}</p>
        </div>
      </li>
    );
  };

  const meter = usage && (
    <div className="grid gap-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-[13px]">
        <span className="font-medium">{usage.label}</span>
        <span className="text-muted-foreground tabular-nums">{usage.limit === null ? `${usedNow.toLocaleString(locale)} (unlimited)` : `${usedNow.toLocaleString(locale)} of ${usage.limit.toLocaleString(locale)}`}</span>
      </div>
      {usage.limit !== null && <Progress value={usageRatio(usedNow, usage.limit) * 100} valueLabel="none" size="sm" tone={usedNow >= usage.limit ? "danger" : usedNow >= usage.limit * 0.8 ? "warning" : "neutral"} aria-label={`${usage.label} used`} />}
      {usage.note && <p className="text-[12px] text-muted-foreground">{usage.note}</p>}
    </div>
  );

  const resultLine = result && (
    <p role={result.ok ? "status" : "alert"} className={result.ok ? "text-[12.5px] text-emerald-700 dark:text-emerald-400" : "text-[12.5px] text-red-600 dark:text-red-400"}>
      {result.ok ? result.message : result.error}
    </p>
  );

  const dialog = onRegenerate && (
    <Dialog
      open={confirm !== null}
      onOpenChange={(o) => !o && setConfirm(null)}
      size="sm"
      title="Regenerate this key?"
      description="The current key stops working at once. Every project and CI secret that uses it needs the new key."
      footer={
        <>
          <Button variant="ghost" onClick={() => setConfirm(null)}>
            Keep current key
          </Button>
          <Button variant="destructive" loading={busy?.startsWith("g:")} onClick={() => void regenerate()}>
            Regenerate key
          </Button>
        </>
      }
    />
  );

  const [lead, ...rest] = keys;
  if (layout === "featured" && lead) {
    const k = lead;
    const st = STATUS[k.status];
    return (
      <section aria-labelledby={`${uid}-t`} className="grid gap-4 rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-xs sm:p-6 md:grid-cols-[minmax(0,1fr)_280px] md:gap-6">
        <div className="flex min-w-0 flex-col gap-3.5">
          {notice}
          <div className="flex flex-wrap items-center gap-2">
            <span aria-hidden="true" className="grid size-7 place-items-center rounded-lg bg-muted text-foreground/80">
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" className="size-3.5">
                <path d="M10 2.5a3.5 3.5 0 1 1-3.1 5.1L3 11.5v2h2V12h1.5v-1.5H8l.9-.9A3.5 3.5 0 0 1 10 2.5zM10.5 5.5h.01" />
              </svg>
            </span>
            <h2 className="text-[14px] font-semibold tracking-tight">
              <span id={`${uid}-t`}>{title}</span>
            </h2>
            <Badge tone={st.tone} size="sm" dot>
              {st.label}
            </Badge>
            {plan && <Badge size="sm">{plan}</Badge>}
          </div>
          {field(k, {
            size: "lg",
            label: "License key",
            actions: regen(k, "lg"),
            className: "h-11 rounded-xl pl-3.5 text-[14px] sm:h-12 sm:pl-4 sm:text-[16px] pointer-coarse:h-12",
            maskClass: "flex h-11 items-center rounded-xl border border-border bg-muted/40 px-3.5 text-[14px] sm:h-12 sm:px-4 sm:text-[16px]",
          })}
          {resultLine}
          <p className="text-[12.5px] leading-relaxed text-muted-foreground">
            {meta(k)}
            {(description || hint) && <> · {hint ?? description}</>}
          </p>
          {rest.length > 0 && (
            <ul className="grid gap-3" aria-label="Other license keys">
              {rest.map(row)}
            </ul>
          )}
        </div>
        {usage && (
          <div className="flex flex-col gap-3 self-start rounded-xl border bg-muted/30 p-4">
            {meter}
            {usage.stats && usage.stats.length > 0 && (
              <dl className="grid grid-cols-2 gap-3 border-t pt-3">
                {usage.stats.map((x) => (
                  <div key={x.label} className="grid gap-0.5">
                    <dt className="text-[11.5px] text-muted-foreground">{x.label}</dt>
                    <dd className="text-[15px] font-semibold tabular-nums">{x.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        )}
        {dialog}
      </section>
    );
  }

  return (
    <SettingsSection title={title} description={description}>
      <div className="grid gap-4">
        {notice}
        {keys.length === 0 ? (
          (empty ?? <p className="text-[13.5px] text-muted-foreground">No license on this account yet.</p>)
        ) : (
          <ul className="grid gap-3" aria-label="License keys">
            {keys.map(row)}
          </ul>
        )}
        {meter}
        {resultLine}
      </div>
      {dialog}
    </SettingsSection>
  );
}
