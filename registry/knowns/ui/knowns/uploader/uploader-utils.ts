/** @registry part-of="uploader" */
/**
 * Pure logic of the uploader: the list of files and its reducer (queued, uploading, done, failed, rejected), which
 * rows start next under a concurrency cap, the time left from a smoothed rate, the footer summary, the drop title,
 * the coloured type badge and the rejection words. `simulateUpload` stands in for a server in demos.
 */
import { fileKind, formatBytes, validateFiles, type RejectReason } from "../file-drop-utils";

export type UploadStatus = "queued" | "uploading" | "done" | "failed" | "rejected";

export interface UploadItem<F = File> {
  /** Stable key, made when the file is added. */
  id: string;
  file: F;
  name: string;
  /** Bytes. */
  size: number;
  status: UploadStatus;
  /** 0 to 100 while uploading; 100 once done. */
  progress: number;
  /** Why it failed or was rejected, in words. */
  error?: string;
  /** Why it was rejected. */
  reason?: RejectReason;
  /** Bytes per millisecond, smoothed. Missing until two progress samples are in. */
  rate?: number;
  /** Time (ms) and bytes of the last progress sample. */
  at?: number;
  loaded?: number;
}

type FileLike = { name: string; size: number; type: string };

export interface UploadRules {
  accept?: string;
  maxSize?: number;
  maxFiles?: number;
}

export type UploadAction<F = File> =
  | { type: "add"; files: F[]; ids: string[]; rules?: UploadRules }
  | { type: "start"; id: string; now: number }
  | { type: "progress"; id: string; progress: number; now: number }
  | { type: "done"; id: string }
  | { type: "fail"; id: string; error?: string }
  | { type: "retry"; id: string }
  | { type: "remove"; id: string }
  | { type: "clear" }
  | { type: "reset"; items: UploadItem<F>[] };

/** "Too large, max 25 MB", "Not an accepted type", "Over the 5 file limit". */
export function rejectMessage(reason: RejectReason, rules: UploadRules = {}): string {
  if (reason === "type") return "Not an accepted type";
  if (reason === "size") return rules.maxSize !== undefined ? `Too large, max ${formatBytes(rules.maxSize)}` : "Too large";
  return rules.maxFiles !== undefined ? `Over the ${rules.maxFiles} file limit` : "Too many files";
}

/** Rows that count toward maxFiles: everything but the rejected ones. */
export const countsTowardLimit = (item: Pick<UploadItem<unknown>, "status">) => item.status !== "rejected";

const SMOOTH = 0.3;

function setItem<F>(items: UploadItem<F>[], id: string, patch: (it: UploadItem<F>) => UploadItem<F> | null): UploadItem<F>[] {
  let changed = false;
  const out = items.map((it) => {
    if (it.id !== id) return it;
    const next = patch(it);
    if (next && next !== it) changed = true;
    return next ?? it;
  });
  return changed ? out : items;
}

/**
 * The list reducer. A no-op returns the same array, so a caller can skip a render. Adding checks type, then size,
 * then the room left under maxFiles (rows already in the list count, rejected ones do not); a rejected file stays in
 * the list as a row with its reason until it is removed or cleared.
 */
export function uploadReducer<F extends FileLike>(items: UploadItem<F>[], action: UploadAction<F>): UploadItem<F>[] {
  switch (action.type) {
    case "add": {
      if (!action.files.length) return items;
      const rules = action.rules ?? {};
      const room = rules.maxFiles === undefined ? undefined : Math.max(0, rules.maxFiles - items.filter(countsTowardLimit).length);
      const { accepted, rejected } = validateFiles(action.files, { accept: rules.accept, maxSize: rules.maxSize, maxFiles: room });
      const why = new Map(rejected.map((r) => [r.file, r.reason]));
      const ok = new Set(accepted);
      const added = action.files.map((file, i): UploadItem<F> => {
        const id = action.ids[i] ?? `${file.name}-${i}`;
        const reason = ok.has(file) ? undefined : why.get(file);
        return reason
          ? { id, file, name: file.name, size: file.size, status: "rejected", progress: 0, reason, error: rejectMessage(reason, rules) }
          : { id, file, name: file.name, size: file.size, status: "queued", progress: 0 };
      });
      return [...items, ...added];
    }
    case "start":
      return setItem(items, action.id, (it) => (it.status === "queued" || it.status === "uploading" ? { ...it, status: "uploading", progress: 0, error: undefined, rate: undefined, at: action.now, loaded: 0 } : null));
    case "progress":
      return setItem(items, action.id, (it) => {
        if (it.status !== "uploading") return null;
        const progress = Math.min(100, Math.max(it.progress, action.progress));
        if (progress === it.progress) return null;
        const loaded = (progress / 100) * it.size;
        const dt = action.now - (it.at ?? action.now);
        const sample = dt > 0 ? (loaded - (it.loaded ?? 0)) / dt : undefined;
        const rate = sample === undefined ? it.rate : it.rate === undefined ? sample : it.rate + SMOOTH * (sample - it.rate);
        return { ...it, progress, loaded, at: action.now, rate };
      });
    case "done":
      return setItem(items, action.id, (it) => (it.status === "uploading" || it.status === "queued" ? { ...it, status: "done", progress: 100, error: undefined, rate: undefined } : null));
    case "fail":
      return setItem(items, action.id, (it) => (it.status === "uploading" || it.status === "queued" ? { ...it, status: "failed", error: action.error || "Upload failed", rate: undefined } : null));
    case "retry":
      return setItem(items, action.id, (it) => (it.status === "failed" ? { ...it, status: "queued", progress: 0, error: undefined } : null));
    case "remove": {
      const next = items.filter((it) => it.id !== action.id);
      return next.length === items.length ? items : next;
    }
    case "clear": {
      // Keeps what is still on its way, so Clear never cancels a running upload.
      const next = items.filter((it) => it.status === "queued" || it.status === "uploading");
      return next.length === items.length ? items : next;
    }
    case "reset":
      return action.items;
  }
}

