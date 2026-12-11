"use client";
/** @registry part-of="agent-graph" */

import type { ReactNode, Ref } from "react";
import type { Actor, ActorState, Span } from "@/registry/knowns/lib/knowns/types";
import { STATE_LABEL, STATE_TEXT } from "@/registry/knowns/lib/knowns/status";
import { Button } from "../button";

const STATE_BADGE: Record<ActorState, string> = {
  idle: "bg-muted text-muted-foreground",
  busy: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
  blocked: "bg-amber-500/12 text-amber-700 dark:text-amber-300",
  failed: "bg-red-500/12 text-red-700 dark:text-red-300",
  finished: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
};

export interface DetailCardProps {
  actor: Actor;
  state: ActorState;
  /** Newest first. */
  recent: Span[];
  peers: Actor[];
  spansPerMinute: number;
  iconFor: (a: Actor) => ReactNode;
  hueOf: (id: string) => string;
  formatSpend: (n: number) => string;
  closeRef: Ref<HTMLButtonElement>;
  onClose: () => void;
}

/** Default body of the detail popover: header, one-line summary, last spans, rate. */
export function DetailCard({
  actor,
  state,
  recent,
  peers,
  spansPerMinute,
  iconFor,
  hueOf,
  formatSpend,
  closeRef,
  onClose,
}: DetailCardProps) {
  const summary =
    actor.type === "agent" ? (
      <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className={`inline-flex h-5 items-center rounded-full px-2 text-[11.5px] font-medium ${STATE_BADGE[state] ?? STATE_TEXT[state]}`}>
          {STATE_LABEL[state]}
        </span>
        {actor.spend !== undefined && <span className="font-mono text-[12px] font-medium tabular-nums text-foreground">{formatSpend(actor.spend)}</span>}
        {actor.activity && <span className="min-w-0 [overflow-wrap:anywhere]">{actor.activity}</span>}
      </span>
    ) : peers.length ? (
      <>Used by {peers.map((p) => p.label).join(", ")}</>
    ) : null;

  return (
    <>
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="grid size-10 flex-none place-items-center rounded-[10px] border border-border bg-muted/50 font-semibold shadow-[inset_0_1px_0_rgb(255_255_255/.5)] dark:shadow-[inset_0_1px_0_rgb(255_255_255/.06)]"
        >
          <span className="grid size-[55%] place-items-center [&>svg]:size-full">{iconFor(actor)}</span>
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-semibold leading-tight">{actor.label}</div>
          <div className="truncate text-[12.5px] text-muted-foreground first-letter:uppercase">{actor.model ?? actor.type}</div>
        </div>
        <Button
          ref={closeRef}
          variant="ghost"
          size="sm"
          aria-label="Close"
          onClick={onClose}
          className="-mr-1.5 -mt-0.5 self-start"
          icon={
            <svg viewBox="0 0 16 16">
              <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          }
        />
      </div>

      {summary && <p className="mt-3 text-[12.5px] leading-relaxed text-muted-foreground">{summary}</p>}

      {recent.length === 0 ? (
        <p className="mt-3 border-t border-border/70 pt-3 text-[12.5px] text-muted-foreground">No calls yet.</p>
      ) : (
        <ul className="mt-3 border-t border-border/70">
          {recent.map((s) => {
            const out = s.from === actor.id;
            const other = peers.find((p) => p.id === (out ? s.to : s.from));
            const ms = s.endedAt !== undefined ? s.endedAt - s.startedAt : undefined;
            return (
              <li
                key={s.id}
                className="-mx-1.5 flex h-[36px] items-center gap-2 rounded-lg border-b border-border/60 px-1.5 text-[12.5px] transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) last:border-b-0 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted/45"
              >
                <span className="w-3.5 flex-none text-muted-foreground" aria-label={out ? "to" : "from"}>
                  {out ? "→" : "←"}
                </span>
                {other && (
                  <span
                    aria-hidden="true"
                    style={{ ["--hue" as string]: hueOf(other.id) }}
                    className="grid size-[18px] flex-none place-items-center text-[11px] font-semibold text-[var(--hue)] [&>svg]:size-full"
                  >
                    {iconFor(other)}
                  </span>
                )}
                <span className="min-w-0 flex-1 truncate">
                  <span className="font-medium text-foreground">{other?.label ?? "?"}</span>
                  {s.summary && <span className="text-muted-foreground"> · {s.summary}</span>}
                </span>
                <span
                  className={`flex-none font-mono text-[12px] tabular-nums ${
                    !s.outcome
                      ? "text-[color:var(--kn-accent,var(--primary))]"
                      : s.outcome === "failure"
                        ? "font-medium text-red-600 dark:text-red-400"
                        : "text-muted-foreground"
                  }`}
                >
                  {!s.outcome ? "…" : s.outcome === "failure" ? "Failed" : ms !== undefined ? `${ms}ms` : "ok"}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <div className="border-t border-border/70 pt-2.5 text-[12px] tabular-nums text-muted-foreground">
        {spansPerMinute} {spansPerMinute === 1 ? "call" : "calls"} in the last minute
      </div>
    </>
  );
}
