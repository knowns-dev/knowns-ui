"use client";
/** @registry name="site-footer" type="block" title="Site footer" description="Site footer with brand and blurb, 3 to 5 link columns (accordions on phones), a newsletter mini-form with a callback, social links, a status line, a theme switch and the legal row." */

/**
 * SiteFooter: brand and blurb, 3 to 5 link columns, a newsletter mini-form (you handle the submit),
 * social links, a status line, a theme switch and the legal row. Below 640px the columns fold into
 * accordions so the footer stays short.
 */
import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent, type MouseEvent, type ReactNode } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { useHomeLink } from "@/registry/knowns/lib/knowns/home";
import { socialOf, type SocialKind } from "@/registry/knowns/lib/knowns/social";
import { Button, buttonClass } from "../../button";
import { Input } from "../../input";
import { SegmentedControl } from "../../segmented-control";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "../../accordion";
import { DitherWave, type DitherWaveProps } from "../backgrounds/dither-wave";
import { onColorPalette, rgbCss } from "../backgrounds/dither-wave-utils";
import { resolveRgba, watchTheme } from "../backgrounds/bg-canvas";
import { tokenColor } from "../backgrounds/bg-utils";
import type { NavLink } from "./site-utils";

export interface FooterColumn {
  title: string;
  links: NavLink[];
}

export interface FooterSocial {
  href: string;
  /** Force a platform. Default: detected from the URL (Discord, X, GitHub, LinkedIn...). */
  kind?: SocialKind;
  /** Accessible name. Default: the platform name, e.g. "Discord". */
  label?: string;
  /** A 16px icon. Default: the platform mark. */
  icon?: ReactNode;
}

export type FooterStatus = "operational" | "degraded" | "outage";

export interface SiteFooterProps {
  brand: ReactNode;
  brandHref?: string;
  brandLabel?: string;
  /** One or two sentences under the brand. */
  blurb?: ReactNode;
  /** 3 to 5 read best. */
  columns: FooterColumn[];
  /** Shows the newsletter form. Resolve to show the thanks line; throw (or reject) with a message to show it. */
  newsletter?: {
    onSubscribe: (email: string) => void | Promise<void>;
    title?: ReactNode;
    description?: ReactNode;
    placeholder?: string;
    button?: string;
    thanks?: ReactNode;
  };
  socials?: FooterSocial[];
  /** Status line, e.g. linked to your status page. */
  status?: { state?: FooterStatus; label?: ReactNode; href?: string };
  /** Shows a Light / Dark / System switch. */
  theme?: { value: "light" | "dark" | "system"; onChange: (value: "light" | "dark" | "system") => void };
  /** "© 2026 Acme Inc." */
  copyright?: ReactNode;
  /** Privacy, Terms, Cookies... */
  legal?: NavLink[];
  onNavigate?: (href: string, e: MouseEvent<HTMLAnchorElement>) => void;
  /**
   * "default": the footer as it is. "wave": a coloured footer whose top edge is a Dither Wave. Above the content a
   * band of dots rises out of the footer's colour into the page: dense and solid low down, sparse, grainy and fading
   * to the page colour at the top. Everything else (closing line, columns, legal row, theme switch) sits on the solid
   * colour below, in white. The colour is the accent by default, shaded until white text passes AA on it; buttons
   * invert (white with coloured text). It stays coloured in light and dark.
   */
  variant?: "default" | "wave";
  /** The wave variant's closing line: a headline, an optional line under it and up to two actions. */
  closing?: {
    title: ReactNode;
    description?: ReactNode;
    cta?: { label: string; href?: string; onClick?: () => void };
    secondary?: { label: string; href?: string; onClick?: () => void };
  };
  /**
   * The wave variant's top edge: any DitherWave prop (cell, level, amplitude, grain, speed...). `color` is the
   * footer's colour (default "primary"), used for the surface and the dots. `height` is the band's height in px
   * (default: 176 on a phone, growing with the width to 360).
   */
  wave?: Omit<DitherWaveProps, "children" | "className" | "style" | "direction"> & { height?: number };
  containerClassName?: string;
  className?: string;
}

const STATUS: Record<FooterStatus, { dot: string; label: string }> = {
  operational: { dot: "bg-emerald-500", label: "All systems normal" },
  degraded: { dot: "bg-amber-500", label: "Some systems degraded" },
  outage: { dot: "bg-red-500", label: "Service disruption" },
};