/** Queued rows to start now, in list order, so no more than `concurrency` upload at once. */
export function nextToStart(items: Pick<UploadItem<unknown>, "id" | "status">[], concurrency = 3): string[] {
  const running = items.filter((it) => it.status === "uploading").length;
  const room = Math.max(0, Math.floor(concurrency) - running);
  return items.filter((it) => it.status === "queued").slice(0, room).map((it) => it.id);
}

/** Seconds left from the smoothed rate, or undefined until there is one. */
export function secondsLeft(item: Pick<UploadItem<unknown>, "status" | "size" | "progress" | "rate">): number | undefined {
  if (item.status !== "uploading" || !item.rate || item.rate <= 0) return undefined;
  const left = item.size * (1 - item.progress / 100);
  return Math.max(0, left / item.rate / 1000);
}

/** "Almost done", "12s left", "3 min left", "1 h 5 min left". */
export function formatTimeLeft(seconds?: number): string {
  if (seconds === undefined || !Number.isFinite(seconds)) return "";
  if (seconds < 1.5) return "Almost done";
  if (seconds < 60) return `${Math.round(seconds)}s left`;
  const min = Math.round(seconds / 60);
  if (min < 60) return `${min} min left`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min left` : `${h} h left`;
}

export type UploadTone = "idle" | "busy" | "done" | "error";

/** The footer: "2 of 4 uploaded", with "1 failed" and "1 rejected" after it, and the tone of the dot. */
export function uploadSummary(items: Pick<UploadItem<unknown>, "status">[]): { done: number; total: number; failed: number; rejected: number; busy: number; label: string; tone: UploadTone } {
  let done = 0, failed = 0, rejected = 0, busy = 0;
  for (const it of items) {
    if (it.status === "done") done++;
    else if (it.status === "failed") failed++;
    else if (it.status === "rejected") rejected++;
    else busy++;
  }
  const total = items.length - rejected;
  const parts = [total ? `${done} of ${total} uploaded` : "Nothing uploaded"];
  if (failed) parts.push(`${failed} failed`);
  if (rejected) parts.push(`${rejected} rejected`);
  const tone: UploadTone = busy ? "busy" : failed || rejected ? "error" : total && done === total ? "done" : "idle";
  return { done, total, failed, rejected, busy, label: parts.join(", "), tone };
}

/** The drop area's title while files are held over it: "Drop 3 files", "Drop 1 file", "Drop files" when the count is unknown. */
export function dropTitle(count?: number): string {
  if (!count || count < 1) return "Drop files";
  return `Drop ${count} ${count === 1 ? "file" : "files"}`;
}

export type BadgeKind = "pdf" | "image" | "sheet" | "video" | "doc" | "other";

/** The coloured badge of a row: its kind and a short label from the extension ("PDF", "PNG", "XLSX"). */
export function uploadBadge(name: string): { kind: BadgeKind; label: string } {
  const k = fileKind(name);
  const kind: BadgeKind = k === "pdf" || k === "image" || k === "sheet" || k === "video" || k === "doc" ? k : "other";
  const ext = /\.([a-z0-9]+)$/i.exec(name.trim())?.[1]?.toUpperCase() ?? "";
  return { kind, label: ext && ext.length <= 4 ? ext : kind === "other" ? "FILE" : kind.toUpperCase().slice(0, 4) };
}

/** What a status change says in the live region, or "" for none. */
export function announceFor(prev: UploadStatus | undefined, item: Pick<UploadItem<unknown>, "name" | "status" | "error">): string {
  if (prev === item.status) return "";
  if (item.status === "done") return `${item.name} uploaded.`;
  if (item.status === "failed") return `${item.name} failed: ${item.error ?? "Upload failed"}.`;
  if (item.status === "rejected") return `${item.name} not added: ${item.error ?? "rejected"}.`;
  return "";
}

/** Signature of a real upload: report 0 to 100 through onProgress, resolve when stored, reject to fail the row. */
export type UploadFn<F = File> = (file: F, onProgress: (percent: number) => void, signal: AbortSignal) => Promise<unknown>;

/**
 * A stand-in server for demos: ticks progress at a speed that suits the size (about 1 to 5 seconds), with a little
 * jitter, and resolves. `fail` rejects at that percent with the given message. Stops at once when aborted.
 */
export function simulateUpload(
  file: { size: number },
  onProgress: (percent: number) => void,
  signal?: AbortSignal,
  { fail, failAt = 55, speed = 4_000_000, tick = 120, random = Math.random }: { fail?: string; failAt?: number; speed?: number; tick?: number; random?: () => number } = {},
): Promise<void> {
  return new Promise((resolve, reject) => {
    const total = Math.min(5000, Math.max(1000, (file.size / speed) * 1000));
    let pct = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const abort = () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    if (signal?.aborted) return abort();
    signal?.addEventListener("abort", abort, { once: true });
    const step = () => {
      pct = Math.min(100, pct + (tick / total) * 100 * (0.6 + random() * 0.8));
      if (fail && pct >= failAt) {
        signal?.removeEventListener("abort", abort);
        return reject(new Error(fail));
      }
      onProgress(pct);
      if (pct >= 100) {
        signal?.removeEventListener("abort", abort);
        return resolve();
      }
      timer = setTimeout(step, tick);
    };
    timer = setTimeout(step, tick);
  });
}
