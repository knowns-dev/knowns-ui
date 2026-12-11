"use client";
/** @registry name="permission-request" type="ui" title="Permission request" description="An agent asks a question mid run before it runs something: the exact command, its risk, and a once/session/always scope with Allow and Deny from the keyboard." */

import { useEffect, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { BotGlyph } from "@/registry/knowns/lib/knowns/icons/actor-icon";
import { modelIcon } from "@/registry/knowns/lib/knowns/icons/model-icons";
import { toolIcon } from "@/registry/knowns/lib/knowns/icons/tool-icons";
import { Button } from "../button";
import { CodeBlock } from "../code-block/code-block";
import { Kbd } from "../kbd";
import { RISK_LABEL, commandPattern, decisionText, permissionKey, scopeCopy, type PermissionDecision, type PermissionScope, type Risk } from "./permission-request-utils";

export type { PermissionDecision, PermissionScope, Risk } from "./permission-request-utils";

/** What the command will change if it runs: a file diff, the commits a reset drops, or the paths it touches. */
export type PermissionImpact =
  | { kind: "diff"; file: string; lines: { type: "add" | "del" | "same"; text: string }[] }
  | { kind: "commits"; commits: { sha: string; subject: string }[] }
  | { kind: "paths"; paths: string[] };

/** What the run has spent of its budget, in cents. */
export interface PermissionCost {
  spentCents: number;
  budgetCents: number;
}

/** How much of the budget is gone, 0 to 1 (0 when there is no budget to measure against). */
export function costShare(cost: PermissionCost): number {
  if (!(cost.budgetCents > 0)) return 0;
  return Math.min(1, Math.max(0, cost.spentCents / cost.budgetCents));
}

/** Seconds left on the clock, whole, never negative. */
export function expirySeconds(expiresAt: number, now: number): number {
  return Math.max(0, Math.ceil((expiresAt - now) / 1000));
}

/** "expires in 4:38", or "expired" once the clock is out. */
export function expiryLabel(seconds: number): string {
  if (seconds <= 0) return "expired";
  const m = Math.floor(seconds / 60);
  return `expires in ${m}:${String(seconds % 60).padStart(2, "0")}`;
}

/**
 * The wall clock, read once a second for the countdown. The snapshot only changes when the second does, so React can
 * hold it; the card subscribes instead of copying the time into state on every render.
 */
let wallSecond = Math.floor(Date.now() / 1000) * 1000;
const readWall = () => wallSecond;
const subscribeWall = (onChange: () => void) => {
  const step = () => {
    const s = Math.floor(Date.now() / 1000) * 1000;
    if (s === wallSecond) return;
    wallSecond = s;
    onChange();
  };
  const t = setInterval(step, 1000);
  return () => clearInterval(t);
};

/** The one line over the impact frame: the file, what is lost, or how many paths. */
export function impactHeadline(impact: PermissionImpact): string {
  if (impact.kind === "diff") return impact.file;
  if (impact.kind === "paths") return `${impact.paths.length} ${impact.paths.length === 1 ? "path" : "paths"} affected`;
  const n = impact.commits.length;
  return `${n} ${n === 1 ? "commit" : "commits"} will be lost`;
}

/**
 * The scopes a destructive command may be allowed for: once, only. A command that deletes or rewrites gets no "always"
 * and no "this session": a pattern that dangerous is not a pattern to keep.
 */
export function scopesFor(destructive: boolean | undefined, scopes: PermissionScope[]): PermissionScope[] {
  return destructive ? ["once"] : scopes;
}

/** Enter allows, except for a destructive command: that one is a click, never a key press. */
export function enterAllows(destructive: boolean | undefined): boolean {
  return !destructive;
}

export interface PermissionRequestProps {
  /** Who is asking. */
  agent?: { name: string; model?: string; icon?: ReactNode };
  /** The tool it wants to use, e.g. "Shell" or "GitHub". */
  tool: { name: string; icon?: ReactNode };
  /** Heading; default "{agent} wants to use {tool}". */
  title?: ReactNode;
  /** The exact command or call, shown as is (monospace, wraps, scrolls past ~8 lines). */
  command: string;
  /** Where it runs, e.g. "~/acme/pricing". */
  cwd?: string;
  /** Why the agent wants it (its own words). */
  reason?: ReactNode;
  risk?: Risk;
  /** What makes it risky, e.g. "Deletes files outside the build folder". */
  riskNote?: ReactNode;
  /** Scopes offered, in order (1–3 on the keyboard). Default once, session, always. */
  scopes?: PermissionScope[];
  /**
   * The allow pattern the session and always scopes would store, e.g. "pnpm install". The chips then say what they keep:
   * "Allow pnpm install this session" and "Always allow pnpm install". Default: the command's leading words.
   */
  pattern?: string;
  defaultScope?: PermissionScope;
  onDecide?: (decision: PermissionDecision, scope: PermissionScope) => void;
  /**
   * Deny and ask for a plan: called after the deny when the person wants the agent to propose another way first. The
   * third action on a destructive command, beside Run once and Deny.
   */
  onAskForPlan?: () => void;
  /** Already decided: shows a one-line receipt instead of the buttons. */
  decision?: { decision: PermissionDecision; scope: PermissionScope };
  /**
   * The command cannot be undone: deletes, rewrites or force-pushes. The card then offers one scope only (Run once), the
   * pill reads Destructive, Deny says what the agent must do instead, and Enter never allows it.
   */
  destructive?: boolean;
  /** What will change if it runs: a file diff, the commits a reset drops, or the paths it touches. */
  impact?: PermissionImpact;
  /** What the run has spent of its budget, in cents: a quiet bar and "$0.51 of $1.00" under the command. */
  cost?: PermissionCost;
  /** The clock the request expires at, in ms. Past it the card denies itself and says so. */
  expiresAt?: number;
  /** The clock to read the countdown against. Leave it out for the wall clock; a screenshot or a replay passes its own. */
  now?: number;
  /** Called once when the countdown runs out and the card denies itself. */
  onExpire?: () => void;
  /** Shows that button in its pressed state, for a scripted demo that decides for the visitor; the real press scales the same way. */
  pressed?: PermissionDecision;
  /** Enter / Esc / 1–3 work while focus is anywhere in the card. "window": anywhere on the page (one prompt at a time). */
  hotkeys?: "card" | "window" | false;
  /** Focus the card when it appears, so Enter / Esc work straight away. */
  autoFocus?: boolean;
  className?: string;
}

const RISK_TONE: Record<Risk, string> = {
  low: "bg-muted text-muted-foreground",
  medium: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  high: "bg-red-500/10 text-red-700 dark:text-red-400",
};

/**
 * An agent asking to run something: who, which tool, the exact command and where, why, how risky - and
 * for how long to allow it (once, this session, always). Allow with Enter, deny with Esc, 1–3 pick the scope.
 */
export function PermissionRequest({
  agent,
  tool,
  title,
  command,
  cwd,
  reason,
  risk,
  riskNote,
  scopes = ["once", "session", "always"],
  pattern,
  defaultScope,
  onDecide,
  onAskForPlan,
  decision,
  destructive,
  impact,
  cost,
  expiresAt,
  now: nowProp,
  onExpire,
  pressed,
  hotkeys = "card",
  autoFocus,
  className,
}: PermissionRequestProps) {
  const offered = scopesFor(destructive, scopes);
  // What a session or always allowance would remember; the chips name it so "Always" never has to be guessed at.
  const allowPattern = pattern ?? commandPattern(command);
  const [scope, setScope] = useState<PermissionScope>(defaultScope ?? offered[0] ?? "once");
  // The expiry clock: the wall clock unless the caller pins it, so a screenshot pair or a replay reads the same every run.
  const wall = useSyncExternalStore(subscribeWall, readWall, readWall);
  const now = nowProp ?? wall;
  const left = expiresAt === undefined ? null : expirySeconds(expiresAt, now);
  const out = left !== null && left <= 0;
  // The clock is a promise: once it runs out the card denies itself, and it tells the caller once.
  const fired = useRef(false);
  useEffect(() => {
    if (!out || fired.current || decision) return;
    fired.current = true;
    onExpire?.();
  }, [out, decision, onExpire]);
  const cardRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const decide = (d: PermissionDecision) => !decision && !out && onDecide?.(d, scope);
  // The plan is a deny that says what the agent should do next, so it counts as one and carries the same scope.
  const askForPlan = () => {
    if (decision || out) return;
    onDecide?.("deny", scope);
    onAskForPlan?.();
  };

  const handle = (key: string, prevent: () => void, target: EventTarget | null) => {
    if (decision || !hotkeys || out) return;
    const el = target as HTMLElement | null;
    // Inside the scope radios, digits and arrows are theirs; Enter on a focused button is the button's.
    if (el?.closest("button") && key === "Enter") return;
    // A destructive command is never allowed by a key press: the person has to press its button.
    if (key === "Enter" && !enterAllows(destructive)) return;
    const r = permissionKey(key, offered);
    if (!r) return;
    prevent();
    if ("scope" in r) setScope(r.scope);
    else decide(r.decide);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => hotkeys === "card" && handle(e.key, () => e.preventDefault(), e.target);
  useEffect(() => {
    if (hotkeys !== "window" || decision) return;
    const on = (e: globalThis.KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, [contenteditable=true], [role=dialog]") && !cardRef.current?.contains(t)) return;
      handle(e.key, () => e.preventDefault(), e.target);
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  });
  useEffect(() => {
    if (autoFocus && !decision) cardRef.current?.focus({ preventScroll: true });
  }, [autoFocus, decision]);

  const agentIcon = agent?.icon ?? (agent?.model ? modelIcon(agent.model) : null) ?? <BotGlyph />;
  const tIcon = tool.icon ?? toolIcon(tool.name) ?? tool.name.charAt(0).toUpperCase();
  const heading = title ?? (
    <>
      {agent ? <span className="font-semibold">{agent.name}</span> : "The agent"} wants to use <span className="font-semibold">{tool.name}</span>
    </>
  );

  return (
    <div
      ref={cardRef}
      role="group"
      aria-labelledby={titleId}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      className={cn(
        "flex flex-col gap-3 rounded-2xl border bg-card p-4 text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
        decision && "gap-2",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="relative mt-0.5 flex-none">
          <span className="grid size-8 place-items-center rounded-lg border bg-card p-1.5">{agentIcon}</span>
          <span className="absolute -bottom-1 -right-1 grid size-[18px] place-items-center rounded-[5px] border bg-card p-[3px] text-[10px] font-semibold text-muted-foreground shadow-sm">{tIcon}</span>
        </span>
        <div className="min-w-0 flex-1">
          <div id={titleId} className="text-[14px] leading-snug">
            {heading}
          </div>
          {reason && <div className="mt-0.5 line-clamp-2 text-[13px] text-muted-foreground">{reason}</div>}
        </div>
        {risk || destructive ? (
          <span className={cn("flex-none rounded-full px-2 text-[11.5px] font-medium leading-5", destructive ? RISK_TONE.high : RISK_TONE[risk ?? "low"])}>{destructive ? "Destructive" : RISK_LABEL[risk ?? "low"]}</span>
        ) : null}
      </div>

      {destructive && (
        <div className="flex items-start gap-2 text-[12.5px] text-red-700 dark:text-red-400">
          <svg aria-hidden="true" viewBox="0 0 16 16" className="mt-[3px] size-3.5 flex-none">
            <path d="M8 2.5l6 10.5H2z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
            <path d="M8 6.5v3M8 11.3v.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <span>Cannot be undone. It runs once, never by pattern.</span>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border bg-muted/40">
        {cwd && <div className="truncate border-b px-3 py-1.5 font-mono text-[11.5px] text-muted-foreground">{cwd}</div>}
        <CodeBlock flush code={`$ ${command}`} language="bash" label={false} copy={false} wrapToggle={false} defaultWrap maxHeight={176} aria-label="Command" className="[&_pre]:py-2.5! [&_[data-line]]:px-3!" />
      </div>
      {impact && (
        <div data-slot="permission-impact" className="relative overflow-hidden rounded-xl border bg-muted/30">
          <div className="flex items-baseline justify-between gap-2 border-b px-3 py-1.5 text-[11.5px] text-muted-foreground">
            <span className="truncate font-mono">{impactHeadline(impact)}</span>
            {impact.kind === "paths" && <span className="flex-none tabular-nums">{impact.paths.length}</span>}
          </div>
          {/* 40 diff lines scroll inside the frame instead of pushing the buttons off the screen. */}
          <div className="max-h-[148px] overflow-auto py-1 font-mono text-[11.5px] leading-[18px]">
            {impact.kind === "diff" &&
              impact.lines.map((line, i) => (
                <div key={i} className={cn("w-max min-w-full whitespace-pre px-3", line.type === "add" ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300" : line.type === "del" ? "bg-red-500/10 text-red-800 dark:text-red-300" : "text-muted-foreground")}>
                  <span aria-hidden="true" className="select-none">{line.type === "add" ? "+ " : line.type === "del" ? "- " : "  "}</span>
                  {line.text}
                </div>
              ))}
            {impact.kind === "commits" &&
              impact.commits.map((c) => (
                <div key={c.sha} className="flex w-max min-w-full gap-2 px-3 whitespace-nowrap text-red-800 dark:text-red-300">
                  <span aria-hidden="true">-</span>
                  <span className="flex-none text-muted-foreground">{c.sha}</span>
                  <span className="truncate">{c.subject}</span>
                </div>
              ))}
            {impact.kind === "paths" && impact.paths.map((p) => <div key={p} className="w-max min-w-full px-3 whitespace-nowrap text-muted-foreground">{p}</div>)}
          </div>
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-[color-mix(in_srgb,var(--background)_92%,var(--foreground))] to-transparent" />
        </div>
      )}

      {cost && (
        <div data-slot="permission-cost" className="flex items-center gap-3 text-[11.5px] text-muted-foreground">
          <span className="flex-none">run cost</span>
          <span aria-hidden="true" className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--foreground)_10%,transparent)]">
            <span className={cn("block h-full rounded-full", costShare(cost) >= 0.8 ? "bg-red-500" : "bg-amber-500")} style={{ width: `${Math.round(costShare(cost) * 100)}%` }} />
          </span>
          <span className="flex-none tabular-nums">
            ${(cost.spentCents / 100).toFixed(2)} of ${(cost.budgetCents / 100).toFixed(2)}
          </span>
        </div>
      )}

      {riskNote && (
        <div className={cn("flex items-start gap-2 text-[12.5px]", risk === "high" ? "text-red-700 dark:text-red-400" : "text-amber-700 dark:text-amber-400")}>
          <svg aria-hidden="true" viewBox="0 0 16 16" className="mt-[3px] size-3.5 flex-none">
            <path d="M8 2.5l6 10.5H2z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
            <path d="M8 6.5v3M8 11.3v.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <span>{riskNote}</span>
        </div>
      )}

      {decision ? (
        <div className={cn("flex items-center gap-2 text-[13px] font-medium", decision.decision === "allow" ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground")} role="status">
          <span aria-hidden="true" className={cn("size-1.5 rounded-full", decision.decision === "allow" ? "bg-emerald-500" : "bg-muted-foreground/60")} />
          {decisionText(decision.decision, decision.scope)}
        </div>
      ) : out ? (
        <div className="flex items-center gap-2 text-[13px] font-medium text-muted-foreground" role="status">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-muted-foreground/60" />
          Expired, so it was denied. Ask the agent to propose it again.
        </div>
      ) : (
        <>
          {offered.length > 1 && (
            <div className="flex flex-col gap-1.5">
              <div role="radiogroup" aria-label="Allow for" className="flex flex-col gap-1">
                {offered.map((s, i) => {
                  const copy = scopeCopy(s, allowPattern);
                  const on = s === scope;
                  return (
                    <button
                      key={s}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      tabIndex={on ? 0 : -1}
                      onClick={() => setScope(s)}
                      className={cn(
                        "flex w-full items-start gap-2 rounded-xl border px-2.5 py-1.5 text-left transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out)",
                        on ? "border-[color-mix(in_srgb,var(--foreground)_22%,transparent)] bg-muted/50" : "border-transparent hover:bg-muted/40",
                        focusRing,
                      )}
                    >
                      {hotkeys && <span aria-hidden="true" className="mt-px w-3 flex-none text-[11px] tabular-nums text-muted-foreground">{i + 1}</span>}
                      <span className="min-w-0 flex-1">
                        <span className={cn("block text-[12.5px] leading-5", on ? "font-medium text-foreground" : "text-muted-foreground")}>{copy.label}</span>
                        <span className={cn("block text-[11.5px] leading-4", s === "always" && on ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground")} aria-live="polite">
                          {copy.explain}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {left !== null && (
              <span className={cn("w-full text-[11.5px] tabular-nums sm:mr-auto sm:w-auto", left <= 30 ? "text-red-700 dark:text-red-400" : "text-muted-foreground")} aria-live="off">
                {expiryLabel(left)}
              </span>
            )}
            <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
            <Button data-slot="permission-deny" variant="ghost" size="sm" className={cn(pressed === "deny" && "scale-[.97]")} onClick={() => decide("deny")}>
              Deny
              {hotkeys && (
                <Kbd size="sm" className="ml-0.5">
                  Esc
                </Kbd>
              )}
            </Button>
            {destructive && onAskForPlan && (
              <Button data-slot="permission-plan" variant="ghost" size="sm" onClick={askForPlan}>
                Deny and ask for a plan
              </Button>
            )}
            <Button data-slot="permission-allow" variant="primary" size="sm" className={cn(pressed === "allow" && "scale-[.97]")} onClick={() => decide("allow")}>
              {destructive || scope === "once" ? "Run once" : scope === "session" ? "Allow for session" : "Always allow"}
              {hotkeys && enterAllows(destructive) && (
                <Kbd size="sm" tone="inverse" className="ml-0.5">
                  ↵
                </Kbd>
              )}
            </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
