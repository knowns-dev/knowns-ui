"use client";
/** @registry name="release-path" type="block" title="Release path" description="A year of releases on one fine line that draws itself as the page scrolls: mile markers for every month, each release on its date, and the release the line has reached shown as what actually shipped (a small diff, the shipped UI piece or a before and after number) at a readable size. Pick a version on the line to jump to it. A vertical line with every artefact inline on phones and under reduced motion." */
/**
 * ReleasePath: changelog entries, oldest first, as stops on one line through time.
 *
 * Desktop (640px and wider, at least 560px tall, motion allowed): a track `1 + scrollLength` viewports tall with a
 * sticky stage. The scroll draws a 1px line from the first release to the last, past a mile marker for each month;
 * a rider dot leads it. The release the line last reached is the exhibit above the line: its version, what it is and
 * its artefact (a diff, the UI piece that shipped, a before and after number). The stage opens on the first release,
 * so it is never empty. Every release on the line is a button that jumps the scroll to it; the counter shows the
 * metric at that release.
 *
 * Phone, reduced motion, short screens and the server: a vertical line with every release and its artefact inline.
 * Tapping a release selects it and the counter follows. On a phone with motion the line fills as the list passes.
 */
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { TickNumber } from "@/registry/knowns/lib/knowns/motion";
import { scrollStageTo, useReducedScroll, useScrollStage, useScrollStep, type ScrollStageOptions } from "@/registry/knowns/lib/knowns/scroll-stage";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { changeTagClass, changeTagLabel, type ChangelogEntry } from "../content/changelog-feed";
import { formatDate } from "../content/content-utils";
import { compareWidths, drawnAt, jumpProgress, mileMarkers, reachThresholds, stopFractions } from "./release-path-utils";

export interface ReleasePathMetric {
  /** What the counter counts, e.g. "Teams on the new runtime". */
  label: string;
  /** One value per entry: the count once that release is reached. */
  values: number[];
  /** Format the number, e.g. (n) => n.toLocaleString(). */
  format?: (n: number) => string;
}

/** One line of a small diff. */
export interface ReleaseDiffLine {
  /** "+" added, "-" removed, " " context. */
  t: "+" | "-" | " ";
  text: string;
}

/** What actually shipped, shown at a readable size when the line reaches the release. */
export type ReleaseArtifact =
  /** A few lines of the change. Five to nine read best. */
  | { kind: "diff"; file: string; lines: ReleaseDiffLine[] }
  /** A number that moved: the bars compare before and after. */
  | { kind: "number"; label: string; before: number; after: number; format?: (n: number) => string; note?: ReactNode }
  /** The UI piece that shipped, rendered: a real part from your app. */
  | { kind: "ui"; node: ReactNode; caption?: ReactNode };

/** A changelog entry, with what shipped. */
export interface ReleasePathEntry extends ChangelogEntry {
  artifact?: ReleaseArtifact;
}

export interface ReleasePathProps {
  /** Releases in path order, OLDEST FIRST (the reverse of a changelog feed). Two to six read best. */
  entries: ReleasePathEntry[];
  /** A heading above the stage. */
  title?: ReactNode;
  /** One or two sentences under the heading. */
  description?: ReactNode;
  /** A counter that ticks as releases are reached. */
  metric?: ReleasePathMetric;
  /** Extra scroll while the stage is pinned, in viewport heights. Default 2. */
  scrollLength?: number;
  /** A scroll container or an outside scroll source, passed to useScrollStage. */
  root?: ScrollStageOptions["root"];
  subscribe?: ScrollStageOptions["subscribe"];
  /** The height of one view as a CSS length: "100svh" (default) for the page, the container’s height (e.g. "640px") with `root`. */
  viewHeight?: string;
  /** "auto" (default): the pinned line where it fits, else the list. "list": always the list. */
  layout?: "auto" | "list";
  /** Lay a quiet band under the line, so it reads as a road with its lane line. Colour from --kn-road, else muted. Default false. */
  road?: boolean;
  /** The counter’s scale: "md" (default, 32px) or "lg" (64px, a page’s one figure on a full-screen stage). */
  metricSize?: "md" | "lg";
  /** The release picked in the list, by id, controlled. Default: the newest. */
  selected?: string;
  /** Called when the visitor picks a release (a stop on the line, or a row in the list). */
  onSelect?: (entry: ReleasePathEntry) => void;
  /** The heading level. Default "h2". */
  as?: "h2" | "h3";
  className?: string;
}

