"use client";
/** @registry name="subscriptions" type="block" title="Subscriptions" description="Recurring charges found in your spending: the monthly total, a strip of the next seven days with what is due, and a row per plan with its next date, a cue (unused for 60 days, new, up 22%, renews soon), the trend and the amount. Tap one for a sheet with what cancelling saves, past charges, a reminder switch and Keep or Cancel. Built on sheet, sparkline, badge and switch." */

import { useState, type ReactNode } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { Badge, type BadgeTone } from "../../badge";
import { Button } from "../../button";
import { Sparkline } from "../../chart/sparkline";
import { Sheet } from "../../sheet";
import { Switch } from "../../switch";
import { AiMark, CategoryTile, DEFAULT_CATEGORIES, Glyph, TOUCH, categoryOf, useNarrow, type ExpenseCategory } from "./expense-parts";
import { addDays, daysBetween, dueWithin, formatMoney, monthlyCost, priceChange, round2, shortDay, unusedDays, weekdayShort, yearlyCost, type Day, type Subscription } from "./expense-utils";

export type { Cadence, Subscription } from "./expense-utils";
export { monthlyCost, yearlyCost } from "./expense-utils";

export interface SubscriptionsProps {
  subscriptions: Subscription[];
  today: Day;
  categories?: ExpenseCategory[];
  currency?: string;
  locale?: string;
  title?: ReactNode;
  /** Ids with a reminder on. Controlled; leave it out and the block keeps its own. */
  reminders?: string[];
  defaultReminders?: string[];
  onRemindersChange?: (ids: string[]) => void;
  onKeep?: (s: Subscription) => void;
  /** Shows "Cancel it" in the sheet. You cancel with the merchant; the block only reports the choice. */
  onCancel?: (s: Subscription) => void;
  /** Days before a charge the reminder fires, for its label. Default 3. */
  remindDays?: number;
  /** Days without use that count as unused. Default 30. */
  unusedAfter?: number;
  /** The subscription whose sheet is open (controlled, by id), or null. For a link straight to one plan. */
  open?: string | null;
  /** The sheet open at first (uncontrolled). */
  defaultOpen?: string | null;
  onOpenChange?: (id: string | null) => void;
  className?: string;
}

interface Cue {
  label: string;
  tone: BadgeTone;
}

function cueOf(s: Subscription, today: Day, unusedAfter: number): Cue | null {
  const idle = unusedDays(s, today, unusedAfter);
  if (idle != null) return { label: `Unused ${idle} days`, tone: "danger" };
  const change = priceChange(s.history);
  if (change != null && change >= 0.05) return { label: `Up ${Math.round(change * 100)}%`, tone: "warning" };
  if (s.isNew) return { label: "New", tone: "info" };
  if (s.cadence === "yearly") {
    const d = daysBetween(today, s.next);
    if (d >= 0 && d <= 30) return { label: `Renews in ${d} days`, tone: "info" };
  }
  return null;
}

