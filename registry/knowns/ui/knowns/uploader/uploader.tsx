"use client";
/** @registry name="uploader" type="ui" title="Uploader" description="A managed multi-file drop that makes room: files held over the card open a seat each, land in it and become rows, with progress and time left, done, failed with Retry, or rejected with the reason, and a footer with the count and Clear." */
/**
 * One card, and all of it takes a drop. Its first row is a button (click, Enter or Space opens the picker). Files held
 * over the card open one empty seat each, as high as a row; let go and each file flies from the pointer into its seat
 * and the seat is its row, so nothing jumps. The line under a row is its progress. Uploads run through `onUpload`
 * (simulated when it is left out), at most `concurrency` at once; a rejected promise fails the row, its line stops
 * where it broke, and Retry calls it again; Remove aborts it. The list can be controlled (`items` and `onChange`). One
 * polite live region says when a file is done, failed or not added.
 */
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { EASE, Fold, MOTION, MotionStyle, prefersReducedMotion, RowShell, useMotionList, usePlay } from "@/registry/knowns/lib/knowns/motion";
import { Button } from "../button";
import { acceptHint, formatBytes } from "../file-drop-utils";
import {
  announceFor,
  dropTitle,
  formatTimeLeft,
  nextToStart,
  secondsLeft,
  simulateUpload,
  uploadBadge,
  uploadReducer,
  uploadSummary,
  type BadgeKind,
  type UploadAction,
  type UploadFn,
  type UploadItem,
  type UploadStatus,
} from "./uploader-utils";

export { dropTitle, formatTimeLeft, nextToStart, rejectMessage, secondsLeft, simulateUpload, uploadBadge, uploadReducer, uploadSummary } from "./uploader-utils";
export type { BadgeKind, UploadAction, UploadFn, UploadItem, UploadRules, UploadStatus, UploadTone } from "./uploader-utils";

export interface UploaderProps {
  /** Same syntax as <input accept>: ".pdf,image/*". Also filters the picker. */
  accept?: string;
  /** Bytes. A larger file is listed as rejected ("Too large, max 25 MB"). */
  maxSize?: number;
  /** Rows the list holds, rejected ones aside. Files past it are listed as rejected. */
  maxFiles?: number;
  /** Sends one file: report 0 to 100 through onProgress, resolve when stored, reject to fail the row (its message is shown). Simulated when left out. */
  onUpload?: UploadFn;
  /** Uploads at once. Default 3. */
  concurrency?: number;
  /** The list, controlled. Pair with onChange. */
  items?: UploadItem[];
  /** The list to start from, uncontrolled. */
  defaultItems?: UploadItem[];
  /** Every change to the list: added, progress, done, failed, retried, removed, cleared. */
  onChange?: (items: UploadItem[]) => void;
  /** The drop row's second line. Default from accept, maxSize and maxFiles, e.g. "PDF, PNG up to 25 MB, 10 files max". */
  hint?: ReactNode;
  /** The drop row's main line at rest. Default "Drop files here or browse". */
  label?: ReactNode;
  /** Plays a sample drop of four files once it scrolls into view, for docs and landing pages. Your onUpload is not called for them. */
  autoplay?: boolean;
  disabled?: boolean;
  className?: string;
}

/* ── The badge ── */

const BADGE: Record<BadgeKind, string> = {
  pdf: "text-red-700 dark:text-red-300",
  image: "text-fuchsia-700 dark:text-fuchsia-300",
  sheet: "text-emerald-700 dark:text-emerald-300",
  video: "text-orange-700 dark:text-orange-300",
  doc: "text-blue-700 dark:text-blue-300",
  other: "text-muted-foreground",
};

const PAPER = "bg-card shadow-[0_0_0_1px_color-mix(in_srgb,var(--foreground)_16%,transparent),0_1px_2px_rgb(0_0_0/0.06)] dark:bg-[color-mix(in_srgb,var(--foreground)_9%,var(--card))]";

/** The type of a file on a small sheet of paper, the same sheets the drop row fans out: "PDF", "PNG", "XLSX". */
export function UploadBadge({ name, className }: { name: string; className?: string }) {
  const { kind, label } = uploadBadge(name);
  return (
    <span aria-hidden data-kind={kind} className={cn("relative flex h-9 w-[30px] flex-none items-end justify-center rounded-[5px] pb-[7px] text-[9px] leading-none font-semibold", PAPER, BADGE[kind], className)}>
      <span className="absolute top-[8px] left-[6px] h-px w-[12px] bg-foreground/25" />
      <span className="absolute top-[12px] left-[6px] h-px w-[18px] bg-foreground/25" />
      {label}
    </span>
  );
}

