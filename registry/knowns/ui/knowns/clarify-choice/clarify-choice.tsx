"use client";
/** @registry name="clarify-choice" type="ui" title="Clarify choice" description="The agent asks one short question when a request matches more than one thing (two customers called Northgate, three open contracts) and you pick the one you meant. Cards with a detail line, number keys, an optional \"Something else\" field, then it locks on your pick and says what was picked." */

/**
 * ClarifyChoice: a turn in a chat where the agent stops to ask which one you meant. Each option is a card (icon, label,
 * detail, meta on the right). Picking one calls onChoose and locks the card: the pick keeps its ring and a check, the rest
 * fade, and a line under the cards names the pick (with Change when you pass onChange). Keys: arrows move between the cards
 * (a radio group with one tab stop), Enter or Space picks, 1 to 9 pick directly. `other` adds a "Something else" field for
 * an answer that is not in the list. Controlled (`value`) or not (`defaultValue`). It never calls the agent itself.
 */
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { Button } from "../button";
import { Kbd } from "../kbd";
import { moveIndex, shortcutIndex } from "./clarify-choice-utils";

export { moveIndex, shortcutIndex } from "./clarify-choice-utils";

export interface ClarifyOption {
  id: string;
  label: string;
  /** One muted line under the label: where, how big, which contract. */
  detail?: ReactNode;
  /** A short value on the right, e.g. "$128,400 ARR". */
  meta?: ReactNode;
  /** 20px mark before the label: a company tile, an avatar, a file glyph. */
  icon?: ReactNode;
  disabled?: boolean;
}

export interface ClarifyChoiceProps {
  /** The agent's question, one sentence. */
  question: ReactNode;
  /** Two to six options read best. */
  options: ClarifyOption[];
  /** The picked option id, controlled. null or undefined: nothing picked yet. */
  value?: string | null;
  defaultValue?: string | null;
  /** Called once with the picked option. The card locks at once. */
  onChoose?: (id: string, option: ClarifyOption) => void;
  /** Shows Change on the locked card; called when it is pressed. Clear `value` to ask again. */
  onChange?: () => void;
  /** An answer outside the list: a "Something else" field that calls onSubmit with the text. */
  other?: { label?: string; placeholder?: string; onSubmit: (text: string) => void };
  /** The text after the pick. Default "You picked {label}." */
  pickedLabel?: (option: ClarifyOption) => ReactNode;
  /** Number-key hints on the cards and the 1 to 9 keys. Default true. */
  shortcuts?: boolean;
  /** Two cards per row from 480px of container width. Default 2; 1 keeps one column. */
  columns?: 1 | 2;
  disabled?: boolean;
  className?: string;
}

const Check = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-4">
    <path d="M3.5 8.5l3 3 6-7" />
  </svg>
);

export function ClarifyChoice({ question, options, value: valueProp, defaultValue = null, onChoose, onChange, other, pickedLabel = (o) => <>You picked {o.label}.</>, shortcuts = true, columns = 2, disabled = false, className }: ClarifyChoiceProps) {
  const id = useId();
  const [kept, setKept] = useState<string | null>(defaultValue);
  const value = valueProp !== undefined ? valueProp : kept;
  const picked = options.find((o) => o.id === value) ?? null;
  const locked = picked !== null || disabled;
  const [focus, setFocus] = useState(0);
  const [otherOpen, setOtherOpen] = useState(false);
  const [text, setText] = useState("");
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const choose = (i: number) => {
    const o = options[i];
    if (!o || o.disabled || locked) return;
    if (valueProp === undefined) setKept(o.id);
    onChoose?.(o.id, o);
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (locked) return;
    const k = shortcuts ? shortcutIndex(e.key, options.length) : null;
    if (k !== null && (e.target as HTMLElement).tagName !== "INPUT") {
      e.preventDefault();
      choose(k);
      return;
    }
    // Two columns show from 480px of the card's width (the container query on the card).
    const cols = columns === 2 && (e.currentTarget.parentElement?.clientWidth ?? 0) >= 480 ? 2 : 1;
    const next = moveIndex(options.length, focus, e.key, cols);
    if (next === null) return;
    e.preventDefault();
    setFocus(next);
    refs.current[next]?.focus();
  };

  return (
    <div className={cn("@container flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-xs", className)}>
      <p id={`${id}-q`} className="text-[13.5px] leading-snug">
        {question}
      </p>
      <div role="radiogroup" aria-labelledby={`${id}-q`} aria-disabled={locked || undefined} onKeyDown={onKey} className={cn("grid grid-cols-1 gap-2", columns === 2 && "@[480px]:grid-cols-2")}>
        {options.map((o, i) => {
          const on = picked?.id === o.id;
          return (
            <button
              key={o.id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={on}
              aria-disabled={o.disabled || (locked && !on) || undefined}
              tabIndex={locked ? (on ? 0 : -1) : i === focus ? 0 : -1}
              onFocus={() => setFocus(i)}
              onClick={() => choose(i)}
              className={cn(
                "flex min-w-0 items-start gap-2.5 rounded-xl p-3 text-left",
                "transition-[background-color,box-shadow,opacity] duration-(--kn-dur-fast) ease-(--kn-ease-out)",
                on ? "bg-muted/60 shadow-[0_0_0_1.5px_var(--foreground)]" : "shadow-[0_0_0_1px_var(--border)]",
                !locked && !o.disabled && "hover:bg-muted/50",
                locked && !on && "opacity-55",
                o.disabled && "cursor-not-allowed opacity-50",
                locked && "cursor-default",
                focusRing,
              )}
            >
              {o.icon && <span className="mt-px flex size-5 flex-none items-center justify-center [&>svg]:size-4">{o.icon}</span>}
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[13px] font-medium">{o.label}</span>
                  {o.meta && <span className="flex-none text-[12px] text-muted-foreground tabular-nums">{o.meta}</span>}
                </span>
                {o.detail && <span className="text-[12px] leading-snug text-muted-foreground">{o.detail}</span>}
              </span>
              {on ? (
                <span className="mt-px flex-none text-foreground">
                  <Check />
                </span>
              ) : (
                shortcuts && !locked && i < 9 && (
                  <Kbd size="sm" aria-hidden="true" className="mt-px hidden flex-none pointer-fine:inline-flex">
                    {i + 1}
                  </Kbd>
                )
              )}
            </button>
          );
        })}
      </div>

      {picked ? (
        <div className="flex items-center justify-between gap-2" aria-live="polite">
          <p className="text-[12.5px] text-muted-foreground">{pickedLabel(picked)}</p>
          {onChange && (
            <Button variant="quiet" size="xs" onClick={onChange}>
              Change
            </Button>
          )}
        </div>
      ) : (
        other &&
        !disabled &&
        (otherOpen ? (
          <form
            className="flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const t = text.trim();
              if (t) other.onSubmit(t);
            }}
          >
            <input
              autoFocus
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && setOtherOpen(false)}
              aria-label={other.label ?? "Something else"}
              placeholder={other.placeholder ?? "Say which one you meant"}
              className={cn("h-8 min-w-0 flex-1 rounded-[9px] bg-transparent px-2.5 text-[13.5px] shadow-[0_0_0_1px_var(--border)] outline-none placeholder:text-muted-foreground", focusRing)}
            />
            <Button size="sm" type="submit" disabled={!text.trim()}>
              Send
            </Button>
          </form>
        ) : (
          <div>
            <Button variant="quiet" size="xs" onClick={() => setOtherOpen(true)}>
              {other.label ?? "Something else"}
            </Button>
          </div>
        ))
      )}
    </div>
  );
}

export default ClarifyChoice;