const fitsStage = (w: number, h: number) => w >= 640 && h >= 560;
const ACCENT = "var(--kn-accent,var(--primary))";
const isoDay = (d: ChangelogEntry["date"]) => {
  const t = new Date(d);
  return Number.isNaN(t.getTime()) ? undefined : t.toISOString().slice(0, 10);
};

function Diff({ file, lines }: { file: string; lines: ReleaseDiffLine[] }) {
  const added = lines.filter((l) => l.t === "+").length;
  const removed = lines.filter((l) => l.t === "-").length;
  return (
    <figure className="overflow-hidden rounded-xl border bg-card">
      <figcaption className="flex items-center gap-2 border-b px-3.5 py-2 font-mono text-[12px] text-muted-foreground">
        <span className="min-w-0 truncate">{file}</span>
        <span className="ml-auto text-emerald-700 dark:text-emerald-300">+{added}</span>
        <span className="text-red-700 dark:text-red-300">-{removed}</span>
      </figcaption>
      <pre className="overflow-x-auto py-1.5 font-mono text-[12.5px] leading-[21px]">
        {lines.map((l, i) => (
          <div key={i} className={cn("flex gap-3 px-3.5", l.t === "+" && "bg-emerald-500/12 text-emerald-900 dark:text-emerald-100", l.t === "-" && "bg-red-500/10 text-red-900 dark:text-red-100")}>
            <span aria-hidden="true" className="w-2 flex-none text-muted-foreground select-none">
              {l.t === " " ? "" : l.t}
            </span>
            <span className="whitespace-pre">{l.text}</span>
          </div>
        ))}
      </pre>
    </figure>
  );
}

function BeforeAfter({ label, before, after, format = (n) => n.toLocaleString("en-US"), note }: Extract<ReleaseArtifact, { kind: "number" }>) {
  const [wb, wa] = compareWidths(before, after);
  return (
    <figure className="rounded-xl border bg-card p-4">
      <figcaption className="text-[12.5px] text-muted-foreground">{label}</figcaption>
      <p className="mt-1 text-[44px] leading-none font-semibold tracking-[-0.03em] tabular-nums">{format(after)}</p>
      <div className="mt-4 grid grid-cols-[52px_1fr_auto] items-center gap-x-3 gap-y-2 text-[12.5px]">
        <span className="text-muted-foreground">Before</span>
        <span className="h-2 overflow-hidden rounded-full bg-muted">
          <span className="block h-full rounded-full bg-foreground/30" style={{ width: `${(wb * 100).toFixed(1)}%` }} />
        </span>
        <span className="font-mono tabular-nums text-muted-foreground">{format(before)}</span>
        <span className="font-medium">After</span>
        <span className="h-2 overflow-hidden rounded-full bg-muted">
          <span className="block h-full rounded-full" style={{ width: `${(wa * 100).toFixed(1)}%`, background: ACCENT }} />
        </span>
        <span className="font-mono font-medium tabular-nums">{format(after)}</span>
      </div>
      {note && <p className="mt-3 text-[12.5px] leading-[18px] text-muted-foreground">{note}</p>}
    </figure>
  );
}

function Artifact({ entry }: { entry: ReleasePathEntry }) {
  const a = entry.artifact;
  if (!a) {
    // No artefact: the summary at reading size, so the stop is never a blank card.
    return entry.summary ? <p className="rounded-xl border bg-card p-4 text-[17px] leading-7 text-pretty">{entry.summary}</p> : null;
  }
  if (a.kind === "diff") return <Diff file={a.file} lines={a.lines} />;
  if (a.kind === "number") return <BeforeAfter {...a} />;
  return (
    <figure className="overflow-hidden rounded-xl border bg-muted/40">
      <div className="grid place-items-center p-4 sm:p-5">{a.node}</div>
      {a.caption && <figcaption className="border-t bg-card px-3.5 py-2 text-[12.5px] text-muted-foreground">{a.caption}</figcaption>}
    </figure>
  );
}

