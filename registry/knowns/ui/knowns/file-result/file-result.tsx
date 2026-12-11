"use client";
/** @registry name="file-result" type="ui" title="File result" description="The file an agent made, as a card in the chat: a tile with the file's kind, the name, size, pages and where it was saved, a thin bar while it is still being written, an error with Try again, and Open and Download." */

/**
 * FileResult: one generated file in a chat turn (a report PDF, a CSV export, a slide deck). The tile takes its label and
 * tint from the file name (PDF red, sheets green, docs blue, slides amber, images pink). `status` is "generating" while
 * the agent writes it (a thin progress bar, Open and Download wait), "ready", or "error" with `onRetry`. Open and Download
 * are links when you pass `href` / `downloadHref`, else buttons that call onOpen / onDownload. It is a group named by the
 * file, so a screen reader hears "File: Northgate brief.pdf" before the actions.
 */
import { type ReactNode } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { Button, buttonClass } from "../button";
import { Progress } from "../progress";
import { fileKindOf, formatBytes, kindLabel, type FileKind } from "./file-result-utils";

export { extensionOf, fileKindOf, formatBytes, kindLabel, type FileKind } from "./file-result-utils";

export type FileResultStatus = "generating" | "ready" | "error";

export interface FileResultProps {
  /** File name with its extension: the kind comes from it. */
  name: string;
  /** Override the kind found from the name. */
  kind?: FileKind;
  /** Size in bytes. */
  size?: number;
  /** More facts after the size: "2 pages", "1,204 rows". */
  meta?: ReactNode;
  /** Where it was saved: "Documents", "Shared drive". */
  location?: ReactNode;
  /** Default "ready". */
  status?: FileResultStatus;
  /** While generating, 0 to 1. Leave out for an indeterminate bar. */
  progress?: number;
  /** While generating: the line under the name. Default "Writing the file". */
  progressLabel?: ReactNode;
  /** With status "error": what went wrong. Default "The file could not be made". */
  error?: ReactNode;
  onRetry?: () => void;
  /** Open link (same tab or a viewer). Wins over onOpen. */
  href?: string;
  onOpen?: () => void;
  /** Download link; gets the `download` attribute with the file name. Wins over onDownload. */
  downloadHref?: string;
  onDownload?: () => void;
  /** A small preview (a first-page thumbnail) instead of the kind tile. 40 x 48. */
  preview?: ReactNode;
  className?: string;
}

const TINT: Record<FileKind, string> = {
  pdf: "bg-red-500/12 text-red-700 dark:text-red-300",
  sheet: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
  doc: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
  slides: "bg-amber-500/14 text-amber-700 dark:text-amber-300",
  image: "bg-pink-500/12 text-pink-700 dark:text-pink-300",
  archive: "bg-muted text-muted-foreground",
  code: "bg-muted text-muted-foreground",
  text: "bg-muted text-muted-foreground",
  file: "bg-muted text-muted-foreground",
};

const g = { viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
const OpenGlyph = () => (
  <svg {...g}>
    <path d="M9 2.5h4.5V7M13.5 2.5 7.5 8.5M11.5 9.5v4h-9v-9h4" />
  </svg>
);
const DownloadGlyph = () => (
  <svg {...g}>
    <path d="M8 2.5V10M5 7l3 3 3-3M3 12.5h10" />
  </svg>
);
const AlertGlyph = () => (
  <svg {...g} className="size-3.5 flex-none">
    <path d="M8 2.5 14 13H2zM8 6.5v3M8 11.2v.01" />
  </svg>
);

export function FileResult({ name, kind: kindProp, size, meta, location, status = "ready", progress, progressLabel = "Writing the file", error = "The file could not be made", onRetry, href, onOpen, downloadHref, onDownload, preview, className }: FileResultProps) {
  const kind = kindProp ?? fileKindOf(name);
  const ready = status === "ready";
  const facts = [size !== undefined ? formatBytes(size) : null, meta, location ? <>saved to {location}</> : null].filter((x) => x !== null && x !== undefined && x !== "");
  const canOpen = ready && (href || onOpen);
  const canDownload = ready && (downloadHref || onDownload);

  return (
    <div role="group" aria-label={`File: ${name}`} aria-busy={status === "generating" || undefined} className={cn("relative flex min-w-0 items-center gap-3 overflow-hidden rounded-2xl border border-border bg-card p-3 text-card-foreground shadow-xs", className)}>
      {preview ? (
        <span className="h-12 w-10 flex-none overflow-hidden rounded-[8px] bg-muted">{preview}</span>
      ) : (
        <span aria-hidden="true" className={cn("grid h-12 w-10 flex-none place-items-end rounded-[8px] p-1 text-[9.5px] font-semibold tracking-[0.02em]", TINT[kind])}>
          {kindLabel(name)}
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-[13.5px] font-medium">{name}</span>
        {status === "generating" ? (
          <span className="text-[12px] text-muted-foreground">
            {progressLabel}
            {progress !== undefined && <span className="tabular-nums"> · {Math.round(Math.min(1, Math.max(0, progress)) * 100)}%</span>}
          </span>
        ) : status === "error" ? (
          <span role="alert" className="flex items-center gap-1 text-[12px] text-red-700 dark:text-red-300">
            <AlertGlyph />
            {error}
          </span>
        ) : (
          facts.length > 0 && (
            <span className="truncate text-[12px] text-muted-foreground">
              {facts.map((f, i) => (
                <span key={i}>
                  {i > 0 && " · "}
                  {f}
                </span>
              ))}
            </span>
          )
        )}
      </span>

      {status === "error" && onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
      {canOpen &&
        (href ? (
          <a href={href} className={buttonClass("secondary", "sm")}>
            <OpenGlyph />
            Open
          </a>
        ) : (
          <Button variant="secondary" size="sm" icon={<OpenGlyph />} onClick={onOpen}>
            Open
          </Button>
        ))}
      {canDownload &&
        (downloadHref ? (
          <a href={downloadHref} download={name} aria-label={`Download ${name}`} className={buttonClass("ghost", "sm", true)}>
            <DownloadGlyph />
          </a>
        ) : (
          <Button variant="ghost" size="sm" icon={<DownloadGlyph />} aria-label={`Download ${name}`} onClick={onDownload} />
        ))}

      {status === "generating" && (
        <span className="absolute inset-x-0 bottom-0">
          <Progress aria-label={`Writing ${name}`} value={progress === undefined ? undefined : Math.round(progress * 100)} indeterminate={progress === undefined} valueLabel="none" size="sm" />
        </span>
      )}
    </div>
  );
}

export default FileResult;
