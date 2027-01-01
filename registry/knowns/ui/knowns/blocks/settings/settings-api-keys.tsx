"use client";
/** @registry name="settings-api-keys" type="block" title="API keys settings" description="API keys with live or test environments, idle detection, inline create that shows the secret once, rotate, an optional hold to reveal and copy per key with an audit callback, expandable details, hold to revoke and a loading state." */
/**
 * API keys: the list (name, masked key, environment, scopes, created, last used, expiry), a create form that unfolds
 * in the list and shows the new secret exactly once with a copy button, rename, rotate (a new secret, shown once the
 * same way), an expandable details row, idle-key hints, hold to revoke and skeleton rows while loading. Your server
 * creates, stores (hashed), rotates and revokes keys; this block never sees a secret except the one onCreate or
 * onRotate hands back. Every callback gets an AbortSignal as its last argument: closing the panel, cancelling or
 * unmounting aborts it, and an answer that arrives after that is dropped.
 *
 * Keys are listed with the Secret Field mask (prefix, fixed dots, last 4). Most providers store only a hash of each key,
 * so a key cannot be shown again after create; that is the default here. If your server keeps keys encrypted and can
 * decrypt them, pass revealKey: each row then becomes a SecretField with hold to reveal and Copy, and onKeyRevealed
 * hears every reveal and copy for your audit log.
 */
import { Fold, prefersReducedMotion } from "@/registry/knowns/lib/knowns/motion";
import { useAbortable } from "@/registry/knowns/lib/knowns/use-abortable";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Badge } from "../../badge";
import { Button } from "../../button";
import { CheckboxGroup } from "../../checkbox";
import { Dialog } from "../../dialog";
import { Field, Input } from "../../input";
import { HoldButton } from "../../hold-button/hold-button";
import { Menu } from "../../menu";
import { SegmentedControl } from "../../segmented-control";
import { MaskedSecret, SecretField } from "../../secret-field/secret-field";
import { Select } from "../../select";
import { Skeleton } from "../../skeleton";
import { SettingsSection } from "./settings-layout";
import {
  ENV_LABEL,
  HOLD_MS,
  filterKeysByEnv,
  idleDays,
  idleLabel,
  keyEnv,
  keyMenuItems,
  keyNameError,
  keyState,
  lastUsed,
  lastUsedInline,
  keyMaskParts,
  settleResult,
  shortDate,
  sparkPoints,
  type ApiKey,
  type EnvFilter,
  type KeyEnv,
  type SettingsResult,
} from "./settings-utils";

export interface ApiKeyScope {
  id: string;
  label: string;
  description?: string;
}

export type CreateKeyResult = { ok: true; key: ApiKey; secret: string } | { ok: false; error: string };

