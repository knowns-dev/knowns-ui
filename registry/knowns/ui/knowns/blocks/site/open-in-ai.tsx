"use client";
/** @registry name="open-in-ai" type="block" title="Open in AI" description="A prompt to hand to a coding agent: folded to a few lines, Copy prompt, and Open in Claude, ChatGPT or Cursor, with an optional safe or with-secret choice." */
/**
 * OpenInAi: a prompt someone hands to their coding agent. It shows the first lines with the rest folded, a Copy
 * prompt button, and Open in buttons that start a new chat with the prompt filled in.
 *
 * Pass `securePrompt` (the same prompt with a key or token in it) to offer Safe / Include my key. Copy uses the
 * chosen one; the Open in links always carry `prompt`, because a URL ends up in history, logs and the chat app's
 * servers. Pass the secret itself as `secret` to mask it in the preview. A prompt too long for a link (over `maxUrl`)
 * is copied first and the app opens on a new chat, with a note to paste.
 *
 * The brand marks are trademarks of their owners, shown only to name the app a button opens (see
 * lib/knowns/icons/LICENSES.md). There is no Cursor mark in the set, so Cursor gets a plain pointer glyph.
 */
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cn, writeClipboard } from "@/registry/knowns/lib/knowns/utils";
import { Fold, SwapText } from "@/registry/knowns/lib/knowns/motion";
import { modelIcon } from "@/registry/knowns/lib/knowns/icons/model-icons";
import { buttonClass } from "@/registry/knowns/ui/knowns/button";
import { SegmentedControl } from "@/registry/knowns/ui/knowns/segmented-control";
import { fitsUrl, foldText, linesLabel, maskSecret, MAX_URL, openInHome, openInUrl, type OpenInPresetId } from "./open-in-ai-utils";

export { fitsUrl, foldText, linesLabel, maskSecret, MAX_URL, OPEN_IN_ENDPOINTS, openInHome, openInUrl, type OpenInPresetId } from "./open-in-ai-utils";

export interface OpenInProvider {
  id: string;
  label: string;
  /** The prefilled-chat link for a prompt. */
  href: (text: string) => string;
  /** Where to go when the prompt is too long for a link: the app's new chat page. */
  home: string;
  icon?: ReactNode;
}

function PointerGlyph() {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" className="size-full">
      <path d="M3.2 2.4a.6.6 0 0 1 .84-.55l9.3 4.5a.6.6 0 0 1-.06 1.1L9.2 8.9l-1.5 4.1a.6.6 0 0 1-1.1.05z" />
    </svg>
  );
}

const preset = (id: OpenInPresetId, label: string, icon: ReactNode): OpenInProvider => ({ id, label, href: (t) => openInUrl(id, t), home: openInHome(id), icon });

/** Claude, ChatGPT and Cursor, in that order. Pick some with `openInPresets("claude", "cursor")`. */
export function openInPresets(...ids: OpenInPresetId[]): OpenInProvider[] {
  const all: Record<OpenInPresetId, OpenInProvider> = {
    claude: preset("claude", "Claude", modelIcon("claude")),
    chatgpt: preset("chatgpt", "ChatGPT", modelIcon("chatgpt")),
    cursor: preset("cursor", "Cursor", <PointerGlyph />),
  };
  return (ids.length ? ids : (["claude", "chatgpt", "cursor"] as const)).map((id) => all[id]);
}

export interface OpenInAiCopy {
  safe?: string;
  secret?: string;
  /** Under the choice in Safe mode. */
  safeNote?: ReactNode;
  /** Under the choice with the secret included. */
  secretNote?: ReactNode;
  copy?: string;
  copied?: string;
  openIn?: string;
  /** The line under the buttons. */
  footer?: ReactNode;
}

