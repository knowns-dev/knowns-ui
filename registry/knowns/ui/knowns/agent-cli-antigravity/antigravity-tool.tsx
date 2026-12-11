"use client";
/** @registry part-of="agent-cli-antigravity" */

import { useState } from "react";
import { CliToolCall, type CliToolCallProps } from "../agent-cli-core/agent-cli-core";

export interface AntigravityToolProps extends Omit<CliToolCallProps, "preset"> {
  /** Show the output under the row. Off by default: the CLI folds it and says how to open it. */
  expanded?: boolean;
}

/** An antigravity-like run: ● and the bold verb, the target in brackets, and the output folded behind "(ctrl+o to expand)". */
export function AntigravityTool({ expanded, output, ...props }: AntigravityToolProps) {
  const [localExpanded, setLocalExpanded] = useState(false);
  const isExpanded = expanded ?? localExpanded;
  const folded = Boolean(output) && !isExpanded;
  const interactive = expanded === undefined;
  return (
    <CliToolCall
      {...props}
      output={folded ? undefined : output}
      renderArgs={(args) => (
        <>
          <span className="min-w-0 [overflow-wrap:anywhere]">({args})</span>
          {folded &&
            (interactive ? (
              <>
                {" "}
                <button
                  type="button"
                  onClick={() => setLocalExpanded(true)}
                  className="inline-flex items-baseline rounded-[4px] px-1 text-[var(--cli-dim)] outline-none transition-[color,background-color,transform] duration-(--kn-dur-fast) ease-(--kn-ease-out) motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[color-mix(in_srgb,var(--cli-fg)_8%,transparent)] [@media(hover:hover)_and_(pointer:fine)]:hover:text-[var(--cli-fg)] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--cli-accent)]/60 active:scale-[.97]"
                >
                  (ctrl+o to expand)
                </button>
              </>
            ) : (
              <span className="text-[var(--cli-dim)]"> (ctrl+o to expand)</span>
            ))}
        </>
      )}
      preset="antigravity-like"
    />
  );
}