/** Recurring charges with a 7-day strip, cues, and a Keep or Cancel sheet. */
export function Subscriptions({
  subscriptions,
  today,
  categories = DEFAULT_CATEGORIES,
  currency = "USD",
  locale,
  title = "Subscriptions",
  reminders: remindersProp,
  defaultReminders = [],
  onRemindersChange,
  onKeep,
  onCancel,
  remindDays = 3,
  unusedAfter = 30,
  open: openProp,
  defaultOpen = null,
  onOpenChange,
  className,
}: SubscriptionsProps) {
  const narrow = useNarrow();
  const [ownRem, setOwnRem] = useState(defaultReminders);
  const reminders = remindersProp ?? ownRem;
  const setReminder = (id: string, on: boolean) => {
    const next = on ? [...new Set([...reminders, id])] : reminders.filter((r) => r !== id);
    setOwnRem(next);
    onRemindersChange?.(next);
  };
  const [ownOpen, setOwnOpen] = useState<string | null>(defaultOpen);
  const open = openProp !== undefined ? openProp : ownOpen;
  const setOpen = (id: string | null) => {
    if (openProp === undefined) setOwnOpen(id);
    onOpenChange?.(id);
  };
  const monthly = round2(subscriptions.reduce((s, x) => s + monthlyCost(x), 0));
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i + 1));
  const due = dueWithin(subscriptions, addDays(today, 1), 7);
  const dueTotal = round2(due.reduce((s, x) => s + x.amount, 0));
  const sorted = [...subscriptions].sort((a, b) => a.next.localeCompare(b.next));
  const current = subscriptions.find((s) => s.id === open);

  return (
    <section className={cn("flex min-w-0 flex-col gap-3 rounded-2xl border bg-card p-4 text-[13px] sm:p-5", className)} aria-label={typeof title === "string" ? title : "Subscriptions"}>
      <header>
        <h2 className="text-[20px] font-semibold tracking-tight sm:text-[15px]">{title}</h2>
        <p className="text-[12.5px] text-muted-foreground">
          {subscriptions.length} found · {formatMoney(monthly, currency, { locale })} a month
        </p>
      </header>

      <div className="flex flex-col gap-2.5 rounded-2xl border p-3.5 sm:rounded-xl">
        <h3 className="text-[12px] font-medium text-muted-foreground">Next 7 days</h3>
        <ol className="grid grid-cols-7 gap-1">
          {week.map((d) => {
            const hits = due.filter((s) => s.next === d);
            return (
              <li key={d} aria-label={`${weekdayShort(d, locale)} ${shortDay(d, today, locale)}: ${hits.length ? hits.map((h) => h.name).join(", ") : "nothing due"}`} className={cn("flex flex-col items-center gap-1 rounded-xl py-2", hits.length && "bg-muted")}>
                <span aria-hidden className="text-[11.5px] text-muted-foreground">
                  {weekdayShort(d, locale)}
                </span>
                <span aria-hidden className="text-[15px] font-semibold tabular-nums">
                  {Number(d.slice(8))}
                </span>
                <span aria-hidden className={cn("size-1.5 rounded-full", hits.length ? "bg-foreground" : "bg-transparent")} />
              </li>
            );
          })}
        </ol>
        <p className="text-[12.5px] text-muted-foreground">{due.length ? `${formatMoney(dueTotal, currency, { locale })} due: ${due.map((s) => s.name).join(", ")}` : "Nothing due this week"}</p>
      </div>

      <ul className="flex flex-col overflow-hidden rounded-2xl border sm:rounded-xl" aria-label="Recurring charges">
        {sorted.map((s) => {
          const c = categoryOf(categories, s.category);
          const cue = cueOf(s, today, unusedAfter);
          return (
            <li key={s.id} className="border-b last:border-b-0">
              <button type="button" onClick={() => setOpen(s.id)} aria-haspopup="dialog" className={cn("flex min-h-16 w-full cursor-pointer items-center gap-3 px-3.5 py-2.5 text-left transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-muted/50 sm:min-h-13", focusRing, "focus-visible:-outline-offset-2")}>
                <CategoryTile category={c} size="lg" className="sm:size-9 sm:[&_svg]:size-4.5" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-medium sm:text-[13.5px]">{s.name}</span>
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px] text-muted-foreground">
                    <span>
                      {shortDay(s.next, today, locale)}
                      {s.cadence !== "monthly" ? ` · ${s.cadence}` : ""}
                    </span>
                    {cue && (
                      <Badge tone={cue.tone} size="sm">
                        {cue.label}
                      </Badge>
                    )}
                    {reminders.includes(s.id) && (
                      <span className="text-muted-foreground [&_svg]:size-3.5" title="Reminder on">
                        {Glyph.bell}
                        <span className="sr-only">Reminder on</span>
                      </span>
                    )}
                  </span>
                </span>
                {s.history && s.history.length > 1 && <Sparkline values={s.history} label={`${s.name}, last ${s.history.length} charges`} width={64} height={22} className="max-sm:hidden" />}
                <span className="w-20 flex-none text-right text-[15px] font-medium tabular-nums sm:text-[13.5px]">{formatMoney(s.amount, currency, { locale })}</span>
              </button>
            </li>
          );
        })}
      </ul>

      {current && (
        <Sheet
          open
          onOpenChange={(o) => !o && setOpen(null)}
          side={narrow ? "bottom" : "right"}
          size="sm"
          title={current.name}
          footer={
            <>
              <Button
                variant="secondary"
                className={cn("flex-1", TOUCH)}
                onClick={() => {
                  onKeep?.(current);
                  setOpen(null);
                }}
              >
                Keep
              </Button>
              {onCancel && (
                <Button
                  variant="destructive"
                  className={cn("flex-1", TOUCH)}
                  onClick={() => {
                    onCancel(current);
                    setOpen(null);
                  }}
                >
                  Cancel it
                </Button>
              )}
            </>
          }
        >
          <Detail s={current} today={today} category={categoryOf(categories, current.category)} currency={currency} locale={locale} unusedAfter={unusedAfter} remindDays={remindDays} reminder={reminders.includes(current.id)} onReminder={(v) => setReminder(current.id, v)} />
        </Sheet>
      )}
    </section>
  );
}