export interface ApiKeysSettingsProps {
  keys: ApiKey[];
  /** The permissions a key can have. An empty list leaves permissions out of the form and the rows. */
  scopes: ApiKeyScope[];
  title?: ReactNode;
  description?: ReactNode;
  /** The create button. Default "Create key". */
  createLabel?: string;
  /** What the key is called in Rotate and in the box after it, e.g. "key". Default "secret". */
  secretNoun?: string;
  /** One line under the heading of the create form. */
  createNote?: string;
  /** Under the name field of the create form. */
  nameHint?: string;
  /** Longest name. Default 60. */
  nameMaxLength?: number;
  /** The expandable details of each row. Default true. */
  details?: boolean;
  className?: string;
  /** Scopes checked by default in the create form. Default: the first one. */
  defaultScopes?: string[];
  /** Days to offer for expiry; null = never. Default [30, 90, 365, null]. With one or none the form does not ask. */
  expiryOptions?: (number | null)[];
  /** Environments the create form offers, e.g. ["live", "test"]. The choice arrives as `environment`. Default: none. */
  environments?: KeyEnv[];
  /** Mark a key idle after this many days without use. Null turns it off. Default 30. */
  idleAfterDays?: number | null;
  /** Names the sparkline in the details row. Default "Requests per day". */
  usageLabel?: string;
  /** How long Revoke must be held, in ms. Default 1200. */
  holdMs?: number;
  /** `signal` aborts when the person cancels or closes the form; a later answer is dropped. */
  /** Leave it out when no key can be made right now: the button goes away. */
  onCreate?: (input: { name: string; scopes: string[]; expiresInDays: number | null; environment?: KeyEnv }, signal: AbortSignal) => Promise<CreateKeyResult>;
  onRevoke: (id: string, signal: AbortSignal) => Promise<SettingsResult>;
  onRename?: (id: string, name: string, signal: AbortSignal) => Promise<SettingsResult>;
  /**
   * Adds "Rotate secret" to the row menu: resolves with the key (new last4) and its new secret, shown once like a new
   * key. Keep the key's id and update `keys` from your side as for create. Not offered for expired keys.
   */
  onRotate?: (id: string, signal: AbortSignal) => Promise<CreateKeyResult>;
  /** Adds "View activity" to the row menu of every key: open your own view of what it did, e.g. in a Dialog. */
  onViewActivity?: (id: string) => void;
  /** What happens to the old secret, shown before the person rotates. Default: it stops working at once. */
  rotateNote?: string;
  /**
   * Fetch a key's full secret, for providers that can show a key again (stored encrypted, not hashed). With it, each row
   * gets hold to reveal and Copy (the whole key, without showing it), masked again on release, after a copy, on blur and
   * when the tab is hidden. Resolve null when that key cannot be shown. Without it (the default), a key is shown once,
   * at create or rotate, and rows show the mask only.
   */
  revealKey?: (id: string, signal: AbortSignal) => Promise<string | null>;
  /** With revealKey: called each time a row's key is shown (hold, or toggle from a screen reader) or copied, for an audit log. */
  onKeyRevealed?: (id: string, cause: "hold" | "toggle" | "copy") => void;
  /** Keys are still loading: skeleton rows replace the list and Create waits. */
  loading?: boolean;
  /** Max keys; the Create button disables at the limit. */
  limit?: number;
  now?: number;
  locale?: string;
}

const KeyIcon = () => (
  <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="5.5" cy="10.5" r="3" />
    <path d="m7.7 8.3 6-6M11.5 4.5l1.5 1.5M10 6l1.2 1.2" />
  </svg>
);
const MoreIcon = () => (
  <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true">
    <circle cx="3.5" cy="8" r="1.3" />
    <circle cx="8" cy="8" r="1.3" />
    <circle cx="12.5" cy="8" r="1.3" />
  </svg>
);
const ChevronIcon = ({ open }: { open: boolean }) => (
  <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn("transition-transform duration-(--kn-dur-fast) ease-(--kn-ease-inout)", open && "rotate-90")}>
    <path d="m6 3.5 4.5 4.5L6 12.5" />
  </svg>
);

const ENV_TONE = { live: "success", test: "info" } as const;

