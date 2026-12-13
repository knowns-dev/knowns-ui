"use client";
/** @registry name="template-app-dashboard" type="block" title="App dashboard" description="A signed-in dashboard on the App Shell: sidebar with workspaces, topbar with search and notifications, KPI cards with sparklines, an interactive agent fleet, live human approval card, spend breakdown by model and recent activity. Demo data, replace it with yours." */

/**
 * AppDashboardTemplate: the home screen of a product, on the App Shell. The data is plain arrays at the top
 * of the file; replace them with your own, or pass the same shapes in as props.
 *
 * The window scrolls and the sidebar and topbar stick (layout "page"). Put it in a box with layout="fill".
 */
import { useState, type MouseEvent, type ReactNode } from "react";
import type { Actor, Approval, ApprovalDecision } from "@/registry/knowns/lib/knowns/types";
import { AppShell, type SidebarNode } from "../app-shell/app-shell";
import { Button } from "../../button";
import { AgentFleet, type FleetAction, type FleetAgent } from "../../agent-fleet/agent-fleet";
import { ApprovalPrompt } from "../../approval-prompt/approval-prompt";
import { Badge } from "../../badge";
import { Progress } from "../../progress";
import { UserMenu } from "../../user-menu";
import { Sparkline } from "../../chart/chart";
import { StatusDot, type StatusDotState } from "../../status-dot";

const glyph = (d: string) => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

const BASE_NAV: SidebarNode[] = [
  { id: "home", label: "Dashboard", href: "#/dashboard", icon: glyph("M2.5 7.5 8 3l5.5 4.5V13H2.5z") },
  { id: "approvals", label: "Approvals", href: "#/approvals", icon: glyph("M2.5 9.5 4 3.5h8l1.5 6v3h-11zM2.5 9.5H6l.5 1.5h3l.5-1.5h3.5"), count: 1 },
  { id: "runs", label: "Runs", href: "#/runs", icon: glyph("M3 3.5v9l9-4.5z") },
  { id: "agents", label: "Agents", href: "#/agents", icon: glyph("M8 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM3.5 14c0-2.5 2-4.5 4.5-4.5s4.5 2 4.5 4.5") },
  { id: "tools", label: "Tools", href: "#/tools", icon: glyph("M10 3.5a2.5 2.5 0 0 0-2.4 3.2L3 11.3V13h1.7l4.6-4.6A2.5 2.5 0 1 0 10 3.5z") },
  { id: "settings", label: "Settings", href: "#/settings", icon: glyph("M3 4.5h6M11.5 4.5H13M3 11.5h1.5M7 11.5h6M9 3v3M5 10v3") },
];

const WORKSPACES = [
  { id: "northwind", name: "Northwind", description: "Team · 12 members" },
  { id: "northwind-labs", name: "Northwind Labs", description: "Free · 3 members" },
];

/** A fixed clock keeps the first render the same on the server and the client. */
const NOW = Date.parse("2026-11-06T12:00:00Z");
const MIN = 60_000;

const INITIAL_AGENTS: FleetAgent[] = [
  {
    id: "pricing",
    name: "Pricing research",
    model: "Opus 5.5",
    state: "running",
    task: "Compare three trackers and draft pricing notes",
    tools: ["Web search", "Notion"],
    spend: 0.42,
    startedAt: NOW - 6 * MIN,
    children: [
      { id: "pricing-crawl", name: "Scrape public tiers", model: "Haiku 5.5", state: "done", task: "Parsed 3 pricing pages", tools: ["Web search"], spend: 0.06, startedAt: NOW - 6 * MIN, endedAt: NOW - 4 * MIN },
      { id: "pricing-diff", name: "Summarize changes", model: "Sonnet 5.5", state: "running", task: "Writing diff table to Notion", tools: ["Notion"], spend: 0.14, startedAt: NOW - 4 * MIN },
    ],
  },
  {
    id: "support",
    name: "Support triage",
    model: "Haiku 5.5",
    state: "waiting",
    task: "Refund duplicate charge on invoice #4108",
    tools: ["Helpdesk", "Billing"],
    spend: 0.08,
    startedAt: NOW - 4 * MIN,
    request: { id: "apr-4108", title: "Refund $49.00 for duplicate invoice #4108?" },
  },
  {
    id: "release",
    name: "Release captain",
    model: "Sonnet 5.5",
    state: "failed",
    task: "End-to-end suite on staging",
    tools: ["Repo", "Deploys"],
    spend: 0.21,
    startedAt: NOW - 9 * MIN,
    error: "3 of 41 checks failed on checkout webhook",
  },
  {
    id: "docs-sync",
    name: "Docs updater",
    model: "Sonnet 5.5",
    state: "done",
    task: "Sync OpenAPI examples across 6 pages",
    tools: ["Repo"],
    spend: 0.19,
    startedAt: NOW - 24 * MIN,
    endedAt: NOW - 16 * MIN,
  },
];

