"use client";
/** @registry name="app-card" type="block" title="App card" description="One app in a directory: icon, name, one line, category, price, and an optional deal, rating, staff pick and paid placement label, as a list row, a card or a large picture card. The whole card is one link." */
/**
 * AppCard: one app in a directory listing.
 *
 * - Three forms: "row" (a list line that drops its right column when narrow), "card" (icon beside the text, for
 *   grids) and "feature" (a large picture on top, for a hero row or a collection).
 * - Minimal by default: only what you pass shows. One mark beside the name at most: a staff pick is an accent seal,
 *   a paid placement a neutral outlined "Promoted" label. With both, Promoted takes that place and the pick shows as
 *   words below, so paid and trusted never look alike and a paid placement always shows.
 * - Missing icon: initials on a quiet tile; an icon URL that fails to load falls back to the same tile.
 * - The whole card is one link (or one button with onSelect). Nothing inside is interactive, so there are no nested
 *   links. Hover is a colour change only; nothing moves.
 */
import { useState, type ImgHTMLAttributes, type ReactNode } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { Badge } from "../../badge";
import { DIR_ACCENT_INK, DIR_CONTROL_RADIUS, DIR_ICON_RADIUS, DIR_INSET_RADIUS, DIR_META, DIR_POSITIVE_TAG, DIR_RADIUS, DIR_TEXT, DIR_TITLE } from "./directory-theme";
import { appInitials, pickLabel, promotedLabel, ratingParts, type AppPick, type AppRating } from "./app-card-utils";

export type { AppPick, AppRating };

export interface AppCardProps {
  name: string;
  /** One line on what it does. Cut at one line in a row and two in a card. */
  tagline?: string;
  /** An image URL, or your own element (an <img>, an SVG). Without it the card shows the initials of the name. */
  icon?: string | ReactNode;
  /** e.g. "Files & Storage". */
  category?: string;
  /** Already formatted by you: "$12", "Free", "Free, with paid features", "$4/mo". Hidden when missing. */
  price?: string;
  /** A deal on now: "40% off", or { label: "40% off", detail: "until Jan 8" }. */
  deal?: string | { label: string; detail?: string };
  /** Average rating 0 to 5 and how many ratings. Hidden when missing or when count is 0. */
  rating?: AppRating;
  /** A trust mark: true -> "Staff pick", { by: "Mira" } -> "Picked by Mira", or { label }. */
  pick?: AppPick;
  /** A paid placement: true -> "Promoted", or your own word ("Sponsored"). */
  promoted?: boolean | string;
  /** "feature" only: the large picture. A URL or your own element; without it the icon sits on a quiet panel. */
  cover?: string | ReactNode;
  /** Alt text of a `cover` URL. Default: none (the picture is decoration next to the name). */
  coverAlt?: string;
  /** "row", "card" or "feature" (a large picture on top). Default: "feature" when there is a `cover`, else "card". */
  layout?: "row" | "card" | "feature";
  /**
   * "boxed" (default): a bordered card surface. "plain": no border, fill or inner padding. In the picture layout the
   * rounded picture fills the width, with the icon, the name and the price on its right and one line below, straight
   * on the page; hover tints the picture and underlines the name. In the card layout plain is a padded row with a hover fill.
   */
  surface?: "boxed" | "plain";
  /** Link to the page of the app. The whole card is the link. */
  href?: string;
  /** Called on choose. Without href the card is a button that calls it. */
  onSelect?: () => void;
  /** Locale of the rating numbers ("4,7" and "1,8 k" in de-DE). Default "en-US". The price is yours, already formatted. */
  locale?: string;
  /** Element for the name. Default "h3"; use "span" when the card is not under a heading. */
  titleAs?: "h2" | "h3" | "h4" | "span";
  className?: string;
}

/** The one image element of the card: the kit is framework-neutral, so a Next app can swap in its own image component here. */
function Img(props: ImgHTMLAttributes<HTMLImageElement>) {
  // eslint-disable-next-line @next/next/no-img-element -- the kit is framework-neutral; a Next app can pass an optimized URL
  return <img alt="" decoding="async" loading="lazy" {...props} />;
}

const ICON_BOX = { row: "size-10", card: "size-12", feature: "size-11" } as const;
const INITIALS_TEXT = { row: "text-[13px]", card: "text-[15px]", feature: "text-[14px]" } as const;

