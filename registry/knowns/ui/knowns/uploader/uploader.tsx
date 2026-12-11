"use client";
/** @registry name="uploader" type="ui" title="Uploader" description="A managed multi-file drop: a drop area that counts the files held over it, then a row per file with a type badge, progress and time left, done, failed with Retry, or rejected with the reason, and a footer with the count and Clear." */
/**
 * One card: the drop area (FileDrop: a button, so click, Enter or Space opens the picker), the list of files under
 * it (FileItem rows), and a footer. Uploads run through `onUpload` (simulated when it is left out), at most
 * `concurrency` at once; a rejected promise fails the row and Retry calls it again; Remove aborts it. The list can be
 * controlled (`items` and `onChange`). One polite live region says when a file is done, failed or not added.
 */
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { MotionStyle, prefersReducedMotion, RowShell, useMotionList } from "@/registry/knowns/lib/knowns/motion";
import { Button } from "../button";
import { FileDrop, FileItem, acceptHint, type FileDropDrag } from "../file-drop";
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
  /** The drop area's second line. Default from accept, maxSize and maxFiles, e.g. "PDF, PNG up to 25 MB, 10 files max". */
  hint?: ReactNode;
  /** The drop area's main line at rest. Default "Drop files here or browse". */
  label?: ReactNode;
  /** Plays a sample drop of four files once it scrolls into view, for docs and landing pages. Your onUpload is not called for them. */
  autoplay?: boolean;
  disabled?: boolean;
  className?: string;
}

/* ── The badge ── */

const BADGE: Record<BadgeKind, string> = {
  pdf: "bg-red-500/12 text-red-700 dark:text-red-300",
  image: "bg-fuchsia-500/12 text-fuchsia-700 dark:text-fuchsia-300",
  sheet: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
  video: "bg-orange-500/12 text-orange-700 dark:text-orange-300",
  doc: "bg-blue-500/12 text-blue-700 dark:text-blue-300",
  other: "bg-muted text-muted-foreground",
};

/** The type of a file as a coloured tile: "PDF", "PNG", "XLSX". */
export function UploadBadge({ name, className }: { name: string; className?: string }) {
  const { kind, label } = uploadBadge(name);
  return (
    <span aria-hidden data-kind={kind} className={cn("grid size-9 flex-none place-items-center rounded-[10px] text-[11px] leading-none font-semibold tracking-[0.02em]", BADGE[kind], className)}>
      {label}
    </span>
  );
}

/* ── The fan: three small documents that spread while files are held over the area ── */

const SHEET = "absolute top-1/2 left-1/2 -mt-[11px] -ml-[8.5px] h-[22px] w-[17px] rounded-[4px] bg-card shadow-[0_0_0_1px_color-mix(in_srgb,var(--foreground)_16%,transparent),0_1px_2px_rgb(0_0_0/0.06)]";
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

