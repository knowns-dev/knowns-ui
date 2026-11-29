"use client";
/** @registry name="transactions-list" type="block" title="Transactions list" description="Spending grouped by day: a category tile, merchant, card and note, the amount with refunds in green and a cue for a missing receipt. Search, quick category chips and a filter sheet (category, account, amount, no receipt). On a desktop, tick rows and recategorise them together; on a phone, swipe a row for Category and Receipt. Loading and empty states. Built on sheet, input, checkbox, switch and skeleton." */

import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { Button } from "../../button";
import { Checkbox } from "../../checkbox";
import { Empty } from "../../empty";
import { Input } from "../../input";
import { Sheet } from "../../sheet";
import { SkeletonList } from "../../skeleton";
import { Switch } from "../../switch";
import { CategoryChip, CategoryTile, DEFAULT_CATEGORIES, Glyph, Money, SheetOption, SwipeRow, TOUCH, categoryOf, useNarrow, type ExpenseCategory } from "./expense-parts";
import { dayHeading, filterCount, filterTransactions, formatMoney, groupByDay, type Day, type Transaction, type TransactionFilter } from "./expense-utils";

export type { Day, Transaction, TransactionFilter } from "./expense-utils";
export type { ExpenseCategory } from "./expense-parts";
export { DEFAULT_CATEGORIES } from "./expense-parts";

export interface TransactionsListProps {
  transactions: Transaction[];
  /** The day the list is read on: "Today" and "Yesterday" count from it. */
  today: Day;
  categories?: ExpenseCategory[];
  /** Accounts offered in the filter. Default: the ones in `transactions`. */
  accounts?: string[];
  currency?: string;
  locale?: string;
  title?: ReactNode;
  description?: ReactNode;
  /** Controlled filter (search text included). Leave it out and the list keeps its own. */
  filter?: TransactionFilter;
  defaultFilter?: TransactionFilter;
  onFilterChange?: (filter: TransactionFilter) => void;
  /** Move rows to a category. Shows the bulk bar on a desktop and the Category swipe action on a phone. */
  onRecategorize?: (ids: string[], category: string) => void;
  /** Attach a receipt to a row: the Receipt swipe action and the "Add receipt" cue. */
  onAttachReceipt?: (transaction: Transaction) => void;
  /** Open a row. */
  onOpen?: (transaction: Transaction) => void;
  /** Shows an Add button in the header. */
  onAdd?: () => void;
  loading?: boolean;
  /** Quick chips under the search box. Default: the first four categories. */
  quickCategories?: string[];
  className?: string;
}

