"use client";
/** @registry name="template-docs-site" type="block" title="Docs site" description="A docs site in one component: a 3-column guide with sidebar, syntax-highlighted code, install steps, callouts, endpoint reference and table of contents, plus a docs hub overview. Demo pages for a fictional product, replace them." */

/**
 * DocsSiteTemplate: a 3-column docs article and a docs hub home, switched in place so the template works in a
 * single frame. In your app each page is a route; keep the pieces (header, sidebar, article, toc) and drop the switch.
 *
 * The sidebar, table of contents, page header, callouts and code blocks are real Free blocks. The text is demo copy
 * for a fictional workflow platform, "Northwind Flow".
 */
import { useMemo, useState, type MouseEvent, type ReactNode } from "react";
import { SiteHeader } from "../site/site-header";
import { DocsSidebar, type DocsSection } from "../sidebar/sidebar-docs";
import { DocsLayout, DocsPager } from "../docs/docs-layout";
import { DocsPageHeader } from "../docs/docs-page-header";
import { DocsToc } from "../docs/docs-toc";
import { CommandBlock, DocsCallout, DocsStep, DocsSteps } from "../docs/docs-install";
import type { TocItem } from "../docs/docs-utils";
import { CodeBlock } from "../../code-block/code-block";
import { Badge } from "../../badge";

type View = "home" | "install" | "flows" | "approvals" | "webhooks";

const SECTIONS: DocsSection[] = [
  {
    id: "start",
    label: "Get started",
    pages: [
      { id: "home", label: "Overview", href: "#/" },
      { id: "install", label: "Quickstart", href: "#/install" },
    ],
  },
  {
    id: "guides",
    label: "Core concepts",
    categories: [
      {
        id: "work",
        label: "Workflows",
        pages: [
          { id: "flows", label: "Flows & steps", href: "#/flows" },
          { id: "approvals", label: "Human approvals", href: "#/approvals" },
        ],
      },
      {
        id: "connect",
        label: "API & events",
        pages: [{ id: "webhooks", label: "Webhooks", href: "#/webhooks", isNew: true }],
      },
    ],
  },
];

interface PageMeta {
  title: string;
  lead: string;
  category: string;
  readTime: string;
  toc: TocItem[];
}

const PAGES: Record<Exclude<View, "home">, PageMeta> = {
  install: {
    title: "Quickstart",
    lead: "Install the Northwind TypeScript SDK, trigger your first approval flow, and verify signed webhook events in five minutes.",
    category: "Get started",
    readTime: "4 min read",
    toc: [
      { id: "before", text: "Before you start", depth: 2 },
      { id: "steps", text: "Install & initialize", depth: 2 },
      { id: "endpoints", text: "REST endpoints", depth: 2 },
      { id: "next", text: "Next steps", depth: 2 },
    ],
  },
  flows: {
    title: "Flows & steps",
    lead: "Define durable multi-step workflows with typed payloads, owners, retry policies and deterministic replay.",
    category: "Workflows",
    readTime: "6 min read",
    toc: [
      { id: "anatomy", text: "Flow anatomy", depth: 2 },
      { id: "retries", text: "Retries and timeouts", depth: 2 },
      { id: "next", text: "Next steps", depth: 2 },
    ],
  },
  approvals: {
    title: "Human approvals",
    lead: "Pause a running workflow at any sensitive action and route the decision to Slack, email, or your own app.",
    category: "Workflows",
    readTime: "5 min read",
    toc: [
      { id: "pause", text: "Pausing for review", depth: 2 },
      { id: "resolve", text: "Resolving via API", depth: 2 },
      { id: "next", text: "Next steps", depth: 2 },
    ],
  },
  webhooks: {
    title: "Webhooks",
    lead: "Receive HMAC-signed HTTP callbacks whenever a flow starts, waits on an approval, or completes.",
    category: "API & events",
    readTime: "5 min read",
    toc: [
      { id: "verify", text: "Verify signatures", depth: 2 },
      { id: "events", text: "Event catalog", depth: 2 },
      { id: "next", text: "Next steps", depth: 2 },
    ],
  },
};

const ORDER: View[] = ["install", "flows", "approvals", "webhooks"];

const QUICKSTART_CODE = `import { Northwind } from "@northwind/flow";

const nw = new Northwind({
  apiKey: process.env.NORTHWIND_API_KEY!,
});

const run = await nw.flows.trigger("refund-review", {
  orderId: "ord_4108",
  amountUsd: 49.0,
  approver: "finance@northwind.dev",
});

console.log(run.id, run.status); // "run_9c2f" "waiting_approval"`;

