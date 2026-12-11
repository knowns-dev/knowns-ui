/** @registry part-of="catalog-grid" */
/**
 * The poster a catalog card shows while it waits to go live or its preview loads. One form for every kind of item:
 * a header, two lines and a media area, built from the shared Skeleton, so it carries the page's one light sweep
 * (every skeleton on the page shows the part of the same band behind it) and no card has an animation of its own.
 * It is gone as soon as its card is live.
 */
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { Skeleton } from "../../skeleton";

/** @deprecated Every kind of item now shares one skeleton, so `shape` is ignored. Kept so existing code still type-checks. */
export type CatalogPlaceholderShape = "sample" | "block" | "page";

/** The one catalog skeleton. `shape` is deprecated and ignored. */
export function CatalogPlaceholder({ className }: { /** @deprecated Ignored: one form for every kind. */ shape?: CatalogPlaceholderShape; className?: string }) {
  return (
    <span aria-hidden="true" data-slot="catalog-placeholder" data-shape="card" className={cn("flex size-full flex-col gap-[7%] self-stretch", className)}>
      <span className="flex items-center gap-[4%]">
        <Skeleton className="size-4 flex-none rounded-full" />
        <span className="flex flex-1 flex-col gap-1.5">
          <Skeleton className="h-2 w-2/5 rounded-[3px]" />
          <Skeleton className="h-1.5 w-1/4 rounded-[3px]" />
        </span>
      </span>
      <span className="flex flex-col gap-1.5">
        <Skeleton className="h-1.5 w-full rounded-[3px]" />
        <Skeleton className="h-1.5 w-5/6 rounded-[3px]" />
      </span>
      <Skeleton className="min-h-0 w-full flex-1 rounded-[8px]" />
    </span>
  );
}
