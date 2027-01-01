"use client";
/** @registry name="footer-bento" type="block" title="Footer Bento" description="Editorial bento marketing footer with a brand statement tile, pill newsletter sign-up, three-column navigation with optional badges, latest release highlight, 30-day uptime strip, and bottom legal bar." */

/**
 * FooterBento: a five-tile bento marketing footer in two asymmetric rows, followed by a quiet legal row outside
 * the cards. Row 1 pairs the brand statement with a pill newsletter sign-up (or a custom slot); Row 2 pairs
 * multi-column links with the latest release and a 30-day uptime strip. Status and release come from your data.
 */
import { useId, useState, type FormEvent, type MouseEvent, type ReactNode } from "react";
import { useHomeLink } from "@/registry/knowns/lib/knowns/home";
import { MotionStyle, SwapText } from "@/registry/knowns/lib/knowns/motion";
import { socialOf, type SocialKind } from "@/registry/knowns/lib/knowns/social";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { newsletterError } from "./marketing-2b-utils";

export interface FooterBentoSocial {
  href: string;
  /** Force a platform. Default: detected from the URL (X, GitHub, LinkedIn, YouTube...). */
  kind?: SocialKind;
  /** Accessible name. Default: the platform name, e.g. "GitHub". */
  label?: string;
  /** Optional 16px custom icon. Default: the platform mark. */
  icon?: ReactNode;
}

export interface FooterBentoLink {
  label: string;
  href: string;
  /** Optional subtle pill badge shown beside the link, e.g. "New". */
  badge?: string;
  /** Opens in a new tab and announces it to screen readers. */
  external?: boolean;
}

export interface FooterBentoColumn {
  title: string;
  links: FooterBentoLink[];
}

export interface FooterBentoNewsletter {
  title: ReactNode;
  description?: ReactNode;
  placeholder?: string;
  buttonLabel?: string;
  note?: ReactNode;
  /** What to say once subscribed. Receives the trimmed email address. */
  successText?: (email: string) => ReactNode;
  /**
   * Send the address. Resolve on success; throw or return an error string on failure. Return `false` when another
   * step takes over (a sign-in dialog): the form stays as it is and claims nothing.
   */
  onSubscribe?: (email: string) => unknown;
}

export interface FooterBentoHighlight {
  label: string;
  /** Links the line to its page. */
  href?: string;
  /** Quiet text at the end of the line, e.g. the version it came with. */
  meta?: string;
}

export interface FooterBentoRelease {
  /** Top-left quiet label. Default "Latest release". */
  label?: string;
  /** Top-right quiet date, e.g. "Dec 10". */
  date?: string;
  /** Version pill, e.g. "v0.11.0". */
  version: string;
  /** Release headline. */
  title: string;
  /** Highlight lines: plain text (two read best), or items with a link and a version. */
  highlights?: (string | FooterBentoHighlight)[];
  /** Destination for the bottom changelog link. */
  href?: string;
  /** Bottom link label. Default "Read the changelog". */
  linkLabel?: string;
}

export type FooterBentoBarState = "ok" | "degraded" | "outage";

export type FooterBentoBar =
  | FooterBentoBarState
  | {
      state: FooterBentoBarState;
      label?: string;
    };

export interface FooterBentoStatus {
  /** Top-left quiet label. Default "Status". */
  label?: string;
  /** Headline status, e.g. "All systems normal". */
  headline: string;
  /** Optional link to your status page. */
  href?: string;
  /** Top-right link label. Default "View page". */
  linkLabel?: string;
  /** Quiet footnote under the uptime bars, e.g. "99.98% uptime · 0 incidents in 30 days". */
  uptime?: string;
  /** Daily status bars, oldest first. Thirty is the design. */
  bars: FooterBentoBar[];
}

export type FooterBentoNavigate = (href: string, e: MouseEvent<HTMLAnchorElement>) => void;

