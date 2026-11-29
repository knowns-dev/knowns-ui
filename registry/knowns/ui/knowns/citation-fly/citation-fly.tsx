"use client";
/** @registry name="citation-fly" type="ui" title="Citation fly" description="An answer with numbered citations where a picked [n] flies on an arc to its source card, which lands with a small pop and a flash; going back flies it home and returns focus to the chip. Sources sit beside the answer, or under it on a narrow screen." */

/**
 * CitationFly: an answer and its sources, with the link between them drawn in motion. Picking a [n] chip marks its source
 * at once (state first), then a copy of the chip flies on an arc to the source's number and the card lands: a small
 * pop and a flash. "Back" (or Escape on the card) flies it home and focuses the chip again.
 *
 * Motion: the flight is travel across the component (280 to 560ms by distance, ease in-out, the chip lifts to 1.06 at
 * most mid-air); the landing is the motion lib's flash plus a 1.5% pop. A new pick cancels a flight in the air.
 * Reduced motion: no flight, no pop; the card is marked and focused at once.
 */
import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { EASE, Flash, MotionStyle, prefersReducedMotion } from "@/registry/knowns/lib/knowns/motion";
import { flightFrames, flightMs, parseCited, type Point } from "./citation-fly-utils";

export { arcAt, arcControl, arcLift, flightFrames, flightMs, parseCited, type CitedPart, type Point } from "./citation-fly-utils";

export interface FlySource {
  id: string;
  title: string;
  /** Shown on the card and on the flying chip, e.g. "docs.fieldnotes.example". */
  domain: string;
  url?: string;
  /** The passage the answer leans on. */
  quote?: string;
  /** A short line under the title, e.g. "Updated 12 Nov". */
  meta?: string;
}

export interface CitationFlyProps {
  /** The answer, with markers like [1] or [1, 3] numbered in the order of `sources`. */
  text: string;
  sources: FlySource[];
  /** The picked source number (1-based), or null. Controlled when set. */
  active?: number | null;
  defaultActive?: number | null;
  onActiveChange?: (n: number | null) => void;
  /** The heading over the sources. Default "Sources". */
  sourcesLabel?: string;
  className?: string;
}

const CSS = `
@keyframes kn-cf-land { 0% { transform: scale(1); } 45% { transform: scale(1.015); } 100% { transform: scale(1); } }
.kn-cf-land { animation: kn-cf-land var(--kn-dur-slow, 280ms) ${EASE.spring} both; }
`;

type Flight = { n: number; dir: "out" | "home"; id: number };

