/** @registry part-of="agent-cursors" */
/**
 * The look of an agent's live pointer, shared by Agent Cursors (documents and tables) and the AI whiteboard: the
 * arrow and the name pill with a status line. They draw only; the caller positions them.
 */
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";

const HAIRLINE = "[border-color:color-mix(in_srgb,var(--foreground)_9%,transparent)]";

export type PointerKind = "arrow" | "ibeam" | "crosshair";

/**
 * The pointer, hot spot on the point it is placed at. `arrow` (default; tip offset by -2px so it sits on the point),
 * `ibeam` while typing (centred on the caret's foot), `crosshair` while drawing or resizing. A soft shadow keeps it
 * crisp on any surface.
 */
export function CursorPointer({ color, kind = "arrow", className }: { color: string; kind?: PointerKind; className?: string }) {
  if (kind === "ibeam")
    return (
      <svg width="12" height="22" viewBox="0 0 12 22" className={cn("-translate-x-[6px] -translate-y-[19px] drop-shadow-[0_1px_1.5px_rgb(0_0_0/0.25)]", className)} aria-hidden>
        <path d="M2.5 1.5h2.2c.6 0 1 .3 1.3.7.3-.4.7-.7 1.3-.7h2.2M6 2.4v17.2M2.5 20.5h2.2c.6 0 1-.3 1.3-.7.3.4.7.7 1.3.7h2.2" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" />
        <path d="M2.5 1.5h2.2c.6 0 1 .3 1.3.7.3-.4.7-.7 1.3-.7h2.2M6 2.4v17.2M2.5 20.5h2.2c.6 0 1-.3 1.3-.7.3.4.7.7 1.3.7h2.2" fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  if (kind === "crosshair")
    return (
      <svg width="20" height="20" viewBox="0 0 20 20" className={cn("-translate-x-[10px] -translate-y-[10px] drop-shadow-[0_1px_1.5px_rgb(0_0_0/0.25)]", className)} aria-hidden>
        <path d="M10 1.5v6M10 12.5v6M1.5 10h6M12.5 10h6" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" />
        <path d="M10 1.5v6M10 12.5v6M1.5 10h6M12.5 10h6" fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  return (
    <svg width="20" height="22" viewBox="0 0 20 22" className={cn("-translate-x-[2px] -translate-y-[2px] drop-shadow-[0_1px_2px_rgb(0_0_0/0.2)]", className)} aria-hidden>
      <path d="M2.5 2 17.5 10.4l-6.6 1.7-3.3 6.9z" fill={color} stroke="white" strokeWidth="1" strokeLinejoin="round" />
    </svg>
  );
}

export interface CursorTagProps extends Omit<ComponentProps<"div">, "children"> {
  /** The agent's name. */
  name: string;
  /** What it is doing, in a few words: "thinking", "adding notes". */
  status?: ReactNode;
  color: string;
  /** Greys the dot, for an agent that stepped away. */
  away?: boolean;
  /** Shown after the status, such as a spend. */
  trailing?: ReactNode;
  /** The agent's mark before its name, e.g. actorIcon(actor). */
  icon?: ReactNode;
  /** A short mono line under the status naming what it touches, e.g. `edit <p> "Step 2 asks…"`. Truncated. */
  detail?: ReactNode;
}

/** The name pill: a live dot in the agent's colour, the name, and a status line under it. */
export function CursorTag({ name, status, color, away, trailing, icon, detail, className, ...rest }: CursorTagProps) {
  return (
    <div
      className={cn(
        "flex max-w-[196px] flex-col rounded-xl border border-border bg-popover/95 px-2.5 py-1.5 text-popover-foreground shadow-[0_6px_18px_-6px_rgb(0_0_0/.24),inset_0_1px_0_rgb(255_255_255/.14)] backdrop-blur-md",
        HAIRLINE,
        className,
      )}
      {...rest}
    >
      <span className="flex items-center gap-1.5 text-[11.5px] leading-4 font-semibold tracking-[-0.01em]">
        <span
          className={cn("size-1.5 flex-none rounded-full", !away && "animate-[kn-breathe_2s_var(--kn-ease-inout)_infinite] motion-reduce:animate-none")}
          style={{ background: away ? "var(--muted-foreground)" : color }}
        />
        {icon ? <span className="grid size-3.5 flex-none place-items-center [&>svg]:size-full">{icon}</span> : null}
        <span className="truncate">{name}</span>
      </span>
      {(status || trailing) && (
        <span className="flex gap-1 pl-3 text-[11px] leading-4 whitespace-nowrap text-muted-foreground tabular-nums">
          <span className="truncate">{status}</span>
          {trailing}
        </span>
      )}
      {detail ? <span className="truncate pl-3 font-mono text-[10.5px] leading-4 text-muted-foreground/80">{detail}</span> : null}
    </div>
  );
}