export interface FooterBentoProps {
  brand: ReactNode;
  brandHref?: string;
  brandLabel?: string;
  /** Crisp two-line display statement in the brand tile. */
  headline?: ReactNode;
  socials?: FooterBentoSocial[];
  /** Quiet origin or craft note bottom-right of the brand tile. */
  origin?: ReactNode;
  /** Top-right newsletter sign-up tile. */
  newsletter?: FooterBentoNewsletter;
  /** Optional custom top-right tile when not using `newsletter`. */
  topRightSlot?: ReactNode;
  /** Navigation link columns in the bottom-left tile (three read best). */
  columns: FooterBentoColumn[];
  /** Bottom-middle latest release tile. */
  release?: FooterBentoRelease;
  /** Bottom-right system status and uptime tile. */
  status?: FooterBentoStatus;
  copyright?: ReactNode;
  legal?: { label: string; href: string; external?: boolean }[];
  onNavigate?: FooterBentoNavigate;
  /** Outer container width class. Default "max-w-6xl". */
  containerClassName?: string;
  className?: string;
}

const TILE_SURFACE = "min-w-0 rounded-3xl border border-border/65 bg-muted/35 p-6 @[640px]:p-8 dark:bg-card/75";

const BAR_TONE: Record<FooterBentoBarState, { color: string; word: string }> = {
  ok: { color: "bg-foreground/15 hover:bg-foreground/30 dark:bg-foreground/20 dark:hover:bg-foreground/35", word: "Operational" },
  degraded: { color: "bg-amber-500/90 hover:bg-amber-500 dark:bg-amber-400/90", word: "Degraded" },
  outage: { color: "bg-rose-600/85 hover:bg-rose-600 dark:bg-rose-500/90", word: "Incident" },
};

function ArrowRight() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="size-3.5 transition-transform duration-(--kn-dur-fast) ease-(--kn-ease-out) group-hover:translate-x-0.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3.5 8h9M8.5 4l4 4-4 4" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m3.5 8.5 3 3 6-7" />
    </svg>
  );
}

function normalizeBar(bar: FooterBentoBar, index: number, total: number): { state: FooterBentoBarState; label: string } {
  if (typeof bar === "string") {
    const ago = total - 1 - index;
    const day = ago === 0 ? "Today" : ago === 1 ? "Yesterday" : `${ago} days ago`;
    return { state: bar, label: `${day} · ${BAR_TONE[bar].word}` };
  }
  const ago = total - 1 - index;
  const day = ago === 0 ? "Today" : ago === 1 ? "Yesterday" : `${ago} days ago`;
  return { state: bar.state, label: bar.label ?? `${day} · ${BAR_TONE[bar.state].word}` };
}

