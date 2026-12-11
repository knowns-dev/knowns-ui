"use client";
/** @registry name="typed-search-demo" type="block" title="Typed search demo" description="A search field that types a list of sample queries in turn while the results under it change with each one. Focus or type and the demo stops: the field is real and filters every sample result. Pauses off screen, with a visible Pause button; reduced motion shows the first query still." */

/**
 * TypedSearchDemo: shows what a search finds by searching. The field types the first query, its results rise in,
 * it holds, deletes, types the next. The results of a query arrive with its last letter and stay while it is deleted,
 * so the area never empties.
 *
 * The field is a real search input. Focus it, or press Pause, and the demo stops; what the visitor types filters
 * every sample result (all the words, as word starts). Clearing the field brings back the last sample query's
 * results. `onQueryChange` reports each query, sample or typed, so a later section can carry it on.
 *
 * Motion (kn-motion): typing is the content (a text animation). A results swap is a few-times change: rows rise 6px
 * and fade in on MOTION.base, staggered from the first row (stagger, 240ms at most). Nothing plays on first render.
 * Off screen, in a hidden tab and under reduced motion it holds; reduced motion shows the first query and its results.
 * Results are announced politely only once the visitor types, so the demo does not talk over the page.
 */
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { stagger } from "@/registry/knowns/lib/knowns/motion";
import { useLive } from "../../illustrations/use-in-view";
import { MarqueeToggle } from "../../marquee/marquee";
import { matchResults, searchTimeline } from "./typed-search-demo-utils";

/** The default result shape. Pass your own type with `renderResult`, `resultText` and `resultKey`. */
export interface SearchDemoResult {
  id: string;
  title: string;
  /** A short second line: where it lives, who, when. */
  meta?: string;
  /** A 20px glyph or thumbnail at the start of the row. */
  icon?: ReactNode;
}

export interface SearchDemoQuery<T> {
  query: string;
  results: T[];
}

export interface TypedSearchDemoProps<T = SearchDemoResult> {
  /** Sample queries in the order they are typed, each with what it finds. */
  queries: SearchDemoQuery<T>[];
  /** Draws one result. Default: a row with the icon, the title and the meta line. */
  renderResult?: (item: T, index: number) => ReactNode;
  /** Text a typed query is matched against. Default: title and meta. */
  resultText?: (item: T) => string;
  /** A stable key per result. Default: `id`. */
  resultKey?: (item: T) => string;
  /** Accessible name of the field. Default "Search". */
  label?: string;
  /** Placeholder once the visitor has cleared the field. */
  placeholder?: string;
  /** Ms a typed query holds before it is deleted. Default 1800. */
  hold?: number;
  /** Shown when a typed query finds nothing. */
  empty?: ReactNode;
  /** Every query on show: a sample one as it lands, or the visitor's own as they type. */
  onQueryChange?: (query: string, source: "sample" | "typed") => void;
  /** Hold the demo. */
  paused?: boolean;
  /** Something at the end of the field, e.g. a shortcut hint or a filter chip. */
  trailing?: ReactNode;
  className?: string;
  /** Class of the results list (a grid of cards, a column of rows). */
  resultsClassName?: string;
}

const anyResult = (r: unknown) => r as Partial<SearchDemoResult>;
const defaultText = (r: unknown) => [anyResult(r).title, anyResult(r).meta].filter(Boolean).join(" ");
const defaultKey = (r: unknown) => String(anyResult(r).id ?? anyResult(r).title ?? "");

function DefaultRow({ item }: { item: SearchDemoResult }) {
  return (
    <div className="flex items-center gap-3 rounded-xl px-3 py-2.5">
      {item.icon && <span className="grid size-5 flex-none place-items-center text-muted-foreground [&_svg]:size-full">{item.icon}</span>}
      <div className="min-w-0">
        <p className="truncate text-[14px] font-medium">{item.title}</p>
        {item.meta && <p className="truncate text-[13px] text-muted-foreground">{item.meta}</p>}
      </div>
    </div>
  );
}

