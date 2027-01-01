"use client";
/** @registry name="listing-editor" type="block" title="Listing editor" description="The editor behind a directory listing: a side list of sections marked done, to do or optional, one section of your fields at a time, and a bar that says what is left, where each item jumps to its field, with Preview, Save draft and Submit, saving and saved states and server errors. The side list folds away on a phone." */
/**
 * ListingEditor: a long form split into sections, for a directory listing, a profile or a submission.
 *
 * - The fields are yours (children of each section) and so are validation and storage: pass `missing`, the required
 *   fields still empty or wrong, and the editor marks their sections to do and lists them in the bar.
 * - One section shows at a time. The others stay mounted and hidden, so what people typed stays and every field can
 *   be focused: an item in the bar or in a server error opens its section and focuses its control by id.
 * - Submit with something left jumps to the first missing field instead of calling `onSubmit`.
 * - Save draft shows saving, saved and failed with Retry, from `save` when you pass it, else from the promise of
 *   `onSaveDraft`. A spinner shows only when a wait passes 300ms, then stays at least 500ms; clicks meanwhile are
 *   ignored. A rejected `onSubmit` without `errors` shows a short failure. `errors` from your server show in the bar
 *   line, the space that is always there, so nothing moves: each names its field and jumps to it; show the full
 *   message at the field (a Field `error`).
 * - Under 620px of its own width the side list folds into one line with the open section and its place.
 * - Keyboard: Tab through the side list, Enter opens a section and moves focus to its heading. Nothing animates but
 *   the phone list fold.
 */
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { Fold, prefersReducedMotion } from "@/registry/knowns/lib/knowns/motion";
import { Button } from "../../button";
import { SaveState, type SaveStatus } from "../../save-state/save-state";
import { DIR_ACCENT_INK, DIR_CONTROL_RADIUS, DIR_HEADING, DIR_META, DIR_POSITIVE_FILL, DIR_TEXT } from "./directory-theme";
import { delayedFlag, errorLabels, leftSentence, leftSummary, pickSection, sectionPosition, sectionProgress, sectionState, type ListingMissing, type ListingSectionInfo, type ListingSectionState } from "./listing-editor-utils";

export type { ListingMissing, ListingSectionState };

export interface ListingSection extends ListingSectionInfo {
  title: string;
  /** One line under the section heading. */
  description?: ReactNode;
  /** The fields of this section. Give each control a unique id: `missing` and `errors` point at it. */
  children: ReactNode;
}

/** An error from your server. With `field` it links to that control; `section` is found from the field when left out. */
export interface ListingError {
  /** The full sentence, announced and shown in the bar for an error with no field. Show it at the field as well. */
  message: string;
  /** A short name for the bar: "website". Default: the title of its section. */
  label?: string;
  field?: string;
  section?: string;
}

export interface ListingSave {
  state: SaveStatus;
  savedAt?: number | Date;
  /** Why the save failed, in the Retry tooltip. */
  error?: ReactNode;
  onRetry?: () => void;
}

export interface ListingEditorProps {
  sections: ListingSection[];
  /** Required fields still empty or wrong, in the order to fill them. Empty or left out: ready to submit. */
  missing?: ListingMissing[];
  /** Above the two columns: the listing name, icon and status. Your own markup. */
  header?: ReactNode;
  /** Controlled open section. */
  section?: string;
  defaultSection?: string;
  onSectionChange?: (id: string) => void;
  /** Errors from your server after a save or submit, named in the bar with a jump to each field. */
  errors?: ListingError[];
  /** The save state, when you track it. Without it the editor follows the promise of `onSaveDraft`. */
  save?: ListingSave;
  onPreview?: () => void;
  onSaveDraft?: () => void | Promise<void>;
  /** Called only when nothing is left. May be async: Submit shows a spinner meanwhile. */
  onSubmit?: () => void | Promise<void>;
  previewLabel?: string;
  saveLabel?: string;
  submitLabel?: string;
  /** Keep the bar on screen at the bottom while the form scrolls. Default true; turn it off when your page has its own footer. */
  stickyBar?: boolean;
  /** How many missing items the bar names before "and 2 more". Default 3. */
  maxLeft?: number;
  /** Under the side list, e.g. a Delete listing button. */
  asideFooter?: ReactNode;
  className?: string;
  "aria-label"?: string;
}