export function ApiKeysSettings({
  keys,
  scopes,
  title = "API keys",
  description = "Keys let scripts and servers call the API as you. Treat them like passwords: keep them out of code and client apps.",
  createLabel = "Create key",
  secretNoun = "secret",
  createNote = "Give each script or server its own key.",
  nameHint,
  nameMaxLength = 60,
  details = true,
  className,
  defaultScopes,
  expiryOptions = [30, 90, 365, null],
  environments,
  idleAfterDays = 30,
  usageLabel = "Requests per day",
  holdMs = HOLD_MS,
  onCreate,
  onRevoke,
  onRename,
  onRotate,
  onViewActivity,
  rotateNote = "Anything using the current secret stops working as soon as the new one is made.",
  revealKey,
  onKeyRevealed,
  loading = false,
  limit,
  now: nowProp,
  locale = "en-US",
}: ApiKeysSettingsProps) {
  // A snapshot taken on mount when no `now` is given (the clock is not read during render).
  const [mountNow] = useState(() => Date.now());
  const now = nowProp ?? mountNow;
  const uid = useId();
  const [creating, setCreating] = useState(false);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [rotating, setRotating] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [rename, setRename] = useState<ApiKey | null>(null);
  const [notice, setNotice] = useState<SettingsResult | null>(null);
  const [filter, setFilter] = useState<EnvFilter>("all");
  const createBtn = useRef<HTMLButtonElement>(null);
  // Focus goes back to Create once it can take it: the button is disabled while the form is open.
  const backToCreate = useRef(false);
  useEffect(() => {
    if (!backToCreate.current || creating) return;
    backToCreate.current = false;
    createBtn.current?.focus();
  });
  /** A closed strip under a row hands focus back to the menu button of that row. */
  const list = useRef<HTMLUListElement>(null);
  const focusRow = (id: string) => list.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(id)}"] [data-key-menu]`)?.focus();
  const atLimit = limit !== undefined && keys.length >= limit;
  const scopeLabel = (id: string) => scopes.find((s) => s.id === id)?.label ?? id;
  const envs = [...new Set(keys.map(keyEnv).filter((e): e is KeyEnv => e !== null))];
  const showFilter = envs.length > 1;
  const shown = filterKeysByEnv(keys, showFilter ? filter : "all");

  return (
    <SettingsSection
      title={title}
      description={description}
      className={className}
      actions={
        onCreate && (
          <Button ref={createBtn} size="sm" onClick={() => (setNotice(null), setCreating(true))} disabled={atLimit || creating || loading} icon={<KeyIcon />}>
            {createLabel}
          </Button>
        )
      }
      footer={
        notice || (limit !== undefined && !loading) ? (
          <span role="status" aria-live="polite" className={notice && !notice.ok ? "text-red-600 dark:text-red-400" : undefined}>
            {notice ? (notice.ok ? notice.message : notice.error) : `${keys.length} of ${limit} keys used.`}
          </span>
        ) : undefined
      }
    >
      {onCreate && (
        <Fold open={creating}>
          <div className="p-0.5 pb-4">
            <CreateKeyPanel
              title={createLabel}
              note={createNote}
              nameHint={nameHint}
              nameMax={nameMaxLength}
              canShowAgain={Boolean(revealKey)}
              scopes={scopes}
              defaultScopes={defaultScopes ?? scopes.slice(0, 1).map((s) => s.id)}
              expiryOptions={expiryOptions}
              environments={environments ?? []}
              taken={keys.map((k) => k.name)}
              onCreate={onCreate}
              onClose={() => {
                backToCreate.current = true;
                setCreating(false);
              }}
            />
          </div>
        </Fold>
      )}

      {showFilter && keys.length > 0 && !loading && (
        <div className="mb-2 flex items-center justify-between gap-3">
          <SegmentedControl
            size="sm"
            aria-label="Filter keys by environment"
            value={filter}
            onValueChange={(v) => setFilter(v as EnvFilter)}
            options={[{ value: "all", label: "All" }, ...envs.map((e) => ({ value: e, label: ENV_LABEL[e] }))]}
          />
          <span className="text-[12px] text-muted-foreground" aria-live="polite">
            {shown.length} of {keys.length}
          </span>
        </div>
      )}

      {loading ? (
        <KeySkeleton />
      ) : keys.length === 0 ? (
        !creating && (
          <div className="grid justify-items-center gap-2 rounded-lg border border-border border-dashed px-4 py-8 text-center">
            <span className="grid size-9 place-items-center rounded-full bg-muted text-muted-foreground">
              <KeyIcon />
            </span>
            <p className="text-[13.5px] font-medium">No API keys yet</p>
            <p className="max-w-[40ch] text-[12.5px] text-muted-foreground">Create a key for each script or server, so you can revoke one without breaking the others.</p>
          </div>
        )
      ) : shown.length === 0 ? (
        <p className="rounded-lg border border-border border-dashed px-4 py-6 text-center text-[13px] text-muted-foreground">No {filter === "all" ? "" : `${ENV_LABEL[filter].toLowerCase()} `}keys.</p>
      ) : (
        <ul ref={list} className="@container -my-2 divide-y" aria-label={typeof title === "string" ? title : "API keys"}>
          {shown.map((k) => {
            const state = keyState(k, now);
            const env = keyEnv(k);
            const idle = idleDays(k, now, idleAfterDays);
            const isOpen = open === k.id;
            const detailId = `${uid}-${k.id}`;
            const menu = keyMenuItems(state, { activity: Boolean(onViewActivity), rename: Boolean(onRename), rotate: Boolean(onRotate), paused: k.paused, permanent: k.permanent, noun: secretNoun });
            return (
              <li key={k.id} data-key={k.id} className="py-3">
                <div className="flex items-start gap-2">
                  {details && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="-ml-1.5 mt-[-1px]"
                      icon={<ChevronIcon open={isOpen} />}
                      aria-expanded={isOpen}
                      aria-controls={detailId}
                      aria-label={`${isOpen ? "Hide" : "Show"} details for ${k.name}`}
                      onClick={() => setOpen(isOpen ? null : k.id)}
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className={cn("grid gap-y-1.5 @2xl:items-center @2xl:gap-x-5", scopes.length > 0 ? "@2xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_9rem]" : "@2xl:grid-cols-[minmax(0,1fr)_minmax(0,18rem)]")}>
                    <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-[13.5px] font-medium">{k.name}</span>
                      {env && (
                        <Badge size="sm" tone={ENV_TONE[env]}>
                          {ENV_LABEL[env]}
                        </Badge>
                      )}
                      {k.tag && <Badge size="sm">{k.tag}</Badge>}
                      {k.paused && (
                        <Badge size="sm" tone="warning">
                          Paused
                        </Badge>
                      )}
                      {state !== "active" && (
                        <Badge size="sm" tone={state === "expired" ? "danger" : "warning"}>
                          {state === "expired" ? "Expired" : `Expires ${shortDate(k.expiresAt, locale)}`}
                        </Badge>
                      )}
                      {idle !== null && (
                        <Badge size="sm" tone="warning">
                          Idle
                        </Badge>
                      )}
                    </div>
                    {revealKey && !k.paused && k.revealable !== false ? (
                      <SecretField
                        size="sm"
                        label={/key$/i.test(k.name) ? k.name : `${k.name} key`}
                        parts={keyMaskParts(k)}
                        load={(signal) => revealKey(k.id, signal)}
                        onReveal={(cause) => onKeyRevealed?.(k.id, cause)}
                        onCopy={() => onKeyRevealed?.(k.id, "copy")}
                        className="mt-1.5 max-w-[26rem]"
                      />
                    ) : (
                      <MaskedSecret parts={keyMaskParts(k)} className="mt-0.5 text-[12px]" />
                    )}
                    </div>
                    {scopes.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {k.scopes.map((s) => (
                          <Badge key={s} size="sm" variant="outline">
                            {scopeLabel(s)}
                          </Badge>
                        ))}
                      </div>
                    )}
                    <p className="text-[12px] text-muted-foreground">
                      {`Created ${shortDate(k.createdAt, locale)} · ${k.lastUsedLabel ?? `Last used ${lastUsedInline(k.lastUsedAt, now, locale)}`}${state === "active" && k.expiresAt ? ` · Expires ${shortDate(k.expiresAt, locale)}` : state === "active" && expiryOptions.length > 0 ? " · Never expires" : ""}`}
                    </p>
                    </div>
                    {revealKey && !k.paused && k.revealable === false && (
                      <p className="mt-1 text-[12px] text-muted-foreground">
                        This key can&apos;t be shown again.
                        {onRotate && state !== "expired" && (
                          <>
                            {" "}
                            <button type="button" aria-label={`Rotate ${k.name}`} className={cn("rounded-[4px] font-medium text-foreground underline underline-offset-2", focusRing)} onClick={() => (setNotice(null), setRevoking(null), setRotating(k.id))}>
                              Rotate it
                            </button>{" "}
                            to get one you can copy.
                          </>
                        )}
                      </p>
                    )}
                    {idle !== null && (
                      <p className="mt-1 text-[12px] text-amber-800 dark:text-amber-300">
                        {idleLabel(idle)}. Revoke it if nothing uses it anymore.{" "}
                        <button type="button" className={cn("rounded-[4px] font-medium underline underline-offset-2", focusRing)} onClick={() => (setNotice(null), setRotating(null), setRevoking(k.id))}>
                          Revoke
                        </button>
                      </p>
                    )}
                  </div>
                  {menu.length > 0 && (
                    <Menu
                      aria-label={`Actions for ${k.name}`}
                      align="end"
                      items={menu}
                      onSelect={(i) => {
                        setNotice(null);
                        if (i.id === "activity") return onViewActivity?.(k.id);
                      if (i.id === "rename") return setRename(k);
                        // One strip under a row at a time.
                        setRevoking(i.id === "revoke" ? k.id : null);
                        setRotating(i.id === "rotate" ? k.id : null);
                      }}
                      trigger={<Button data-key-menu="" size="sm" variant="ghost" icon={<MoreIcon />} aria-label={`Actions for ${k.name}`} />}
                    />
                  )}
                </div>
                {details && (
                  <div id={detailId}>
                    <Fold open={isOpen}>
                      <KeyDetails k={k} now={now} locale={locale} usageLabel={usageLabel} />
                    </Fold>
                  </div>
                )}
                {onRotate && (
                  <Fold open={rotating === k.id}>
                    <RotateStrip target={k} noun={secretNoun} note={rotateNote} canShowAgain={Boolean(revealKey)} onClose={() => (setRotating(null), focusRow(k.id))} onRotate={(signal) => settleResult(onRotate(k.id, signal))} />
                  </Fold>
                )}
                <Fold open={revoking === k.id}>
                  <RevokeStrip
                    target={k}
                    holdMs={holdMs}
                    onCancel={() => (setRevoking(null), focusRow(k.id))}
                    onRevoke={async (signal) => {
                      const r = await settleResult(onRevoke(k.id, signal));
                      // The app may drop the row before it answers, which ends this strip: a revoke that worked is still said.
                      if (signal.aborted && !r.ok) return r;
                      if (r.ok) {
                        backToCreate.current = true; // the row is gone
                        setNotice({ ok: true, message: r.message ?? `Revoked ${k.name}. Requests with it now fail.` });
                        setRevoking(null);
                      }
                      return r;
                    }}
                  />
                </Fold>
              </li>
            );
          })}
        </ul>
      )}

      {onRename && (
        <RenameDialog
          target={rename}
          nameMax={nameMaxLength}
          taken={keys.filter((k) => k.id !== rename?.id).map((k) => k.name)}
          onClose={() => setRename(null)}
          onRename={async (id, name, signal) => {
            const r = await settleResult(onRename(id, name, signal));
            if (r.ok && !signal.aborted) setNotice({ ok: true, message: r.message ?? "Renamed." });
            return r;
          }}
        />
      )}
    </SettingsSection>
  );
}

