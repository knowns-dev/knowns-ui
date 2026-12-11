"use client";
/** @registry name="settings-billing" type="block" title="Billing settings" description="Current plan with status and renewal, usage meters, payment method, invoices, and cancel or resume with confirmation." */
/**
 * Billing settings: the current plan with its status and renewal, usage meters, the payment method, and
 * invoices. Changing plan, updating the card and opening invoices are links or callbacks into your billing
 * provider (Stripe, Polar, Paddle). Cancel asks for confirmation.
 */
import { useState, type ReactNode } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { Badge, type BadgeTone } from "../../badge";
import { Button, buttonClass } from "../../button";
import { Dialog } from "../../dialog";
import { Progress } from "../../progress";
import { SettingsSection } from "./settings-layout";
import {
  INVOICE_STATUS_LABEL,
  PLAN_STATUS_LABEL,
  cardBrand,
  cardExpired,
  money,
  settleResult,
  shortDate,
  usageRatio,
  type InvoiceStatus,
  type PlanStatus,
  type SettingsResult,
} from "./settings-utils";

export interface BillingPlan {
  name: string;
  /** Cents per interval; 0 for a free plan. */
  amount: number;
  currency?: string;
  interval?: "month" | "year" | "once";
  status: PlanStatus;
  /** Next renewal (active), trial end (trialing) or end of access (canceled). */
  periodEnd?: Date | string | number | null;
  /** The plan will end at periodEnd instead of renewing (cancel at period end). */
  cancelAtPeriodEnd?: boolean;
  /** Seats or other quantity, shown as "× 5 seats". */
  quantity?: { value: number; unit: string };
}

export interface BillingUsage {
  label: string;
  used: number;
  /** null: unlimited. */
  limit: number | null;
  /** Formats the numbers, e.g. (n) => `${n} GB`. */
  format?: (n: number) => string;
}

export interface PaymentMethod {
  brand: string;
  last4: string;
  expMonth: number;
  expYear: number;
}

export interface Invoice {
  id: string;
  number?: string;
  date: Date | string | number;
  amount: number;
  currency?: string;
  status: InvoiceStatus;
  /** What was bought, e.g. "Pro lifetime". With any description the invoices show as a table. */
  description?: string;
  /** PDF or hosted invoice page. */
  href?: string;
  /** This row's action label, e.g. "Receipt" for a bank transfer. Default invoiceActionLabel. */
  actionLabel?: string;
}

export interface BillingSettingsProps {
  plan: BillingPlan;
  usage?: BillingUsage[];
  paymentMethod?: PaymentMethod | null;
  invoices?: Invoice[];
  /** A pricing page or your provider's plan picker. */
  changePlanHref?: string;
  onChangePlan?: () => void;
  /** The change-plan button text, e.g. "Upgrade to lifetime". Default "Change plan". */
  changePlanLabel?: string;
  /** Opens your provider's billing portal. Shows a "Manage billing" button that spins until the promise settles. */
  onManageBilling?: () => void | Promise<unknown>;
  manageLabel?: string;
  /** A line under the plan instead of the renewal text, e.g. "Paid once. Updates included." */
  planNote?: ReactNode;
  /** Hide the payment method section (when cards live only in a provider portal). Default true. */
  showPaymentMethod?: boolean;
  /** Under the Invoices title; default "Your last invoices, newest first." */
  invoicesDescription?: ReactNode;
  /** Opens your provider's card form or portal. */
  onUpdatePayment?: () => void;
  /** Cancels at period end. Without it there's no Cancel button. */
  onCancel?: () => Promise<SettingsResult>;
  /** Undoes a pending cancellation. */
  onResume?: () => Promise<SettingsResult>;
  /** For "expires soon" and the like; defaults to now. */
  now?: number;
  locale?: string;
  /** Replaces the status badge beside the plan name, e.g. { label: "Waiting for transfer", tone: "warning" }; null hides it. */
  badge?: { label: string; tone: BadgeTone } | null;
  /** Replaces the price on the right, e.g. a local currency; null hides it (a plan granted for free). */
  price?: ReactNode | null;
  /** More under the plan line: transfer details, upgrade options. */
  planBody?: ReactNode;
  /** Replaces the plan's buttons (change plan, manage billing). */
  planActions?: ReactNode;
  /** "body" puts the plan's buttons under the plan line instead of the section header. Default "header". */
  planActionsAt?: "header" | "body";
  /** A card beside the plan on wide screens, e.g. what the plan includes. */
  aside?: ReactNode;
  /** For invoices without an href: opens the receipt elsewhere (e.g. the billing portal). Shows the action label on each row. */
  onOpenInvoice?: (invoice: Invoice) => void;
  /** The row action. Default "Download" for an href, "Receipt" with onOpenInvoice. */
  invoiceActionLabel?: string;
  /** Which rows without an href get the onOpenInvoice button. Default all of them. */
  canOpenInvoice?: (invoice: Invoice) => boolean;
  /** Shown when there are no invoices. Default "No invoices yet." */
  invoicesEmpty?: ReactNode;
}