const FLOW_CODE = `import { defineFlow } from "@northwind/flow";

export const refundReview = defineFlow({
  id: "refund-review",
  retries: { attempts: 3, backoff: "exponential" },
  async run(ctx, input: { orderId: string; amountUsd: number }) {
    const decision = await ctx.approval("issue-refund", {
      title: \`Refund $\${input.amountUsd.toFixed(2)} for \${input.orderId}\`,
      timeout: "24h",
    });
    if (decision.approved) {
      await ctx.step("stripe-refund", () => issueRefund(input.orderId));
    }
  },
});`;

const APPROVAL_CODE = `const res = await fetch("https://api.northwind.dev/v2/approvals/apr_71k/decide", {
  method: "POST",
  headers: {
    Authorization: \`Bearer \${process.env.NORTHWIND_API_KEY}\`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    decision: "approved",
    actor: "noor@northwind.dev",
    note: "Verified duplicate charge on invoice #4108",
  }),
});`;

const WEBHOOK_CODE = `import { verifyWebhook } from "@northwind/flow/webhooks";

export async function POST(req: Request) {
  const payload = await req.text();
  const sig = req.headers.get("x-northwind-signature") ?? "";

  const event = await verifyWebhook({
    payload,
    signature: sig,
    secret: process.env.NORTHWIND_WEBHOOK_SECRET!,
  });

  if (event.type === "approval.requested") {
    await notifyApprover(event.data);
  }
  return Response.json({ received: true });
}`;

const ENDPOINTS = [
  { method: "POST" as const, path: "/v2/flows/runs", summary: "Trigger a new flow run with typed input and idempotency key." },
  { method: "GET" as const, path: "/v2/flows/runs/:id", summary: "Inspect live step status, pending approvals and audit history." },
  { method: "POST" as const, path: "/v2/approvals/:id/decide", summary: "Approve or deny a paused step and resume execution." },
  { method: "GET" as const, path: "/v2/webhooks/deliveries", summary: "List recent signed deliveries and replay failed attempts." },
];

const METHOD_TONE: Record<"POST" | "GET", string> = {
  POST: "bg-emerald-500/12 text-emerald-700 ring-1 ring-emerald-500/25 dark:text-emerald-300",
  GET: "bg-sky-500/12 text-sky-700 ring-1 ring-sky-500/25 dark:text-sky-300",
};

const CATEGORIES = [
  { id: "install", tag: "5 min", title: "Quickstart", text: "Install @northwind/flow, configure your API key, and trigger your first durable run." },
  { id: "flows", tag: "Core", title: "Flows & steps", text: "Compose multi-step workflows with automatic retries, timeouts, and deterministic state." },
  { id: "approvals", tag: "HITL", title: "Human approvals", text: "Pause sensitive actions and collect structured decisions with full audit trails." },
  { id: "webhooks", tag: "New", title: "Webhooks & API", text: "Verify HMAC signatures and stream run lifecycle events into your own services." },
];

const POPULAR_GUIDES = [
  { id: "install", title: "Authenticate with scoped workspace keys", meta: "Get started · 3 min" },
  { id: "approvals", title: "Route refund approvals to Slack or an in-app inbox", meta: "Workflows · 5 min" },
  { id: "webhooks", title: "Verify X-Northwind-Signature headers in Next.js", meta: "API & events · 4 min" },
  { id: "flows", title: "Configure exponential backoff for external APIs", meta: "Workflows · 6 min" },
];

const title = (v: View) => (v === "home" ? "Overview" : PAGES[v].title);
const link = (v?: View) => (v ? { href: `#/${v}`, title: title(v) } : null);

const Mark = () => (
  <span className="flex items-center gap-2 font-semibold tracking-[-0.01em]">
    <span aria-hidden="true" className="relative grid size-6 place-items-center rounded-md bg-foreground text-[12px] font-semibold text-background">
      N
      <span className="absolute -right-0.5 -bottom-0.5 size-2 rounded-full bg-emerald-500 ring-2 ring-background" />
    </span>
    Northwind Docs
  </span>
);

const SearchIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true" className="size-4 shrink-0">
    <circle cx="7" cy="7" r="4.5" />
    <path d="M10.5 10.5L13.5 13.5" />
  </svg>
);

const ArrowRight = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground">
    <path d="M3.5 8h9M9 4.5 12.5 8 9 11.5" />
  </svg>
);