/** The icon of the app, or its initials on a tile when there is none or the image fails. Decorative: the name is beside it. */
export function AppIcon({ name, icon, size = "card", className }: { name: string; icon?: string | ReactNode; size?: keyof typeof ICON_BOX; className?: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  const box = cn("relative grid shrink-0 place-items-center", ICON_BOX[size], className);
  if (typeof icon === "string" && icon && failed !== icon) {
    return (
      <span aria-hidden="true" className={box}>
        <Img src={icon} onError={() => setFailed(icon)} className="size-full object-contain" />
      </span>
    );
  }
  if (icon && typeof icon !== "string") {
    return (
      <span aria-hidden="true" className={cn(box, "[&>*]:size-full")}>
        {icon}
      </span>
    );
  }
  return (
    <span aria-hidden="true" className={cn(box, DIR_ICON_RADIUS, "bg-muted font-semibold tracking-[-0.01em] text-muted-foreground shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--foreground)_8%,transparent)]", INITIALS_TEXT[size])}>
      {appInitials(name)}
    </span>
  );
}

function SealGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={className}>
      <path
        fill="currentColor"
        d="M8 .9 9.8 2.2l2.2-.1.7 2.1 1.8 1.3-.7 2.1.7 2.1-1.8 1.3-.7 2.1-2.2-.1L8 14.4l-1.8-1.3-2.2.1-.7-2.1-1.8-1.3.7-2.1-.7-2.1 1.8-1.3.7-2.1 2.2.1Z"
      />
      <path d="m5.4 7.8 1.8 1.8 3.4-3.6" fill="none" stroke="var(--card, white)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function StarGlyph() {
  return (
    <svg viewBox="0 0 12 12" aria-hidden="true" className="size-3 shrink-0 self-center">
      <path fill="currentColor" d="m6 .8 1.6 3.3 3.6.5-2.6 2.5.6 3.6L6 9l-3.2 1.7.6-3.6L.8 4.6l3.6-.5Z" />
    </svg>
  );
}

function TagGlyph() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
      <path d="M2.5 2.5h5.2l5.8 5.8-5.2 5.2-5.8-5.8Z" />
      <circle cx="5.6" cy="5.6" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

const ACCENT_INK = DIR_ACCENT_INK;

/**
 * "Files & Storage · $12 · ★ 4.6 (212)": the parts that exist, with a spoken rating. It wraps when narrow; each part
 * carries its dot on its left, in a gutter the line clips, so a wrapped line never starts with a dot.
 */
function MetaLine({ category, price, rating, locale, className }: Pick<AppCardProps, "category" | "price" | "rating" | "locale"> & { className?: string }) {
  const r = ratingParts(rating, locale);
  const parts: ReactNode[] = [];
  if (category) parts.push(<span className="block max-w-full truncate">{category}</span>);
  if (price) parts.push(<span className="text-foreground/80">{price}</span>);
  if (r)
    parts.push(
      <span className="inline-flex items-baseline gap-1 tabular-nums">
        <span className="sr-only">{r.label}</span>
        <span aria-hidden="true" className="inline-flex items-baseline gap-1">
          <StarGlyph />
          <span className="text-foreground/80">{r.value}</span>
          {r.count && <span>({r.count})</span>}
        </span>
      </span>,
    );
  if (!parts.length) return null;
  return (
    <span className={cn(DIR_META, "block min-w-0 overflow-hidden leading-5 text-muted-foreground", className)}>
      <span className="-ml-3.5 flex flex-wrap items-baseline">
        {parts.map((p, i) => (
          <span key={i} className="relative max-w-full min-w-0 pl-3.5 whitespace-nowrap">
            <span aria-hidden="true" className="absolute left-[5px]">
              ·
            </span>
            {p}
          </span>
        ))}
      </span>
    </span>
  );
}

function DealBadge({ deal }: { deal: NonNullable<AppCardProps["deal"]> }) {
  const d = typeof deal === "string" ? { label: deal } : deal;
  return (
    <Badge tone="success" size="sm" icon={<TagGlyph />} className={cn("max-w-full", DIR_POSITIVE_TAG)}>
      <span className="truncate">
        {d.label}
        {d.detail && <span className="font-normal opacity-80"> · {d.detail}</span>}
      </span>
    </Badge>
  );
}

function PromotedLabel({ label, overlay }: { label: string; overlay?: boolean }) {
  return (
    <Badge size="sm" variant={overlay ? "overlay" : "outline"} className="shrink-0 font-normal">
      {label}
    </Badge>
  );
}