const expiryLabel = (d: number | null) => (d === null ? "Never" : d % 365 === 0 ? `${d / 365} year${d === 365 ? "" : "s"}` : `${d} days`);

function KeyDetails({ k, now, locale, usageLabel }: { k: ApiKey; now: number; locale: string; usageLabel: string }) {
  const usage = k.usage ?? [];
  const W = 160;
  const H = 32;
  const total = usage.reduce((a, b) => a + b, 0);
  return (
    <div className="mt-3 grid gap-3 rounded-lg bg-muted/50 px-3 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-[12.5px]">
        <dt className="text-muted-foreground">Created by</dt>
        <dd className="truncate">{k.createdBy ?? "Unknown"}</dd>
        <dt className="text-muted-foreground">Created on</dt>
        <dd>{shortDate(k.createdAt, locale)}</dd>
        <dt className="text-muted-foreground">Last used</dt>
        <dd className="truncate">{k.lastUsedAt ? `${lastUsed(k.lastUsedAt, now, locale)}${k.lastUsedFrom ? ` from ${k.lastUsedFrom}` : ""}` : "Never"}</dd>
      </dl>
      {usage.length > 1 && (
        <figure className="grid gap-1">
          <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={`${usageLabel}, last ${usage.length} days, ${total.toLocaleString(locale)} in total`} className="max-w-full text-[color:var(--kn-accent,var(--primary))]">
            <polyline points={sparkPoints(usage, W, H)} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <figcaption className="text-[12px] text-muted-foreground">
            {usageLabel}, {usage.length} days: {total.toLocaleString(locale)}
          </figcaption>
        </figure>
      )}
    </div>
  );
}

