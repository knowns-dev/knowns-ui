"use client";
/** @registry name="permission-request" type="ui" title="Permission request" description="An agent asks a question mid run before it runs something: the exact command first, its risk, what it changes, and a once/session/always scope with Allow and Deny from the keyboard. Decided, it folds into a one-line record." */

import { useEffect, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { BotGlyph } from "@/registry/knowns/lib/knowns/icons/actor-icon";
import { Fold, MOTION, MotionStyle, usePlay } from "@/registry/knowns/lib/knowns/motion";
import { modelIcon } from "@/registry/knowns/lib/knowns/icons/model-icons";
import { toolIcon } from "@/registry/knowns/lib/knowns/icons/tool-icons";
import { Badge } from "../badge";
import { Button } from "../button";
import { Kbd } from "../kbd";
import { SegmentedControl } from "../segmented-control";
import { RISK_LABEL, SCOPE_COPY, commandPattern, decisionText, permissionKey, scopeCopy, splitPattern, type PermissionDecision, type PermissionScope, type Risk } from "./permission-request-utils";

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
  /** The exact command or call, shown as is, first in the card (monospace, wraps, scrolls past ~8 lines). */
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
   * The allow pattern the session and always scopes would store, e.g. "pnpm install". Picking one of them marks these
   * words in the command and says what is kept. Default: the command's leading words.
   */
  pattern?: string;
  defaultScope?: PermissionScope;
  onDecide?: (decision: PermissionDecision, scope: PermissionScope) => void;
  /**
   * Deny and ask for a plan: called after the deny when the person wants the agent to propose another way first. The
   * third action on a destructive command, beside Run once and Deny.
   */
  onAskForPlan?: () => void;
  /** Already decided: the card folds into one line, the command and what was decided. Press it to read the request again. */
  decision?: { decision: PermissionDecision; scope: PermissionScope };
  /**
   * The command cannot be undone: deletes, rewrites or force-pushes. The card then offers one scope only (Run once), the
   * pill reads Destructive, Deny says what the agent must do instead, and Enter never allows it.
   */
  destructive?: boolean;
  /** What will change if it runs: a file diff, the commits a reset drops, or the paths it touches. */
  impact?: PermissionImpact;
  /** Start with the change unfolded. Default: only for a destructive command, where what is lost is the risk. */
  defaultImpactOpen?: boolean;
  /** What the run has spent of its budget, in cents: "$0.51 of $1.00" beside the clock, red from 80%. */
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

function ClockGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <circle cx="8" cy="8" r="6" />
      <path d="M8 4.5V8l2.5 1.5" />
    </svg>
  );
}
function CheckGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path className="kn-m-stroke" pathLength={1} d="M3.5 8.5l3 3 6-7" />
    </svg>
  );
}
function BanGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true" className={className}>
      <circle cx="8" cy="8" r="6" />
      <path d="M4.2 11.8 11.8 4.2" />
    </svg>
  );
}
function WarningGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M8 2.5l6 10.5H2z" />
      <path d="M8 6.5v3M8 11.3v.2" strokeWidth="1.5" />
    </svg>
  );
}
function RiskGlyph({ risk, destructive }: { risk?: Risk; destructive?: boolean }) {
  if (destructive || risk === "high") return <WarningGlyph />;
  if (risk === "medium") return <ClockGlyph />;
  return <CheckGlyph />;
}
function ImpactGlyph({ kind, className }: { kind: PermissionImpact["kind"]; className?: string }) {
  if (kind === "commits") {
    return (
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true" className={className}>
        <circle cx="8" cy="8" r="2.5" />
        <path d="M1.5 8h4M10.5 8h4" />
      </svg>
    );
  }
  if (kind === "paths") {
    return (
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
        <path d="M2 4.5A1.5 1.5 0 0 1 3.5 3h2.7l1.3 1.5h5A1.5 1.5 0 0 1 14 6v5.5a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 11.5z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M4 2.5h5l3 3v8H4z" />
      <path d="M9 2.5v3h3" />
    </svg>
  );
}

function Chevron({ open, className }: { open: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn("size-3.5 flex-none text-muted-foreground transition-transform duration-(--kn-dur) ease-(--kn-ease-out) motion-reduce:transition-none", open && "rotate-180", className)}>
      <path d="M4.25 6.25 8 10l3.75-3.75" />
    </svg>
  );
}

/** Everything around the command folds on one clock, so the card closes on it in a single movement. Each fold unmounts at MOTION.travel, the first token past the glide. */
const SETTLE = "duration-(--kn-dur-glide)! ease-(--kn-ease-glide)!";
/** A row whose glyph stands in the gutter, so every line of text in the card starts on the same rail. */
const ROW = "grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-2";
const DANGER = "text-red-700 dark:text-red-300";
const WARN = "text-amber-800 dark:text-amber-300";