export interface OpenInAiProps {
  /** The prompt. Open in always sends this one. */
  prompt: string;
  /** The same prompt with a secret in it: adds the Safe / Include my key choice. Only Copy uses it. */
  securePrompt?: string;
  /** The secret inside securePrompt, masked to its last 4 characters in the preview. */
  secret?: string;
  /** Default: Claude, ChatGPT and Cursor (openInPresets()). An empty list hides the Open in buttons. */
  providers?: OpenInProvider[];
  /** Lines shown before the fold. Default 6. */
  foldLines?: number;
  /** Longest link handed out; a longer one copies first and opens the app's new chat. Default 6000. */
  maxUrl?: number;
  /** After a copy, with which prompt was copied. Show a toast here if your app has one. */
  onCopy?: (which: "safe" | "secret") => void;
  /** After an Open in press, and whether it went as a link or as copy-then-open. */
  onOpen?: (id: string, how: "link" | "copy") => void;
  /** The preview's accessible name. Default "Prompt". */
  label?: string;
  copy?: OpenInAiCopy;
  /** data-* attributes for the Copy prompt button, such as an analytics hook. */
  copyButtonProps?: Record<`data-${string}`, string>;
  className?: string;
}

/** A prompt for a coding agent with Copy and Open in buttons. */
export function OpenInAi({ prompt, securePrompt, secret, providers, foldLines = 6, maxUrl = MAX_URL, onCopy, onOpen, label = "Prompt", copy: words, copyButtonProps, className }: OpenInAiProps) {
  const id = useId();
  const [mode, setMode] = useState<"safe" | "secret">("safe");
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const withSecret = Boolean(securePrompt) && mode === "secret";
  const text = withSecret ? securePrompt! : prompt;
  const preview = withSecret ? maskSecret(text, secret) : text;
  const { head, tail, hidden } = foldText(preview, foldLines);
  const list = providers ?? openInPresets();
  // Links always carry the safe prompt; one link length decides for every provider of the same endpoint length.
  const tooLong = list.some((p) => !fitsUrl(p.href(prompt), maxUrl));

  const doCopy = async (t: string, which: "safe" | "secret") => {
    try {
      await writeClipboard(t);
    } catch {
      return false;
    }
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1500);
    onCopy?.(which);
    return true;
  };

  const pre = "font-mono text-[12px] leading-5 whitespace-pre-wrap [overflow-wrap:anywhere] text-foreground/85";

  return (
    <div data-open-in-ai="" className={cn("flex min-w-0 flex-col gap-3", className)}>
      {securePrompt && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
          <SegmentedControl
            size="sm"
            aria-label="What the prompt includes"
            value={mode}
            onValueChange={(v) => setMode(v as "safe" | "secret")}
            options={[
              { value: "safe", label: words?.safe ?? "Safe" },
              { value: "secret", label: words?.secret ?? "Include my key" },
            ]}
            className="w-fit flex-none"
          />
          <p role={withSecret ? "alert" : undefined} className={cn("min-w-0 text-[12.5px] leading-snug [overflow-wrap:anywhere]", withSecret ? "text-amber-700 dark:text-amber-300" : "text-muted-foreground")}>
            {withSecret ? (words?.secretNote ?? "Your key is in this prompt. Paste it only into a tool you trust, and rotate the key if the chat is shared.") : (words?.safeNote ?? "No key in the prompt.")}
          </p>
        </div>
      )}

      <div
        className={cn(
          "overflow-hidden rounded-2xl border border-border bg-[color-mix(in_srgb,var(--muted)_30%,var(--card))] shadow-[inset_0_1px_0_rgb(255_255_255/0.7),0_1px_2px_rgb(0_0_0/0.04)] dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.06),0_1px_2px_rgb(0_0_0/0.25)]",
          withSecret && "border-amber-500/45",
        )}
      >
        <div id={`${id}-p`} role="region" aria-label={label} tabIndex={0} className="relative min-w-0 px-3.5 pt-3 pb-2.5 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
          <pre className={pre}>{head}</pre>
          {hidden > 0 && (
            <>
              <Fold
                open={open}
                className="grid grid-rows-[0fr] opacity-0 transition-[grid-template-rows,opacity] duration-(--kn-dur-fast) ease-(--kn-ease-out) data-[open=true]:grid-rows-[1fr] data-[open=true]:opacity-100 data-[open=true]:duration-(--kn-dur-glide) data-[open=true]:ease-(--kn-ease-glide) motion-reduce:transition-none [&>*]:min-h-0 [&>*]:overflow-hidden"
              >
                <pre className={pre}>{tail}</pre>
              </Fold>
              <div
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-b from-transparent to-[color-mix(in_srgb,var(--muted)_30%,var(--card))] transition-opacity duration-(--kn-dur-fast) ease-(--kn-ease-out) motion-reduce:transition-none",
                  open ? "opacity-0" : "opacity-100",
                )}
              />
            </>
          )}
        </div>
        {hidden > 0 && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={`${id}-p`}
            onClick={() => setOpen((o) => !o)}
            className="flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 border-t border-border/80 bg-card/60 text-[12.5px] font-medium tabular-nums text-muted-foreground transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted/70 [@media(hover:hover)_and_(pointer:fine)]:hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            {open ? "Show less" : `Show all ${linesLabel(hidden + foldLines)}`}
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" className={cn("size-3.5 transition-transform duration-(--kn-dur-fast) ease-(--kn-ease-out) motion-reduce:transition-none", open && "rotate-180")}>
              <path d="m4.5 6.5 3.5 3.5 3.5-3.5" />
            </svg>
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void doCopy(text, withSecret ? "secret" : "safe")}
          {...copyButtonProps}
          className={buttonClass(
            "primary",
            "sm",
            false,
            "min-w-[7.75rem] gap-1.5 active:scale-[.97] [@media(hover:none)]:hover:bg-[color:var(--kn-accent,var(--primary))] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[color:var(--kn-accent,var(--primary))]/90 motion-reduce:transform-none",
          )}
          data-copied={copied || undefined}
        >
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-3.5">
            {copied ? <path d="m3.5 8.5 3 3 6-7" /> : <path d="M5.5 5.5h7v7h-7zM3.5 10.5v-7h7" />}
          </svg>
          <SwapText value={copied}>{copied ? (words?.copied ?? "Copied") : (words?.copy ?? "Copy prompt")}</SwapText>
        </button>
        {list.length > 0 && <span className="px-1 text-[12.5px] text-muted-foreground max-sm:hidden">{words?.openIn ?? "Open in"}</span>}
        {list.map((p) =>
          tooLong ? (
            <button
              key={p.id}
              type="button"
              aria-label={`Copy the prompt and open ${p.label}`}
              onClick={async () => {
                if (await doCopy(prompt, "safe")) {
                  window.open(p.home, "_blank", "noopener,noreferrer");
                  onOpen?.(p.id, "copy");
                }
              }}
              className={buttonClass(
                "secondary",
                "sm",
                false,
                "gap-1.5 active:scale-[.97] [@media(hover:none)]:hover:bg-card dark:[@media(hover:none)]:hover:bg-[color-mix(in_srgb,var(--muted)_55%,var(--card))] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[color-mix(in_srgb,var(--muted)_65%,var(--card))] motion-reduce:transform-none",
              )}
            >
              {p.icon && <span className="grid size-3.5 place-items-center">{p.icon}</span>}
              {p.label}
            </button>
          ) : (
            <a
              key={p.id}
              href={p.href(prompt)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open in ${p.label}`}
              onClick={() => onOpen?.(p.id, "link")}
              className={buttonClass(
                "secondary",
                "sm",
                false,
                "gap-1.5 active:scale-[.97] [@media(hover:none)]:hover:bg-card dark:[@media(hover:none)]:hover:bg-[color-mix(in_srgb,var(--muted)_55%,var(--card))] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[color-mix(in_srgb,var(--muted)_65%,var(--card))] motion-reduce:transform-none",
              )}
            >
              {p.icon && <span className="grid size-3.5 place-items-center">{p.icon}</span>}
              {p.label}
            </a>
          ),
        )}
      </div>

      {list.length > 0 && (
        <p className="text-[12.5px] leading-snug text-muted-foreground [overflow-wrap:anywhere]">
          {tooLong
            ? "This prompt is too long for a link. Open in copies it and starts a new chat: paste it there."
            : (words?.footer ?? (securePrompt ? "Open in always sends the safe prompt, without your key." : "Open in starts a new chat with the prompt filled in."))}
        </p>
      )}
    </div>
  );
}

export default OpenInAi;