function NewsletterTile({ cfg }: { cfg: FooterBentoNewsletter }) {
  const id = useId();
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "success" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  const fieldError = touched ? newsletterError(email) : null;
  const shownError = fieldError ?? (state === "error" ? error : null);
  const msgId = `${id}-msg`;
  const buttonLabel = cfg.buttonLabel ?? "Subscribe";
  const noteText = cfg.note ?? "One email a month. Unsubscribe in one click.";

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setTouched(true);
    const bad = newsletterError(email);
    if (bad) {
      e.currentTarget.querySelector("input")?.focus();
      return;
    }
    const trimmed = email.trim();
    setError(null);
    try {
      const answer = cfg.onSubscribe?.(trimmed);
      if (answer === false) return setState("idle");
      setState("busy");
      const result = await answer;
      if (result === false) return setState("idle");
      if (typeof result === "string" && result) {
        setError(result);
        setState("error");
      } else {
        setState("success");
      }
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Could not subscribe right now. Try again in a moment.");
      setState("error");
    }
  };

  return (
    <section data-slot="footer-bento-newsletter" aria-labelledby={`${id}-title`} className={cn(TILE_SURFACE, "flex flex-col justify-between gap-6")}>
      <div>
        <h2 id={`${id}-title`} className="text-[18px] leading-snug font-semibold tracking-[-0.02em] text-foreground">
          {cfg.title}
        </h2>
        {cfg.description && <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">{cfg.description}</p>}
      </div>

      <div>
        {state === "success" ? (
          <div
            role="status"
            className="flex min-h-[54px] items-center gap-3 rounded-full border border-border/80 bg-background px-4 py-2 text-[13.5px] text-foreground"
          >
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-400">
              <CheckIcon />
            </span>
            <SwapText value={state} className="min-w-0 truncate">
              {cfg.successText ? (
                cfg.successText(email.trim())
              ) : (
                <>
                  Subscribed <span className="font-medium">{email.trim()}</span>.
                </>
              )}
            </SwapText>
          </div>
        ) : (
          <form noValidate onSubmit={submit}>
            <label htmlFor={`${id}-email`} className="sr-only">
              Email address
            </label>
            <div
              className={cn(
                "flex items-center gap-2 rounded-full border bg-background p-1.5 pl-4 transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out)",
                shownError ? "border-red-500/70 focus-within:border-red-500" : "border-border/80 focus-within:border-foreground/35",
              )}
            >
              <input
                id={`${id}-email`}
                type="email"
                autoComplete="email"
                inputMode="email"
                placeholder={cfg.placeholder ?? "you@company.com"}
                value={email}
                aria-invalid={shownError ? true : undefined}
                aria-describedby={shownError ? msgId : undefined}
                disabled={state === "busy"}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (state === "error") {
                    setState("idle");
                    setError(null);
                  }
                }}
                onBlur={() => {
                  if (email) setTouched(true);
                }}
                className="w-full min-w-0 flex-1 bg-transparent text-[14px] text-foreground placeholder:text-muted-foreground/75 outline-none disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={state === "busy"}
                aria-busy={state === "busy" || undefined}
                className={cn(
                  "relative inline-flex h-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-foreground px-5 text-[14px] font-medium text-background transition-[opacity,transform] duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:opacity-90 active:scale-[.97] disabled:cursor-not-allowed disabled:opacity-60",
                  focusRing,
                )}
              >
                <SwapText value={state === "busy" ? "busy" : "idle"}>{state === "busy" ? "Sending..." : buttonLabel}</SwapText>
              </button>
            </div>
          </form>
        )}

        <p
          id={msgId}
          aria-live="polite"
          className={cn("mt-3.5 min-h-[1.25rem] text-[13px]", shownError ? "text-red-600 dark:text-red-400" : "text-muted-foreground")}
        >
          <SwapText value={shownError ?? (state === "success" ? "done" : "note")}>
            {shownError ?? (state === "success" ? "Check your inbox or manage preferences anytime." : noteText)}
          </SwapText>
        </p>
      </div>
    </section>
  );
}

function StatusTile({ status, onNavigate }: { status: FooterBentoStatus; onNavigate?: FooterBentoNavigate }) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const bars = status.bars.map((b, i) => normalizeBar(b, i, status.bars.length));
  const activeBar = activeIndex !== null ? bars[activeIndex] : null;
  const footnote = activeBar ? activeBar.label : status.uptime;

  return (
    <section data-slot="footer-bento-status" aria-label={status.label ?? "Status"} className={cn(TILE_SURFACE, "flex flex-col")}>
      <div className="flex items-center justify-between gap-3 text-[13px] text-muted-foreground">
        <span>{status.label ?? "Status"}</span>
        {status.href && (
          <a
            href={status.href}
            onClick={(e) => onNavigate?.(status.href!, e)}
            className={cn("shrink-0 whitespace-nowrap rounded-[6px] text-muted-foreground transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:text-foreground", focusRing)}
          >
            {status.linkLabel ?? "View page"}
          </a>
        )}
      </div>

      <p className="mt-5 text-[16px] leading-snug font-semibold tracking-[-0.015em] text-foreground">{status.headline}</p>

      {bars.length > 0 && (
        <div
          role="group"
          aria-label={`${bars.length}-day uptime history`}
          onMouseLeave={() => setActiveIndex(null)}
          className="mt-5 flex h-9 items-center gap-[3px]"
        >
          {bars.map((bar, i) => (
            <button
              key={i}
              type="button"
              data-state={bar.state}
              title={bar.label}
              aria-label={bar.label}
              onMouseEnter={() => setActiveIndex(i)}
              onFocus={() => setActiveIndex(i)}
              onBlur={() => setActiveIndex((curr) => (curr === i ? null : curr))}
              className={cn(
                "h-full min-w-[2px] flex-1 cursor-pointer rounded-[2.5px] transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out)",
                BAR_TONE[bar.state].color,
                focusRing,
              )}
            />
          ))}
        </div>
      )}

      {footnote && (
        <p className="mt-4 truncate text-[13px] text-muted-foreground tabular-nums">
          <SwapText value={activeIndex ?? "summary"}>{footnote}</SwapText>
        </p>
      )}
    </section>
  );
}

