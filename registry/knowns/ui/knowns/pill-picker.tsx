"use client";
/** @registry name="pill-picker" type="ui" title="Pill Picker" description="A compact property pill that opens a searchable picker: status, priority, assignee, labels or a date. Single or multiple choice, create from the search, quick date picks." */
/**
 * A property as a small pill ("Status: In progress") that opens a menu right under it. Options: a search field keeps
 * focus while the arrow keys, Home and End move through the list (aria-activedescendant), Enter picks, and with
 * `multiple` the menu stays open and each pick toggles. With `onCreate`, typed text that is not an option can be
 * created. Dates: quick picks (Today, Tomorrow, Next week) above a calendar, and Clear. Escape closes the menu first,
 * so a dialog or popover around the pill stays open.
 */
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { Calendar } from "./calendar/calendar";
import { filterOptions } from "./combobox";
import { MenuCheck } from "./menu";
import { Popover } from "./popover";
import { canCreate, datePresets, dateSummary, isLate, moveActive, pillSummary, shortDate, startOfDay, toggleIn, type PillOption as PillOptionBase } from "./pill-picker-utils";

export { pillSummary, dateSummary, datePresets } from "./pill-picker-utils";

export interface PillOption extends PillOptionBase {
  /** A 14px glyph before the label, in the menu and in the pill once it is chosen (a status ring, an avatar). */
  icon?: ReactNode;
}

interface Common {
  /** What the pill sets: "Status", "Labels", "Due date". The pill is named "<label>: <what is chosen>". */
  label: string;
  /** The pill's glyph while the choice has none of its own. */
  icon?: ReactNode;
  /** What the pill says while nothing is chosen. Default: the label. */
  emptyText?: string;
  /** 24 or 28px high. Default "md" (28). */
  size?: "sm" | "md";
  /** Hide the label text and show only the glyph while nothing is chosen (a dense row). */
  iconOnly?: boolean;
  disabled?: boolean;
  /** Controls the menu. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  align?: "start" | "center" | "end";
  /** Shown in the pill instead of its own summary, such as a day with its weekday. */
  display?: ReactNode;
  /** Said after the label instead of the summary: pass it with `display`, so the name matches what is seen. */
  spoken?: string;
  className?: string;
}

export interface PillOptionsProps extends Common {
  kind?: "options";
  options: PillOption[];
  /** The chosen values: one for a single choice, any number with `multiple`. */
  value: string[];
  onChange: (value: string[]) => void;
  multiple?: boolean;
  /** Offers Create "<text>" when the typed text is not an option. */
  onCreate?: (text: string) => void;
  /** Search field placeholder. Default "<label>...". */
  searchPlaceholder?: string;
  /** Shown when nothing matches. Default "No results". */
  noMatchText?: string;
  /** The options are loading. */
  loading?: boolean;
}

export interface PillDateProps extends Common {
  kind: "date";
  value: Date | null;
  onChange: (value: Date | null) => void;
  min?: Date;
  max?: Date;
  /** A past date reads red ("Due date" pills). Default false. */
  lateIsWarning?: boolean;
  /** The quick picks; default Today, Tomorrow, Next week, In two weeks. An empty array hides them. */
  presets?: { label: string; date: Date }[];
  /** "Today" for the summary and the presets. Default: now. */
  now?: Date;
}

export type PillPickerProps = PillOptionsProps | PillDateProps;

const SIZE = { sm: "h-6 gap-1 px-2 text-[12px]", md: "h-7 gap-1.5 px-2.5 text-[12.5px]" };
const ROW = "flex h-8 cursor-default items-center gap-2 rounded-[7px] px-2 text-[13px] [&_svg]:size-3.5 [&_svg]:flex-none";
const ACTIVE = "bg-[color-mix(in_srgb,var(--foreground)_7%,transparent)]";