const PLAN_TONE: Record<PlanStatus, BadgeTone> = { active: "success", trialing: "info", past_due: "danger", canceled: "neutral" };
const INVOICE_TONE: Record<InvoiceStatus, BadgeTone> = { paid: "success", open: "warning", void: "neutral", uncollectible: "danger", refunded: "neutral" };
const PER: Record<NonNullable<BillingPlan["interval"]>, string> = { month: "/ month", year: "/ year", once: "one-time" };
const CARD_FRAME = "@container overflow-hidden rounded-2xl border-border shadow-[0_1px_2px_rgb(0_0_0/0.04),inset_0_1px_0_color-mix(in_srgb,white_4%,transparent)]";
const PRESS_MOTION = "transition-[background-color,color,box-shadow,transform] duration-(--kn-dur-fast) ease-(--kn-ease-out) active:scale-[.97] motion-reduce:transform-none";

// Visa & Mastercard marks from @iconify-json/simple-icons and @iconify-json/logos (CC0-1.0).
function PaymentBrandMark({ brand }: { brand: string }) {
  const key = brand.trim().toLowerCase().replace(/[^a-z]/g, "");
  if (key === "visa") {
    return (
      <svg viewBox="0 7.5 24 9" width="32" height="12" className="block text-[#1434CB] dark:text-white" fill="currentColor" aria-hidden="true">
        <path d="M9.112 8.262L5.97 15.758H3.92L2.374 9.775c-.094-.368-.175-.503-.461-.658C1.447 8.864.677 8.627 0 8.479l.046-.217h3.3a.904.904 0 0 1 .894.764l.817 4.338l2.018-5.102zm8.033 5.049c.008-1.979-2.736-2.088-2.717-2.972c.006-.269.262-.555.822-.628a3.66 3.66 0 0 1 1.913.336l.34-1.59a5.2 5.2 0 0 0-1.814-.333c-1.917 0-3.266 1.02-3.278 2.479c-.012 1.079.963 1.68 1.698 2.04c.756.367 1.01.603 1.006.931c-.005.504-.602.725-1.16.734c-.975.015-1.54-.263-1.992-.473l-.351 1.642c.453.208 1.289.39 2.156.398c2.037 0 3.37-1.006 3.377-2.564m5.061 2.447H24l-1.565-7.496h-1.656a.88.88 0 0 0-.826.55l-2.909 6.946h2.036l.405-1.12h2.488zm-2.163-2.656l1.02-2.815l.588 2.815zm-8.16-4.84l-1.603 7.496H8.34l1.605-7.496z" />
      </svg>
    );
  }
  if (key === "mastercard") {
    return (
      <svg viewBox="0 0 256 158" width="28" height="17" className="block" aria-hidden="true">
        <path fill="#FF5F00" d="M93.298 16.903h69.15v124.251h-69.15z" />
        <path fill="#EB001B" d="M97.689 79.029c0-25.245 11.854-47.637 30.074-62.126C114.373 6.366 97.47 0 79.03 0C35.343 0 0 35.343 0 79.029s35.343 79.029 79.029 79.029c18.44 0 35.343-6.366 48.734-16.904c-18.22-14.269-30.074-36.88-30.074-62.125" />
        <path fill="#F79E1B" d="M255.746 79.029c0 43.685-35.343 79.029-79.029 79.029c-18.44 0-35.343-6.366-48.734-16.904c18.44-14.488 30.075-36.88 30.075-62.125s-11.855-47.637-30.075-62.126C141.373 6.366 158.277 0 176.717 0c43.686 0 79.03 35.563 79.03 79.029" />
      </svg>
    );
  }
  if (key === "amex" || key === "americanexpress") {
    return <span className="text-[10px] font-bold tracking-[0.04em] text-[#016FD0] dark:text-[#60A5FA]">AMEX</span>;
  }
  return <span className="text-[11px] font-semibold tracking-wide uppercase text-foreground/85">{cardBrand(brand).slice(0, 4)}</span>;
}