export function FooterBento({
  brand,
  brandHref = "/",
  brandLabel,
  headline,
  socials = [],
  origin,
  newsletter,
  topRightSlot,
  columns,
  release,
  status,
  copyright,
  legal = [],
  onNavigate,
  containerClassName = "max-w-6xl",
  className,
}: FooterBentoProps) {
  const home = useHomeLink(brandHref);
  const hasTopRight = Boolean(newsletter || topRightSlot);
  const sideTiles = Number(Boolean(release)) + Number(Boolean(status));

  return (
    <footer data-slot="footer-bento" className={cn("bg-background text-foreground", className)}>
      <MotionStyle />
      <div className={cn("@container mx-auto w-full px-4 py-10 sm:px-6 sm:py-14", containerClassName)}>
        <div className="flex flex-col gap-3.5 @[640px]:gap-4">
          {/* Row 1: Brand statement + Newsletter (or custom slot) */}
          <div className={cn("grid gap-3.5 @[640px]:gap-4", hasTopRight && "@[760px]:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]")}>
            <div data-slot="footer-bento-brand" className={cn(TILE_SURFACE, "flex flex-col justify-between gap-8")}>
              <div>
                <a
                  href={brandHref}
                  aria-label={brandLabel ? `${brandLabel} home` : undefined}
                  onClick={(e) => {
                    onNavigate?.(brandHref, e);
                    home(e);
                  }}
                  className={cn("inline-flex w-fit items-center gap-2.5 rounded-[10px] text-[15px] font-semibold tracking-tight text-foreground", focusRing)}
                >
                  {brand}
                </a>
                {headline && (
                  <p className="mt-6 max-w-[18ch] text-[24px] leading-[1.15] font-semibold tracking-[-0.03em] text-balance text-foreground @[640px]:text-[32px]">
                    {headline}
                  </p>
                )}
              </div>

              {(socials.length > 0 || origin) && (
                <div className="flex flex-wrap items-center justify-between gap-4">
                  {socials.length > 0 ? (
                    <ul aria-label="Social links" className="-ml-1.5 flex flex-wrap items-center gap-1">
                      {socials.map((s) => {
                        const platform = socialOf(s.href, s.kind);
                        const isEmail = platform.kind === "email";
                        return (
                          <li key={s.href}>
                            <a
                              href={s.href}
                              target={isEmail ? undefined : "_blank"}
                              rel={isEmail ? undefined : "noreferrer"}
                              aria-label={s.label ?? platform.label}
                              onClick={(e) => onNavigate?.(s.href, e)}
                              className={cn(
                                "grid size-8 place-items-center rounded-[8px] text-muted-foreground transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-muted/80 hover:text-foreground pointer-coarse:size-10 [&_svg]:size-4",
                                focusRing,
                              )}
                            >
                              {s.icon ?? platform.icon}
                            </a>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <span />
                  )}
                  {origin && <p className="text-[13px] text-muted-foreground">{origin}</p>}
                </div>
              )}
            </div>

            {newsletter ? <NewsletterTile cfg={newsletter} /> : topRightSlot ? <div className={TILE_SURFACE}>{topRightSlot}</div> : null}
          </div>

          {/* Row 2: 3-column links + Latest release + System status */}
          <div
            className={cn(
              "grid gap-3.5 @[640px]:gap-4",
              sideTiles === 2 && "@[600px]:grid-cols-2 @[940px]:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)_minmax(0,1fr)]",
              sideTiles === 1 && "@[760px]:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]",
            )}
          >
            <div data-slot="footer-bento-links" className={cn(TILE_SURFACE, sideTiles === 2 && "@[600px]:col-span-2 @[940px]:col-span-1")}>
              <div
                className={cn(
                  "grid grid-cols-2 gap-x-6 gap-y-8",
                  columns.length >= 4 ? "@[480px]:grid-cols-4" : columns.length === 3 ? "@[480px]:grid-cols-3" : "@[480px]:grid-cols-2",
                )}
              >
                {columns.map((col) => (
                  <nav key={col.title} aria-label={col.title} className="min-w-0">
                    <p className="text-[14px] font-semibold text-foreground">{col.title}</p>
                    <ul className="mt-4 flex flex-col gap-3">
                      {col.links.map((link) => (
                        <li key={link.href + link.label}>
                          <a
                            href={link.href}
                            target={link.external ? "_blank" : undefined}
                            rel={link.external ? "noreferrer" : undefined}
                            onClick={(e) => onNavigate?.(link.href, e)}
                            className={cn(
                              "inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded-[6px] text-[14px] text-muted-foreground transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:text-foreground",
                              focusRing,
                            )}
                          >
                            <span>{link.label}</span>
                            {link.badge && (
                              <span className="inline-flex items-center rounded-full bg-sky-500/12 px-2 py-0.5 text-[11px] leading-none font-medium text-sky-700 dark:bg-sky-400/15 dark:text-sky-400">
                                {link.badge}
                              </span>
                            )}
                            {link.external && <span className="sr-only"> (opens in a new tab)</span>}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </nav>
                ))}
              </div>
            </div>

            {release && (
              <section data-slot="footer-bento-release" aria-label={release.label ?? "Latest release"} className={cn(TILE_SURFACE, "flex flex-col justify-between gap-6")}>
                <div>
                  <div className="flex items-center justify-between gap-3 text-[13px] text-muted-foreground">
                    <span>{release.label ?? "Latest release"}</span>
                    {release.date && <span className="shrink-0 whitespace-nowrap tabular-nums">{release.date}</span>}
                  </div>

                  <span className="mt-5 inline-flex w-fit items-center rounded-full border border-border/80 bg-background px-2.5 py-0.5 text-[12px] font-medium text-foreground tabular-nums">
                    {release.version}
                  </span>

                  <p className="mt-3.5 text-[16px] leading-snug font-semibold tracking-[-0.015em] text-foreground">{release.title}</p>

                  {release.highlights && release.highlights.length > 0 && (
                    <ul className="mt-2 space-y-1 text-[13.5px] leading-relaxed text-muted-foreground">
                      {release.highlights.map((line) => {
                        const item = typeof line === "string" ? { label: line } : line;
                        return (
                          <li key={item.href ?? item.label} className={item.meta ? "flex items-baseline justify-between gap-3" : undefined}>
                            {item.href ? (
                              <a
                                href={item.href}
                                onClick={(e) => onNavigate?.(item.href!, e)}
                                className={cn("min-w-0 rounded-[6px] transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:text-foreground", focusRing)}
                              >
                                {item.label}
                              </a>
                            ) : (
                              item.label
                            )}
                            {item.meta && <span className="shrink-0 text-[12px] whitespace-nowrap tabular-nums">{item.meta}</span>}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                {release.href && (
                  <a
                    href={release.href}
                    onClick={(e) => onNavigate?.(release.href!, e)}
                    className={cn(
                      "group inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-[6px] text-[14px] font-medium text-foreground transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:text-foreground/80",
                      focusRing,
                    )}
                  >
                    <span>{release.linkLabel ?? "Read the changelog"}</span>
                    <ArrowRight />
                  </a>
                )}
              </section>
            )}

            {status && <StatusTile status={status} onNavigate={onNavigate} />}
          </div>
        </div>

        {/* Bottom Legal Bar outside the bento cards */}
        {(copyright || legal.length > 0) && (
          <div className="mt-5 flex flex-col-reverse gap-3 px-1 text-[13px] text-muted-foreground @[540px]:flex-row @[540px]:items-center @[540px]:justify-between">
            {copyright && <p>{copyright}</p>}
            {legal.length > 0 && (
              <ul aria-label="Legal" className="flex flex-wrap items-center gap-x-5 gap-y-2">
                {legal.map((item) => (
                  <li key={item.href + item.label}>
                    <a
                      href={item.href}
                      target={item.external ? "_blank" : undefined}
                      rel={item.external ? "noreferrer" : undefined}
                      onClick={(e) => onNavigate?.(item.href, e)}
                      className={cn(
                        "rounded-[6px] text-[13px] text-muted-foreground transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:text-foreground",
                        focusRing,
                      )}
                    >
                      {item.label}
                      {item.external && <span className="sr-only"> (opens in a new tab)</span>}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </footer>
  );
}

export default FooterBento;
