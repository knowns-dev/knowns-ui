"use client";
/** @flow slug="cancel-an-idle-subscription" */

/**
 * Cancel an idle subscription: Subscriptions (the list with its "unused" cue and the Keep or Cancel sheet), then the
 * Transactions List with that merchant's past charges. Wire `onCancel` to cancel with the merchant; the block only
 * reports the choice. Steps and states: https://ui.knowns.dev/flows/cancel-an-idle-subscription
 */
import { useState } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { Button } from "../button";
import { Subscriptions, yearlyCost, type Subscription } from "../blocks/expense/subscriptions";
import { TransactionsList } from "../blocks/expense/transactions-list";
import type { ExpenseCategory } from "../blocks/expense/expense-parts";
import { formatMoney, shortDay, type Day, type Transaction } from "../blocks/expense/expense-utils";

export type CancelAnIdleSubscriptionStage = "list" | "cancelled";

export interface CancelAnIdleSubscriptionFlowProps {
  subscriptions: Subscription[];
  /** Past charges; the cancelled plan's are shown after it is cancelled. */
  transactions: Transaction[];
  today: Day;
  /** Cancel with the merchant. The plan leaves the list right away. */
  onCancel?: (s: Subscription) => void | Promise<void>;
  onKeep?: (s: Subscription) => void;
  /** Ids with a reminder on. Controlled; leave it out and the block keeps its own. */
  reminders?: string[];
  onRemindersChange?: (ids: string[]) => void;
  /** Days without use that count as unused. Default 30. */
  unusedAfter?: number;
  categories?: ExpenseCategory[];
  currency?: string;
  locale?: string;
  /** Start on a plan already cancelled (a deep link from the cancel email). */
  defaultCancelled?: string;
  /** Open this subscription's sheet at first (by id), for a link straight to "cancel this plan". */
  defaultOpen?: string;
  /** Controlled stage. Leave it out and the flow keeps its own. */
  stage?: CancelAnIdleSubscriptionStage;
  defaultStage?: CancelAnIdleSubscriptionStage;
  onStageChange?: (stage: CancelAnIdleSubscriptionStage) => void;
  className?: string;
}

/** Spot the unused plan, check it, cancel it, see its charges stop. */
export function CancelAnIdleSubscriptionFlow({ subscriptions, transactions, today, onCancel, onKeep, reminders, onRemindersChange, unusedAfter, categories, currency = "USD", locale, defaultCancelled, defaultOpen, stage: stageProp, defaultStage, onStageChange, className }: CancelAnIdleSubscriptionFlowProps) {
  const [own, setOwn] = useState<CancelAnIdleSubscriptionStage>(defaultStage ?? (defaultCancelled ? "cancelled" : "list"));
  const stage = stageProp ?? own;
  const go = (s: CancelAnIdleSubscriptionStage) => {
    setOwn(s);
    onStageChange?.(s);
  };
  const [cancelled, setCancelled] = useState<string[]>(defaultCancelled ? [defaultCancelled] : []);
  const last = subscriptions.find((s) => s.id === cancelled[cancelled.length - 1]);
  const left = subscriptions.filter((s) => !cancelled.includes(s.id));

  return (
    <div className={cn("flex min-w-0 flex-col gap-3", className)}>
      {stage === "cancelled" && last ? (
        <>
          <TransactionsList
            key={last.id}
            title={`${last.name} charges`}
            description={`Cancelled. Saves ${formatMoney(yearlyCost(last), currency, { locale })} a year. No charge on ${shortDay(last.next, today, locale)}.`}
            transactions={transactions}
            defaultFilter={{ query: last.name }}
            today={today}
            categories={categories}
            currency={currency}
            locale={locale}
          />
          <Button variant="secondary" className="self-start" onClick={() => go("list")}>
            Back to subscriptions
          </Button>
        </>
      ) : (
        <Subscriptions
          subscriptions={left}
          today={today}
          categories={categories}
          currency={currency}
          locale={locale}
          reminders={reminders}
          onRemindersChange={onRemindersChange}
          unusedAfter={unusedAfter}
          defaultOpen={defaultOpen ?? null}
          onKeep={onKeep}
          onCancel={(s) => {
            setCancelled((c) => [...c, s.id]);
            void onCancel?.(s);
            go("cancelled");
          }}
        />
      )}
    </div>
  );
}

export default CancelAnIdleSubscriptionFlow;