export function CitationFly({ text, sources, active: activeProp, defaultActive = null, onActiveChange, sourcesLabel = "Sources", className }: CitationFlyProps) {
  const ids = useId();
  const [own, setOwn] = useState<number | null>(defaultActive);
  const active = activeProp !== undefined ? activeProp : own;
  const parts = parseCited(text, sources.length);
  const root = useRef<HTMLDivElement>(null);
  const flyer = useRef<HTMLSpanElement>(null);
  const chips = useRef(new Map<string, HTMLButtonElement>());
  const cards = useRef(new Map<number, HTMLLIElement>());
  const from = useRef<string | null>(null);
  const [flight, setFlight] = useState<Flight | null>(null);
  const [landed, setLanded] = useState<{ n: number; k: number }>({ n: 0, k: 0 });
  const [homed, setHomed] = useState<{ key: string; k: number }>({ key: "", k: 0 });
  const seq = useRef(0);

  const set = (n: number | null) => {
    if (activeProp === undefined) setOwn(n);
    onActiveChange?.(n);
  };

  const go = (n: number, chipKey: string) => {
    if (active === n) return back();
    from.current = chipKey;
    set(n);
    const card = cards.current.get(n);
    card?.scrollIntoView({ block: "nearest" });
    card?.focus({ preventScroll: true });
    if (prefersReducedMotion()) return;
    setFlight({ n, dir: "out", id: ++seq.current });
  };

  const back = () => {
    const n = active;
    const key = from.current ?? [...chips.current.keys()].find((k) => chips.current.get(k)?.dataset.n === String(n));
    set(null);
    if (!key) return;
    const chip = chips.current.get(key);
    chip?.focus({ preventScroll: true });
    if (n == null || prefersReducedMotion()) return;
    from.current = key;
    setFlight({ n, dir: "home", id: ++seq.current });
  };

  // Fly once the flyer is in the DOM: measure both ends against the root, then animate. A new flight cancels this one.
  useLayoutEffect(() => {
    const el = flyer.current;
    const box = root.current?.getBoundingClientRect();
    if (!flight || !el || !box) return;
    const chip = from.current ? chips.current.get(from.current) : undefined;
    const badge = cards.current.get(flight.n)?.querySelector<HTMLElement>("[data-cf-badge]");
    // An end is gone (the chip or card unmounted): drop the flight.
    const drop = () => setFlight(null);
    if (!chip || !badge) return drop();
    const at = (r: DOMRect): Point => ({ x: r.left - box.left, y: r.top - box.top });
    const a = at(chip.getBoundingClientRect());
    const b = at(badge.getBoundingClientRect());
    const [p, q] = flight.dir === "out" ? [a, b] : [b, a];
    const anim = el.animate(flightFrames(p, q), { duration: flightMs(p, q), easing: EASE.inOut, fill: "both" });
    anim.finished.catch(() => {}); // a cancelled flight is not an error
    const done = () => {
      setFlight((f) => (f?.id === flight.id ? null : f));
      if (flight.dir === "out") setLanded((l) => ({ n: flight.n, k: l.k + 1 }));
      else if (from.current) setHomed((h) => ({ key: from.current!, k: h.k + 1 }));
    };
    anim.onfinish = done;
    return () => {
      anim.onfinish = null;
      anim.cancel();
    };
  }, [flight]);

  const onCardKey = (e: KeyboardEvent) => {
    if (e.key === "Escape" && active != null) {
      e.preventDefault();
      back();
    }
  };
  const flying = flight ? sources[flight.n - 1] : undefined;

  return (
    <div ref={root} className={cn("@container relative", className)}>
      <MotionStyle />
      <style href="kn-citation-fly" precedence="default">
        {CSS}
      </style>
      <div className="grid gap-4 @[44rem]:grid-cols-[minmax(0,1fr)_17rem] @[44rem]:gap-6">
        <p className="text-[14px] leading-[1.7]">
          {parts.map((p, i) =>
            p.kind === "text" ? (
              <span key={i}>{p.text}</span>
            ) : (
              <Flash key={p.key} value={homed.key === p.key ? homed.k : 0} className="rounded-[5px]">
                <button
                  ref={(el) => {
                    if (el) chips.current.set(p.key, el);
                    else chips.current.delete(p.key);
                  }}
                  type="button"
                  data-n={p.n}
                  aria-label={`Source ${p.n}: ${sources[p.n - 1]?.title}`}
                  aria-controls={`${ids}-s${p.n}`}
                  aria-pressed={active === p.n}
                  onClick={() => go(p.n, p.key)}
                  className={cn(
                    "mx-0.5 inline-flex h-[18px] min-w-[18px] translate-y-[-1px] items-center justify-center rounded-[5px] px-1 align-middle text-[11px] font-medium tabular-nums transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out)",
                    active === p.n ? "bg-foreground text-background" : "bg-muted text-muted-foreground hover:bg-foreground/10 hover:text-foreground",
                    focusRing,
                  )}
                >
                  {p.n}
                </button>
              </Flash>
            ),
          )}
        </p>

        <section aria-labelledby={`${ids}-h`} className="flex min-w-0 flex-col gap-2">
          <h3 id={`${ids}-h`} className="text-[12.5px] font-medium text-muted-foreground">
            {sourcesLabel} · {sources.length}
          </h3>
          <ol className="flex flex-col gap-2">
            {sources.map((s, i) => {
              const n = i + 1;
              const on = active === n;
              return (
                <li
                  key={s.id}
                  id={`${ids}-s${n}`}
                  ref={(el) => {
                    if (el) cards.current.set(n, el);
                    else cards.current.delete(n);
                  }}
                  tabIndex={on ? -1 : undefined}
                  aria-current={on ? "true" : undefined}
                  onKeyDown={onCardKey}
                  className={cn(
                    "relative rounded-xl border bg-card outline-none transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out)",
                    on ? "border-foreground/45" : "",
                  )}
                >
                  <div key={landed.n === n ? landed.k : 0} className={cn("rounded-xl", landed.n === n && landed.k > 0 && "kn-cf-land")}>
                    <Flash value={landed.n === n ? landed.k : 0} className="flex flex-col gap-1 rounded-xl px-3.5 py-3">
                      <span className="flex items-start gap-2">
                        <span data-cf-badge className={cn("inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-[5px] px-1 text-[11px] font-medium tabular-nums", on ? "bg-foreground text-background" : "bg-muted text-muted-foreground")}>
                          {n}
                        </span>
                        <span className="flex min-w-0 flex-col">
                          {s.url ? (
                            <a href={s.url} target="_blank" rel="noreferrer" className={cn("truncate text-[13px] font-medium hover:underline", focusRing)}>
                              {s.title}
                            </a>
                          ) : (
                            <span className="truncate text-[13px] font-medium">{s.title}</span>
                          )}
                          <span className="truncate text-[12px] text-muted-foreground">
                            {s.domain}
                            {s.meta ? ` · ${s.meta}` : ""}
                          </span>
                        </span>
                      </span>
                      {s.quote ? <span className={cn("pl-[26px] text-[12.5px] leading-[1.5] text-muted-foreground", on ? "" : "line-clamp-2")}>“{s.quote}”</span> : null}
                      {on ? (
                        <button type="button" onClick={back} className={cn("ml-[26px] self-start rounded-[7px] px-1.5 py-0.5 text-[12px] font-medium text-muted-foreground transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-muted hover:text-foreground", focusRing)}>
                          Back to the answer
                        </button>
                      ) : null}
                    </Flash>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      </div>

      {flight && flying ? (
        <span ref={flyer} aria-hidden="true" className="pointer-events-none absolute top-0 left-0 z-10 inline-flex h-[18px] items-center gap-1 rounded-[5px] bg-foreground px-1 text-[11px] font-medium whitespace-nowrap text-background shadow-md" style={{ transform: "translate(-9999px, 0)" }}>
          <span className="tabular-nums">{flight.n}</span>
          <span className="max-w-[10rem] truncate opacity-80">{flying.domain}</span>
        </span>
      ) : null}
    </div>
  );
}

export default CitationFly;