function Tags({ entry }: { entry: ChangelogEntry }) {
  if (!entry.tags.length) return null;
  return (
    <p className="flex flex-wrap gap-1">
      {entry.tags.map((t) => (
        <span key={t} className={cn("rounded-full px-2 py-px text-[11.5px] leading-4", changeTagClass(t))}>
          {changeTagLabel(t)}
        </span>
      ))}
    </p>
  );
}

function Counter({ metric, value, reached, total, size = "md" }: { metric: ReleasePathMetric; value: number; reached: number; total: number; size?: "md" | "lg" }) {
  return (
    <div className="flex items-end gap-4">
      <div>
        <p className={cn("text-muted-foreground", size === "lg" ? "text-[13.5px]" : "text-[12.5px]")}>{metric.label}</p>
        <p className={cn("leading-none font-semibold tabular-nums", size === "lg" ? "mt-1.5 text-[48px] tracking-[-0.035em] sm:text-[64px]" : "mt-0.5 text-[32px] tracking-[-0.02em]")}>
          <TickNumber value={value} format={metric.format} />
        </p>
      </div>
      <p className={cn("font-mono text-[11.5px] text-muted-foreground", size === "lg" ? "pb-2.5" : "pb-1")} aria-hidden="true">
        {reached} of {total} shipped
      </p>
    </div>
  );
}

/** The release in front: version, what it is, what shipped. */
function Exhibit({ entry, index, total }: { entry: ReleasePathEntry; index: number; total: number }) {
  return (
    <article className="grid animate-[kn-rise_var(--kn-dur)_var(--kn-ease-out)_both] grid-cols-12 items-start gap-6">
      <div className="col-span-5 min-w-0">
        <p className="flex items-baseline gap-2 font-mono text-[12px] text-muted-foreground">
          <span>
            {index + 1} / {total}
          </span>
          <span aria-hidden="true">·</span>
          <time dateTime={isoDay(entry.date)}>{formatDate(entry.date)}</time>
        </p>
        {entry.version && <p className="mt-2 text-[48px] leading-none font-semibold tracking-[-0.04em] tabular-nums" style={{ color: ACCENT }}>{entry.version}</p>}
        <h3 className="mt-3 text-[22px] leading-7 font-semibold tracking-[-0.01em] text-balance">{entry.title}</h3>
        {entry.summary && entry.artifact && <p className="mt-2 text-[15px] leading-6 text-muted-foreground">{entry.summary}</p>}
        <div className="mt-3">
          <Tags entry={entry} />
        </div>
      </div>
      <div className="col-span-7 min-w-0">
        <Artifact entry={entry} />
      </div>
    </article>
  );
}