export function TypedSearchDemo<T = SearchDemoResult>({
  queries,
  renderResult,
  resultText = defaultText,
  resultKey = defaultKey,
  label = "Search",
  placeholder = "Search",
  hold = 1800,
  empty = "Nothing matches that yet.",
  onQueryChange,
  paused,
  trailing,
  className,
  resultsClassName,
}: TypedSearchDemoProps<T>) {
  const root = useRef<HTMLDivElement>(null);
  const hint = useId();
  const [userPaused, setUserPaused] = useState(false);
  const [typed, setTyped] = useState<string | null>(null);
  const demoOn = typed === null && !userPaused;
  const { live, reduced } = useLive(root, paused || !demoOn);
  const names = useMemo(() => queries.map((q) => q.query), [queries]);
  const frames = useMemo(() => searchTimeline(names, { hold }), [names, hold]);
  const [at, setAt] = useState(0);
  const frame = frames[at % Math.max(1, frames.length)];
  const next = frames.length > 1 ? frames[(at + 1) % frames.length] : undefined;

  // Advance the script. Each frame waits its own time; the loop wraps to frame 0 (the first query, typed).
  useEffect(() => {
    if (!live || !next) return;
    const t = window.setTimeout(() => setAt((i) => (i + 1) % frames.length), Math.max(16, next.wait));
    return () => window.clearTimeout(t);
  }, [live, next, at, frames.length]);

  const active = frame?.active ?? 0;
  const all = useMemo(() => queries.flatMap((q) => q.results), [queries]);
  const userQuery = typed?.trim() ?? "";
  const shown = userQuery ? matchResults(all, userQuery, resultText, resultKey) : (queries[active]?.results ?? []);
  // The key of the result set: a new set replays the entrance; the same set (a re-render, a delete) does not.
  const setKey = userQuery ? `t:${shown.map(resultKey).join("|")}` : `q:${active}`;
  // The first set is on screen from the first render and never animates; any other set rises in once. The list is
  // keyed by its set, so a re-render with the same set keeps its rows (and does not replay them).
  const [firstKey] = useState(setKey);
  const entering = setKey !== firstKey;

  const report = useRef(onQueryChange);
  useEffect(() => {
    report.current = onQueryChange;
  });
  const lastSample = useRef<number | null>(null);
  useEffect(() => {
    if (typed !== null) return;
    if (lastSample.current === active) return;
    const isFirst = lastSample.current === null;
    lastSample.current = active;
    if (!isFirst) report.current?.(names[active] ?? "", "sample");
  }, [active, typed, names]);

  const text = typed ?? frame?.text ?? "";
  const delays = stagger(Math.max(1, shown.length), "first");

  return (
    <div ref={root} data-slot="typed-search-demo" data-demo={demoOn ? "on" : "off"} className={cn("w-full", className)}>
      <div className="flex h-12 items-center gap-2 rounded-2xl border bg-background pr-2 pl-4 shadow-[0_1px_2px_rgb(0_0_0/.04)] focus-within:border-foreground/30">
        <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4 flex-none text-muted-foreground" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
          <circle cx="7" cy="7" r="4.5" />
          <path d="m10.5 10.5 3 3" />
        </svg>
        <input
          type="search"
          aria-label={label}
          aria-describedby={demoOn ? hint : undefined}
          placeholder={placeholder}
          value={text}
          onFocus={(e) => {
            if (typed === null) {
              setTyped(text);
              const el = e.currentTarget;
              requestAnimationFrame(() => el.select());
            }
          }}
          onChange={(e) => {
            setTyped(e.target.value);
            report.current?.(e.target.value, "typed");
          }}
          className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
        />
        {demoOn && <span aria-hidden="true" className="-ml-2 h-5 w-[2px] flex-none rounded-full bg-foreground/70" />}
        {trailing}
        {typed === null && !reduced && !paused && frames.length > 1 && (
          <MarqueeToggle playing={!userPaused} onToggle={() => setUserPaused((p) => !p)} label="sample searches" className="h-7 px-2.5 text-[12px]" />
        )}
      </div>
      {demoOn && (
        <p id={hint} className="sr-only">
          Sample searches are typing in turn. Focus the field to search yourself.
        </p>
      )}
      <div aria-live={typed !== null ? "polite" : undefined} className="mt-3">
        {shown.length === 0 && userQuery ? (
          <p className="px-3 py-6 text-center text-[14px] text-muted-foreground">{empty}</p>
        ) : (
          <ul key={setKey} className={cn("flex flex-col gap-1", resultsClassName)}>
            {shown.map((item, i) => (
              <li
                key={resultKey(item)}
                className={cn(entering && "animate-[kn-rise_var(--kn-dur)_var(--kn-ease-out)_both,kn-fade-in_var(--kn-dur)_var(--kn-ease-out)_both] motion-reduce:animate-none")}
                style={entering ? { animationDelay: `${delays[i] ?? 0}ms` } : undefined}
              >
                {renderResult ? renderResult(item, i) : <DefaultRow item={item as SearchDemoResult} />}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