/** Spending by day with search, filters, bulk recategorise and swipe actions. */
export function TransactionsList({
  transactions,
  today,
  categories = DEFAULT_CATEGORIES,
  accounts: accountsProp,
  currency = "USD",
  locale,
  title = "Activity",
  description,
  filter: filterProp,
  defaultFilter = {},
  onFilterChange,
  onRecategorize,
  onAttachReceipt,
  onOpen,
  onAdd,
  loading,
  quickCategories,
  className,
}: TransactionsListProps) {
  const narrow = useNarrow();
  const [own, setOwn] = useState<TransactionFilter>(defaultFilter);
  const filter = filterProp ?? own;
  const setFilter = (f: TransactionFilter) => {
    setOwn(f);
    onFilterChange?.(f);
  };
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [sheet, setSheet] = useState<null | "filters" | { pick: string[] }>(null);
  const [swiped, setSwiped] = useState<string | null>(null);

  const accounts = useMemo(() => accountsProp ?? [...new Set(transactions.map((t) => t.account).filter((a): a is string => !!a))], [accountsProp, transactions]);
  const shown = useMemo(() => filterTransactions(transactions, filter), [transactions, filter]);
  const groups = useMemo(() => groupByDay(shown), [shown]);
  const count = filterCount(filter);
  const quick = (quickCategories ?? categories.slice(0, 4).map((c) => c.id)).map((id) => categoryOf(categories, id));
  const visibleIds = shown.map((t) => t.id);
  const picked = visibleIds.filter((id) => selected.has(id));
  const bulk = !!onRecategorize && !narrow;

  const toggleCat = (id: string) => {
    const now = filter.categories ?? [];
    setFilter({ ...filter, categories: now.includes(id) ? now.filter((c) => c !== id) : [...now, id] });
  };
  const toggleRow = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };
  const allState = picked.length === 0 ? false : picked.length === visibleIds.length ? true : "mixed";

  return (
    <section className={cn("flex min-w-0 flex-col rounded-2xl border border-border bg-card text-[13px]", className)} aria-label={typeof title === "string" ? title : "Transactions"}>
      <header className="flex items-start gap-3 px-4 pt-4 sm:px-5">
        <div className="min-w-0 flex-1">
          <h2 className="text-[20px] font-semibold tracking-tight sm:text-[15px]">{title}</h2>
          <p className="text-[12.5px] text-muted-foreground">
            {description ?? `${shown.length} ${shown.length === 1 ? "transaction" : "transactions"} · ${formatMoney(shown.reduce((s, t) => s + t.amount, 0), currency, { locale })}`}
          </p>
        </div>
        {onAdd && (
          <Button size="sm" icon={Glyph.plus} onClick={onAdd} className={cn("max-sm:size-10 max-sm:rounded-full max-sm:px-0", TOUCH)} aria-label="Add expense">
            <span className="max-sm:sr-only">Add expense</span>
          </Button>
        )}
      </header>

      <div className="flex flex-col gap-2.5 px-4 pt-3 pb-2 sm:px-5">
        <div className="flex items-center gap-2">
          <Input
            type="search"
            icon={Glyph.search}
            placeholder="Search merchant or note"
            aria-label="Search transactions"
            value={filter.query ?? ""}
            onChange={(e) => setFilter({ ...filter, query: e.target.value })}
            className="flex-1 max-sm:h-11 max-sm:text-[15px]"
          />
          <Button variant="secondary" size="md" icon={Glyph.filter} onClick={() => setSheet("filters")} aria-haspopup="dialog" className={cn("max-sm:hidden", TOUCH)}>
            Filters{count ? ` · ${count}` : ""}
          </Button>
        </div>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0" role="group" aria-label="Quick filters">
          <button type="button" onClick={() => setSheet("filters")} aria-haspopup="dialog" className={cn(chip(count > 0), "sm:hidden")}>
            <span className="[&_svg]:size-3.5">{Glyph.filter}</span>
            Filters{count ? ` · ${count}` : ""}
          </button>
          {quick.map((c) => {
            const on = !!filter.categories?.includes(c.id);
            return (
              <button key={c.id} type="button" aria-pressed={on} onClick={() => toggleCat(c.id)} className={chip(on)}>
                {c.label}
              </button>
            );
          })}
          <button type="button" aria-pressed={!!filter.missingReceipt} onClick={() => setFilter({ ...filter, missingReceipt: !filter.missingReceipt })} className={chip(!!filter.missingReceipt)}>
            No receipt
          </button>
        </div>
      </div>

      {bulk && shown.length > 0 && (
        <div className={cn("mx-5 mb-1 flex h-10 items-center gap-3 rounded-xl px-3", picked.length ? "bg-muted" : "")}>
          <Checkbox
            size="sm"
            aria-label="Select all shown"
            checked={allState === true}
            indeterminate={allState === "mixed"}
            onChange={() => setSelected(allState === true ? new Set() : new Set(visibleIds))}
          />
          {picked.length ? (
            <>
              <span className="text-[12.5px] font-medium tabular-nums">{picked.length} selected</span>
              <Button size="xs" variant="secondary" icon={Glyph.tag} onClick={() => setSheet({ pick: picked })}>
                Recategorise
              </Button>
              <Button size="xs" variant="ghost" onClick={() => setSelected(new Set())}>
                Clear
              </Button>
            </>
          ) : (
            <span className="text-[12px] text-muted-foreground">Select rows to recategorise them together</span>
          )}
        </div>
      )}

      <div className="flex min-h-0 flex-col pb-2" aria-busy={loading || undefined}>
        {loading ? (
          <SkeletonList rows={5} label="Loading transactions" className="px-4 py-2 sm:px-5" />
        ) : groups.length === 0 ? (
          <div role="status" className="px-4 pb-4 sm:px-5">
            <Empty
              size="sm"
              icon={Glyph.receipt}
              title={transactions.length ? "Nothing matches" : "No transactions yet"}
              description={transactions.length ? "Try another search, or clear the filters." : "Connect a card or add an expense, and it shows up here."}
              actions={
                transactions.length ? (
                  <Button size="sm" variant="secondary" onClick={() => setFilter({})}>
                    Clear filters
                  </Button>
                ) : onAdd ? (
                  <Button size="sm" icon={Glyph.plus} onClick={onAdd}>
                    Add expense
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          groups.map((g) => (
            <div key={g.day} role="group" aria-label={dayHeading(g.day, today, locale)}>
              <div className="flex items-baseline justify-between bg-muted/50 px-4 py-1.5 text-[12px] font-medium text-muted-foreground sm:bg-transparent sm:px-5 sm:pt-3">
                <span>{dayHeading(g.day, today, locale)}</span>
                <Money amount={g.total} currency={currency} locale={locale} />
              </div>
              <ul className="sm:px-2">
                {g.items.map((t) => {
                  const cat = categoryOf(categories, t.category);
                  const row = (
                    <Row
                      t={t}
                      cat={cat}
                      currency={currency}
                      locale={locale}
                      check={bulk ? <Checkbox size="sm" aria-label={`Select ${t.merchant}`} checked={selected.has(t.id)} onChange={() => toggleRow(t.id)} /> : null}
                      onOpen={onOpen}
                      onAttachReceipt={onAttachReceipt}
                      picked={selected.has(t.id)}
                    />
                  );
                  const actions = [
                    ...(onRecategorize ? [{ id: "cat", label: "Category", icon: Glyph.tag, color: "var(--kn-accent, #6366f1)", onAction: () => setSheet({ pick: [t.id] }) }] : []),
                    ...(onAttachReceipt && !t.receipt && t.amount < 0 ? [{ id: "receipt", label: "Receipt", icon: Glyph.receipt, color: "#d97706", onAction: () => onAttachReceipt(t) }] : []),
                  ];
                  return (
                    <li key={t.id} className="border-b last:border-b-0 sm:border-b-0">
                      {narrow && actions.length ? (
                        <SwipeRow label={t.merchant} actions={actions} open={swiped === t.id} onOpenChange={(o) => setSwiped(o ? t.id : null)}>
                          {row}
                        </SwipeRow>
                      ) : (
                        row
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        )}
      </div>

      <Sheet
        open={sheet === "filters"}
        onOpenChange={(o) => !o && setSheet(null)}
        side={narrow ? "bottom" : "right"}
        size="sm"
        title="Filters"
        footer={
          <>
            <Button variant="secondary" className={cn("flex-1", TOUCH)} onClick={() => setFilter({ query: filter.query })}>
              Reset
            </Button>
            <Button className={cn("flex-1", TOUCH)} onClick={() => setSheet(null)}>
              Show {shown.length} {shown.length === 1 ? "result" : "results"}
            </Button>
          </>
        }
      >
        <FilterForm filter={filter} setFilter={setFilter} categories={categories} accounts={accounts} currency={currency} />
      </Sheet>

      <Sheet
        open={typeof sheet === "object" && sheet !== null}
        onOpenChange={(o) => !o && setSheet(null)}
        side={narrow ? "bottom" : "right"}
        size="sm"
        title="Move to category"
        description={typeof sheet === "object" && sheet ? `${sheet.pick.length} ${sheet.pick.length === 1 ? "transaction" : "transactions"}` : undefined}
      >
        <div role="menu" aria-label="Categories" className="-mx-2 flex flex-col">
          {categories.map((c) => {
            const ids = typeof sheet === "object" && sheet ? sheet.pick : [];
            const same = ids.length > 0 && ids.every((id) => transactions.find((t) => t.id === id)?.category === c.id);
            return (
              <SheetOption
                key={c.id}
                icon={<CategoryTile category={c} size="sm" />}
                label={c.label}
                picked={same}
                onClick={() => {
                  onRecategorize?.(ids, c.id);
                  setSelected(new Set());
                  setSheet(null);
                }}
              />
            );
          })}
        </div>
      </Sheet>
    </section>
  );
}

const chip = (on: boolean) =>
  cn(
    "inline-flex h-8 flex-none cursor-pointer items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium whitespace-nowrap transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) max-sm:h-9 max-sm:px-3.5 max-sm:text-[13.5px]",
    on ? "bg-foreground text-background" : "border border-border bg-card hover:bg-muted",
    focusRing,
  );

function Row({ t, cat, currency, locale, check, picked, onOpen, onAttachReceipt }: { t: Transaction; cat: ExpenseCategory; currency: string; locale?: string; check: ReactNode; picked: boolean; onOpen?: (t: Transaction) => void; onAttachReceipt?: (t: Transaction) => void }) {
  const sub = [t.time, t.note, t.account].filter(Boolean).join(" · ");
  const needsReceipt = !t.receipt && t.amount < 0;
  const body = (
    <>
      <CategoryTile category={cat} size="lg" className="sm:size-9 sm:[&_svg]:size-4.5" />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate text-[15px] font-medium sm:text-[13.5px]">{t.merchant}</span>
          {t.pending && <span className="flex-none rounded-full bg-muted px-1.5 text-[11px] text-muted-foreground">Pending</span>}
        </span>
        <span className="block truncate text-[12.5px] text-muted-foreground">
          {t.original ? `${formatMoney(Math.abs(t.original.amount), t.original.currency, { locale })} · ` : ""}
          {sub}
        </span>
      </span>
      <CategoryChip category={cat} className="max-md:hidden" />
    </>
  );
  return (
    <div className={cn("flex min-h-16 items-center gap-3 px-4 py-2.5 sm:min-h-12 sm:rounded-xl sm:px-3 sm:py-2", picked && "sm:bg-muted/70")}>
      {check}
      {onOpen ? (
        <button type="button" onClick={() => onOpen(t)} className={cn("flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-lg text-left", focusRing)}>
          {body}
        </button>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-3">{body}</div>
      )}
      <span className="flex w-24 flex-none flex-col items-end gap-0.5">
        <Money amount={t.amount} currency={currency} locale={locale} signed className="text-[15px] font-medium sm:text-[13.5px]" />
        {needsReceipt &&
          (onAttachReceipt ? (
            <button type="button" onClick={() => onAttachReceipt(t)} className={cn("cursor-pointer rounded text-[12px] font-medium text-amber-700 hover:underline dark:text-amber-400", focusRing)}>
              Add receipt
            </button>
          ) : (
            <span className="text-[12px] text-amber-700 dark:text-amber-400">No receipt</span>
          ))}
      </span>
    </div>
  );
}

function FilterForm({ filter, setFilter, categories, accounts, currency }: { filter: TransactionFilter; setFilter: (f: TransactionFilter) => void; categories: ExpenseCategory[]; accounts: string[]; currency: string }) {
  const toggle = (key: "categories" | "accounts", id: string) => {
    const now = filter[key] ?? [];
    setFilter({ ...filter, [key]: now.includes(id) ? now.filter((c) => c !== id) : [...now, id] });
  };
  const num = (v: string) => (v.trim() === "" || Number.isNaN(Number(v)) ? undefined : Number(v));
  return (
    <div className="flex flex-col gap-5 pb-2 text-[13.5px]">
      <fieldset className="flex flex-col gap-2.5">
        <legend className="mb-2.5 text-[12px] font-medium text-muted-foreground">Category</legend>
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => {
            const on = !!filter.categories?.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggle("categories", c.id)}
                className={cn(
                  "inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[13.5px] font-medium transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) [&>svg]:size-4 [&>svg]:text-(--cat)",
                  on ? "border-transparent bg-[color-mix(in_srgb,var(--cat)_16%,transparent)]" : "bg-card hover:bg-muted",
                  focusRing,
                )}
                style={{ "--cat": c.color } as CSSProperties}
              >
                {typeof c.icon === "string" ? Glyph[c.icon as keyof typeof Glyph] : c.icon}
                {c.label}
                {on && <span className="[&_svg]:size-3.5">{Glyph.check}</span>}
              </button>
            );
          })}
        </div>
      </fieldset>
      {accounts.length > 0 && (
        <fieldset className="flex flex-col">
          <legend className="mb-1 text-[12px] font-medium text-muted-foreground">Account</legend>
          {accounts.map((a) => (
            <label key={a} className="flex min-h-11 cursor-pointer items-center gap-3">
              <span className="text-muted-foreground [&_svg]:size-4.5">{Glyph.card}</span>
              <span className="flex-1">{a}</span>
              <Checkbox checked={!!filter.accounts?.includes(a)} onChange={() => toggle("accounts", a)} aria-label={a} />
            </label>
          ))}
        </fieldset>
      )}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-[12px] font-medium text-muted-foreground">Amount ({currency})</legend>
        <div className="flex items-center gap-2.5">
          <Input inputMode="decimal" placeholder="Min" aria-label="Minimum amount" value={filter.min ?? ""} onChange={(e) => setFilter({ ...filter, min: num(e.target.value) })} className="flex-1 max-sm:h-11" />
          <span className="text-muted-foreground">to</span>
          <Input inputMode="decimal" placeholder="Max" aria-label="Maximum amount" value={filter.max ?? ""} onChange={(e) => setFilter({ ...filter, max: num(e.target.value) })} className="flex-1 max-sm:h-11" />
        </div>
      </fieldset>
      <div className="flex min-h-11 items-center justify-between gap-3">
        <span>
          <span className="block">Only without a receipt</span>
          <span className="block text-[12.5px] text-muted-foreground">Charges you still need to back up</span>
        </span>
        <Switch checked={!!filter.missingReceipt} onCheckedChange={(v) => setFilter({ ...filter, missingReceipt: v })} aria-label="Only without a receipt" />
      </div>
    </div>
  );
}

export default TransactionsList;