function Pill({ label, summary, display, spoken, lead, empty, late, size = "md", iconOnly, disabled, className, ...rest }: { label: string; summary: string; display?: ReactNode; spoken?: string; lead?: ReactNode; empty: boolean; late?: boolean; size?: "sm" | "md"; iconOnly?: boolean; disabled?: boolean; className?: string } & Record<string, unknown>) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={`${label}: ${spoken ?? (empty ? "none" : summary)}`}
      data-pill={label}
      {...rest}
      className={cn(
        "inline-flex max-w-56 flex-none items-center rounded-full bg-card text-foreground shadow-[0_0_0_1px_var(--border)] transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-[color-mix(in_srgb,var(--foreground)_5%,var(--card))] disabled:cursor-not-allowed disabled:opacity-50 aria-expanded:bg-[color-mix(in_srgb,var(--foreground)_6%,var(--card))] [&_svg]:size-3.5 [&_svg]:flex-none",
        SIZE[size],
        empty && display === undefined && "text-muted-foreground",
        late && "text-red-700 dark:text-red-300",
        iconOnly && empty && "w-7 justify-center px-0",
        focusRing,
        className,
      )}
    >
      {lead && <span className="grid size-3.5 flex-none place-items-center [&>*]:max-h-full [&>*]:max-w-full">{lead}</span>}
      {!(iconOnly && empty) && <span className="min-w-0 truncate">{display ?? summary}</span>}
    </button>
  );
}

function OptionsPicker(p: PillOptionsProps) {
  const { label, options, value, onChange, multiple = false, icon, emptyText, noMatchText = "No results", loading = false, onCreate, searchPlaceholder, size, iconOnly, disabled, align = "start", className } = p;
  const [own, setOwn] = useState(false);
  const open = p.open ?? own;
  const setOpen = (v: boolean) => {
    if (p.open === undefined) setOwn(v);
    p.onOpenChange?.(v);
  };
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const trigger = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const optionId = (i: number) => `${listId}-o${i}`;

  const shown = useMemo(() => filterOptions(options, query), [options, query]);
  const typed = query.trim();
  const create = canCreate(options, query, Boolean(onCreate));
  const rows: { value: string; option?: PillOption; disabled?: boolean }[] = [...shown.map((o) => ({ value: o.value, option: o, disabled: o.disabled })), ...(create ? [{ value: "\u0000create" }] : [])];

  // Each opening starts from an empty search, on the chosen option. Only on opening: options may refresh while open.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setQuery("");
      setActive(Math.max(0, options.findIndex((o) => o.value === value[0])));
    }
  }

  useEffect(() => {
    if (open) document.getElementById(`${listId}-o${active}`)?.scrollIntoView?.({ block: "nearest" });
  }, [open, active, listId]);

  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };

  const pick = (row: (typeof rows)[number] | undefined) => {
    if (!row || row.disabled) return;
    if (!row.option) {
      onCreate?.(typed);
      setQuery("");
      if (!multiple) close();
      return;
    }
    if (multiple) onChange(toggleIn(value, row.value));
    else {
      onChange([row.value]);
      close();
    }
  };

  const onKey = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    const next = moveActive(rows, active, e.key);
    if (next !== null) {
      e.preventDefault();
      setActive(next);
    } else if (e.key === "Enter") {
      // Enter belongs to the menu: it never reaches a form or a Mod-Enter around the pill.
      e.preventDefault();
      e.stopPropagation();
      if (e.metaKey || e.ctrlKey || e.nativeEvent.isComposing) return;
      pick(rows[Math.min(active, rows.length - 1)]);
    }
  };

  const chosen = value.length === 1 ? options.find((o) => o.value === value[0]) : undefined;
  const summary = pillSummary(options, value, emptyText ?? label);

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      aria-label={label}
      align={align}
      className="w-64 p-1.5"
      trigger={<Pill ref={trigger} label={label} summary={summary} display={p.display} spoken={p.spoken} lead={chosen?.icon ?? icon} empty={value.length === 0} size={size} iconOnly={iconOnly} disabled={disabled} className={className} />}
    >
      <input
        type="text"
        role="combobox"
        aria-label={`Search ${label.toLowerCase()}`}
        aria-expanded
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={rows.length > 0 ? optionId(Math.min(active, rows.length - 1)) : undefined}
        placeholder={searchPlaceholder ?? `${label}...`}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
        }}
        onKeyDown={onKey}
        className="mb-1 h-8 w-full rounded-[7px] border-0 bg-transparent px-2 text-[13px] outline-none placeholder:text-muted-foreground"
      />
      <div className="mx-1 mb-1 h-px bg-border" aria-hidden />
      <div id={listId} role="listbox" aria-label={label} aria-multiselectable={multiple || undefined} className="max-h-64 overflow-y-auto">
        {rows.map((row, i) => {
          const selected = row.option ? value.includes(row.value) : false;
          return (
            <div
              key={row.value}
              id={optionId(i)}
              role="option"
              aria-selected={selected}
              aria-disabled={row.disabled || undefined}
              data-active={i === active || undefined}
              onMouseDown={(e) => e.preventDefault()}
              onMouseMove={() => !row.disabled && setActive(i)}
              onClick={() => pick(row)}
              className={cn(ROW, i === active && !row.disabled && ACTIVE, row.disabled && "opacity-50")}
            >
              {row.option ? (
                <>
                  {row.option.icon && <span className="grid size-4 flex-none place-items-center">{row.option.icon}</span>}
                  <span className="min-w-0 flex-1 truncate">
                    {row.option.label}
                    {row.option.supportingText && <span className="ml-1.5 text-[11.5px] text-muted-foreground">{row.option.supportingText}</span>}
                  </span>
                  {selected && <MenuCheck className="ml-auto" />}
                </>
              ) : (
                <>
                  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
                    <path d="M8 3.5v9M3.5 8h9" />
                  </svg>
                  <span className="min-w-0 flex-1 truncate">
                    Create <span className="font-medium">&ldquo;{typed}&rdquo;</span>
                  </span>
                </>
              )}
            </div>
          );
        })}
      </div>
      {rows.length === 0 && <p className="px-2 py-2 text-[13px] text-muted-foreground">{loading ? "Loading..." : noMatchText}</p>}
    </Popover>
  );
}