/** A plain email check for the mini-form; your backend has the final say. */
export function looksLikeEmail(s: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim());
}

const linkClass = cn("rounded-[6px] text-[13.5px] text-muted-foreground transition-colors ease-(--kn-ease-out) duration-(--kn-dur-fast) hover:text-foreground", focusRing);

function FooterLink({ link, onNavigate, className }: { link: NavLink; onNavigate?: SiteFooterProps["onNavigate"]; className?: string }) {
  return (
    <a
      href={link.href}
      target={link.external ? "_blank" : undefined}
      rel={link.external ? "noreferrer" : undefined}
      onClick={(e) => onNavigate?.(link.href, e)}
      className={cn(linkClass, className)}
    >
      {link.label}
      {link.external && <span className="sr-only"> (opens in a new tab)</span>}
    </a>
  );
}

function Newsletter({ cfg }: { cfg: NonNullable<SiteFooterProps["newsletter"]> }) {
  const id = useId();
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!looksLikeEmail(email)) {
      setState("error");
      setError("Enter an email address like name@example.com.");
      return;
    }
    setState("busy");
    setError(null);
    try {
      await cfg.onSubscribe(email.trim());
      setState("done");
    } catch (err) {
      setState("error");
      setError(err instanceof Error && err.message ? err.message : "That didn't work. Try again in a moment.");
    }
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-2" aria-labelledby={`${id}-t`}>
      <p id={`${id}-t`} className="text-[13.5px] font-medium">
        {cfg.title ?? "Get product updates"}
      </p>
      {cfg.description && <p className="text-[13px] text-muted-foreground">{cfg.description}</p>}
      {state === "done" ? (
        <p role="status" className="flex h-8 items-center text-[13px] text-emerald-700 dark:text-emerald-400">
          {cfg.thanks ?? "Thanks. Check your inbox to confirm."}
        </p>
      ) : (
        <div className="flex gap-2">
          <label htmlFor={`${id}-e`} className="sr-only">
            Email address
          </label>
          <Input
            id={`${id}-e`}
            type="email"
            autoComplete="email"
            placeholder={cfg.placeholder ?? "you@company.com"}
            value={email}
            invalid={state === "error"}
            aria-describedby={error ? `${id}-err` : undefined}
            onChange={(e) => {
              setEmail(e.target.value);
              if (state === "error") setState("idle");
            }}
            className="min-w-0 flex-1"
          />
          <Button type="submit" size="md" variant="secondary" loading={state === "busy"}>
            {cfg.button ?? "Subscribe"}
          </Button>
        </div>
      )}
      <p id={`${id}-err`} role="alert" className={cn("min-h-[1lh] text-[12px] text-red-600 dark:text-red-400", !error && "invisible")}>
        {error ?? " "}
      </p>
    </form>
  );
}