const APPROVAL_ACTORS: Actor[] = [
  { id: "support", type: "agent", label: "Support triage", model: "Haiku 5.5", state: "blocked" },
];

const INITIAL_APPROVALS: Approval[] = [
  {
    id: "apr-4108",
    actor: "support",
    title: "Issue $49.00 refund for duplicate invoice #4108",
    task: "Refund duplicate charge on invoice #4108",
    detail: `POST /v1/refunds\n{\n  "invoice": "inv_4108",\n  "amount_cents": 4900,\n  "reason": "duplicate"\n}`,
    requestedAt: NOW - 4 * MIN,
  },
];

const MODEL_SPEND = [
  { model: "Opus 5.5", runs: 28, spend: 6.8, max: 12.4, share: "55%" },
  { model: "Sonnet 5.5", runs: 64, spend: 4.1, max: 12.4, share: "33%" },
  { model: "Haiku 5.5", runs: 56, spend: 1.5, max: 12.4, share: "12%" },
];

interface ActivityRow {
  id: string;
  state: StatusDotState;
  text: string;
  meta: string;
  at: string;
}

/** What happened earlier today. The agents above already say what they are doing now, so none of this repeats them. */
const INITIAL_ACTIVITY: ActivityRow[] = [
  { id: "a1", state: "finished", text: "Docs updater opened PR #842 (6 pages)", meta: "Sonnet 5.5 · $0.19", at: "16m ago" },
  { id: "a2", state: "finished", text: "Weekly digest sent to 12 people", meta: "Scheduled flow", at: "1h ago" },
  { id: "a3", state: "finished", text: "Noor approved a $18.00 refund", meta: "Support triage", at: "2h ago" },
  { id: "a4", state: "failed", text: "Staging smoke test flagged webhook timeout", meta: "Release captain", at: "3h ago" },
  { id: "a5", state: "finished", text: "Nightly evals passed: 212 of 212", meta: "Eval suite · 100%", at: "5h ago" },
];

const RUNS_SERIES = [92, 108, 104, 119, 132, 127, 148];
const SUCCESS_SERIES = [97.4, 97.9, 98.1, 98.0, 98.4, 98.3, 98.6];
const SPEND_SERIES = [8.4, 9.6, 10.1, 9.8, 11.2, 11.8, 12.4];

const Bell = () => (
  <button
    type="button"
    aria-label="Notifications, 2 unread"
    className="relative grid size-8 place-items-center rounded-[9px] text-muted-foreground outline-none transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
  >
    <span className="grid size-4 [&_svg]:size-4">{glyph("M4 11V7.5a4 4 0 0 1 8 0V11l1 1.5H3L4 11zM6.5 14h3")}</span>
    <span aria-hidden="true" className="absolute top-1.5 right-1.5 size-2 rounded-full bg-[color:var(--kn-accent,var(--primary))] ring-2 ring-background" />
  </button>
);

export interface AppDashboardTemplateProps {
  /** "page": the window scrolls. "fill": the dashboard fills its parent and the main column scrolls. Default "page". */
  layout?: "page" | "fill";
  /** For a dashboard shown inside another page: no second main or aside landmark. */
  embedded?: boolean;
  labelPrefix?: string;
  className?: string;
  children?: ReactNode;
}