/** The drop area's icon. `open` spreads the two back sheets out from behind the front one; with reduced motion it stays closed. */
export function FanGlyph({ open, className }: { open: boolean; className?: string }) {
  return (
    <span aria-hidden className={cn("relative block h-10 w-14 text-muted-foreground", className)}>
      <span className={cn(SHEET, SPREAD, "-translate-x-[3px] -rotate-6", open && "motion-safe:-translate-x-[13px] motion-safe:translate-y-[1px] motion-safe:-rotate-[14deg]")} />
      <span className={cn(SHEET, SPREAD, "translate-x-[3px] rotate-6", open && "motion-safe:translate-x-[13px] motion-safe:translate-y-[1px] motion-safe:rotate-[14deg]")} />
      <span className={cn(SHEET, SPREAD, open ? "text-[var(--ring)] motion-safe:-translate-y-[3px]" : "text-muted-foreground")}>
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

const DOT: Record<string, string> = {
  idle: "bg-muted-foreground/60",
  busy: "bg-sky-500",
  done: "bg-emerald-500",
  error: "bg-red-500",
};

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

  // Rows of one drop rise one after another: the delay of each new row, by id.
  const [delays, setDelays] = useState<ReadonlyMap<string, number>>(() => new Map());
  const add = useCallback(
    (files: File[]) => {
      if (!files.length) return;
      const ids = files.map(() => `${prefix}${++seq.current}`);
      const step = files.length > 1 ? Math.min(45, 240 / (files.length - 1)) : 0;
      if (step) setDelays((m) => new Map([...m, ...ids.map((id, i) => [id, Math.round(i * step)] as const)]));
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
  const [held, setHeld] = useState<number | undefined>(undefined);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!autoplay || !root.current) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    let started = false;
    const play = () => {
      started = true;
      setPlaying(true);
      const drop = () => {
        setHeld(undefined);
        const files = SAMPLE.map(sampleFile);
        const first = seq.current + 1;
        SAMPLE.forEach((s, i) => samples.current.set(`${prefix}${first + i}`, s));
        add(files);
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
      setHeld(undefined);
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

  const rows = useMotionList(items, (it) => it.id);
  const sum = uploadSummary(items);
  const clearable = items.some((it) => it.status === "done" || it.status === "failed" || it.status === "rejected");
  const shownHint = hint ?? acceptHint(accept, maxSize, maxFiles);

  return (
    <div ref={root} className={cn("flex w-full min-w-0 flex-col overflow-hidden rounded-2xl border bg-card shadow-xs", className)}>
      <MotionStyle />
      <div className="p-3">
        <FileDrop
          accept={accept}
          disabled={disabled}
          announce={false}
          dragPreview={held}
          hint={shownHint}
          onFiles={(fs) => {
            person();
            add(fs);
          }}
          onReject={(rs) => {
            person();
            add(rs.map((r) => r.file));
          }}
          icon={(d: FileDropDrag) => <FanGlyph open={d.over} className="mb-0.5" />}
          label={(d: FileDropDrag) =>
            d.over ? (
              <span className="font-medium">{dropTitle(d.count)}</span>
            ) : (
              (label ?? (
                <>
                  Drop files here or <span className="font-medium underline decoration-[color-mix(in_srgb,var(--foreground)_30%,transparent)] underline-offset-[3px]">browse</span>
                </>
              ))
            )
          }
        />
      </div>

      {rows.length > 0 && (
        <ul aria-label="Files" className="flex flex-col px-3 pb-1">
          {rows.map((row) => {
            const it = row.item;
            const delay = row.entering ? (delays.get(it.id) ?? 0) : 0;
            return (
              <RowShell key={row.key} row={row} delay={delay} innerClassName="px-px pt-px pb-2">
                <FileItem
                  name={it.name}
                  size={it.size}
                  status={it.status === "queued" ? "uploading" : it.status}
                  progress={it.status === "queued" ? 0 : it.progress}
                  timeLeft={it.status === "queued" ? "Waiting" : formatTimeLeft(secondsLeft(it)) || "Starting"}
                  error={it.error}
                  leading={<UploadBadge name={it.name} />}
                  announce={false}
                  onRetry={
                    it.status === "failed"
                      ? () => {
                          person();
                          dispatch({ type: "retry", id: it.id });
                        }
                      : undefined
                  }
                  onRemove={() => {
                    person();
                    running.current.get(it.id)?.abort();
                    running.current.delete(it.id);
                    dispatch({ type: "remove", id: it.id });
                  }}
                />
              </RowShell>
            );
          })}
        </ul>
      )}

      {items.length > 0 && (
        <div className="flex min-h-11 items-center gap-2 border-t px-4 py-1.5">
          <span aria-hidden className={cn("size-1.5 flex-none rounded-full", DOT[sum.tone])} />
          <span className="min-w-0 text-[12.5px] leading-4 text-muted-foreground tabular-nums">{sum.label}</span>
          <Button
            variant="ghost"
            size="xs"
            className="ml-auto flex-none"
            disabled={!clearable}
            onClick={() => {
              person();
              dispatch({ type: "clear" });
            }}
          >
            Clear
          </Button>
        </div>
      )}

      <span aria-live="polite" className="sr-only">
        {message}
      </span>
    </div>
  );
}

export default Uploader;
