/** @registry part-of="catalog-grid" */
/**
 * The poster a catalog card shows while it waits to go live or its preview loads. One form for every kind of item:
 * a header, two lines and a media area, built from the shared Skeleton, so it carries the page's one light sweep
 * (every skeleton on the page shows the part of the same band behind it) and no card has an animation of its own.
 * It is gone as soon as its card is live.
 */
import { PreviewPlaceholder } from "../../skeleton";

/** @deprecated Every kind of item now shares one skeleton, so `shape` is ignored. Kept so existing code still type-checks. */
export type CatalogPlaceholderShape = "sample" | "block" | "page";

/** The one catalog skeleton. `shape` is deprecated and ignored. */
export function CatalogPlaceholder({ className }: { /** @deprecated Ignored: one form for every kind. */ shape?: CatalogPlaceholderShape; className?: string }) {
  return <PreviewPlaceholder slot="catalog-placeholder" className={className} />;
}