function Detail({ s, today, category, currency, locale, unusedAfter, remindDays, reminder, onReminder }: { s: Subscription; today: Day; category: ExpenseCategory; currency: string; locale?: string; unusedAfter: number; remindDays: number; reminder: boolean; onReminder: (v: boolean) => void }) {
  const idle = unusedDays(s, today, unusedAfter);
  const change = priceChange(s.history);
  const prevPrice = s.history?.at(-2);
  const lastPrice = s.history?.at(-1);
  const per = s.cadence === "yearly" ? "a year" : s.cadence === "weekly" ? "a week" : "a month";
  let note: string | null = null;
  if (idle != null && s.lastUsed) note = `No one has opened it since ${shortDay(s.lastUsed, today, locale)}. Cancelling saves ${formatMoney(yearlyCost(s), currency, { locale })} a year.`;
  else if (change != null && change >= 0.05 && prevPrice != null && lastPrice != null) note = `The price went from ${formatMoney(prevPrice, currency, { locale })} to ${formatMoney(lastPrice, currency, { locale })}, ${formatMoney(round2((lastPrice - prevPrice) * (s.cadence === "monthly" ? 12 : 1)), currency, { locale })} more a year.`;
  return (
    <div className="flex flex-col gap-4 pb-2 text-[13.5px]">
      <div className="flex items-center gap-3">
        <CategoryTile category={category} size="lg" />
        <span>
          <span className="block text-[17px] font-semibold tabular-nums">
            {formatMoney(s.amount, currency, { locale })} {per}
          </span>
          <span className="block text-[12.5px] text-muted-foreground">Next charge {[shortDay(s.next, today, locale), s.account].filter(Boolean).join(" · ")}</span>
        </span>
      </div>
      {note && (
        <p className={cn("flex gap-2.5 rounded-xl p-3 leading-5", idle != null ? "bg-red-500/8 dark:bg-red-500/12" : "bg-amber-500/8 dark:bg-amber-500/12")}>
          <AiMark className="mt-px" />
          <span>{note}</span>
        </p>
      )}
      {s.history && s.history.length > 1 && (
        <div className="flex flex-col gap-2">
          <span className="text-[12px] font-medium text-muted-foreground">Last {s.history.length} charges</span>
          <Sparkline values={s.history} label={`${s.name}, last ${s.history.length} charges: ${s.history.map((h) => formatMoney(h, currency, { locale })).join(", ")}`} fluid area baseline height={44} />
        </div>
      )}
      <label className="flex min-h-12 cursor-pointer items-center gap-3">
        <span className="text-muted-foreground [&_svg]:size-4.5">{Glyph.bell}</span>
        <span className="flex-1">Remind me {remindDays} days before</span>
        <Switch checked={reminder} onCheckedChange={onReminder} aria-label={`Remind me ${remindDays} days before`} />
      </label>
    </div>
  );
}

export default Subscriptions;
