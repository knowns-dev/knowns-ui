"use client";
/** @registry part-of="agent-cli-grok" */

import type { ReactNode } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { formatTokens, Own, PAD, spinnerFrame, useCliLook } from "../agent-cli-core/agent-cli-core";

export interface GrokStatusProps {
  branch?: string;
  cwd?: string;
  /** MCP servers up so far; a spinner and MCP (n/total) while some are still starting. */
  mcp?: { ready: number; total: number };
  /** Context used of the window, as 1.3k / 256k. */
  context?: { used: number; limit: number };
  /** Anything else on the right, after the context. */
  meta?: ReactNode;
}

/** The grok-like top bar: branch and folder on the left; MCP servers starting, context used and your own meta on the right. */
export function GrokStatus({ branch, cwd, mcp, context, meta }: GrokStatusProps) {
  const look = useCliLook("grok-like");
  const { skin, t } = look;
  const right = [
    mcp && mcp.ready < mcp.total && (
      <span key="mcp">
        {spinnerFrame(t, skin.spinner)} MCP ({mcp.ready}/{mcp.total})
      </span>
    ),
    context && (
      <span key="ctx">
        {formatTokens(context.used)} / {formatTokens(context.limit)}
      </span>
    ),
    meta && <span key="meta">{meta}</span>,
  ].filter(Boolean);
  return (
    <Own look={look} className="p-0">
      <header data-role="status-bar" className={cn(PAD, "flex min-w-0 items-center gap-[1ch] pt-2 text-[var(--cli-dim)]")}>
        {cwd && branch && <span className="flex-none text-[var(--cli-muted)]">{branch}</span>}
        {cwd && <span className="min-w-0 truncate">{cwd}</span>}
        {right.length > 0 && (
          <span className="ml-auto flex flex-none items-center gap-[1ch] tabular-nums">
            {right.map((r, i) => (
              <span key={i} className="contents">
                {i > 0 && <span aria-hidden>│</span>}
                {r}
              </span>
            ))}
          </span>
        )}
      </header>
    </Own>
  );
}