/* ── The fan: three small documents that spread while files are held over the area ── */

const SHEET = "absolute top-1/2 left-1/2 -mt-[11px] -ml-[8.5px] h-[22px] w-[17px] rounded-[4px]";
const SPREAD = "transition-[translate,rotate,color] duration-(--kn-dur-slow) ease-(--kn-ease-inout) motion-reduce:transition-none";

function Lines() {
  return (
    <span aria-hidden className="absolute inset-x-[4px] top-[6px] flex flex-col gap-[3px]">
      <span className="h-px w-full rounded-full bg-current opacity-60" />
      <span className="h-px w-full rounded-full bg-current opacity-60" />
      <span className="h-px w-2/3 rounded-full bg-current opacity-60" />
    </span>
  );
}

/** The drop row's icon. `open` spreads the two back sheets out from behind the front one; with reduced motion it stays closed. */
export function FanGlyph({ open, className }: { open: boolean; className?: string }) {
  return (
    <span aria-hidden className={cn("relative block h-10 w-14 text-muted-foreground", className)}>
      <span className={cn(SHEET, PAPER, SPREAD, "-translate-x-[3px] -rotate-6", open && "motion-safe:-translate-x-[13px] motion-safe:translate-y-[1px] motion-safe:-rotate-[14deg]")} />
      <span className={cn(SHEET, PAPER, SPREAD, "translate-x-[3px] rotate-6", open && "motion-safe:translate-x-[13px] motion-safe:translate-y-[1px] motion-safe:rotate-[14deg]")} />
      <span className={cn(SHEET, PAPER, SPREAD, open ? "text-[var(--ring)] motion-safe:-translate-y-[3px]" : "text-muted-foreground")}>
        <Lines />
      </span>
    </span>
  );
}

/* ── The sample drop ── */