/** One app in a directory: icon, name, one line, category, price, deal, rating, staff pick and paid placement label. */
export function AppCard({
  name,
  tagline,
  icon,
  category,
  price,
  deal,
  rating,
  pick,
  promoted,
  cover,
  coverAlt,
  layout: layoutProp,
  surface = "boxed",
  locale,
  href,
  onSelect,
  titleAs: Title = "h3",
  className,
}: AppCardProps) {
  const layout = layoutProp ?? (cover ? "feature" : "card");
  const picked = pickLabel(pick);
  const paid = promotedLabel(promoted);
  /** One mark beside the name at most: Promoted wins there (a paid placement must always show), and the pick then shows as words below. */
  const paidBesideName = Boolean(paid) && layout !== "feature";
  const seal = Boolean(picked) && !paidBesideName;
  const hasMeta = Boolean(category || price || ratingParts(rating, locale));

  const nameLine = (clamp: boolean) => (
    <span className="flex min-w-0 items-start gap-2">
      <Title className={cn("m-0 flex min-w-0 items-center gap-1.5 leading-5 text-foreground", DIR_TITLE)}>
        <span className={cn("min-w-0 break-words", clamp ? "line-clamp-2" : "truncate")}>{name}</span>
        {seal && <SealGlyph className={cn("size-3.5 shrink-0", ACCENT_INK)} />}
      </Title>
      {seal && <span className="sr-only">{picked}</span>}
      {paidBesideName && paid && (
        <span className={cn("flex shrink-0 items-center self-start", layout === "card" && "ml-auto")}>
          <PromotedLabel label={paid} />
        </span>
      )}
    </span>
  );

  const pickWords = Boolean(picked) && !seal;
  const footer = (deal || pickWords) && (
    <span className="mt-3 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
      {deal && <DealBadge deal={deal} />}
      {pickWords && <span className={cn(DIR_META, "leading-5 font-medium", ACCENT_INK)}>{picked}</span>}
    </span>
  );

  const boxed = cn(DIR_RADIUS, "border border-border bg-card text-left transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-[color-mix(in_srgb,var(--foreground)_2.5%,var(--card))]");

  let body: ReactNode;
  let cls: string;
  if (layout === "row") {
    const r = ratingParts(rating, locale);
    cls = cn(
      DIR_CONTROL_RADIUS,
      "@container group flex w-full min-w-0 items-center gap-3 px-3 py-2.5 text-left transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-[color-mix(in_srgb,var(--foreground)_4%,transparent)]",
    );
    body = (
      <>
        <AppIcon name={name} icon={icon} size="row" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex min-w-0 items-center gap-2">
            <span className="min-w-0 shrink">{nameLine(false)}</span>
            {deal && (
              <span className="hidden min-w-0 shrink @[560px]:flex">
                <DealBadge deal={deal} />
              </span>
            )}
          </span>
          {tagline && <span className={cn(DIR_TEXT, "truncate leading-5 text-muted-foreground")}>{tagline}</span>}
          {(hasMeta || deal) && (
            <span className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 @[560px]:hidden">
              <MetaLine category={category} price={price} rating={rating} locale={locale} />
              {deal && <DealBadge deal={deal} />}
            </span>
          )}
          {pickWords && <span className={cn(DIR_META, "truncate leading-5 font-medium", ACCENT_INK)}>{picked}</span>}
        </span>
        {hasMeta && (
          <span className={cn(DIR_META, "hidden shrink-0 items-baseline gap-4 leading-5 text-muted-foreground @[560px]:flex")}>
            <span className="w-28 truncate @[760px]:w-36">{category}</span>
            <span className="w-20 truncate text-foreground/80 @[760px]:w-24">{price}</span>
            <span className="inline-flex w-16 items-baseline gap-1 tabular-nums">
              {r && (
                <>
                  <span className="sr-only">{r.label}</span>
                  <span aria-hidden="true" className="inline-flex items-baseline gap-1">
                    <StarGlyph />
                    <span className="text-foreground/80">{r.value}</span>
                    {r.count && <span>({r.count})</span>}
                  </span>
                </>
              )}
            </span>
          </span>
        )}
      </>
    );
  } else if (layout === "feature" && surface === "plain") {
    cls = cn(DIR_RADIUS, "group flex w-full min-w-0 flex-col text-left");
    body = (
      <>
        <span className={cn("relative block aspect-[16/10] w-full overflow-hidden bg-muted shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--foreground)_6%,transparent)]", DIR_RADIUS)}>
          {typeof cover === "string" && cover ? (
            <Img src={cover} alt={coverAlt ?? ""} className="absolute inset-0 size-full object-cover" />
          ) : cover ? (
            <span aria-hidden="true" className="absolute inset-0 [&>*]:size-full">
              {cover}
            </span>
          ) : (
            <span className="absolute inset-0 grid place-items-center">
              <AppIcon name={name} icon={icon} size="card" className="size-20" />
            </span>
          )}
          <span aria-hidden="true" className="absolute inset-0 bg-foreground opacity-0 transition-opacity duration-(--kn-dur-fast) ease-(--kn-ease-out) group-hover:opacity-[0.08] dark:group-hover:opacity-[0.1]" />
          {paid && (
            <span className="absolute top-2.5 right-2.5">
              <PromotedLabel label={paid} overlay />
            </span>
          )}
        </span>
        <span className="mt-3 flex min-w-0 items-start gap-3">
          {cover ? <AppIcon name={name} icon={icon} size="row" /> : null}
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="flex min-w-0 items-baseline gap-3">
              <Title className={cn("m-0 flex min-w-0 items-center gap-1.5 leading-5 text-foreground", DIR_TITLE)}>
                <span className="min-w-0 truncate decoration-[color-mix(in_srgb,currentColor_40%,transparent)] underline-offset-[3px] group-hover:underline">{name}</span>
                {seal && <SealGlyph className={cn("size-3.5 shrink-0", ACCENT_INK)} />}
              </Title>
              {seal && <span className="sr-only">{picked}</span>}
              {price && <span className={cn(DIR_META, "ml-auto max-w-[45%] shrink-0 truncate leading-5 text-foreground/80")}>{price}</span>}
            </span>
            {tagline && <span className={cn(DIR_TEXT, "mt-0.5 truncate leading-5 text-muted-foreground")}>{tagline}</span>}
            {(category || ratingParts(rating, locale)) && <MetaLine category={category} rating={rating} locale={locale} className="mt-1" />}
            {footer}
          </span>
        </span>
      </>
    );
  } else if (layout === "feature") {
    cls = cn(boxed, "group flex w-full min-w-0 flex-col p-2");
    body = (
      <>
        <span className={cn("relative block aspect-[16/10] w-full overflow-hidden bg-muted shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--foreground)_6%,transparent)]", DIR_INSET_RADIUS)}>
          {typeof cover === "string" && cover ? (
            <Img src={cover} alt={coverAlt ?? ""} className="absolute inset-0 size-full object-cover" />
          ) : cover ? (
            <span aria-hidden="true" className="absolute inset-0 [&>*]:size-full">
              {cover}
            </span>
          ) : (
            <span className="absolute inset-0 grid place-items-center">
              <AppIcon name={name} icon={icon} size="card" className="size-20" />
            </span>
          )}
          {paid && (
            <span className="absolute top-2.5 right-2.5">
              <PromotedLabel label={paid} overlay />
            </span>
          )}
        </span>
        <span className="flex min-w-0 gap-3 px-3 pt-4 pb-3">
          {cover ? <AppIcon name={name} icon={icon} size="feature" /> : null}
          <span className="flex min-w-0 flex-1 flex-col">
            {nameLine(true)}
            {tagline && <span className={cn(DIR_TEXT, "mt-1 line-clamp-2 leading-5 text-muted-foreground")}>{tagline}</span>}
            {hasMeta && <MetaLine category={category} price={price} rating={rating} locale={locale} className="mt-2" />}
            {footer}
          </span>
        </span>
      </>
    );
  } else {
    cls =
      surface === "plain"
        ? cn(DIR_CONTROL_RADIUS, "group flex w-full min-w-0 items-start gap-4 p-3 text-left transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-[color-mix(in_srgb,var(--foreground)_4%,transparent)]")
        : cn(boxed, "group flex w-full min-w-0 items-start gap-4 px-5 py-5");
    body = (
      <>
        <AppIcon name={name} icon={icon} size="card" />
        <span className="flex min-w-0 flex-1 flex-col">
          {nameLine(true)}
          {tagline && <span className={cn(DIR_TEXT, "mt-1 line-clamp-2 leading-5 text-muted-foreground")}>{tagline}</span>}
          {hasMeta && <MetaLine category={category} price={price} rating={rating} locale={locale} className="mt-2" />}
          {footer}
        </span>
      </>
    );
  }

  if (href) {
    return (
      <a href={href} onClick={onSelect} className={cn(cls, focusRing, className)}>
        {body}
      </a>
    );
  }
  if (onSelect) {
    return (
      <button type="button" onClick={onSelect} className={cn(cls, "cursor-pointer", focusRing, className)}>
        {body}
      </button>
    );
  }
  return <div className={cn(cls, "hover:bg-transparent", layout !== "row" && surface === "boxed" && "hover:bg-card", className)}>{body}</div>;
}

export default AppCard;