const S = { viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

const STATE_WORD: Record<ListingSectionState, string> = { done: "done", todo: "to do", optional: "optional" };

/** The mark beside a section: a filled check when done, an empty ring to do, a small dot when optional. */
function ErrorMark() {
  return (
    <svg {...S} className="size-3.5 shrink-0 translate-y-0.5 text-red-600 dark:text-red-400">
      <circle cx="8" cy="8" r="6.2" />
      <path d="M8 4.8v3.6M8 11h.01" />
    </svg>
  );
}

function StateMark({ state }: { state: ListingSectionState }) {
  if (state === "done")
    return (
      <span aria-hidden="true" className={cn("grid size-4 shrink-0 place-items-center rounded-full", DIR_POSITIVE_FILL)}>
        <svg {...S} strokeWidth={2.2} className="size-2.5">
          <path d="m3.5 8.3 2.9 2.9 6-6.4" />
        </svg>
      </span>
    );
  if (state === "todo") return <span aria-hidden="true" className="size-4 shrink-0 rounded-full shadow-[inset_0_0_0_1.5px_color-mix(in_srgb,var(--foreground)_32%,transparent)]" />;
  return (
    <span aria-hidden="true" className="grid size-4 shrink-0 place-items-center">
      <span className="size-1.5 rounded-full bg-[color-mix(in_srgb,var(--foreground)_30%,transparent)]" />
    </span>
  );
}

/** Find the section a control lives in, from the DOM. */
function sectionOf(root: HTMLElement | null, field: string): string | null {
  const el = root?.ownerDocument.getElementById(field);
  if (!el || !root?.contains(el)) return null;
  return el.closest<HTMLElement>("[data-listing-section]")?.dataset.listingSection ?? null;
}

/** A section editor with done / to do / optional states, a what-is-left bar that jumps to fields, and save and submit states. */
export function ListingEditor({
  sections,
  missing = [],
  header,
  section,
  defaultSection,
  onSectionChange,
  errors,
  save,
  onPreview,
  onSaveDraft,
  onSubmit,
  previewLabel = "Preview",
  saveLabel = "Save draft",
  submitLabel = "Submit for review",
  maxLeft = 3,
  stickyBar = true,
  asideFooter,
  className,
  "aria-label": ariaLabel = "Listing editor",
}: ListingEditorProps) {
  const uid = useId();
  const root = useRef<HTMLDivElement>(null);
  const [own, setOwn] = useState(() => pickSection(sections, defaultSection));
  const active = pickSection(sections, section ?? own ?? undefined);
  const [listOpen, setListOpen] = useState(false);
  const [ownSave, setOwnSave] = useState<{ state: SaveStatus; at?: number }>({ state: "idle" });
  const [submitting, setSubmitting] = useState(false);
  /** Busy means a wait is on (clicks are ignored); the spinner itself shows only once the wait passes SPIN_DELAY. */
  const busy = useRef({ save: false, submit: false });
  const [submitFailed, setSubmitFailed] = useState(false);
  const [notice, setNotice] = useState("");
  /** What to focus once the section it lives in is showing: a field id, or "heading". Read only in the effect below. */
  const pending = useRef<string | null>(null);
  const [focusTick, setFocusTick] = useState(0);

  const order = sections.map((s) => s.id);
  const left = leftSummary(missing, order, maxLeft);
  const progress = sectionProgress(sections, missing);
  const activeSection = sections.find((s) => s.id === active);

  useEffect(() => {
    const target = pending.current;
    if (!target || !root.current) return;
    pending.current = null;
    const doc = root.current.ownerDocument;
    const el = target === "heading" ? doc.getElementById(`${uid}-h`) : doc.getElementById(target);
    if (!el) return;
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: target === "heading" ? "nearest" : "center", behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }, [focusTick, active, uid]);

  const open = (id: string, focus: string) => {
    pending.current = focus;
    setFocusTick((t) => t + 1);
    setListOpen(false);
    if (id === active) return;
    setOwn(id);
    onSectionChange?.(id);
  };

  const jump = (field: string, sectionId?: string) => {
    const target = sectionId ?? sectionOf(root.current, field);
    if (target) open(target, field);
  };

  const runSave = async () => {
    if (!onSaveDraft || busy.current.save) return;
    busy.current.save = true;
    const slow = delayedFlag((on) => setOwnSave((s) => ({ ...s, state: on ? "saving" : s.state })));
    try {
      await onSaveDraft();
      await slow.done();
      setOwnSave({ state: "saved", at: Date.now() });
    } catch {
      await slow.done();
      setOwnSave((s) => ({ ...s, state: "failed" }));
    } finally {
      busy.current.save = false;
    }
  };

  const runSubmit = async () => {
    const first = leftSummary(missing, order, 1).shown[0];
    if (first) {
      setNotice(`${leftSentence(missing, order, maxLeft)}. Fill in ${first.label} first.`);
      jump(first.field, first.section);
      return;
    }
    if (!onSubmit || busy.current.submit) return;
    busy.current.submit = true;
    setSubmitFailed(false);
    setNotice("");
    const slow = delayedFlag(setSubmitting);
    try {
      await onSubmit();
    } catch {
      setSubmitFailed(true);
    } finally {
      await slow.done();
      setSubmitting(false);
      busy.current.submit = false;
    }
  };

  const fixes = errors ?? [];
  const fixLabels = errorLabels(fixes, Object.fromEntries(sections.map((s) => [s.id, s.title.toLowerCase()])));
  /** What the live region says: server errors in full, else the last notice. */
  const spoken = fixes.length ? `${fixes.length === 1 ? "1 thing needs a fix" : `${fixes.length} things need a fix`}: ${fixes.map((e) => e.message).join(" ")}` : submitFailed ? "Could not submit. Your edits are still here." : notice;
  /** The save line, from the caller's `save` or the editor's own. Plain values only: the retry callback stays apart, so render never touches the busy ref. */
  const saveState: SaveStatus | null = save ? save.state : onSaveDraft ? ownSave.state : null;
  const savedAt = save ? save.savedAt : ownSave.at;
  const retrySave = save ? save.onRetry : () => void runSave();
  const showSave = saveState !== null && saveState !== "idle";
  const saving = saveState === "saving";

  const sideList = (
    <ul className="flex flex-col gap-0.5">
      {sections.map((s) => {
        const state = sectionState(s, missing);
        const current = s.id === active;
        return (
          <li key={s.id}>
            <button
              type="button"
              aria-current={current ? "step" : undefined}
              onClick={() => open(s.id, "heading")}
              className={cn(
                DIR_CONTROL_RADIUS,
                DIR_TEXT,
                "flex h-9 w-full min-w-0 cursor-pointer items-center gap-2.5 px-2.5 text-left leading-5 transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) pointer-coarse:h-11",
                current ? "bg-[color-mix(in_srgb,var(--foreground)_6%,transparent)] font-medium text-foreground" : "text-muted-foreground hover:bg-[color-mix(in_srgb,var(--foreground)_4%,transparent)] hover:text-foreground",
                focusRing,
              )}
            >
              <StateMark state={state} />
              <span className="min-w-0 flex-1 truncate">{s.title}</span>
              <span className="sr-only">, {STATE_WORD[state]}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div ref={root} role="region" aria-label={ariaLabel} aria-busy={saving || submitting || undefined} className={cn("@container relative w-full min-w-0", className)}>
      {header && <div className="mb-6 @[620px]:mb-8">{header}</div>}

      <div className="grid gap-5 @[620px]:grid-cols-[12rem_minmax(0,1fr)] @[620px]:gap-6 @[880px]:grid-cols-[13.5rem_minmax(0,1fr)] @[880px]:gap-10">
        {/* Side list: a column on wide screens, one folded line on a phone. */}
        <nav aria-label="Sections" className="min-w-0 @[620px]:sticky @[620px]:top-4 @[620px]:self-start">
          <div className="@[620px]:hidden">
            <button
              type="button"
              aria-expanded={listOpen}
              aria-controls={`${uid}-list`}
              onClick={() => setListOpen((o) => !o)}
              className={cn(DIR_CONTROL_RADIUS, DIR_TEXT, "flex h-11 w-full min-w-0 cursor-pointer items-center gap-2.5 px-3 text-left leading-5 shadow-[inset_0_0_0_1px_var(--border)]", focusRing)}
            >
              {activeSection && <StateMark state={sectionState(activeSection, missing)} />}
              <span className="min-w-0 flex-1 truncate font-medium text-foreground">{activeSection?.title}</span>
              <span className={cn(DIR_META, "shrink-0 text-muted-foreground tabular-nums")}>{sectionPosition(sections, active)}</span>
              <svg {...S} className={cn("size-3.5 shrink-0 text-muted-foreground transition-transform duration-(--kn-dur) ease-(--kn-ease-out)", listOpen && "rotate-180")}>
                <path d="M4.25 6.25 8 10l3.75-3.75" />
              </svg>
            </button>
            <Fold open={listOpen}>
              <div id={`${uid}-list`} className="pt-2">
                {sideList}
                {asideFooter && <div className="mt-2 border-t border-border pt-2">{asideFooter}</div>}
              </div>
            </Fold>
          </div>
          <div className="hidden @[620px]:block">
            <p className={cn(DIR_META, "mb-2 px-2.5 leading-4 text-muted-foreground tabular-nums")}>
              {progress.done} of {progress.total} required sections done
            </p>
            {sideList}
            {asideFooter && <div className="mt-4 border-t border-border pt-4">{asideFooter}</div>}
          </div>
        </nav>

        {/* scroll margin: a focused or jumped-to field never lands under the sticky bar (or a phone keyboard above it) */}
        <div className="min-w-0 [&_:is(input,textarea,select,button,[tabindex])]:scroll-mb-36 @[620px]:[&_:is(input,textarea,select,button,[tabindex])]:scroll-mb-24">

          {sections.map((s) => {
            const current = s.id === active;
            return (
              <section key={s.id} data-listing-section={s.id} hidden={!current} aria-labelledby={current ? `${uid}-h` : undefined}>
                {current && (
                  <header className="mb-5">
                    <h2 id={`${uid}-h`} tabIndex={-1} className={cn(DIR_HEADING, "w-fit rounded-sm leading-7 text-foreground", focusRing)}>
                      {s.title}
                      {s.optional && <span className={cn(DIR_META, "ml-2 align-middle font-normal text-muted-foreground")}>Optional</span>}
                    </h2>
                    {s.description && <p className={cn(DIR_TEXT, "mt-1 max-w-[60ch] leading-5 text-muted-foreground")}>{s.description}</p>}
                  </header>
                )}
                <div className="flex flex-col gap-5">{s.children}</div>
              </section>
            );
          })}
        </div>
      </div>

      {/* The bar: what is left, the save state and the three actions. */}
      <div className={cn("mt-8 border-t border-border bg-background py-3", stickyBar && "sticky bottom-0 z-10")}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
          <p className={cn(DIR_TEXT, "min-w-0 flex-1 basis-64 leading-5 text-pretty text-muted-foreground")}>
            {fixes.length > 0 ? (
              <>
                <span className="inline-flex items-baseline gap-1.5 text-foreground">
                  <ErrorMark />
                  <span>{fixes.length === 1 ? "1 to fix:" : `${fixes.length} to fix:`}</span>
                </span>{" "}
                {fixes.map((e, i) => (
                  <span key={i}>
                    {e.field ? (
                      <button type="button" onClick={() => jump(e.field!, e.section)} className={cn("cursor-pointer rounded-sm underline decoration-[color-mix(in_srgb,currentColor_30%,transparent)] underline-offset-2 hover:decoration-current", DIR_ACCENT_INK, focusRing)}>
                        {fixLabels[i]}
                      </button>
                    ) : (
                      <span className="text-foreground">{e.message}</span>
                    )}
                    {i < fixes.length - 1 ? ", " : ""}
                  </span>
                ))}
              </>
            ) : submitFailed ? (
              <span className="inline-flex items-baseline gap-1.5 text-foreground">
                <ErrorMark />
                <span>Could not submit. Your edits are still here; try again in a moment.</span>
              </span>
            ) : left.count === 0 ? (
              <span className="inline-flex items-center gap-1.5 text-foreground">
                <StateMark state="done" />
                Nothing left, ready to submit
              </span>
            ) : (
              <>
                <span className="text-foreground tabular-nums">{left.count} left:</span>{" "}
                {left.shown.map((m, i) => (
                  <span key={`${m.section}-${m.field}`}>
                    <button
                      type="button"
                      onClick={() => jump(m.field, m.section)}
                      className={cn(
                        "cursor-pointer rounded-sm underline decoration-[color-mix(in_srgb,currentColor_30%,transparent)] underline-offset-2 hover:decoration-current",
                        DIR_ACCENT_INK,
                        focusRing,
                      )}
                    >
                      {m.label}
                    </button>
                    {i < left.shown.length - 1 ? ", " : ""}
                  </span>
                ))}
                {left.more > 0 && <span> and {left.more} more</span>}
              </>
            )}
          </p>
          {(showSave || onPreview) && (
            <div className="flex w-full min-w-0 items-center gap-2 @[620px]:w-auto">
              {showSave && saveState && <SaveState state={saveState} lastSavedAt={savedAt} error={save?.error} onRetry={retrySave} size="sm" className="mr-auto @[620px]:mr-1" />}
              {onPreview && (
                <Button variant="ghost" onClick={onPreview} className="ml-auto @[620px]:ml-0">
                  {previewLabel}
                </Button>
              )}
            </div>
          )}
          <div className="flex w-full items-center gap-2 @[620px]:w-auto [&>*]:flex-1 @[620px]:[&>*]:flex-none">
            {onSaveDraft && (
              <Button variant="secondary" loading={saving} onClick={() => void (save ? onSaveDraft() : runSave())}>
                {saveLabel}
              </Button>
            )}
            {onSubmit && (
              <Button loading={submitting} aria-describedby={`${uid}-left`} onClick={() => void runSubmit()}>
                {submitLabel}
              </Button>
            )}
          </div>
        </div>
        <p id={`${uid}-left`} className="sr-only">
          {leftSentence(missing, order, maxLeft)}
        </p>
        <p role="status" aria-live="polite" className="sr-only">
          {spoken}
        </p>
      </div>
    </div>
  );
}

export default ListingEditor;