function DatePicker(p: PillDateProps) {
  const { label, value, onChange, icon, emptyText, size, iconOnly, disabled, align = "start", min, max, lateIsWarning = false, className } = p;
  const [own, setOwn] = useState(false);
  const open = p.open ?? own;
  const setOpen = (v: boolean) => {
    if (p.open === undefined) setOwn(v);
    p.onOpenChange?.(v);
  };
  const trigger = useRef<HTMLButtonElement>(null);
  // "Now" is read when the pill renders on the client; pass `now` for a fixed day (tests, SSR).
  const [clientNow] = useState(() => new Date());
  const now = p.now ?? clientNow;
  const presets = p.presets ?? datePresets(now);
  const summary = value ? dateSummary(value, now) : (emptyText ?? label);
  const late = lateIsWarning && value !== null && isLate(value, now);

  const choose = (d: Date | null) => {
    onChange(d ? startOfDay(d) : null);
    setOpen(false);
    trigger.current?.focus();
  };
  const outside = (d: Date) => (min !== undefined && startOfDay(d) < startOfDay(min)) || (max !== undefined && startOfDay(d) > startOfDay(max));

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      aria-label={label}
      align={align}
      className="w-auto p-1.5"
      trigger={<Pill ref={trigger} label={label} summary={summary} display={p.display} spoken={p.spoken} lead={icon} empty={value === null} late={late} size={size} iconOnly={iconOnly} disabled={disabled} className={className} />}
    >
      {presets.length > 0 && (
        <div role="group" aria-label="Quick picks" className="flex flex-col">
          {presets.map((preset) => (
            <button key={preset.label} type="button" disabled={outside(preset.date)} onClick={() => choose(preset.date)} className={cn(ROW, "w-full text-left hover:bg-[color-mix(in_srgb,var(--foreground)_7%,transparent)] disabled:opacity-50", focusRing)}>
              <span className="flex-1">{preset.label}</span>
              <span className="text-[11.5px] text-muted-foreground">{shortDate(preset.date)}</span>
            </button>
          ))}
          <div className="mx-1 my-1 h-px bg-border" aria-hidden />
        </div>
      )}
      <Calendar mode="single" value={value ? { from: value, to: value } : null} onComplete={(r) => r.from && choose(r.from)} min={min} max={max} autoFocus={presets.length === 0} className="px-1" />
      {value && (
        <>
          <div className="mx-1 my-1 h-px bg-border" aria-hidden />
          <button type="button" onClick={() => choose(null)} className={cn(ROW, "w-full text-muted-foreground hover:bg-[color-mix(in_srgb,var(--foreground)_7%,transparent)] hover:text-foreground", focusRing)}>
            Clear {label.toLowerCase()}
          </button>
        </>
      )}
    </Popover>
  );
}

/** A property pill that opens a searchable picker, for options or a date. */
export function PillPicker(props: PillPickerProps) {
  return props.kind === "date" ? <DatePicker {...props} /> : <OptionsPicker {...props} />;
}

export default PillPicker;