export interface DocsSiteTemplateProps {
  /** The element that scrolls, when the site is shown inside a box instead of the window. */
  scrollRoot?: HTMLElement | null;
  /** The page to start on. Default "install" (3-column Quickstart guide). */
  defaultView?: View;
  className?: string;
  children?: ReactNode;
}

export function DocsSiteTemplate({ scrollRoot, defaultView = "install", className }: DocsSiteTemplateProps) {
  const [view, setView] = useState<View>(defaultView);
  const at = ORDER.indexOf(view);
  const sections = useMemo(() => SECTIONS, []);
  /** Demo links switch pages here; in your app they are real routes. */
  const onClick = (e: MouseEvent) => {
    const a = (e.target as Element).closest?.("a[href^='#/']");
    if (!a) return;
    e.preventDefault();
    const next = (a.getAttribute("href") ?? "").slice(2);
    setView(next ? (next as View) : "home");
  };

  return (
    <div onClickCapture={onClick} className={className}>
      <SiteHeader
        onHome={() => setView("home")}
        variant="minimal"
        solid
        brand={<Mark />}
        brandLabel="Northwind Docs"
        nav={[
          { label: "Docs", href: "#/install" },
          { label: "Overview", href: "#/" },
          { label: "API", href: "#/webhooks" },
        ]}
        currentHref={view === "webhooks" ? "#/webhooks" : view === "home" ? "#/" : "#/install"}
        search={{ onOpen: () => {} }}
        cta={{ label: "Dashboard", href: "#" }}
        scrollRoot={scrollRoot}
        containerClassName="max-w-[1440px]"
      />
      {view === "home" ? (
        <main className="mx-auto w-full max-w-5xl px-5 py-12 sm:py-16">
          <div className="mx-auto max-w-2xl text-center">
            <div className="mb-4 flex items-center justify-center gap-2">
              <Badge tone="success" dot>
                SDK v2.4
              </Badge>
              <Badge tone="neutral" variant="outline">
                TypeScript · REST
              </Badge>
            </div>
            <h1 className="text-balance text-[34px] leading-[42px] font-semibold tracking-[-0.02em] sm:text-[44px] sm:leading-[52px]">Northwind Flow Documentation</h1>
            <p className="mt-3 text-balance text-[15.5px] leading-7 text-muted-foreground">Guides, TypeScript SDK references and webhook specs for building durable approval workflows.</p>
            <button
              type="button"
              className="mt-7 flex h-12 w-full items-center gap-3 rounded-xl border border-border bg-card px-4 text-left text-[14px] text-muted-foreground shadow-xs outline-none transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring"
            >
              <SearchIcon />
              <span className="flex-1">Search guides, SDK methods, or error codes...</span>
              <kbd className="rounded border border-border px-1.5 py-0.5 text-[11.5px]">⌘K</kbd>
            </button>
          </div>

          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {CATEGORIES.map((c) => (
              <li key={c.id}>
                <a
                  href={`#/${c.id}`}
                  className="flex h-full flex-col gap-2.5 rounded-2xl border border-border bg-card p-5 transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-muted/40 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[15.5px] font-semibold text-foreground">{c.title}</span>
                    <Badge tone={c.tag === "New" ? "info" : "neutral"} size="sm">
                      {c.tag}
                    </Badge>
                  </div>
                  <span className="text-[13.5px] leading-6 text-muted-foreground">{c.text}</span>
                </a>
              </li>
            ))}
          </ul>

          <div className="mt-8 grid gap-5 lg:grid-cols-12">
            <section aria-labelledby="docs-popular" className="rounded-2xl border border-border bg-card p-5 lg:col-span-6">
              <div className="flex items-center justify-between">
                <h2 id="docs-popular" className="text-[15px] font-semibold">
                  Popular guides
                </h2>
                <a href="#/install" className="text-[12.5px] font-medium text-muted-foreground hover:text-foreground">
                  Browse all
                </a>
              </div>
              <ul className="mt-3 divide-y divide-border/70">
                {POPULAR_GUIDES.map((g) => (
                  <li key={g.title}>
                    <a
                      href={`#/${g.id}`}
                      className="flex items-center justify-between gap-3 py-3 text-left transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:text-foreground"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-[13.5px] font-medium text-foreground">{g.title}</div>
                        <div className="text-[12px] text-muted-foreground">{g.meta}</div>
                      </div>
                      <ArrowRight />
                    </a>
                  </li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="docs-quickstart-snippet" className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 lg:col-span-6">
              <div className="flex items-center justify-between gap-2">
                <h2 id="docs-quickstart-snippet" className="text-[15px] font-semibold">
                  Trigger your first flow
                </h2>
                <a href="#/install" className="text-[12.5px] font-medium text-muted-foreground hover:text-foreground">
                  Read quickstart
                </a>
              </div>
              <CommandBlock commands={{ npm: "npm install @northwind/flow", pnpm: "pnpm add @northwind/flow", bun: "bun add @northwind/flow" }} />
              <CodeBlock code={QUICKSTART_CODE} language="ts" filename="src/flows/refund.ts" highlightLines="7-11" wrapToggle={false} />
            </section>
          </div>
        </main>
      ) : (
        <DocsLayout
          sidebar={<DocsSidebar sections={sections} current={view} label="Docs" storageKey="template-docs-site" />}
          toc={<DocsToc items={PAGES[view].toc} />}
          footer={<DocsPager prev={link(ORDER[at - 1])} next={link(ORDER[at + 1])} />}
        >
          <DocsPageHeader
            title={PAGES[view].title}
            lead={PAGES[view].lead}
            breadcrumb={[{ label: "Docs", href: "#/" }, { label: PAGES[view].category }, { label: PAGES[view].title }]}
            prev={link(ORDER[at - 1])}
            next={link(ORDER[at + 1])}
          />

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Badge tone="info" size="sm">
              SDK v2.4
            </Badge>
            <Badge tone="neutral" variant="outline" size="sm">
              TypeScript 5+
            </Badge>
            <span className="text-[12.5px] text-muted-foreground">{PAGES[view].readTime}</span>
          </div>

          {view === "install" && (
            <article className="flex flex-col gap-6 pt-6 text-[14.5px] leading-7">
              <h2 id="before" className="text-[20px] font-semibold tracking-[-0.01em]">
                Before you start
              </h2>
              <p className="text-muted-foreground">
                Create a workspace API key from <span className="font-medium text-foreground">Settings / API Keys</span>. Keys are scoped per environment so staging runs never notify production approvers.
              </p>
              <DocsCallout tone="info" title="Using a test workspace?">
                Keys prefixed with <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[12.5px] text-foreground">nw_test_</code> execute against sandbox flows. No external webhooks or emails are dispatched.
              </DocsCallout>

              <h2 id="steps" className="pt-1 text-[20px] font-semibold tracking-[-0.01em]">
                Install &amp; initialize
              </h2>
              <DocsSteps>
                <DocsStep title="Install the TypeScript SDK">
                  <CommandBlock
                    commands={{
                      npm: "npm install @northwind/flow",
                      pnpm: "pnpm add @northwind/flow",
                      yarn: "yarn add @northwind/flow",
                      bun: "bun add @northwind/flow",
                    }}
                  />
                </DocsStep>
                <DocsStep title="Trigger a flow with a human approval gate">
                  <p>Initialize the client with your API key and call <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[12.5px] text-foreground">flows.trigger</code>. Runs persist state automatically while waiting on review.</p>
                  <CodeBlock code={QUICKSTART_CODE} language="ts" filename="src/flows/refund.ts" lineNumbers highlightLines="7-11" />
                </DocsStep>
                <DocsStep title="Inspect the run in the dashboard">
                  <p>Open the run link returned in <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[12.5px] text-foreground">run.url</code> to inspect step timings, inputs, and approval decisions.</p>
                </DocsStep>
              </DocsSteps>

              <h2 id="endpoints" className="pt-1 text-[20px] font-semibold tracking-[-0.01em]">
                REST endpoints
              </h2>
              <div className="overflow-hidden rounded-xl border border-border bg-card">
                <ul className="divide-y divide-border/80">
                  {ENDPOINTS.map((ep) => (
                    <li key={ep.path} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:gap-3">
                      <span className={`inline-flex w-12 shrink-0 justify-center rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold ${METHOD_TONE[ep.method]}`}>
                        {ep.method}
                      </span>
                      <code className="shrink-0 font-mono text-[12.5px] font-medium text-foreground">{ep.path}</code>
                      <span className="text-[13px] text-muted-foreground sm:ml-auto sm:text-right">{ep.summary}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <h2 id="next" className="pt-1 text-[20px] font-semibold tracking-[-0.01em]">
                Next steps
              </h2>
              <p className="text-muted-foreground">
                Explore <a href="#/approvals" className="font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground/50">Human approvals</a> to pause sensitive steps, or configure <a href="#/webhooks" className="font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground/50">Webhooks</a> to receive signed lifecycle callbacks.
              </p>
            </article>
          )}

          {view === "flows" && (
            <article className="flex flex-col gap-6 pt-6 text-[14.5px] leading-7">
              <h2 id="anatomy" className="text-[20px] font-semibold tracking-[-0.01em]">
                Flow anatomy
              </h2>
              <p className="text-muted-foreground">
                Every flow is a typed async function whose steps are checkpointed. If a downstream API fails or a human takes four hours to approve, the run resumes from the exact step without repeating prior work.
              </p>
              <CodeBlock code={FLOW_CODE} language="ts" filename="src/flows/refund-review.ts" lineNumbers highlightLines="7-10" />
              <h2 id="retries" className="pt-1 text-[20px] font-semibold tracking-[-0.01em]">
                Retries and timeouts
              </h2>
              <DocsCallout tone="info" title="Idempotency keys are generated per step">
                Pass the step id to payment providers or external APIs so retries never charge a customer twice.
              </DocsCallout>
              <h2 id="next" className="pt-1 text-[20px] font-semibold tracking-[-0.01em]">
                Next steps
              </h2>
              <p className="text-muted-foreground">
                Continue to <a href="#/approvals" className="font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground/50">Human approvals</a> to wire review gates into your app.
              </p>
            </article>
          )}

          {view === "approvals" && (
            <article className="flex flex-col gap-6 pt-6 text-[14.5px] leading-7">
              <h2 id="pause" className="text-[20px] font-semibold tracking-[-0.01em]">
                Pausing for review
              </h2>
              <p className="text-muted-foreground">
                Call <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[12.5px] text-foreground">ctx.approval()</code> before any irreversible write. Northwind records the actor, proposed payload, and decision timestamp automatically.
              </p>
              <h2 id="resolve" className="pt-1 text-[20px] font-semibold tracking-[-0.01em]">
                Resolving via API
              </h2>
              <CodeBlock code={APPROVAL_CODE} language="ts" filename="src/app/api/approvals/route.ts" lineNumbers highlightLines="8-11" />
              <DocsCallout tone="warning" title="Decisions are final">
                Once an approval is marked approved or denied, subsequent calls return HTTP 409 Conflict to protect audit integrity.
              </DocsCallout>
              <h2 id="next" className="pt-1 text-[20px] font-semibold tracking-[-0.01em]">
                Next steps
              </h2>
              <p className="text-muted-foreground">
                Set up <a href="#/webhooks" className="font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground/50">Webhooks</a> to push pending approvals into your own notification feed.
              </p>
            </article>
          )}

          {view === "webhooks" && (
            <article className="flex flex-col gap-6 pt-6 text-[14.5px] leading-7">
              <h2 id="verify" className="text-[20px] font-semibold tracking-[-0.01em]">
                Verify signatures
              </h2>
              <p className="text-muted-foreground">
                Every webhook request includes an <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[12.5px] text-foreground">X-Northwind-Signature</code> header signed with SHA-256 HMAC. Verify the raw request body before parsing JSON.
              </p>
              <CodeBlock code={WEBHOOK_CODE} language="ts" filename="src/app/api/northwind/route.ts" lineNumbers highlightLines="7-11" />
              <h2 id="events" className="pt-1 text-[20px] font-semibold tracking-[-0.01em]">
                Event catalog
              </h2>
              <div className="overflow-hidden rounded-xl border border-border bg-card">
                <ul className="divide-y divide-border/80 text-[13.5px]">
                  <li className="flex items-center justify-between gap-3 px-4 py-3">
                    <code className="font-mono text-[12.5px] font-medium text-foreground">flow.started</code>
                    <span className="text-muted-foreground">Fired when a run enters the queue.</span>
                  </li>
                  <li className="flex items-center justify-between gap-3 px-4 py-3">
                    <code className="font-mono text-[12.5px] font-medium text-foreground">approval.requested</code>
                    <span className="text-muted-foreground">Fired when a step pauses for a human decision.</span>
                  </li>
                  <li className="flex items-center justify-between gap-3 px-4 py-3">
                    <code className="font-mono text-[12.5px] font-medium text-foreground">flow.completed</code>
                    <span className="text-muted-foreground">Fired when all steps finish with final output.</span>
                  </li>
                </ul>
              </div>
              <h2 id="next" className="pt-1 text-[20px] font-semibold tracking-[-0.01em]">
                Next steps
              </h2>
              <p className="text-muted-foreground">
                Return to the <a href="#/install" className="font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground/50">Quickstart</a> to test webhook delivery locally.
              </p>
            </article>
          )}
        </DocsLayout>
      )}
    </div>
  );
}
