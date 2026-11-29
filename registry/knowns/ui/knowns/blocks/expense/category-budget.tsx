"use client";
/** @registry name="category-budget" type="block" title="Category budget" description="A month's budget by category: a donut of where the money went, the total against the limit with how far ahead of an even pace it is, and a row for each category with spent, left or over, and a bar with today's pace marker. Tap a row for a sheet that sets the limit with a stepper and quick amounts, the alert threshold and rollover. Built on chart, sheet, segmented-control and switch." */

import { useState, type ReactNode } from "react";
import { Odometer } from "@/registry/knowns/lib/knowns/motion";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { Badge } from "../../badge";
import { Button } from "../../button";
import { Chart } from "../../chart/chart";
import { SegmentedControl } from "../../segmented-control";
import { Sheet } from "../../sheet";
import { Switch } from "../../switch";
import { CategoryTile, DEFAULT_CATEGORIES, Glyph, Meter, TOUCH, categoryOf, useNarrow, type ExpenseCategory } from "./expense-parts";
import { alertTripped, budgetPace, budgetTotals, formatMoney, formatWhole, limitChoices, type BudgetLine, type PaceState } from "./expense-utils";

export type { BudgetLine, PaceState } from "./expense-utils";
export { budgetPace, budgetTotals } from "./expense-utils";

export interface BudgetLimitChange {
  limit: number;
  alertAt: number;
  rollover: number;
}

export interface CategoryBudgetProps {
  lines: BudgetLine[];
  /** Day of the period, from 1. */
  day: number;
  /** Days in the period. */
  days: number;
  /** "December". */
  periodLabel?: string;
  categories?: ExpenseCategory[];
  currency?: string;
  locale?: string;
  title?: ReactNode;
  /** Past totals per category, oldest first, shown in the edit sheet as a guide: { software: [246, 231, 258] }. */
  history?: Record<string, number[]>;
  /** Save a category's limit, alert and rollover. Without it the rows are read-only. */
  onLimitChange?: (category: string, change: BudgetLimitChange) => void;
  /** Step of the - and + buttons. Default 50. */
  step?: number;
  /** How much rollover a switch carries, as a share of the limit. Default 0.2. */
  rolloverShare?: number;
  /** The category whose limit sheet is open (controlled), or null. For a deep link to one category's limit. */
  editing?: string | null;
  /** The sheet open at first (uncontrolled). */
  defaultEditing?: string | null;
  onEditingChange?: (category: string | null) => void;
  className?: string;
}

const PACE_TEXT: Record<PaceState, string> = { under: "Under pace", on: "On pace", ahead: "Over pace", over: "Over budget" };

function barColor(state: PaceState, cat: string): string {
  if (state === "over") return "var(--color-red-500, #ef4444)";
  if (state === "ahead") return "var(--color-amber-500, #f59e0b)";
  return cat;
}