const SAMPLE: { name: string; size: number; type: string; fail?: string }[] = [
  { name: "renewal-terms.pdf", size: 2_450_000, type: "application/pdf" },
  { name: "storefront-hero.png", size: 3_120_000, type: "image/png" },
  { name: "march-ledger.xlsx", size: 842_000, type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", fail: "Connection lost at 61%" },
  { name: "site-walkthrough.mov", size: 48_600_000, type: "video/quicktime" },
];

function sampleFile(s: (typeof SAMPLE)[number]): File {
  const f = new File([], s.name, { type: s.type });
  // A stand-in with the size a real one would have; nothing is read from it.
  Object.defineProperty(f, "size", { value: s.size });
  return f;
}

/* ── The rows ── */

/** Every line of the card has this shape: a 40px column for the paper, the words, then what you can do. */
const LINE = "grid min-h-14 grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-2.5";
/** Seats opened for held files, at most: past this the card would run away from the pointer. */
const SEATS = 4;
/** Seats for `held` files: one when the browser does not say how many. */
const seatsFor = (held: number) => Math.min(SEATS, Math.max(1, held));
const RED = "text-red-700 dark:text-red-300";

/** The line under a row. It fills while the file goes up, stays red where a failure stopped it, and fades once done. */
function ProgressLine({ item }: { item: UploadItem }) {
  const { status } = item;
  if (status === "rejected") return null;
  const busy = status === "uploading" || status === "queued";
  const at = Math.round(status === "queued" ? 0 : item.progress);
  return (
    <span
      {...(busy ? { role: "progressbar", "aria-label": `Uploading ${item.name}`, "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": at } : { "aria-hidden": true })}
      data-slot="uploader-progress"
      className={cn("absolute inset-x-0 bottom-0 h-0.5 overflow-hidden transition-opacity duration-(--kn-dur-slow) ease-(--kn-ease-out) motion-reduce:transition-none", status === "done" && "opacity-0 delay-(--kn-dur-slow)")}
    >
      <span
        className={cn("block h-full w-full origin-left transition-[transform,background-color] duration-(--kn-dur-slow) ease-(--kn-ease-out) motion-reduce:transition-none", status === "failed" ? "bg-red-500" : "bg-foreground")}
        style={{ transform: `scaleX(${at / 100})` }}
      />
    </span>
  );
}

const glyph = { viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

/** One file: its paper, its name, how it is going, and Retry or Remove. */
function UploadRow({ item, onRetry, onRemove }: { item: UploadItem; onRetry: () => void; onRemove: () => void }) {
  const { status, name } = item;
  const busy = status === "uploading" || status === "queued";
  const play = usePlay(status, (_, next) => (next === "done" ? "draw" : undefined));
  const size = formatBytes(item.size);
  return (
    <div data-status={status} className={cn("relative border-t", LINE)}>
      <span data-upload-paper={item.id} className="relative z-1 grid place-items-center">
        <UploadBadge name={name} className={cn(status === "rejected" && "opacity-50")} />
      </span>
      <div data-upload-words={item.id} className="min-w-0">
        <div title={name} className={cn("truncate text-[13.5px] leading-5 font-medium", status === "rejected" && "text-muted-foreground")}>
          {name}
        </div>
        <div className="text-[12px] leading-4 text-muted-foreground tabular-nums">
          {status === "failed" ? (
            <span className={RED}>{item.error ?? "Upload failed"}</span>
          ) : status === "rejected" ? (
            <>
              {size} · <span className="text-amber-800 dark:text-amber-300">{item.error ?? "Not added"}</span>
            </>
          ) : status === "done" ? (
            size
          ) : (
            `${size} · ${status === "queued" ? "Waiting" : formatTimeLeft(secondsLeft(item)) || "Starting"}`
          )}
        </div>
      </div>
      <div data-upload-words={item.id} className="-mr-1.5 flex items-center gap-1.5">
        {status === "uploading" && <span aria-hidden className="text-[12px] text-muted-foreground tabular-nums">{Math.round(item.progress)}%</span>}
        {status === "done" && (
          <span data-kn-m={play} className="grid place-items-center text-emerald-700 dark:text-emerald-300">
            <svg {...glyph} strokeWidth={1.8} className="size-4">
              <path className="kn-m-stroke" pathLength={1} d="m3.5 8.5 3 3 6-7" />
            </svg>
            <span className="sr-only">Uploaded</span>
          </span>
        )}
        {status === "failed" && (
          <Button variant="secondary" size="sm" aria-label={`Retry ${name}`} onClick={onRetry}>
            Retry
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          data-upload-remove=""
          aria-label={`${busy ? "Cancel" : "Remove"} ${name}`}
          title={busy ? "Cancel" : "Remove"}
          className="text-muted-foreground"
          icon={
            <svg {...glyph}>
              <path d="m4.5 4.5 7 7m0-7-7 7" />
            </svg>
          }
          onClick={onRemove}
        />
      </div>
      <ProgressLine item={item} />
    </div>
  );
}

/* ── Uploader ── */

export function Uploader({
  accept,
  maxSize,
  maxFiles,
  onUpload,
  concurrency = 3,
  items: itemsProp,
  defaultItems,
  onChange,
  hint,
  label,
  autoplay = false,
  disabled = false,
  className,
}: UploaderProps) {
  const controlled = itemsProp !== undefined;
  const [own, setOwn] = useState<UploadItem[]>(() => defaultItems ?? []);
  const items = controlled ? itemsProp : own;
  const latest = useRef(items);
  useLayoutEffect(() => {
    latest.current = items;
  });
  const onChangeRef = useRef(onChange);
  const onUploadRef = useRef(onUpload);
  useLayoutEffect(() => {
    onChangeRef.current = onChange;
    onUploadRef.current = onUpload;
  });

  const dispatch = useCallback(
    (action: UploadAction) => {
      const next = uploadReducer(latest.current, action);
      if (next === latest.current) return;
      latest.current = next;
      if (!controlled) setOwn(next);
      onChangeRef.current?.(next);
    },
    [controlled],
  );

  const prefix = useId();
  const seq = useRef(0);
  const rules = { accept, maxSize, maxFiles };
  const rulesRef = useRef(rules);
  useLayoutEffect(() => {
    rulesRef.current = { accept, maxSize, maxFiles };
  });

  // Rows of one batch come in one after another: the delay of each new row, by id.
  const [delays, setDelays] = useState<ReadonlyMap<string, number>>(() => new Map());
  // Rows that took a seat already opened for them: they stand at full height at once.
  const [seated, setSeated] = useState<ReadonlySet<string>>(() => new Set());
  /** Files let go over the card, waiting for their rows: where from (screen px), or null for the drop row's icon. */
  const landing = useRef<{ ids: string[]; from: { x: number; y: number } | null } | null>(null);
  const add = useCallback(
    (files: File[], drop?: { seats: number; from: { x: number; y: number } | null }) => {
      if (!files.length) return;
      const ids = files.map(() => `${prefix}${++seq.current}`);
      const step = files.length > 1 ? Math.min(45, 240 / (files.length - 1)) : 0;
      if (step) setDelays((m) => new Map([...m, ...ids.map((id, i) => [id, Math.round(i * step)] as const)]));
      if (drop?.seats) {
        const took = ids.slice(0, drop.seats);
        setSeated((s) => new Set([...s, ...took]));
        landing.current = { ids: took, from: drop.from };
      }
      dispatch({ type: "add", files, ids, rules: rulesRef.current });
    },
    [dispatch, prefix],
  );

  /* The runner: start queued rows under the cap; restart a row left uploading without a request (StrictMode remount). */
  const running = useRef(new Map<string, AbortController>());
  const samples = useRef(new Map<string, (typeof SAMPLE)[number]>());
  const begin = useCallback(
    (item: UploadItem) => {
      const ctl = new AbortController();
      running.current.set(item.id, ctl);
      dispatch({ type: "start", id: item.id, now: performance.now() });
      const sample = samples.current.get(item.id);
      const send: UploadFn = sample ? (f, p, s) => simulateUpload(f, p, s, { fail: sample.fail, failAt: 61, speed: 900_000 }) : (onUploadRef.current ?? ((f, p, s) => simulateUpload(f, p, s)));
      const finish = (action: UploadAction) => {
        if (ctl.signal.aborted || running.current.get(item.id) !== ctl) return;
        running.current.delete(item.id);
        dispatch(action);
      };
      let call: Promise<unknown>;
      try {
        call = Promise.resolve(send(item.file, (pct) => !ctl.signal.aborted && dispatch({ type: "progress", id: item.id, progress: pct, now: performance.now() }), ctl.signal));
      } catch (e) {
        call = Promise.reject(e);
      }
      call.then(
        () => finish({ type: "done", id: item.id }),
        (e: unknown) => finish({ type: "fail", id: item.id, error: e instanceof Error ? e.message : typeof e === "string" ? e : undefined }),
      );
    },
    [dispatch],
  );

  useEffect(() => {
    const map = running.current;
    // A row that left the list, or is no longer uploading, gives up its request.
    for (const [id, ctl] of map) {
      const it = items.find((x) => x.id === id);
      if (!it || it.status !== "uploading") {
        ctl.abort();
        map.delete(id);
      }
    }
    for (const it of items) if (it.status === "uploading" && !map.has(it.id)) begin(it);
    for (const id of nextToStart(items, concurrency)) {
      const it = items.find((x) => x.id === id);
      if (it) begin(it);
    }
  }, [items, concurrency, begin]);

  useEffect(() => {
    const map = running.current;
    return () => {
      map.forEach((c) => c.abort());
      map.clear();
    };
  }, []);

  /* Autoplay: once in view, hold four files over the area, drop them, let them run. */
  const root = useRef<HTMLDivElement>(null);
  // Files held over the card (0: some, the browser does not say how many), by a person or by the sample.
  const [held, setHeld] = useState<number | null>(null);
  // Grows on every drop: the seats are gone on the frame the rows take their place.
  const [drops, setDrops] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!autoplay || !root.current) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    let started = false;
    const play = () => {
      started = true;
      setPlaying(true);
      const drop = () => {
        setHeld(null);
        setDrops((n) => n + 1);
        const files = SAMPLE.map(sampleFile);
        const first = seq.current + 1;
        SAMPLE.forEach((s, i) => samples.current.set(`${prefix}${first + i}`, s));
        add(files, { seats: prefersReducedMotion() ? 0 : seatsFor(SAMPLE.length), from: null });
      };
      if (prefersReducedMotion()) return drop();
      timers.push(setTimeout(() => setHeld(SAMPLE.length), 500));
      timers.push(setTimeout(drop, 1400));
    };
    const io = typeof IntersectionObserver === "function" ? new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && !started && (io?.disconnect(), play()), { threshold: 0.4 }) : null;
    if (io) io.observe(root.current);
    else play();
    return () => {
      io?.disconnect();
      timers.forEach(clearTimeout);
      setHeld(null);
    };
  }, [autoplay, add, prefix]);

  /* One live region. Quiet while the sample plays by itself; a person's own action turns it on. */
  const [message, setMessage] = useState("");
  const seen = useRef<Map<string, UploadStatus> | null>(null);
  useEffect(() => {
    const prev = seen.current;
    const next = new Map(items.map((it) => [it.id, it.status] as const));
    seen.current = next;
    if (!prev || playing) return;
    const said = items.map((it) => announceFor(prev.get(it.id), it)).filter(Boolean);
    if (said.length) setMessage(said.join(" "));
  }, [items, playing]);
  const person = () => playing && setPlaying(false);

  /* The landing: each paper flies from the pointer to its seat, and its words come in as it arrives. */
  const drop = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const land = landing.current;
    const el = root.current;
    if (!land || !el) return;
    landing.current = null;
    if (prefersReducedMotion()) return;
    const icon = drop.current?.firstElementChild?.getBoundingClientRect();
    const from = land.from ?? (icon ? { x: icon.left + icon.width / 2, y: icon.top + icon.height / 2 } : null);
    if (!from) return;
    const papers = new Map([...el.querySelectorAll<HTMLElement>("[data-upload-paper]")].map((n) => [n.dataset.uploadPaper, n]));
    const words = [...el.querySelectorAll<HTMLElement>("[data-upload-words]")];
    const mid = (land.ids.length - 1) / 2;
    land.ids.forEach((id, i) => {
      const paper = papers.get(id);
      if (!paper || typeof paper.animate !== "function") return;
      const b = paper.getBoundingClientRect();
      const x = from.x - b.left - b.width / 2 + (i - mid) * 9;
      const y = from.y - b.top - b.height / 2;
      const delay = Math.round(i * Math.min(45, 240 / land.ids.length));
      paper.animate([{ transform: `translate(${x}px, ${y}px) rotate(${(i - mid) * 9}deg)` }, { transform: "none" }], { duration: MOTION.glide, easing: EASE.glide, delay, fill: "backwards" }).finished?.catch(() => {});
      // The words wait until the paper is past them.
      for (const n of words) if (n.dataset.uploadWords === id) n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: MOTION.base, easing: EASE.out, delay: delay + MOTION.base, fill: "backwards" }).finished?.catch(() => {});
    });
  }, [items]);

  /* The whole card takes a drop. A counter, not a flag: dragenter and dragleave fire for every child. What changes under
     the pointer while files are held takes no pointer events, or a node removed mid-drag would never fire its leave. */
  const depth = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  const hintId = useId();
  const hasFiles = (e: DragEvent) => !disabled && [...e.dataTransfer.types].includes("Files");
  const over = held !== null;
  const seats = over ? seatsFor(held) : 0;
  const [lastSeats, setLastSeats] = useState(0);
  if (seats && seats !== lastSeats) setLastSeats(seats);

  const rows = useMotionList(items, (it) => it.id);
  const sum = uploadSummary(items);
  const clearable = items.some((it) => it.status === "done" || it.status === "failed" || it.status === "rejected");
  const shownHint = hint ?? acceptHint(accept, maxSize, maxFiles);

  return (
    <div
      ref={root}
      data-over={over || undefined}
      onDragEnter={(e) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        depth.current++;
        // The number of files is readable on enter in most browsers; the names are not until the drop.
        if (depth.current === 1) setHeld([...e.dataTransfer.items].filter((i) => i.kind === "file").length);
      }}
      onDragOver={(e) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
      }}
      onDragLeave={() => {
        depth.current = Math.max(0, depth.current - 1);
        if (depth.current === 0) setHeld(null);
      }}
      onDrop={(e) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        depth.current = 0;
        person();
        setHeld(null);
        setDrops((n) => n + 1);
        add([...e.dataTransfer.files], { seats, from: { x: e.clientX, y: e.clientY } });
      }}
      className={cn(
        "flex w-full min-w-0 flex-col overflow-hidden rounded-2xl border bg-card text-left text-foreground shadow-xs transition-[background-color,border-color] duration-(--kn-dur) ease-(--kn-ease-out) motion-reduce:transition-none",
        !rows.length && "border-dashed border-[color-mix(in_srgb,var(--foreground)_24%,transparent)] shadow-none",
        over && "border-[color-mix(in_srgb,var(--ring)_80%,transparent)] bg-[color-mix(in_srgb,var(--ring)_5%,var(--card))]",
        className,
      )}
    >
      <MotionStyle />
      <button
        ref={drop}
        type="button"
        disabled={disabled}
        aria-describedby={hintId}
        onClick={() => input.current?.click()}
        className={cn(LINE, "w-full cursor-pointer [&>*]:pointer-events-none rounded-t-[15px] py-5 text-left transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) disabled:cursor-not-allowed disabled:opacity-50", !over && "enabled:hover:bg-muted/40", !rows.length && "rounded-b-[15px]", focusRing, "focus-visible:-outline-offset-2")}
      >
        <FanGlyph open={over} className="w-10" />
        <span className="min-w-0">
          <span className="block text-[13.5px] leading-5">
            {over ? (
              <span className="font-medium">{dropTitle(held)}</span>
            ) : (
              (label ?? (
                <>
                  Drop files here or <span className="font-medium underline decoration-[color-mix(in_srgb,var(--foreground)_30%,transparent)] underline-offset-[3px]">browse</span>
                </>
              ))
            )}
          </span>
          <span id={hintId} className="block text-[12px] leading-4 text-muted-foreground">
            {shownHint}
          </span>
        </span>
      </button>
      <input
        ref={input}
        type="file"
        accept={accept}
        multiple
        disabled={disabled}
        tabIndex={-1}
        aria-hidden
        className="hidden"
        onChange={(e) => {
          person();
          add([...(e.target.files ?? [])]);
          e.target.value = ""; // so picking the same file again still fires
        }}
      />

      {rows.length > 0 && (
        <ul aria-label="Files" className={cn("flex flex-col", over && "pointer-events-none")}>
          {rows.map((row) => {
            const it = row.item;
            const sat = seated.has(it.id);
            return (
              <RowShell key={row.key} row={sat ? { entering: false, exiting: row.exiting } : row} delay={row.entering && !sat ? (delays.get(it.id) ?? 0) : 0} className={cn(sat && !row.exiting && "[&>*]:overflow-visible!")}>
                <UploadRow
                  item={it}
                  onRetry={() => {
                    person();
                    // Retry leaves the row, so focus stays in it.
                    (document.activeElement?.parentElement?.querySelector("[data-upload-remove]") as HTMLElement | null)?.focus({ preventScroll: true });
                    dispatch({ type: "retry", id: it.id });
                  }}
                  onRemove={() => {
                    person();
                    running.current.get(it.id)?.abort();
                    running.current.delete(it.id);
                    // The row goes, so focus moves to the next one's Remove, else the one before, else the drop row.
                    const all = [...(root.current?.querySelectorAll<HTMLElement>("[data-upload-remove]") ?? [])];
                    const at = all.indexOf(document.activeElement as HTMLElement);
                    if (at >= 0) (all[at + 1] ?? all[at - 1] ?? drop.current)?.focus({ preventScroll: true });
                    dispatch({ type: "remove", id: it.id });
                  }}
                />
              </RowShell>
            );
          })}
        </ul>
      )}

      {/* One empty seat for each file held, as high as the row it will be. */}
      <Fold key={drops} open={seats > 0}>
        <div aria-hidden data-slot="uploader-seats" className="pointer-events-none">
          {Array.from({ length: seats || lastSeats }, (_, i) => (
            <div key={i} className={cn("border-t border-dashed", LINE)}>
              <span className="mx-auto h-9 w-[30px] rounded-[5px] border border-dashed border-[color-mix(in_srgb,var(--ring)_80%,transparent)]" />
            </div>
          ))}
        </div>
      </Fold>

      <Fold open={items.length > 0}>
        <div className="flex min-h-11 items-center gap-2 border-t py-1.5 pr-2.5 pl-4">
          <span className="min-w-0 text-[12.5px] leading-4 text-muted-foreground tabular-nums">{sum.label}</span>
          <Button
            variant="ghost"
            size="xs"
            className="ml-auto flex-none"
            disabled={!clearable}
            onClick={() => {
              person();
              drop.current?.focus({ preventScroll: true });
              dispatch({ type: "clear" });
            }}
          >
            Clear
          </Button>
        </div>
      </Fold>

      <span aria-live="polite" className="sr-only">
        {message}
      </span>
    </div>
  );
}

export default Uploader;