export function BillingSettings({
  plan,
  usage = [],
  paymentMethod,
  invoices = [],
  changePlanHref,
  onChangePlan,
  changePlanLabel = "Change plan",
  onManageBilling,
  manageLabel = "Manage billing",
  planNote,
  showPaymentMethod = true,
  invoicesDescription,
  onUpdatePayment,
  onCancel,
  onResume,
  now: nowProp,
  locale = "en-US",
  badge,
  price,
  planBody,
  planActions: actionsOverride,
  planActionsAt = "header",
  aside,
  onOpenInvoice,
  invoiceActionLabel,
  canOpenInvoice,
  invoicesEmpty,
}: BillingSettingsProps) {
  // A snapshot taken on mount when no `now` is given (the clock is not read during render).
  const [mountNow] = useState(() => Date.now());
  const now = nowProp ?? mountNow;
  const [managing, setManaging] = useState(false);
  const manage = async () => {
    if (!onManageBilling) return;
    setManaging(true);
    try {
      await onManageBilling();
    } finally {
      setManaging(false);
    }
  };
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SettingsResult | null>(null);
  const currency = plan.currency ?? "usd";
  const ends = shortDate(plan.periodEnd, locale);

  const run = async (fn: () => Promise<SettingsResult>) => {
    setBusy(true);
    const r = await settleResult(fn());
    setBusy(false);
    setResult(r);
    if (r.ok) setConfirm(false);
  };

  let renewal: ReactNode = null;
  if (plan.status === "trialing" && ends) renewal = `Trial ends ${ends}`;
  else if (plan.status === "canceled") renewal = ends ? `Access ended ${ends}` : "Canceled";
  else if (plan.cancelAtPeriodEnd && ends) renewal = `Cancels on ${ends}`;
  else if (plan.status === "past_due") renewal = "The last payment failed. Update your card to keep access.";
  else if (plan.interval !== "once" && ends) renewal = `Renews ${ends}`;

  const changePlan = changePlanHref ? (
    <a href={changePlanHref} className={cn(buttonClass("secondary", "sm"), "min-w-[6.25rem]", PRESS_MOTION)}>
      {changePlanLabel}
    </a>
  ) : onChangePlan ? (
    <Button size="sm" variant="secondary" className={cn("min-w-[6.25rem]", PRESS_MOTION)} onClick={onChangePlan}>
      {changePlanLabel}
    </Button>
  ) : null;
  const planActions = actionsOverride !== undefined ? actionsOverride :
    changePlan || onManageBilling ? (
      <>
        {onManageBilling && (
          <Button size="sm" variant={changePlan ? "ghost" : "secondary"} className={cn("min-w-[7.25rem]", PRESS_MOTION)} loading={managing} onClick={() => void manage()}>
            {manageLabel}
          </Button>
        )}
        {changePlan}
      </>
    ) : null;

  const linkClass =
    "inline-flex items-center rounded px-1 py-0.5 text-[13px] underline-offset-[3px] transition-[color,transform] duration-(--kn-dur-fast) ease-(--kn-ease-out) active:scale-[.97] [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/70 motion-reduce:transform-none";
  const invoiceAction = (inv: Invoice) => {
    const of = inv.number ?? shortDate(inv.date, locale);
    if (inv.href) {
      const label = inv.actionLabel ?? invoiceActionLabel ?? "Download";
      return (
        <a href={inv.href} target="_blank" rel="noreferrer" className={linkClass} aria-label={`${label} for ${of}`}>
          {label}
        </a>
      );
    }
    if (!onOpenInvoice || (canOpenInvoice && !canOpenInvoice(inv))) return null;
    const label = inv.actionLabel ?? invoiceActionLabel ?? "Receipt";
    return (
      <button type="button" onClick={() => onOpenInvoice(inv)} className={linkClass} aria-label={`${label} for ${of}`}>
        {label}
      </button>
    );
  };

  const invoiceList = (className?: string) => (
          <ul className={cn("-my-2 divide-y divide-border/75", className)} aria-label="Invoices">
            {invoices.map((inv) => (
              <li key={inv.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-2.5 text-[13.5px] sm:grid-cols-[minmax(0,1fr)_auto_auto_auto]">
                <div className="min-w-0">
                  <div className="font-medium tabular-nums">{shortDate(inv.date, locale)}</div>
                  {inv.description && <div className="truncate text-[12.5px] text-muted-foreground [overflow-wrap:anywhere]">{inv.description}</div>}
                  {inv.number && <div className="truncate font-mono text-[11.5px] text-muted-foreground tabular-nums [overflow-wrap:anywhere]">{inv.number}</div>}
                </div>
                <span className="whitespace-nowrap text-right tabular-nums">{money(inv.amount, inv.currency ?? currency, locale)}</span>
                <span className="col-start-1 sm:col-start-auto">
                  <Badge tone={INVOICE_TONE[inv.status]} size="sm">
                    {INVOICE_STATUS_LABEL[inv.status]}
                  </Badge>
                </span>
                <span className="text-right">{invoiceAction(inv)}</span>
              </li>
            ))}
          </ul>
  );

  const planSection = (
      <SettingsSection
        title="Plan"
        className={CARD_FRAME}
        actions={planActionsAt === "header" ? planActions : undefined}
        footer={
          (onCancel && plan.status !== "canceled" && !plan.cancelAtPeriodEnd) || (onResume && plan.cancelAtPeriodEnd) || result ? (
            <>
              <span role="status" aria-live="polite" className={cn("min-w-0 [overflow-wrap:anywhere]", result && !result.ok ? "text-red-600 dark:text-red-400" : undefined)}>
                {result ? (result.ok ? (result.message ?? "Done.") : result.error) : "You keep access until the end of the period you paid for."}
              </span>
              {onResume && plan.cancelAtPeriodEnd ? (
                <Button size="sm" variant="secondary" className={cn("min-w-[6.75rem]", PRESS_MOTION)} loading={busy} onClick={() => void run(onResume)}>
                  Keep my plan
                </Button>
              ) : onCancel && plan.status !== "canceled" ? (
                <Button size="sm" variant="ghost" className={cn("min-w-[6rem]", PRESS_MOTION)} onClick={() => (setResult(null), setConfirm(true))}>
                  Cancel plan
                </Button>
              ) : null}
            </>
          ) : undefined
        }
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[16px] font-semibold tracking-[-0.01em] [overflow-wrap:anywhere]">{plan.name}</span>
              {badge !== undefined ? (
                badge && (
                  <Badge tone={badge.tone} dot={badge.tone !== "neutral"}>
                    {badge.label}
                  </Badge>
                )
              ) : /* An active free plan has no billing state worth a badge. */ !(plan.amount === 0 && plan.status === "active") && (
                <Badge tone={plan.cancelAtPeriodEnd ? "warning" : PLAN_TONE[plan.status]} dot>
                  {plan.cancelAtPeriodEnd && plan.status !== "canceled" ? "Canceling" : PLAN_STATUS_LABEL[plan.status]}
                </Badge>
              )}
            </div>
            {(planNote ?? renewal) && <p className={cn("mt-1 text-[13px] [overflow-wrap:anywhere]", !planNote && plan.status === "past_due" ? "text-red-600 dark:text-red-400" : "text-muted-foreground")}>{planNote ?? renewal}</p>}
          </div>
          {price !== undefined ? (
            price !== null && <div className="shrink-0 text-right text-[22px] font-semibold tracking-[-0.02em] tabular-nums">{price}</div>
          ) : /* "Free" once: skip the price when the plan's name already says it. */ !(plan.amount === 0 && /^free$/i.test(plan.name.trim())) && (
          <div className="shrink-0 text-right tabular-nums">
            <span className="text-[22px] font-semibold tracking-[-0.02em]">{plan.amount === 0 ? "Free" : money(plan.amount, currency, locale)}</span>
            {plan.amount > 0 && plan.interval && <span className="ml-1 text-[13px] text-muted-foreground">{PER[plan.interval]}</span>}
            {plan.quantity && <div className="text-[12px] text-muted-foreground">{`× ${plan.quantity.value} ${plan.quantity.unit}`}</div>}
          </div>
          )}
        </div>

        {planBody && <div className="mt-4">{planBody}</div>}
        {planActionsAt === "body" && planActions && <div className="mt-4 flex flex-wrap items-center gap-2">{planActions}</div>}

        {usage.length > 0 && (
          <div className="mt-5 grid gap-4 border-t border-border/80 pt-4 @[480px]:grid-cols-2">
            {usage.map((u) => {
              const f = u.format ?? ((n: number) => n.toLocaleString(locale));
              const ratio = usageRatio(u.used, u.limit);
              return (
                <div key={u.label} className="grid min-w-0 gap-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-[13px]">
                    <span className="min-w-0 font-medium [overflow-wrap:anywhere]">{u.label}</span>
                    <span className="shrink-0 whitespace-nowrap text-muted-foreground tabular-nums">{u.limit === null ? `${f(u.used)} (unlimited)` : `${f(u.used)} of ${f(u.limit)}`}</span>
                  </div>
                  {u.limit !== null && <Progress value={ratio * 100} valueLabel="none" size="sm" tone={ratio >= 1 ? "danger" : ratio >= 0.8 ? "warning" : "neutral"} aria-label={`${u.label} used`} />}
                </div>
              );
            })}
          </div>
        )}
      </SettingsSection>
  );

  return (
    <>
      {aside ? (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
          {planSection}
          {aside}
        </div>
      ) : (
        planSection
      )}

      {showPaymentMethod && (
      <SettingsSection
        title="Payment method"
        className={CARD_FRAME}
        actions={
          onUpdatePayment && (
            <Button size="sm" variant="secondary" className={cn("min-w-[5.25rem]", PRESS_MOTION)} onClick={onUpdatePayment}>
              {paymentMethod ? "Update" : "Add card"}
            </Button>
          )
        }
      >
        {paymentMethod ? (
          <div className="flex min-w-0 items-center gap-3">
            <span
              aria-hidden="true"
              className="grid h-8 w-12 shrink-0 place-items-center rounded-[8px] border border-border/90 bg-card shadow-[0_1px_2px_rgb(0_0_0/0.05),inset_0_1px_0_color-mix(in_srgb,white_6%,transparent)] dark:bg-muted/80"
            >
              <PaymentBrandMark brand={paymentMethod.brand} />
            </span>
            <div className="min-w-0 text-[13.5px]">
              <div className="font-medium tabular-nums [overflow-wrap:anywhere]">{`${cardBrand(paymentMethod.brand)} ending in ${paymentMethod.last4}`}</div>
              <div className={cn("text-[12.5px] tabular-nums", cardExpired(paymentMethod.expMonth, paymentMethod.expYear, now) ? "text-red-600 dark:text-red-400" : "text-muted-foreground")}>
                {`${cardExpired(paymentMethod.expMonth, paymentMethod.expYear, now) ? "Expired" : "Expires"} ${String(paymentMethod.expMonth).padStart(2, "0")}/${paymentMethod.expYear}`}
              </div>
            </div>
          </div>
        ) : (
          <p className="text-[13.5px] text-muted-foreground">No card on file.</p>
        )}
      </SettingsSection>
      )}

      <SettingsSection title="Invoices" className={CARD_FRAME} description={invoicesDescription ?? (invoices.length ? "Your last invoices, newest first." : undefined)}>
        {invoices.length === 0 ? (
          (invoicesEmpty ?? <p className="text-[13.5px] text-muted-foreground">No invoices yet.</p>)
        ) : invoices.some((i) => i.description) ? (
          <>
          {invoiceList("@[560px]:hidden")}
          <div className="-mx-4 -my-2 hidden overflow-x-auto @[560px]:-mx-5 @[560px]:block">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-border/80 text-[12px] text-muted-foreground">
                  <th scope="col" className="px-4 py-2 font-medium sm:px-5">Date</th>
                  <th scope="col" className="px-2 py-2 font-medium">Description</th>
                  <th scope="col" className="px-2 py-2 font-medium">Invoice</th>
                  <th scope="col" className="px-2 py-2 text-right font-medium">Amount</th>
                  <th scope="col" className="px-2 py-2 font-medium">Status</th>
                  <th scope="col" className="px-4 py-2 sm:px-5"><span className="sr-only">Receipt</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/75">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted/35">
                    <td className="px-4 py-2.5 whitespace-nowrap tabular-nums sm:px-5">{shortDate(inv.date, locale)}</td>
                    <td className="max-w-[16rem] px-2 py-2.5 font-medium [overflow-wrap:anywhere]">{inv.description ?? ""}</td>
                    <td className="max-w-[11rem] px-2 py-2.5 font-mono text-[12px] text-muted-foreground tabular-nums [overflow-wrap:anywhere]">{inv.number ?? ""}</td>
                    <td className="px-2 py-2.5 text-right whitespace-nowrap tabular-nums">{money(inv.amount, inv.currency ?? currency, locale)}</td>
                    <td className="px-2 py-2.5">
                      <Badge tone={INVOICE_TONE[inv.status]} size="sm">
                        {INVOICE_STATUS_LABEL[inv.status]}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap sm:px-5">{invoiceAction(inv)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        ) : (
          invoiceList()
        )}
      </SettingsSection>

      {onCancel && (
        <Dialog
          open={confirm}
          onOpenChange={setConfirm}
          size="sm"
          title={`Cancel ${plan.name}?`}
          description={ends ? `You keep everything until ${ends}. After that the plan won't renew.` : "Your plan won't renew."}
          footer={
            <>
              <Button variant="ghost" className={PRESS_MOTION} onClick={() => setConfirm(false)}>
                Keep plan
              </Button>
              <Button variant="destructive" className={cn("min-w-[6.5rem]", PRESS_MOTION)} loading={busy} onClick={() => void run(onCancel)}>
                Cancel plan
              </Button>
            </>
          }
        >
          {result && !result.ok && (
            <p role="alert" className="text-[13px] text-red-600 dark:text-red-400 [overflow-wrap:anywhere]">
              {result.error}
            </p>
          )}
        </Dialog>
      )}
    </>
  );
}