export function AppDashboardTemplate({ layout = "page", embedded, labelPrefix, className }: AppDashboardTemplateProps) {
  const [ws, setWs] = useState("northwind");
  const [active, setActive] = useState("home");
  const [agents, setAgents] = useState<FleetAgent[]>(INITIAL_AGENTS);
  const [approvals, setApprovals] = useState<Approval[]>(INITIAL_APPROVALS);
  const [activity, setActivity] = useState<ActivityRow[]>(INITIAL_ACTIVITY);
  const [runsToday, setRunsToday] = useState(148);

  const keepHere = (e: MouseEvent) => {
    if ((e.target as Element).closest?.("a[href]")) e.preventDefault();
  };

  const pendingApprovals = approvals.filter((a) => !a.decision).length;
  const runningCount = agents.filter((a) => a.state === "running").length;
  const failedCount = agents.filter((a) => a.state === "failed").length;

  const nav = BASE_NAV.map((n) => (n.id === "approvals" ? { ...n, count: pendingApprovals || undefined } : n));
  const node = nav.find((n) => n.id === active);

  const resolveApproval = (approval: Approval, decision: ApprovalDecision) => {
    setApprovals((prev) => prev.map((a) => (a.id === approval.id ? { ...a, decision, decidedAt: NOW } : a)));
    setAgents((prev) =>
      prev.map((a) =>
        a.id === approval.actor
          ? {
              ...a,
              state: decision === "approved" ? "done" : "failed",
              endedAt: NOW,
              request: undefined,
              error: decision === "denied" ? "Refund denied by Noor" : undefined,
            }
          : a,
      ),
    );
    setActivity((prev) => [
      {
        id: `act-${approval.id}-${decision}`,
        state: decision === "approved" ? "finished" : "failed",
        text: `Noor ${decision} $49.00 refund on invoice #4108`,
        meta: "Support triage",
        at: "just now",
      },
      ...prev.slice(0, 4),
    ]);
  };

  const onFleetResolve = (agent: FleetAgent, action: FleetAction) => {
    if (action === "approve" || action === "reject") {
      const target = approvals.find((a) => a.actor === agent.id && !a.decision);
      if (target) {
        resolveApproval(target, action === "approve" ? "approved" : "denied");
        return;
      }
    }
    if (action === "retry") {
      setAgents((prev) => prev.map((a) => (a.id === agent.id ? { ...a, state: "running", error: undefined, startedAt: NOW } : a)));
      setActivity((prev) => [
        { id: `retry-${agent.id}-${prev.length}`, state: "busy", text: `Retried ${agent.name.toLowerCase()}`, meta: agent.model ?? "Agent", at: "just now" },
        ...prev.slice(0, 4),
      ]);
    }
    if (action === "dismiss") {
      setAgents((prev) => prev.filter((a) => a.id !== agent.id));
    }
  };

  const triggerNewRun = () => {
    setRunsToday((n) => n + 1);
    setActivity((prev) => [
      { id: `run-${runsToday + 1}`, state: "busy", text: "Started manual triage run", meta: "Sonnet 5.5 · queued", at: "just now" },
      ...prev.slice(0, 4),
    ]);
  };

  const statusLine = [
    `${runningCount} ${runningCount === 1 ? "agent is" : "agents are"} working`,
    pendingApprovals > 0 ? `${pendingApprovals} needs your approval` : "no pending approvals",
    failedCount > 0 ? `${failedCount} stopped` : null,
  ]
    .filter(Boolean)
    .join(". ") + ".";

  return (
    <div onClickCapture={keepHere} className={className}>
      <AppShell
        onHome={() => setActive("home")}
        layout={layout}
        embedded={embedded}
        labelPrefix={labelPrefix}
        hotkey={false}
        workspaces={WORKSPACES}
        workspace={ws}
        onWorkspaceChange={setWs}
        onCreateWorkspace={() => {}}
        nav={nav}
        active={active}
        onSelect={(n) => n.href && setActive(n.id)}
        sidebarFooter={
          <div className="flex flex-col gap-2 rounded-lg bg-muted/60 px-3 py-2.5">
            <Progress label="Runs this month" value={7_420 + (runsToday - 148)} max={10_000} format={(v) => `${v.toLocaleString("en-US")} / 10,000`} valueLabel="bottom" size="sm" />
            <a href="#/billing" className="text-[12.5px] font-medium underline decoration-border underline-offset-4 hover:decoration-foreground/40">
              Upgrade for more
            </a>
          </div>
        }
        breadcrumb={[{ label: "Northwind", href: "#/dashboard" }, { label: node?.label ?? "Dashboard" }]}
        search={{ onOpen: () => {} }}
        notifications={<Bell />}
        user={<UserMenu user={{ name: "Noor Haddad", email: "noor@northwind.dev" }} items={[{ id: "profile", label: "Profile" }, { id: "billing", label: "Billing" }]} onSignOut={() => {}} sheet="never" />}
      >
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-5 sm:p-6">
          <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
            <div className="flex min-w-0 flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-[24px] leading-8 font-semibold tracking-[-0.01em]">Good afternoon, Noor</h1>
                <Badge tone="success" dot>
                  Live
                </Badge>
              </div>
              <p className="max-w-prose text-[14px] leading-6 text-muted-foreground">{statusLine}</p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary">Invite</Button>
              <Button variant="primary" icon={glyph("M8 3v10M3 8h10")} onClick={triggerNewRun}>
                New run
              </Button>
            </div>
          </header>

          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex flex-col justify-between gap-2 rounded-xl border border-border bg-card p-4">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[12.5px] text-muted-foreground">Runs today</dt>
                <Badge tone="success" size="sm">
                  +14%
                </Badge>
              </div>
              <div className="flex items-end justify-between gap-2">
                <dd className="text-[24px] leading-7 font-semibold tabular-nums tracking-[-0.01em]">{runsToday}</dd>
                <Sparkline values={[...RUNS_SERIES.slice(0, -1), runsToday]} label="Runs over 7 days" smooth area width={80} height={26} color="var(--kn-accent, var(--color-indigo-500))" />
              </div>
            </div>

            <div className="flex flex-col justify-between gap-2 rounded-xl border border-border bg-card p-4">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[12.5px] text-muted-foreground">Success rate</dt>
                <span className="text-[12px] font-medium text-emerald-600 tabular-nums dark:text-emerald-400">+0.4%</span>
              </div>
              <div className="flex items-end justify-between gap-2">
                <dd className="text-[24px] leading-7 font-semibold tabular-nums tracking-[-0.01em]">98.6%</dd>
                <Sparkline values={SUCCESS_SERIES} label="Success rate over 7 days" smooth area width={80} height={26} color="var(--color-emerald-500)" />
              </div>
            </div>

            <div className={`flex flex-col justify-between gap-2 rounded-xl border p-4 ${pendingApprovals > 0 ? "border-amber-500/35 bg-amber-500/[0.04]" : "border-border bg-card"}`}>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[12.5px] text-muted-foreground">Waiting on you</dt>
                <Badge tone={pendingApprovals > 0 ? "warning" : "success"} size="sm">
                  {pendingApprovals > 0 ? "Needs review" : "All clear"}
                </Badge>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <dd className="text-[24px] leading-7 font-semibold tabular-nums tracking-[-0.01em]">{pendingApprovals}</dd>
                <span className="truncate text-[12px] text-muted-foreground">{pendingApprovals > 0 ? "Invoice #4108" : "Queue empty"}</span>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-2 rounded-xl border border-border bg-card p-4">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[12.5px] text-muted-foreground">Spend today</dt>
                <span className="text-[12px] text-muted-foreground tabular-nums">of $20 cap</span>
              </div>
              <div className="flex items-end justify-between gap-2">
                <dd className="text-[24px] leading-7 font-semibold tabular-nums tracking-[-0.01em]">$12.40</dd>
                <Sparkline values={SPEND_SERIES} label="Daily spend over 7 days" smooth area width={80} height={26} color="var(--color-amber-500)" />
              </div>
            </div>
          </dl>

          <section aria-labelledby="dash-agents" className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 id="dash-agents" className="text-[15px] font-semibold">
                Active fleet
              </h2>
              <span className="text-[12.5px] text-muted-foreground">Click a row to inspect sub-agents</span>
            </div>
            <AgentFleet agents={agents} now={NOW} title={null} onResolve={onFleetResolve} aria-label="Agents on this workspace" />
          </section>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="flex flex-col gap-5 lg:col-span-7">
              <section aria-labelledby="dash-approvals" className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h2 id="dash-approvals" className="text-[15px] font-semibold">
                      Needs approval
                    </h2>
                    {pendingApprovals > 0 && (
                      <Badge tone="warning" size="sm">
                        {pendingApprovals} pending
                      </Badge>
                    )}
                  </div>
                  <span className="text-[12px] text-muted-foreground">Human-in-the-loop gate</span>
                </div>
                <ApprovalPrompt
                  approvals={approvals}
                  actors={APPROVAL_ACTORS}
                  onDecision={resolveApproval}
                  detailAs="code"
                  now={NOW}
                  live={false}
                  empty={<p className="py-3 text-[13.5px] text-muted-foreground">No actions waiting on your review right now.</p>}
                />
              </section>

              <section aria-labelledby="dash-spend" className="flex flex-col gap-3.5 rounded-xl border border-border bg-card p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <h2 id="dash-spend" className="text-[15px] font-semibold">
                    Spend by model
                  </h2>
                  <span className="text-[12.5px] font-medium tabular-nums text-muted-foreground">$12.40 / $20.00 daily budget</span>
                </div>
                <div className="flex flex-col gap-3">
                  {MODEL_SPEND.map((row) => (
                    <Progress
                      key={row.model}
                      label={`${row.model} · ${row.runs} runs`}
                      value={row.spend}
                      max={row.max}
                      format={(v) => `$${v.toFixed(2)} (${row.share})`}
                      valueLabel="right"
                      size="sm"
                    />
                  ))}
                </div>
              </section>
            </div>

            <div className="flex flex-col gap-5 lg:col-span-5">
              <section aria-labelledby="dash-activity" className="flex flex-1 flex-col gap-2 rounded-xl border border-border bg-card p-4 sm:p-5">
                <div className="flex items-center justify-between">
                  <h2 id="dash-activity" className="text-[15px] font-semibold">
                    Recent activity
                  </h2>
                  <Badge>Today</Badge>
                </div>
                <ul className="divide-y divide-border/70">
                  {activity.map((a) => (
                    <li key={a.id} className="flex items-start gap-2.5 py-3 text-[13.5px]">
                      <StatusDot state={a.state} pulse={false} label={false} className="mt-1.5" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium text-foreground">{a.text}</div>
                        <div className="text-[12px] text-muted-foreground">{a.meta}</div>
                      </div>
                      <span className="shrink-0 text-[12px] tabular-nums text-muted-foreground">{a.at}</span>
                    </li>
                  ))}
                </ul>
              </section>

              <section aria-labelledby="dash-health" className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <h2 id="dash-health" className="text-[15px] font-semibold">
                    Workspace health
                  </h2>
                  <Badge tone="success" size="sm">
                    Nominal
                  </Badge>
                </div>
                <dl className="grid grid-cols-2 gap-3 pt-1">
                  <div className="rounded-lg bg-muted/50 px-3 py-2.5">
                    <dt className="text-[12px] text-muted-foreground">Nightly evals</dt>
                    <dd className="mt-0.5 text-[15px] font-semibold tabular-nums">212 / 212</dd>
                  </div>
                  <div className="rounded-lg bg-muted/50 px-3 py-2.5">
                    <dt className="text-[12px] text-muted-foreground">Median latency</dt>
                    <dd className="mt-0.5 text-[15px] font-semibold tabular-nums">1.4s</dd>
                  </div>
                </dl>
              </section>
            </div>
          </div>
        </div>
      </AppShell>
    </div>
  );
}