export function SiteFooter({
  brand,
  brandHref = "/",
  brandLabel,
  blurb,
  columns,
  newsletter,
  socials = [],
  status,
  theme,
  copyright,
  legal = [],
  onNavigate,
  variant = "default",
  closing,
  wave: waveCfg,
  containerClassName = "max-w-6xl",
  className,
}: SiteFooterProps) {
  const home = useHomeLink(brandHref);
  const wave = variant === "wave";
  const waveRest = { ...waveCfg };
  const bandH = waveRest.height ? `${waveRest.height}px` : "clamp(176px, 25vw, 360px)";
  delete waveRest.height;
  const accent = tokenColor(waveRest.color, "primary");
  delete waveRest.color;
  const root = useRef<HTMLElement>(null);
  // The surface and dot colours, worked out from the page's accent (read outside the footer, whose own tokens are
  // turned white below) and kept in step with the theme.
  const [pal, setPal] = useState<string | null>(null);
  useLayoutEffect(() => {
    const el = root.current?.parentElement;
    if (!wave || !el) return;
    const read = () => {
      const [r, g, b] = resolveRgba(el, accent);
      const p = onColorPalette([r, g, b]);
      setPal(rgbCss(p.surface));
    };
    read();
    return watchTheme(read);
  }, [wave, accent]);
  const surface = pal ?? `color-mix(in oklab, ${accent} 40%, black)`;
  // Column headings: a quiet label in the default footer, a mono caption in the wave footer.
  const heading = wave ? "mb-3.5 font-mono text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase" : "mb-3 text-[13px] font-medium";
  const st = status ? STATUS[status.state ?? "operational"] : null;
  const statusInner = st && (
    <>
      {/* A still dot: a status that is fine does not need to pulse on every page. */}
      <span aria-hidden="true" className={cn("inline-block size-2 rounded-full", st.dot)} />
      {status?.label ?? st.label}
    </>
  );

  return (
    <footer
      ref={root}
      data-slot="site-footer"
      data-variant={wave ? "wave" : undefined}
      className={cn(wave ? "relative isolate overflow-hidden text-white" : "border-t bg-background", className)}
      // The page shows through the band; the solid colour starts under it. Until the palette is read (first paint,
      // SSR), a deep mix of the accent stands in.
      style={wave ? ({ "--kn-band": bandH, "--kn-on-color": surface, background: `linear-gradient(transparent var(--kn-band), ${surface} var(--kn-band))` } as CSSProperties) : undefined}
    >
      {wave && (
        // The top edge, on the page. Pointer-transparent: the ripple reads the pointer on the document.
        <div aria-hidden="true" data-slot="site-footer-wave" className="pointer-events-none relative h-(--kn-band)">
          {/* Fills the gaps between the dots toward the bottom, so the grid melts into the solid colour. */}
          <div className="absolute inset-0" style={{ background: `linear-gradient(transparent 50%, ${surface} 88%)` }} />
          {pal && <DitherWave direction="rise" level={0.74} amplitude={0.22} fade={0.55} grain={0.6} cell={4} seed={2} clear={false} {...waveRest} color={pal} className="absolute inset-0 size-full" />}
          {/* Tints the sparse dots toward the page colour, so the edge fades into the page in light and dark. */}
          <div className="absolute inset-0" style={{ background: "linear-gradient(color-mix(in oklab, var(--background) 65%, transparent), transparent 72%)" }} />
        </div>
      )}
      <div className={cn("mx-auto w-full px-4 py-12 sm:px-6 sm:py-14", containerClassName)} style={wave ? ON_COLOR : undefined}>
        {wave && closing && (
          <div className="mb-12 flex flex-col gap-5 border-b pb-12 sm:mb-14 sm:pb-14 md:flex-row md:items-end md:justify-between">
            <div className="flex max-w-xl flex-col gap-3">
              <h2 className="text-[28px] leading-[1.1] font-semibold tracking-[-0.02em] text-balance sm:text-[36px]">{closing.title}</h2>
              {closing.description && <p className="text-[15px] leading-relaxed text-muted-foreground">{closing.description}</p>}
            </div>
            {(closing.cta || closing.secondary) && (
              <div className="flex flex-wrap gap-2">
                {closing.cta && <ClosingAction action={closing.cta} primary onNavigate={onNavigate} />}
                {closing.secondary && <ClosingAction action={closing.secondary} onNavigate={onNavigate} />}
              </div>
            )}
          </div>
        )}
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,2fr)]">
          <div className="flex max-w-sm flex-col gap-4">
            <a
              href={brandHref}
              aria-label={brandLabel ? `${brandLabel} home` : undefined}
              onClick={(e) => (onNavigate?.(brandHref, e), home(e))}
              className={cn("flex w-fit items-center gap-2 rounded-[8px] text-[15px] font-semibold tracking-tight", focusRing)}
            >
              {brand}
            </a>
            {blurb && <p className="text-[13.5px] leading-relaxed text-muted-foreground">{blurb}</p>}
            {newsletter && <Newsletter cfg={newsletter} />}
          </div>

          {/* Columns from 640px; accordions below. */}
          <div className={cn("hidden gap-8 sm:grid", columns.length >= 5 ? "sm:grid-cols-3 lg:grid-cols-5" : columns.length === 4 ? "sm:grid-cols-4" : "sm:grid-cols-3")}>
            {columns.map((col) => (
              <nav key={col.title} aria-label={col.title}>
                <p className={heading}>{col.title}</p>
                <ul className="flex flex-col gap-2.5">
                  {col.links.map((l) => (
                    <li key={l.href + l.label}>
                      <FooterLink link={l} onNavigate={onNavigate} />
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
          <div className="sm:hidden">
            <Accordion type="multiple" className="border-t">
              {columns.map((col) => (
                <AccordionItem key={col.title} value={col.title}>
                  <AccordionTrigger className="min-h-11 py-3 text-[14px]">{col.title}</AccordionTrigger>
                  <AccordionContent className="pb-3">
                    <nav aria-label={col.title}>
                      <ul className="flex flex-col">
                        {col.links.map((l) => (
                          <li key={l.href + l.label}>
                            <FooterLink link={l} onNavigate={onNavigate} className="flex min-h-10 items-center text-[14px]" />
                          </li>
                        ))}
                      </ul>
                    </nav>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-5 border-t pt-6 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            {st &&
              (status?.href ? (
                <a href={status.href} onClick={(e) => onNavigate?.(status.href!, e)} className={cn("inline-flex items-center gap-2 rounded-[6px] text-[13px] text-muted-foreground hover:text-foreground", focusRing)}>
                  {statusInner}
                </a>
              ) : (
                <span className="inline-flex items-center gap-2 text-[13px] text-muted-foreground">{statusInner}</span>
              ))}
            {socials.length > 0 && (
              <ul aria-label="Social links" className="flex items-center gap-1">
                {socials.map((s) => {
                  const p = socialOf(s.href, s.kind);
                  return (
                    <li key={s.href}>
                      <a
                        href={s.href}
                        target={p.kind === "email" ? undefined : "_blank"}
                        rel={p.kind === "email" ? undefined : "noreferrer"}
                        aria-label={s.label ?? p.label}
                        className={cn("grid size-8 place-items-center rounded-[8px] text-muted-foreground transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-muted hover:text-foreground pointer-coarse:size-10 [&_svg]:size-4", focusRing)}
                      >
                        {s.icon ?? p.icon}
                      </a>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          {theme && (
            <SegmentedControl
              size="sm"
              aria-label="Theme"
              value={theme.value}
              onValueChange={(v) => theme.onChange(v as "light" | "dark" | "system")}
              options={[
                { value: "light", label: "Light" },
                { value: "dark", label: "Dark" },
                { value: "system", label: "System" },
              ]}
              className="w-fit"
            />
          )}
        </div>

        {(copyright || legal.length > 0) && (
          <div className="mt-5 flex flex-col-reverse gap-3 text-[12.5px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            {copyright && <p>{copyright}</p>}
            {legal.length > 0 && (
              <ul aria-label="Legal" className="flex flex-wrap gap-x-4 gap-y-2">
                {legal.map((l) => (
                  <li key={l.href + l.label}>
                    <FooterLink link={l} onNavigate={onNavigate} className="text-[12.5px]" />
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

/**
 * Tokens inside the coloured footer: white text and lines, white primary buttons with the surface colour as their
 * text (inverted on colour), quiet white fills for hover and the theme switch's thumb.
 */
const ON_COLOR = {
  "--foreground": "#fff",
  "--muted-foreground": "rgb(255 255 255 / 0.88)",
  "--border": "rgb(255 255 255 / 0.24)",
  "--input": "rgb(255 255 255 / 0.32)",
  "--ring": "#fff",
  "--primary": "#fff",
  "--primary-foreground": "var(--kn-on-color, #111)",
  "--card": "rgb(255 255 255 / 0.12)",
  "--muted": "rgb(255 255 255 / 0.14)",
  "--accent": "rgb(255 255 255 / 0.14)",
  "--accent-foreground": "#fff",
  // The page colour inside the footer is the surface, so a logo drawn as foreground on background still reads.
  "--background": "var(--kn-on-color, #111)",
  "--popover": "#fff",
  "--popover-foreground": "#111",
} as CSSProperties;

/** A closing action: a link styled as a button when it has an href, else a Button. */
function ClosingAction({ action, primary, onNavigate }: { action: { label: string; href?: string; onClick?: () => void }; primary?: boolean; onNavigate?: SiteFooterProps["onNavigate"] }) {
  const variant = primary ? "primary" : "secondary";
  if (!action.href)
    return (
      <Button size="lg" variant={variant} onClick={action.onClick}>
        {action.label}
      </Button>
    );
  return (
    <a
      href={action.href}
      onClick={(e) => (onNavigate?.(action.href!, e), action.onClick?.())}
      className={buttonClass(variant, "lg")}
    >
      {action.label}
    </a>
  );
}