/** Spending by category against monthly limits, with pace and an edit sheet. */
export function CategoryBudget({ lines, day, days, periodLabel, categories = DEFAULT_CATEGORIES, currency = "USD", locale, title = "Budgets", history, onLimitChange, step = 50, rolloverShare = 0.2, editing: editingProp, defaultEditing = null, onEditingChange, className }: CategoryBudgetProps) {
  const narrow = useNarrow();
  const [editState, setEditState] = useState<string | null>(defaultEditing);
  const edit = editingProp !== undefined ? editingProp : editState;
  const setEdit = (c: string | null) => {
    if (editingProp === undefined) setEditState(c);
    onEditingChange?.(c);
  };
  const totals = budgetTotals(lines, day, days);
  const sorted = [...lines].sort((a, b) => b.spent - a.spent);
  const data = sorted.map((l) => ({ label: categoryOf(categories, l.category).label, spent: l.spent }));
  const colors = sorted.map((l) => categoryOf(categories, l.category).color);
  const editing = lines.find((l) => l.category === edit);
  const pct = Math.round(totals.ratio * 100);

  return (
    <section className={cn("@container flex min-w-0 flex-col gap-3 rounded-2xl border bg-card p-4 text-[13px] sm:p-5", className)} aria-label={typeof title === "string" ? title : "Budgets"}>
      <header className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-[20px] font-semibold tracking-tight sm:text-[15px]">{title}</h2>
          <p className="text-[12.5px] text-muted-foreground">{[periodLabel, `day ${day} of ${days}`].filter(Boolean).join(" · ")}</p>
        </div>
      </header>

      <div className="grid gap-3 @2xl:grid-cols-[minmax(0,240px)_minmax(0,1fr)] @2xl:gap-5">
        <div className="flex items-center gap-4 rounded-2xl border p-4 @2xl:flex-col @2xl:items-stretch @2xl:self-start @2xl:rounded-xl @2xl:border-0 @2xl:bg-muted/50">
          <div className="relative size-24 flex-none @2xl:mx-auto @2xl:size-40">
            <Chart type="donut" data={data} x="label" series={[{ key: "spent", label: "Spent" }]} barColors={colors} label={`Spending by category, ${periodLabel ?? "this period"}`} legend={false} thickness={0.26} gap={3} height="fill" center={<span className="text-[17px] font-semibold tabular-nums @2xl:text-[22px]">{pct}%</span>} format={(v) => formatWhole(v, currency, locale)} />
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <p className="text-[16px] font-semibold tabular-nums">
              <Odometer value={totals.spent} format={(n) => formatWhole(n, currency, locale)} /> <span className="font-normal text-muted-foreground">of {formatWhole(totals.limit, currency, locale)}</span>
            </p>
            <p className="text-[12.5px] text-muted-foreground">Pace for today: {formatWhole(totals.expected, currency, locale)}</p>
            <span className="pt-1">
              {totals.overPace > 0 ? (
                <Badge tone="warning" size="sm">
                  {formatWhole(totals.overPace, currency, locale)} over pace
                </Badge>
              ) : (
                <Badge tone="success" size="sm">
                  {formatWhole(-totals.overPace, currency, locale)} under pace
                </Badge>
              )}
            </span>
          </div>
        </div>

        <ul className="flex flex-col overflow-hidden rounded-2xl border @2xl:rounded-xl" aria-label="Categories">
          {sorted.map((l) => {
            const c = categoryOf(categories, l.category);
            const p = budgetPace(l.spent, l.limit, day, days);
            const tripped = alertTripped(l);
            const inner = (
              <>
                <span className="flex items-center gap-3">
                  <CategoryTile category={c} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-[15px] font-medium sm:text-[13.5px]">{c.label}</span>
                      {p.state === "ahead" && <span className="sr-only">{PACE_TEXT.ahead}</span>}
                      {tripped && (
                        <Badge tone="warning" size="sm" className="max-sm:hidden">
                          {Math.round((l.alertAt ?? 0.8) * 100)}% alert
                        </Badge>
                      )}
                    </span>
                    <span className={cn("block text-[12.5px] transition-colors duration-(--kn-dur-base) ease-(--kn-ease-out)", p.state === "over" ? "text-red-600 dark:text-red-400" : "text-muted-foreground")}>
                      {p.state === "over" ? `${formatWhole(-p.left, currency, locale)} over` : `${formatWhole(p.left, currency, locale)} left`}
                      {p.runsOutDay && p.state !== "over" ? ` · runs out day ${p.runsOutDay}` : ""}
                    </span>
                  </span>
                  <span className="flex flex-none flex-col items-end">
                    <Odometer value={l.spent} format={(n) => formatWhole(n, currency, locale)} className="text-[15px] font-medium sm:text-[13.5px]" />
                    <span className="text-[12px] text-muted-foreground tabular-nums">of {formatWhole(l.limit, currency, locale)}</span>
                  </span>
                  {onLimitChange && <span className="text-muted-foreground/60 [&_svg]:size-4">{Glyph.chevron}</span>}
                </span>
                <Meter value={p.ratio} marker={p.pace} color={barColor(p.state, c.color)} label={`${c.label}: ${Math.round(p.ratio * 100)}% of the limit, ${PACE_TEXT[p.state].toLowerCase()}`} />
              </>
            );
            return (
              <li key={l.category} className="border-b last:border-b-0">
                {onLimitChange ? (
                  <button type="button" onClick={() => setEdit(l.category)} aria-haspopup="dialog" className={cn("flex w-full cursor-pointer flex-col gap-2.5 px-3.5 py-3 text-left transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-muted/50", focusRing, "focus-visible:-outline-offset-2")}>
                    {inner}
                  </button>
                ) : (
                  <div className="flex flex-col gap-2.5 px-3.5 py-3">{inner}</div>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {editing && (
        <LimitSheet
          key={editing.category}
          line={editing}
          category={categoryOf(categories, editing.category)}
          history={history?.[editing.category]}
          narrow={narrow}
          step={step}
          rolloverShare={rolloverShare}
          currency={currency}
          locale={locale}
          onClose={() => setEdit(null)}
          onSave={(change) => {
            onLimitChange?.(editing.category, change);
            setEdit(null);
          }}
        />
      )}
    </section>
  );
}

function LimitSheet({ line, category, history, narrow, step, rolloverShare, currency, locale, onClose, onSave }: { line: BudgetLine; category: ExpenseCategory; history?: number[]; narrow: boolean; step: number; rolloverShare: number; currency: string; locale?: string; onClose: () => void; onSave: (c: BudgetLimitChange) => void }) {
  const [limit, setLimit] = useState(line.limit);
  const [alertAt, setAlertAt] = useState(String(Math.round((line.alertAt ?? 0.8) * 100)));
  const [roll, setRoll] = useState(!!line.rollover);
  const choices = limitChoices(line.limit);
  return (
    <Sheet
      open
      onOpenChange={(o) => !o && onClose()}
      side={narrow ? "bottom" : "right"}
      size="sm"
      title={`${category.label} limit`}
      footer={
        <Button className={cn("flex-1", TOUCH)} onClick={() => onSave({ limit, alertAt: Number(alertAt) / 100, rollover: roll ? Math.round(limit * rolloverShare) : 0 })}>
          Save limit
        </Button>
      }
    >
      <div className="flex flex-col gap-5 pb-2 text-[13.5px]">
        <div className="flex items-center gap-3">
          <CategoryTile category={category} />
          <span>
            <span className="block font-medium">{formatMoney(line.spent, currency, { locale })} spent so far</span>
            {history?.length ? <span className="block text-[12.5px] text-muted-foreground">Last {history.length} months: {history.map((h) => formatWhole(h, currency, locale)).join(", ")}</span> : null}
          </span>
        </div>
        <div className="flex items-center justify-center gap-4">
          <Button variant="secondary" icon={Glyph.minus} aria-label={`Lower by ${formatWhole(step, currency, locale)}`} onClick={() => setLimit((v) => Math.max(step, v - step))} className="size-11 rounded-full px-0" />
          <output aria-live="polite" className="min-w-32 text-center text-[36px] font-semibold tracking-tight tabular-nums">
            {formatWhole(limit, currency, locale)}
          </output>
          <Button variant="secondary" icon={Glyph.plus} aria-label={`Raise by ${formatWhole(step, currency, locale)}`} onClick={() => setLimit((v) => v + step)} className="size-11 rounded-full px-0" />
        </div>
        <div className="grid grid-cols-4 gap-2" role="group" aria-label="Quick amounts">
          {choices.map((v) => (
            <button key={v} type="button" aria-pressed={v === limit} onClick={() => setLimit(v)} className={cn("h-10 cursor-pointer rounded-xl text-[13.5px] font-medium tabular-nums transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out)", v === limit ? "bg-foreground text-background" : "border hover:bg-muted", focusRing)}>
              {formatWhole(v, currency, locale)}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-2">
          <span id="alert-at" className="text-[12px] font-medium text-muted-foreground">
            Alert me at
          </span>
          <SegmentedControl aria-label="Alert me at" value={alertAt} onValueChange={setAlertAt} options={["50", "80", "100"].map((v) => ({ value: v, label: `${v}%` }))} className="w-full [&>*]:flex-1" />
        </div>
        <div className="flex min-h-11 items-center justify-between gap-3">
          <span>
            <span className="block">Roll unused budget over</span>
            <span className="block text-[12.5px] text-muted-foreground">Up to {formatWhole(limit * rolloverShare, currency, locale)} into next month</span>
          </span>
          <Switch checked={roll} onCheckedChange={setRoll} aria-label="Roll unused budget over" />
        </div>
      </div>
    </Sheet>
  );
}

export default CategoryBudget;