export function ReleasePath({ entries, title, description, metric, scrollLength = 2, root, subscribe, viewHeight = "100svh", layout = "auto", road = false, metricSize = "md", selected: selectedProp, onSelect, as: Heading = "h2", className }: ReleasePathProps) {
  const reduced = useReducedScroll();
  const [fits, setFits] = useState(false);
  useLayoutEffect(() => {
    // Measured against the scroll container when there is one, else the window.
    const check = () => {
      const box = root?.current;
      setFits(fitsStage(box ? box.clientWidth : window.innerWidth, box ? box.clientHeight : window.innerHeight));
    };
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, [root]);
  const live = layout === "auto" && fits && !reduced;

  const geo = useMemo(() => {
    const dates = entries.map((e) => e.date);
    const fractions = stopFractions(dates);
    return { fractions, markers: mileMarkers(dates), thresholds: reachThresholds(fractions.slice(1)) };
  }, [entries]);

  const [own, setOwn] = useState<string | undefined>(undefined);
  const selectedId = selectedProp ?? own ?? entries[entries.length - 1]?.id;
  const pick = (i: number) => {
    const e = entries[i];
    if (!e) return;
    setOwn(e.id);
    onSelect?.(e);
  };

  const track = useRef<HTMLDivElement>(null);
  const drawn = useRef<HTMLDivElement>(null);
  const rider = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  // The stage is a full view tall with its content centred, so the half below the content is empty once it lets go.
  // The track pulls what follows up by that much, and the next section comes at its own gap.
  const [tail, setTail] = useState(0);
  useLayoutEffect(() => {
    const inner = content.current;
    const stage = inner?.parentElement;
    if (!live || !inner || !stage || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setTail(Math.max(0, Math.floor((stage.clientHeight - inner.offsetHeight) / 2))));
    ro.observe(inner);
    ro.observe(stage);
    return () => ro.disconnect();
  }, [live]);

  // Pinned stage: the line draws and the rider rides its tip. Only transforms are written per frame.
  useScrollStage(
    track,
    (p) => {
      const f = drawnAt(p);
      drawn.current?.style.setProperty("transform", `scaleX(${f.toFixed(4)})`);
      rider.current?.style.setProperty("transform", `translateX(${(f * 100).toFixed(3)}%)`);
    },
    { root, subscribe, disabled: !live },
  );
  const step = useScrollStep(track, geo.thresholds, { root, subscribe, disabled: !live });
  const active = Math.min(entries.length - 1, step);

  // Phone with motion: the line fills as the list passes through the view.
  useScrollStage(
    list,
    (p) => {
      rail.current?.style.setProperty("transform", `scaleY(${Math.min(1, p * 1.6).toFixed(4)})`);
    },
    { root, subscribe, mode: "pass", disabled: live || reduced },
  );

  const metricValue = (n: number) => (n > 0 ? (metric?.values[n - 1] ?? 0) : 0);
  const jump = (i: number) => {
    pick(i);
    scrollStageTo(track.current, jumpProgress(i, geo.fractions), { root: root?.current ?? null, behavior: "smooth" });
  };

  const head = (title || description) && (
    <div className="mx-auto max-w-6xl px-4 pt-16 sm:px-6 sm:pt-24">
      {title && <Heading className="max-w-[18ch] text-[34px] leading-[1.02] font-semibold tracking-[-0.03em] text-balance sm:text-[48px]">{title}</Heading>}
      {description && <p className="mt-4 max-w-[52ch] text-[15px] leading-6 text-muted-foreground sm:text-[16px]">{description}</p>}
    </div>
  );

  if (live) {
    const current = entries[active];
    return (
      <section data-slot="release-path" className={cn("relative overflow-x-clip", className)}>
        {head}
        <div ref={track} className="relative" style={{ height: `calc(${viewHeight} * ${1 + Math.max(0.5, scrollLength)})`, marginBottom: tail ? -tail : undefined }}>
          <div className="sticky top-0 flex flex-col justify-center overflow-hidden" style={{ height: viewHeight }}>
            <div ref={content} className="mx-auto w-full max-w-6xl px-6">
              {metric && <Counter metric={metric} value={metricValue(active + 1)} reached={active + 1} total={entries.length} size={metricSize} />}
              <div aria-live="polite" className={cn("min-h-[240px]", metric ? "mt-8" : "mt-2")}>{current && <Exhibit key={current.id} entry={current} index={active} total={entries.length} />}</div>

              {/* The line: mile markers above, releases on it as buttons, their versions and titles below. */}
              <div className="relative mt-8 mb-2 px-3" style={{ height: 96 }}>
                <div className="absolute inset-x-3" style={{ top: 28 }}>
                  {road && <div aria-hidden="true" className="absolute inset-x-[-12px] top-1/2 h-5 -translate-y-1/2 rounded-full bg-[var(--kn-road,var(--muted))]" />}
                  <div aria-hidden="true" className="relative h-px bg-border">
                    <div ref={drawn} className="absolute inset-0 origin-left" style={{ background: ACCENT, transform: "scaleX(0)" }} />
                  </div>
                  {geo.markers.map((m) => (
                    <span key={m.at} aria-hidden="true" className="absolute -top-[22px] -translate-x-1/2 text-center" style={{ left: `${m.at * 100}%` }}>
                      <span className="block font-mono text-[11px] leading-4 text-muted-foreground">{m.label}</span>
                      <span className="mx-auto mt-1 block h-[7px] w-px bg-foreground/25" />
                    </span>
                  ))}
                  <div ref={rider} aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0" style={{ transform: "translateX(0%)" }}>
                    <span className="absolute top-0 left-0 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background" style={{ background: ACCENT }} />
                  </div>
                  <ol className="contents">
                    {entries.map((e, i) => {
                      const at = geo.fractions[i] ?? 0;
                      const on = i <= active;
                      const edge = at < 0.08 ? "left" : at > 0.92 ? "right" : "center";
                      return (
                        <li key={e.id} className="contents">
                          <button
                            type="button"
                            onClick={() => jump(i)}
                            aria-current={i === active ? "step" : undefined}
                            aria-label={`${e.version ? `${e.version}, ` : ""}${e.title}`}
                            className={cn(
                              "group/stop absolute top-0 flex w-[min(176px,22%)] flex-col rounded-[8px] pt-0 pb-1 outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                              edge === "left" ? "-translate-x-[6px] items-start text-left" : edge === "right" ? "-translate-x-[calc(100%-6px)] items-end text-right" : "-translate-x-1/2 items-center text-center",
                            )}
                            style={{ left: `${at * 100}%` }}
                          >
                            <span
                              aria-hidden="true"
                              className={cn("size-3 -translate-y-1/2 rounded-full border-2 transition-colors duration-(--kn-dur) ease-(--kn-ease-out)", on ? "border-background" : "border-border bg-background group-hover/stop:border-foreground/40")}
                              style={on ? { background: ACCENT } : undefined}
                            />
                            <span className={cn("mt-1 font-mono text-[12px] leading-4 tabular-nums transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out)", i === active ? "font-semibold text-foreground" : "text-muted-foreground group-hover/stop:text-foreground")}>{e.version ?? formatDate(e.date)}</span>
                            <span className={cn("mt-0.5 line-clamp-2 text-[12.5px] leading-4 transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out)", i === active ? "text-foreground" : "text-muted-foreground group-hover/stop:text-foreground")}>{e.title}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // The list: a fine vertical line, every release with its artefact inline. Tap one to pick it; the counter follows.
  const picked = Math.max(0, entries.findIndex((e) => e.id === selectedId));
  return (
    <section data-slot="release-path" className={cn("relative overflow-x-clip", className)}>
      {head}
      <div className="mx-auto max-w-6xl px-4 pt-6 pb-10 sm:px-6 sm:pb-14">
        {metric && (
          <div className="mb-6">
            <Counter metric={metric} value={metricValue(picked + 1)} reached={picked + 1} total={entries.length} />
          </div>
        )}
        <div ref={list} className="@container relative">
          <div aria-hidden="true" className="absolute top-2 bottom-2 left-[5px] w-px bg-border" />
          <div ref={rail} aria-hidden="true" className="absolute top-2 bottom-2 left-[5px] w-px origin-top" style={{ background: ACCENT, transform: reduced ? undefined : "scaleY(0)" }} />
          <ol className="grid grid-cols-[minmax(0,1fr)] gap-8">
            {entries.map((e, i) => {
              const on = i === picked;
              return (
                <li key={e.id} className="relative min-w-0 pl-7 @3xl:grid @3xl:grid-cols-12 @3xl:gap-6">
                  <span aria-hidden="true" className={cn("absolute top-[5px] left-0 size-[11px] rounded-full border-2 transition-colors duration-(--kn-dur) ease-(--kn-ease-out)", on ? "border-background" : "border-border bg-background")} style={on ? { background: ACCENT } : undefined} />
                  <div className="min-w-0 @3xl:col-span-5">
                    <button type="button" onClick={() => pick(i)} aria-pressed={on} className="block w-full rounded-[8px] text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
                      <span className="flex items-center gap-2 font-mono text-[12px] leading-4 text-muted-foreground">
                        {e.version && <span className={cn("font-semibold", on ? "text-foreground" : undefined)}>{e.version}</span>}
                        <time dateTime={isoDay(e.date)}>{formatDate(e.date)}</time>
                      </span>
                      <span className="mt-1 block text-[17px] leading-6 font-semibold text-balance">{e.title}</span>
                      {e.summary && e.artifact && <span className="mt-1 block text-[14px] leading-[21px] text-muted-foreground">{e.summary}</span>}
                    </button>
                    <div className="mt-2.5">
                      <Tags entry={e} />
                    </div>
                  </div>
                  <div className="mt-3 min-w-0 @3xl:col-span-7 @3xl:mt-0">
                    <Artifact entry={e} />
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