function CreateKeyPanel({
  scopes,
  defaultScopes,
  expiryOptions,
  environments,
  taken,
  title,
  note,
  nameHint,
  nameMax,
  canShowAgain,
  onCreate,
  onClose,
}: {
  scopes: ApiKeyScope[];
  defaultScopes: string[];
  expiryOptions: (number | null)[];
  environments: KeyEnv[];
  taken: string[];
  title: string;
  note: string;
  nameHint?: string;
  nameMax: number;
  canShowAgain: boolean;
  onCreate: NonNullable<ApiKeysSettingsProps["onCreate"]>;
  onClose: () => void;
}) {
  const ids = { name: useId(), expiry: useId(), secret: useId() };
  const [name, setName] = useState("");
  const [picked, setPicked] = useState(defaultScopes);
  const [environment, setEnvironment] = useState<KeyEnv | undefined>(environments[0]);
  const [expiry, setExpiry] = useState(String((expiryOptions.length > 1 ? expiryOptions[1] : expiryOptions[0]) ?? "never"));
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ key: ApiKey; secret: string } | null>(null);
  const abort = useAbortable();

  const nameError = keyNameError(name, taken, nameMax);
  const noScope = scopes.length > 0 && picked.length === 0;
  const submit = async () => {
    setTouched(true);
    if (nameError || noScope) return;
    setBusy(true);
    setError(null);
    const signal = abort.next();
    const r = await settleResult(onCreate({ name: name.trim(), scopes: picked, expiresInDays: expiry === "never" ? null : Number(expiry), ...(environment ? { environment } : {}) }, signal));
    if (signal.aborted) return; // cancelled or closed while waiting: drop the answer
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setCreated({ key: r.key, secret: r.secret });
  };
  const close = () => {
    abort.cancel();
    onClose();
  };
  // The secret lives only in this panel's state: closing unmounts it.
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape" && !created && !busy) {
      e.stopPropagation();
      close();
    }
  };

  return (
    <section aria-label={created ? "Copy your new key" : title} className="rounded-lg border border-border bg-muted/30 p-4" onKeyDown={onKeyDown}>
      {created ? (
        <SecretReveal id={ids.secret} title="Copy your new key" name={created.key.name} secret={created.secret} canShowAgain={canShowAgain} onDone={onClose} />
      ) : (
        <form className="grid gap-4" onSubmit={(e) => (e.preventDefault(), void submit())} noValidate>
          <div>
            <h3 className="text-[13.5px] font-medium">{title}</h3>
            <p className="mt-0.5 text-[12.5px] text-muted-foreground">{note}</p>
          </div>
          <Field label="Name" id={ids.name} error={touched && nameError ? nameError : undefined} hint={nameHint ?? "For example: Production server, CI, Local scripts."}>
            <Input id={ids.name} value={name} onChange={(e) => setName(e.target.value)} onBlur={() => setTouched(true)} maxLength={nameMax} autoFocus invalid={touched && Boolean(nameError)} autoComplete="off" />
          </Field>
          {environments.length > 1 && (
            <div className="grid gap-1.5">
              <span className="text-[13px] font-medium">Environment</span>
              <SegmentedControl size="sm" aria-label="Environment" value={environment ?? environments[0]} onValueChange={(v) => setEnvironment(v as KeyEnv)} options={environments.map((e) => ({ value: e, label: ENV_LABEL[e] }))} />
            </div>
          )}
          {scopes.length > 0 && <CheckboxGroup legend="Permissions" options={scopes.map((s) => ({ value: s.id, label: s.label, description: s.description }))} value={picked} onValueChange={setPicked} />}
          {touched && noScope && (
            <p role="alert" className="-mt-2 text-xs text-red-600 dark:text-red-400">
              Pick at least one permission.
            </p>
          )}
          {expiryOptions.length > 1 && (
            <Field label="Expires after" id={ids.expiry}>
              <Select id={ids.expiry} value={expiry} onChange={(e) => setExpiry(e.target.value)} options={expiryOptions.map((d) => ({ value: d === null ? "never" : String(d), label: expiryLabel(d) }))} />
            </Field>
          )}
          {error && (
            <p role="alert" className="text-[13px] text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" loading={busy}>
              Create key
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}

/**
 * The one-time view of a new secret, after create or rotate: the secret in a SecretField (masked until the person
 * reveals it, copy without revealing, the mask comes back on its own), and a warning.
 */
function SecretReveal({ id, title, name, secret, canShowAgain, onDone }: { id: string; title: string; name: string; secret: string; /** The list can show it later (revealKey). */ canShowAgain: boolean; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  // The button that was pressed is gone: start from the heading, so a screen reader says it and Tab goes to the key.
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <div className="grid gap-3">
      <div>
        <h3 ref={heading} tabIndex={-1} className="text-[13.5px] font-medium outline-none">{title}</h3>
        <p className="mt-0.5 text-[12.5px] text-muted-foreground">{canShowAgain ? "Store it in a secret manager or an environment variable. You can copy it again from the list." : "This is the only time you'll see the full key. Store it in a secret manager or an environment variable."}</p>
      </div>
      <div className="grid gap-1.5">
        <span id={`${id}-label`} className="text-[13px] font-medium">
          {name}
        </span>
        <SecretField id={id} aria-labelledby={`${id}-label`} value={secret} revealMode="toggle" onCopy={() => setCopied(true)} />
      </div>
      {canShowAgain ? (
        <p role="status" className="sr-only">
          {copied ? "Copied to the clipboard." : "The new key is ready to copy."}
        </p>
      ) : (
        <p role="status" aria-live="polite" className="rounded-lg bg-amber-500/10 px-3 py-2 text-[12.5px] text-amber-800 dark:text-amber-300">
          {copied ? "Copied to the clipboard. You won't be able to see this key again." : "Copy it now. You won't be able to see this key again."}
        </p>
      )}
      <div className="flex justify-end">
        <Button onClick={onDone}>{copied || canShowAgain ? "Done" : "I've stored it"}</Button>
      </div>
    </div>
  );
}

/** Rotate under the row: one confirm, then the new secret once. Cancel, Escape or unmounting aborts a call in flight. */
function RotateStrip({ target, noun, note, canShowAgain, onClose, onRotate }: { target: ApiKey; noun: string; note: string; canShowAgain: boolean; onClose: () => void; onRotate: (signal: AbortSignal) => Promise<CreateKeyResult> }) {
  const secretId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rotated, setRotated] = useState<{ key: ApiKey; secret: string } | null>(null);
  const abort = useAbortable();
  const run = async () => {
    setBusy(true);
    setError(null);
    const signal = abort.next();
    const r = await onRotate(signal);
    if (signal.aborted) return;
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setRotated({ key: r.key, secret: r.secret });
  };
  const cancel = () => {
    abort.cancel();
    onClose();
  };
  return (
    <section
      aria-label={rotated ? `Copy the new ${noun}` : `Rotate ${target.name}`}
      className="mt-3 rounded-lg border border-border bg-muted/30 px-3 py-3"
      onKeyDown={(e) => {
        if (e.key === "Escape" && !rotated) {
          e.stopPropagation();
          cancel();
        }
      }}
    >
      {rotated ? (
        <SecretReveal id={secretId} title={`Copy the new ${noun}`} name={rotated.key.name} secret={rotated.secret} canShowAgain={canShowAgain} onDone={onClose} />
      ) : (
        <div className="grid gap-2">
          <p className="text-[13px]">
            <span className="font-medium">Rotate {target.name}?</span> <span className="text-muted-foreground">{note}</span>
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" loading={busy} onClick={() => void run()}>
              Rotate {noun}
            </Button>
            <Button size="sm" variant="ghost" onClick={cancel}>
              Cancel
            </Button>
          </div>
          {error && (
            <p role="alert" className="text-[13px] text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

/** Skeleton rows shaped like a key row: the chevron, name and masked key, scopes, the menu. */
function KeySkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div role="status" aria-busy="true" aria-label="Loading API keys" className="-my-2 divide-y">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-start gap-2 py-3">
          <Skeleton className="size-7 flex-none rounded-md" />
          <div className="grid min-w-0 flex-1 gap-2 pt-1">
            <Skeleton className={cn("h-3.5 max-w-[60%]", i % 2 ? "w-28" : "w-40")} />
            <Skeleton className="h-3 w-44 max-w-[75%]" />
            <div className="flex gap-1">
              <Skeleton className="h-5 w-12 rounded-full" />
              <Skeleton className="h-5 w-14 rounded-full" />
            </div>
          </div>
          <Skeleton className="size-7 flex-none rounded-md" />
        </div>
      ))}
    </div>
  );
}

/** Revoke without a dialog: hold the button until it fills; release cancels. Reduced motion gets a confirm step instead. */
function RevokeStrip({ target, holdMs, onCancel, onRevoke }: { target: ApiKey; holdMs: number; onCancel: () => void; onRevoke: (signal: AbortSignal) => Promise<SettingsResult> }) {
  const hintId = useId();
  const [reduced, setReduced] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abort = useAbortable();
  // eslint-disable-next-line react-hooks/set-state-in-effect -- the motion preference is read after mount so the server and first client render agree
  useEffect(() => setReduced(prefersReducedMotion()), []);
  const run = async () => {
    setBusy(true);
    setError(null);
    const signal = abort.next();
    const r = await onRevoke(signal);
    if (signal.aborted) return;
    setBusy(false);
    if (!r.ok) {
      setError(r.error);
      setConfirming(false);
    }
  };
  return (
    <div className="mt-3 grid gap-2 rounded-lg border border-red-600/25 bg-red-500/5 px-3 py-3">
      <p className="text-[13px]">
        <span className="font-medium">Revoke {target.name}?</span> <span className="text-muted-foreground">Anything using it stops working right away. This can&apos;t be undone.</span>
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {reduced ? (
          confirming ? (
            <>
              <Button size="sm" variant="destructive" loading={busy} onClick={() => void run()} autoFocus>
                Yes, revoke key
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirming(false)} disabled={busy}>
                Keep it
              </Button>
            </>
          ) : (
            <>
              <Button size="sm" variant="destructive" onClick={() => setConfirming(true)}>
                Revoke key
              </Button>
              <Button size="sm" variant="ghost" onClick={onCancel}>
                Cancel
              </Button>
            </>
          )
        ) : (
          <>
            <HoldButton size="sm" duration={holdMs} onComplete={run} describedBy={hintId} busyLabel="Revoking...">
              Hold to revoke
            </HoldButton>
            <Button size="sm" variant="ghost" onClick={onCancel} disabled={busy}>
              Cancel
            </Button>
          </>
        )}
      </div>
      {!reduced && (
        <p id={hintId} className="text-[12px] text-muted-foreground">
          Press and hold for {(holdMs / 1000).toFixed(1)} seconds, with the mouse, a finger, or Space or Enter. Let go to cancel.
        </p>
      )}
      {error && (
        <p role="alert" className="text-[13px] text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

function RenameDialog({ target, taken, nameMax, onClose, onRename }: { target: ApiKey | null; taken: string[]; nameMax: number; onClose: () => void; onRename: (id: string, name: string, signal: AbortSignal) => Promise<SettingsResult> }) {
  const id = useId();
  const { next, cancel } = useAbortable();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A new target (or closing) starts the form over.
  const [formFor, setFormFor] = useState<ApiKey | null>(null);
  if (formFor !== target) {
    setFormFor(target);
    setName(target?.name ?? "");
    setError(null);
    setBusy(false);
  }
  useEffect(() => {
    if (!target) cancel(); // closed while saving: abort and drop the answer
  }, [target, cancel]);
  const invalid = keyNameError(name, taken, nameMax);
  const run = async () => {
    if (!target || invalid) return setError(invalid);
    setBusy(true);
    const signal = next();
    const r = await onRename(target.id, name.trim(), signal);
    if (signal.aborted) return;
    setBusy(false);
    if (r.ok) onClose();
    else setError(r.error);
  };
  return (
    <Dialog
      open={target !== null}
      onOpenChange={(o) => !o && onClose()}
      size="sm"
      title="Rename key"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={busy} disabled={name.trim() === target?.name} onClick={() => void run()}>
            Save
          </Button>
        </>
      }
    >
      <form className="pb-2" onSubmit={(e) => (e.preventDefault(), void run())}>
        <Field label="Name" id={id} error={error ?? undefined}>
          <Input id={id} value={name} onChange={(e) => (setName(e.target.value), setError(null))} maxLength={nameMax} autoFocus invalid={Boolean(error)} />
        </Field>
      </form>
    </Dialog>
  );
}