/** The lines of the change. They scroll inside, so 40 of them never push the buttons off the screen. */
function ImpactLines({ impact }: { impact: PermissionImpact }) {
  return (
    <div className="max-h-[160px] overflow-auto pb-3 font-mono text-[12px] leading-5">
      {impact.kind === "diff" &&
        impact.lines.map((line, i) => (
          <div key={i} className={cn("w-max min-w-full pr-4 pl-[18px] whitespace-pre", line.type === "add" ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300" : line.type === "del" ? "bg-red-500/10 text-red-800 dark:text-red-300" : "text-muted-foreground")}>
            <span aria-hidden="true" className="inline-block w-[26px] select-none">
              {line.type === "add" ? "+" : line.type === "del" ? "-" : ""}
            </span>
            {line.text}
          </div>
        ))}
      {impact.kind === "commits" &&
        impact.commits.map((c) => (
          <div key={c.sha} className="flex w-max min-w-full gap-3 pr-4 pl-11 whitespace-nowrap">
            <span className="flex-none text-muted-foreground">{c.sha}</span>
            <span>{c.subject}</span>
          </div>
        ))}
      {impact.kind === "paths" &&
        impact.paths.map((p) => (
          <div key={p} className="w-max min-w-full pr-4 pl-11 whitespace-nowrap">
            {p}
          </div>
        ))}
    </div>
  );
}

/**
 * An agent asking to run something. The command leads: what runs, then why and what it risks, then the change folded
 * under its own line, then for how long to allow it (once, this session, always). Picking a longer scope marks the words
 * of the command that would be remembered. Once decided, everything around the command folds away and the command stays,
 * with a check where its prompt was. Allow with Enter, deny with Esc, 1–3 pick the scope.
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
  defaultImpactOpen,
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
  const impactId = useId();
  const settled = decision ? decision.decision : out ? "expired" : null;
  const [reopened, setReopened] = useState(false);
  const [impactOpen, setImpactOpen] = useState(defaultImpactOpen ?? Boolean(destructive));
  const full = !settled || reopened;
  const play = usePlay(settled, (_, next) => (next ? "draw" : undefined));
  // The pressed button folds away with the card, so focus moves to the record that takes its place.
  const recordRef = useRef<HTMLButtonElement>(null);
  const heldFocus = useRef(false);
  const noteFocus = () => {
    heldFocus.current = cardRef.current?.contains(document.activeElement) ?? false;
  };
  useEffect(() => {
    if (settled && heldFocus.current) recordRef.current?.focus({ preventScroll: true });
    heldFocus.current = false;
  }, [settled]);
  const decide = (d: PermissionDecision) => {
    if (settled) return;
    noteFocus();
    onDecide?.(d, scope);
  };
  // The plan is a deny that says what the agent should do next, so it counts as one and carries the same scope.
  const askForPlan = () => {
    if (settled) return;
    noteFocus();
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
  const tIcon = tool.icon ?? toolIcon(tool.name);
  const heading = title ?? (
    <>
      <span className="font-medium text-foreground">{agent?.name ?? "The agent"}</span>
      {agent?.model && ` ${agent.model}`} wants to use{" "}
      <span className="font-medium whitespace-nowrap text-foreground">
        {tIcon && (
          <span aria-hidden="true" className="mr-1 inline-grid size-3.5 translate-y-[2px] place-items-center [&>svg]:size-full">
            {tIcon}
          </span>
        )}
        {tool.name}
      </span>
    </>
  );
  const riskTone = destructive || risk === "high" ? "danger" : risk === "medium" ? "warning" : "neutral";
  const diffAdds = impact?.kind === "diff" ? impact.lines.filter((l) => l.type === "add").length : 0;
  const diffDels = impact?.kind === "diff" ? impact.lines.filter((l) => l.type === "del").length : 0;

  // The words a longer scope would store, marked where they stand in the command.
  const marked = scope !== "once" && !settled;
  const [kept, rest] = splitPattern(command, allowPattern);
  const loud = destructive || risk === "high";

  return (
    <div
      ref={cardRef}
      role="group"
      aria-labelledby={titleId}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      data-settled={settled ?? undefined}
      className={cn("@container rounded-2xl border bg-card text-[13px] leading-5 text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/60", className)}
    >
      <MotionStyle />
      <Fold open={full} ms={MOTION.travel} className={SETTLE}>
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2 px-4 pt-4">
          <div className={cn(ROW, "min-w-0 flex-1 basis-[14rem]")}>
            <span aria-hidden="true" className="grid size-5 place-items-center [&>svg]:size-4">
              {agentIcon}
            </span>
            <div className="min-w-0 text-muted-foreground">
              <span id={titleId}>{heading}</span>
              {cwd && (
                <>
                  {" in "}
                  <span className="font-mono text-[12px] [overflow-wrap:anywhere]">{cwd}</span>
                </>
              )}
            </div>
          </div>
          {(risk || destructive) && (
            <Badge tone={riskTone} size="md" shape="pill" icon={<RiskGlyph risk={risk} destructive={destructive} />} className="@max-[440px]:ml-7">
              {destructive ? "Destructive" : RISK_LABEL[risk ?? "low"]}
            </Badge>
          )}
        </div>
      </Fold>

      {/* The one line that stays. Its prompt becomes the mark of the decision, in the same seat. */}
      <div data-slot="permission-command" className={cn("group/record relative grid grid-cols-[1.25rem_minmax(0,1fr)] items-baseline gap-x-2 px-4 py-3.5 @[440px]:grid-cols-[1.25rem_minmax(0,1fr)_auto]", settled && "pr-10")}>
        <span key={settled ?? "ask"} aria-hidden="true" data-kn-m={play} className={cn("grid size-5 place-items-center self-start font-mono text-[14px]", settled === "allow" ? "text-emerald-700 dark:text-emerald-300" : settled === "expired" ? WARN : "text-muted-foreground")}>
          {settled === "allow" ? <CheckGlyph className="size-4" /> : settled === "deny" ? <BanGlyph className="size-4" /> : settled === "expired" ? <ClockGlyph className="size-4" /> : "$"}
        </span>
        <code
          aria-label="Command"
          tabIndex={settled ? undefined : 0}
          className={cn("min-w-0 rounded-[3px] font-mono text-[14px]", settled && !reopened ? "truncate" : "max-h-[160px] overflow-y-auto whitespace-pre-wrap [overflow-wrap:anywhere]", settled === "deny" || settled === "expired" ? "text-muted-foreground" : "text-foreground", focusRing)}
        >
          {kept && (
            <span
              data-slot="permission-pattern"
              data-marked={marked || undefined}
              className={cn(
                "rounded-[2px] box-decoration-clone transition-colors duration-(--kn-dur) ease-(--kn-ease-out) motion-reduce:transition-none",
                marked && (scope === "always" ? "bg-amber-500/20" : "bg-foreground/10"),
              )}
            >
              {kept}
            </span>
          )}
          <span className={cn("transition-colors duration-(--kn-dur) ease-(--kn-ease-out) motion-reduce:transition-none", marked && kept && "text-muted-foreground")}>{rest}</span>
        </code>
        <span role="status" className={cn("min-w-0 text-muted-foreground @max-[440px]:col-start-2", settled && "@[440px]:pl-3")}>
          {settled && (
            <span data-kn-m={play && "arrive"} className="block">
              {decision ? decisionText(decision.decision, decision.scope) : "Expired, so it was denied"}
            </span>
          )}
        </span>
        {settled === "expired" && <span className="col-start-2 text-muted-foreground">Ask the agent to propose it again.</span>}
        {settled && (
          <>
            <Chevron open={reopened} className="absolute top-[17px] right-4 group-hover/record:text-foreground" />
            <button
              ref={recordRef}
              type="button"
              data-slot="permission-record"
              aria-expanded={reopened}
              aria-label={reopened ? "Hide the request" : "Show the request"}
              onClick={() => setReopened((o) => !o)}
              className="absolute inset-0 cursor-pointer rounded-2xl focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
            />
          </>
        )}
      </div>

      <Fold open={full} ms={MOTION.travel} className={cn(SETTLE, !settled && "[&>*]:overflow-visible!")}>
        <div className="flex flex-col gap-2 px-4 pb-4 empty:hidden">
          {reason && <div className="line-clamp-3 pl-7 text-pretty text-muted-foreground">{reason}</div>}
          {destructive && (
            <div className={cn(ROW, DANGER)}>
              <WarningGlyph className="mt-[3px] size-3.5 justify-self-center" />
              <span>Cannot be undone. It runs once, never by pattern.</span>
            </div>
          )}
          {riskNote && (
            <div className={cn(ROW, loud ? DANGER : WARN)}>
              <WarningGlyph className="mt-[3px] size-3.5 justify-self-center" />
              <span>{riskNote}</span>
            </div>
          )}
        </div>
        {impact && (
          <div data-slot="permission-impact" className="border-t">
            <button
              type="button"
              data-slot="permission-impact-toggle"
              aria-expanded={impactOpen}
              aria-controls={impactId}
              onClick={() => setImpactOpen((o) => !o)}
              className="grid w-full cursor-pointer grid-cols-[1.25rem_minmax(0,1fr)_auto_auto] items-center gap-x-2 px-4 py-3 text-left hover:[&>svg]:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
            >
              <ImpactGlyph kind={impact.kind} className="size-3.5 justify-self-center text-muted-foreground" />
              <span className={cn("truncate", impact.kind === "diff" && "font-mono", impact.kind === "commits" && DANGER)}>{impactHeadline(impact)}</span>
              {impact.kind === "diff" ? (
                <span className="flex flex-none items-center gap-1.5 font-mono text-[12px] tabular-nums">
                  <span className="text-emerald-700 dark:text-emerald-300">+{diffAdds}</span>
                  <span className={DANGER}>−{diffDels}</span>
                </span>
              ) : (
                <span />
              )}
              <Chevron open={impactOpen} />
            </button>
            {/* Folded, not removed: a server render and a search still find what the command would change. */}
            <div
              id={impactId}
              inert={!impactOpen}
              className={cn(
                "grid transition-[grid-template-rows,visibility,opacity] duration-(--kn-dur-glide) ease-(--kn-ease-glide) motion-reduce:transition-none",
                impactOpen ? "grid-rows-[1fr] opacity-100" : "invisible grid-rows-[0fr] opacity-0",
              )}
            >
              <div className="min-h-0 min-w-0 overflow-hidden">
                <ImpactLines impact={impact} />
              </div>
            </div>
          </div>
        )}
      </Fold>

      {/* In the flow, never sticky: pinned, it would cover the command and the warning while Run once stays in reach. */}
      <Fold open={!settled} ms={MOTION.travel} className={cn(SETTLE, !settled && "[&>*]:overflow-visible!")}>
        <div inert={Boolean(settled)} className="rounded-b-2xl border-t bg-card">
          {offered.length > 1 && (
            <div className="px-4 pt-3.5">
              <div className="flex items-center gap-3">
                <SegmentedControl
                  aria-label="Allow for"
                  size="sm"
                  options={offered.map((s) => ({ value: s, label: SCOPE_COPY[s].label, ariaLabel: scopeCopy(s, allowPattern).label }))}
                  value={scope}
                  onValueChange={(v) => setScope(v as PermissionScope)}
                />
                {hotkeys && <span className="ml-auto text-[12px] whitespace-nowrap text-muted-foreground @max-[440px]:hidden">Press 1–{offered.length}</span>}
              </div>
              <p aria-live="polite" className="mt-2 min-h-10 text-pretty text-muted-foreground @[440px]:min-h-5">
                {scopeCopy(scope, allowPattern).explain}
              </p>
            </div>
          )}
          <div data-slot="permission-actions" className="flex flex-wrap items-center justify-end gap-x-4 gap-y-3 px-4 pt-3.5 pb-4">
            <div className="mr-auto flex flex-wrap gap-x-3 text-[12px] text-muted-foreground tabular-nums">
              {left !== null && (
                <span data-slot="permission-expiry" className={cn(left <= 30 && DANGER)} aria-live="off">
                  {expiryLabel(left)}
                </span>
              )}
              {cost && (
                <span data-slot="permission-cost" className={cn(costShare(cost) >= 0.8 && DANGER)}>
                  Run cost ${(cost.spentCents / 100).toFixed(2)} of ${(cost.budgetCents / 100).toFixed(2)}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2 @max-[440px]:ml-auto">
              <Button data-slot="permission-deny" variant="ghost" size="md" className={cn(pressed === "deny" && "scale-[.97]")} onClick={() => decide("deny")}>
                Deny
                {hotkeys && (
                  <Kbd size="sm" className="ml-0.5">
                    Esc
                  </Kbd>
                )}
              </Button>
              {destructive && onAskForPlan && (
                <Button data-slot="permission-plan" variant="ghost" size="md" onClick={askForPlan}>
                  Deny and ask for a plan
                </Button>
              )}
              <Button data-slot="permission-allow" variant={destructive ? "destructive" : "primary"} size="md" className={cn(pressed === "allow" && "scale-[.97]")} onClick={() => decide("allow")}>
                {destructive || scope === "once" ? "Run once" : scope === "session" ? "Allow for session" : "Always allow"}
                {hotkeys && enterAllows(destructive) && (
                  <Kbd size="sm" tone="inverse" className="ml-0.5">
                    ↵
                  </Kbd>
                )}
              </Button>
            </div>
          </div>
        </div>
      </Fold>
    </div>
  );
}
