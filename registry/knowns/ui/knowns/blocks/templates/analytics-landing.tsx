"use client";
/** @registry name="template-analytics-landing" type="block" title="Analytics copilot landing page" description="A landing page for an AI analyst on a company's data warehouse, in light and dark: ask a business question in plain English and get one sentence and a chart with the SQL and rows behind it, click any number to see where it came from, switch the rules each teammate's queries carry, get told when a pinned number moves, work out the seat price on a receipt, and ask the questions teams ask before they connect." */

/**
 * AnalyticsLandingTemplate (Tallow): "Ask your data anything. Get the answer and the proof."
 *
 * The hero is the product doing its job, staged on a photograph of a wall of pinned charts: one window read left to
 * right (stacked on a phone), 1 you ask, 2 the answer as a sentence and a chart, 3 how it got this, the SQL and the
 * rows. Asking a chip or a typed question answers it again. The sections below take one idea each: click a number to
 * see its source, the rules each teammate's queries carry, the alert for a pinned number, the seat receipt, the
 * questions before you connect. Every section ends in a round "Out [n]" stamp, the page's one recurring device.
 *
 * All copy, data, images and the brand colour live in PAGE at the top of the file. Motion: asking is a state change
 * (a short "reading" beat, then the answer rises and the bars grow). Nothing plays on first render; reduced motion and
 * ?still=1 show the end state at once.
 */
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { SiteHeader } from "../site/site-header";
import { FooterMinimal } from "../marketing/footer-minimal";
import { Marker } from "../marketing/display-heading";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "../../accordion";
import { Switch } from "../../switch";
import { AnimatedNumber } from "../../animated-number";
import { Sparkline } from "../../chart/sparkline";
import { buttonClass } from "../../button";
import { cn, paletteCss, type PaletteVars } from "@/registry/knowns/lib/knowns/utils";
import { barShares, clampSeats, matchQuestion, money, receiptFor, rowsUnderRules } from "./analytics-landing-utils";

export interface AnalyticsLandingTemplateProps {
  /** The element that scrolls, when the page is shown inside a box instead of the window. */
  scrollRoot?: HTMLElement | null;
  /** Product name in the header, the product window and the footer. Default PAGE.brand. */
  brand?: string;
  /** One accent colour for both themes, any CSS colour. Default: PAGE.accent, ink blue (lighter in dark). */
  accent?: string;
  /** "auto" follows the host (a `.dark` ancestor); "light" or "dark" pins it. Default "auto". */
  theme?: "auto" | "light" | "dark";
  className?: string;
}

/* ── Types for the config ── */

interface Person {
  name: string;
  role: string;
  avatar: string;
}

interface Question {
  id: string;
  ask: string;
  /** The follow-up chip that asks it, if any. */
  chip?: string;
  /** Extra words a typed question can match on. */
  keywords: string[];
  answer: string;
  /** The words of the answer in the accent. */
  key: string;
  bars: { label: string; value: number; display: string }[];
  total: { label: string; value: string };
  took: string;
  table: string;
  sql: string;
  columns: [string, string, string];
  rows: [string, string, string][];
  more: string;
  check: string;
}

interface Source {
  /** The words of the sentence this source belongs to. */
  text: string;
  sum: string;
  sql: string;
  rows: [string, string, string][];
  more: string;
}

interface AccountRow {
  id: string;
  email: string;
  plan: string;
  region: string;
}

const avatar = (slug: string) => `/demo/avatars/${slug}.svg`;

/* ── PAGE: every word, number, image and the brand colour ── */

const PAGE = {
  brand: "Tallow",
  /** The one accent: ink blue, a lighter ink in dark. */
  accent: { light: "#2443c9", dark: "#93a6ff" },
  nav: [
    { label: "Ask", href: "#ask" },
    { label: "The working", href: "#working" },
    { label: "Rules", href: "#rules" },
    { label: "Pricing", href: "#pricing" },
  ],
  signIn: "Sign in",
  cta: "Connect a warehouse",
  images: {
    wall: { src: "/demo/analytics/wall.webp", small: "/demo/analytics/wall-800.webp", alt: "" },
    window: { src: "/demo/analytics/window.webp", small: "/demo/analytics/window-800.webp", alt: "" },
  },
  hero: {
    eyebrow: "An AI analyst for your data warehouse",
    line1: "Ask your data anything.",
    line2: "Get the answer and the proof.",
    lead: "For ops, finance and product teams who don’t write SQL. Ask a business question in plain English and get one sentence and a chart, with the SQL and the rows behind it.",
    primary: "Connect your warehouse",
    secondary: "See a sample answer",
    works: "Postgres-compatible databases · cloud warehouses · CSV",
    readOnly: "Read-only. Nothing to set up beyond the connection.",
    window: { place: "#finance", view: "Q3 review", source: "billing warehouse · read-only", sourceShort: "read-only" },
    steps: ["You ask", "The answer", "How it got this"],
    asker: { name: "Linh Tran", role: "Finance lead · no SQL", avatar: avatar("linh-tran") } satisfies Person,
    askLabel: "Ask your data",
    hint: "plain English",
    ask: "Ask",
    reading: "Reading billing.invoices",
    stageTitle: "One question, its answer and the proof",
    figure: "Fig. 2 · One question, its answer and the proof",
    figureShort: "Fig. 2 · Ask, answer, proof",
    stamp: { n: 4, label: "Checked" },
  },
  questions: [
    {
      id: "lift",
      ask: "What drove the revenue lift in Q3?",
      keywords: ["revenue", "lift", "q3", "upgrades", "growth", "mrr"],
      answer: "Plan upgrades drove 71% of the Q3 revenue lift.",
      key: "71%",
      bars: [
        { label: "Plan upgrades", value: 66120, display: "$66.1k" },
        { label: "New seats", value: 19040, display: "$19.0k" },
        { label: "Annual switch", value: 7980, display: "$8.0k" },
      ],
      total: { label: "Q3 lift", value: "$93.1k" },
      took: "Answered in 2.7 s from billing.invoices",
      table: "billing.invoices",
      sql: "select plan_change,\n       sum(mrr_delta) as lift\nfrom billing.invoices\nwhere quarter = '2026-Q3'\ngroup by 1;",
      columns: ["account", "plan change", "mrr_delta"],
      rows: [
        ["acct_1842", "Team → Business", "+$1,240"],
        ["acct_0377", "Starter → Team", "+$310"],
        ["acct_2210", "Team → Business", "+$980"],
      ],
      more: "+ 1,201 more rows",
      check: "sums to $93,140",
    },
    {
      id: "region",
      ask: "Where did the Q3 lift come from, by region?",
      chip: "by region?",
      keywords: ["region", "regions", "eu", "us", "apac", "where", "country"],
      answer: "The EU brought 48% of the Q3 lift, most of it from upgrades.",
      key: "48%",
      bars: [
        { label: "EU", value: 44710, display: "$44.7k" },
        { label: "US", value: 33520, display: "$33.5k" },
        { label: "APAC", value: 14910, display: "$14.9k" },
      ],
      total: { label: "Q3 lift", value: "$93.1k" },
      took: "Answered in 2.1 s from billing.invoices",
      table: "billing.invoices",
      sql: "select a.region,\n       sum(i.mrr_delta) as lift\nfrom billing.invoices i\njoin accounts a on a.id = i.account_id\nwhere i.quarter = '2026-Q3'\ngroup by 1;",
      columns: ["account", "region", "mrr_delta"],
      rows: [
        ["acct_1842", "EU", "+$1,240"],
        ["acct_0377", "US", "+$310"],
        ["acct_4102", "EU", "+$1,180"],
      ],
      more: "+ 1,201 more rows",
      check: "sums to $93,140",
    },
    {
      id: "q2",
      ask: "How does the Q3 lift compare with Q2?",
      chip: "vs Q2?",
      keywords: ["q2", "compare", "quarter", "before", "previous", "versus", "vs"],
      answer: "The Q3 lift was 2.4 times Q2’s, and upgrades made the difference.",
      key: "2.4 times",
      bars: [
        { label: "Q3 2026", value: 93140, display: "$93.1k" },
        { label: "Q2 2026", value: 38810, display: "$38.8k" },
        { label: "Q1 2026", value: 31260, display: "$31.3k" },
      ],
      total: { label: "Q3 vs Q2", value: "+$54.3k" },
      took: "Answered in 1.9 s from billing.invoices",
      table: "billing.invoices",
      sql: "select quarter,\n       sum(mrr_delta) as lift\nfrom billing.invoices\nwhere quarter >= '2026-Q1'\ngroup by 1 order by 1 desc;",
      columns: ["quarter", "invoices", "lift"],
      rows: [
        ["2026-Q3", "1,204", "+$93,140"],
        ["2026-Q2", "877", "+$38,810"],
        ["2026-Q1", "802", "+$31,260"],
      ],
      more: "3 rows",
      check: "matches the ledger",
    },
  ] satisfies Question[] as Question[],
  working: {
    kicker: "In [5]",
    title: "Click any number to see where it came from.",
    lead: "Every number in an answer opens its sum, the SQL line and the rows behind it.",
    out: "Out [5]",
    hint: "tap any number",
    hintWide: "hover any number",
    sentence: "Plan upgrades drove 71% of the Q3 lift. New seats made up the rest.",
    comesFrom: "comes from",
    checking: { name: "Linh", avatar: avatar("linh-tran"), text: "is checking the" },
    sources: [
      { text: "71%", sum: "66,120 / 93,140 = 0.710", sql: "sum(mrr_delta)\n  filter (where plan_change = 'upgrade')", rows: [["acct_1842", "Team → Business", "+$1,240"], ["acct_0377", "Starter → Team", "+$310"]], more: "1,202 more rows" },
      { text: "Plan upgrades", sum: "plan_change = 'upgrade'", sql: "where plan_change = 'upgrade'\n  and status = 'active'", rows: [["acct_1842", "Team → Business", "upgrade"], ["acct_2210", "Team → Business", "upgrade"]], more: "262 more accounts" },
      { text: "the Q3 lift", sum: "Jul 1 to Sep 30 = $93,140", sql: "where quarter = '2026-Q3'", rows: [["2026-07", "412 invoices", "+$28,410"], ["2026-08", "391 invoices", "+$30,880"]], more: "1 more month" },
      { text: "New seats", sum: "19,040 / 93,140 = 0.204", sql: "sum(mrr_delta)\n  filter (where plan_change = 'seat')", rows: [["acct_4210", "+3 seats", "+$117"], ["acct_3012", "+1 seat", "+$39"]], more: "511 more rows" },
    ] satisfies Source[] as Source[],
    stamp: { n: 5, label: "Sourced" },
  },
  rules: {
    kicker: "In [6]",
    title: "Each teammate sees only the data they’re allowed to.",
    lead: "Set a rule once, like masking emails or EU rows only, and Tallow adds it to every query it writes.",
    who: { name: "Noor Haddad", role: "Workspace · Support, EU", avatar: avatar("noor-haddad") } satisfies Person,
    setRule: "set a rule",
    switches: [
      { id: "mask", label: "Mask emails", hint: "Shows the domain, hides the person" },
      { id: "eu", label: "EU rows only", hint: "Adds a region filter to every query" },
    ],
    readOnly: { label: "Read-only", hint: "Never writes, alters or drops" },
    table: { all: "accounts", eu: "accounts where region = 'EU'", added: "+ added by rule", none: "no row rule" },
    rows: [
      { id: "acct_1842", email: "mara@lindenhof.example", plan: "Business", region: "EU" },
      { id: "acct_3877", email: "ops@holloway.example", plan: "Business", region: "US" },
      { id: "acct_0377", email: "ines@ostra.example", plan: "Team", region: "EU" },
      { id: "acct_4210", email: "jun@pellar.example", plan: "Team", region: "APAC" },
      { id: "acct_2210", email: "lea@maravel.example", plan: "Team", region: "EU" },
    ] satisfies AccountRow[] as AccountRow[],
    stamp: { n: 6, label: "Ruled" },
  },
  alert: {
    kicker: "In [7]",
    title: "Get told when a number moves.",
    lead: "Pin a question and Tallow tells you when its answer changes, before anyone has to ask.",
    watching: "Watching",
    muted: "Muted",
    metric: "refunds, EU · checked hourly",
    metricShort: "refunds, EU · hourly",
    headline: "Refunds jumped in the EU on Tuesday.",
    body: "41 refunds between 14:00 and 17:00 UTC, against 12 on a normal Tuesday.",
    trend: [11, 12, 10, 13, 12, 11, 12, 13, 12, 41, 30, 18],
    peak: { at: 9, label: "Tue 15:00 · 41" },
    open: "Open the working",
    mute: "Mute for a week",
    unmute: "Muted until 1 Dec",
    sentTo: { name: "Leo Duarte", text: "got this at 17:04, before anyone asked", avatar: avatar("leo-duarte") },
    sum: {
      lines: [
        { label: "normal Tuesday", value: "12" },
        { label: "retries, one invoice", value: "29" },
        { label: "other refunds", value: "12" },
      ],
      total: { label: "this Tuesday", value: "41" },
    },
    stamp: { n: 7, label: "Flagged" },
  },
  pricing: {
    kicker: "In [8]",
    title: "One price per seat.",
    lead: "Pay for the people who ask; teammates who only read answers are free.",
    receipt: "Tallow · your price",
    people: "People asking",
    seatPrice: 39,
    seats: { start: 12, min: 1, max: 200 },
    yearlyOff: 0.2,
    yearly: "billed yearly, 20% off",
    month: "a month",
    included: "tables, rules, alerts: all included",
    trial: "Start a 14-day trial",
    notes: [
      { title: "Priced by who asks", text: "Viewers who only read answers are free." },
      { title: "One warehouse is free", text: "Connect it read-only and ask 50 questions a month without a card." },
      { title: "No per-query fees", text: "Tallow runs on your warehouse." },
    ],
  },
  faq: {
    kicker: "In [9]",
    title: "Questions before you connect.",
    lead: "What teams ask us before they let Tallow near their data.",
    items: [
      { id: "write", q: "Can it write to my warehouse?", a: "No. Its role is read-only, so a write is refused, as in the cell beside this list." },
      { id: "wrong", q: "What if an answer is wrong?", a: "Every number opens its SQL line and its rows, so you can check it in one click. Tell Tallow what it missed and it rewrites the query, keeping the old one beside it." },
      { id: "leave", q: "Does my data leave the warehouse?", a: "The question and the table names go to the model. Rows are summed inside your warehouse, and your rules decide what the model sees." },
      { id: "which", q: "Which warehouses work?", a: "Postgres-compatible databases, the common cloud warehouses, and CSV files you upload. Tallow connects with a read-only role you create." },
      { id: "pinned", q: "Who can see a pinned question?", a: "Whoever pinned it and the people they share it with. Each reader still sees only the rows their own rules allow." },
    ],
    cell: {
      head: "In [9] · asked by a teammate",
      time: "14:02",
      ask: "Clear out the test orders from last year.",
      sql: "DELETE FROM orders\nWHERE customer_email LIKE '%@test.example'\n  AND created_at < '2026-01-01';",
      out: "Out [9]",
      refused: "Not run. Tallow’s role is read-only, so it will not delete rows. It can list the 212 test orders instead, for someone with write access.",
      listed: "Listed 212 orders as a read-only query. Nothing was deleted; the list is ready to hand to someone with write access.",
      list: "List the 212 orders",
      copy: "Copy the SQL",
      copied: "Copied",
    },
    helper: { name: "Linh Tran", role: "Connects warehouses at Tallow", avatar: avatar("linh-tran"), quote: "“Send me your schema before you connect. I will tell you which questions it can answer on day one, and which tables it should not see.”", action: "Book 20 minutes", when: "weekdays, CET" },
    stamp: { n: 9, label: "Not run" },
  },
  closing: {
    kicker: "In [1]  your warehouse, your question",
    title: "Ask your first question.",
    lead: "Connect your warehouse read-only, ask in plain English, and get the answer with its proof.",
    you: "you",
    asked: "You asked",
    where: "today · #first-question",
    placeholder: "Which plan grew fastest last month?",
    cell: "In [1]",
    action: "Connect a warehouse",
    waiting: "3 people are waiting on the first answer",
    faces: [avatar("jonas-weber"), avatar("noor-haddad"), avatar("leo-duarte")],
    blankSum: { title: "Tallow · worked sum", answer: "answer", value: "= ?" },
    figure: "Fig. 10 · The same room, 18:40",
    stamp: { n: 1, label: "Next" },
    giantKicker: "Out [4]  the answer from the top of this page",
    giantLine1: "The share of the Q3 revenue lift that came from plan upgrades.",
    giantLine2: "Tallow found it in 2.7 s, with the 1,204 rows to prove it.",
    giant: "71%",
  },
  footer: {
    links: [
      { label: "Docs", href: "#" },
      { label: "Security", href: "#" },
      { label: "Privacy", href: "#" },
    ],
    note: "Demo content.",
  },
};

/* ── Palette: paper cards on a pale blue page, ink blue accent; warm graphite in dark ── */

const LIGHT: PaletteVars = {
  "--background": "#e8ecf6",
  "--foreground": "#17150f",
  "--card": "#fffdf8",
  "--card-foreground": "#17150f",
  "--popover": "#fffdf8",
  "--popover-foreground": "#17150f",
  "--muted": "#eeebe2",
  "--muted-foreground": "#5c574b",
  "--border": "#e2dccd",
  "--input": "#e2dccd",
  "--tl-accent-default": PAGE.accent.light,
  "--primary-foreground": "#ffffff",
  "--tl-band": "#17150f",
  "--tl-stage": "#d8dff1",
  "--tl-code": "#f4efe3",
  "--tl-bar": "#bdb4a0",
  "--tl-ok": "#2f7d48",
  "--tl-receipt": "#ffffff",
  "--tl-shadow": "rgb(23 21 15 / 0.11)",
};
const DARK: PaletteVars = {
  "--background": "#12110e",
  "--foreground": "#eeeae0",
  "--card": "#1c1b17",
  "--card-foreground": "#eeeae0",
  "--popover": "#1c1b17",
  "--popover-foreground": "#eeeae0",
  "--muted": "#26241f",
  "--muted-foreground": "#a7a193",
  "--border": "#34312a",
  "--input": "#34312a",
  "--tl-accent-default": PAGE.accent.dark,
  "--primary-foreground": "#12110e",
  "--tl-band": "#090806",
  "--tl-stage": "#1d2130",
  "--tl-code": "#25231d",
  "--tl-bar": "#6f6959",
  "--tl-ok": "#5cc483",
  "--tl-receipt": "#1f1e1a",
  "--tl-shadow": "rgb(0 0 0 / 0.45)",
};
/** The caret blink for the closing's empty question; off under reduced motion and ?still=1 (the class is not set). */
const PAGE_CSS = `${paletteCss("tallow", LIGHT, DARK)}@keyframes tl-caret{0%,55%{opacity:1}56%,100%{opacity:0}}@media (prefers-reduced-motion:reduce){[data-tl-caret]{animation:none!important}}`;

/* ── Small parts ── */

/** Whether the page asked for a still frame (?still=1) or the reader for less motion. */
function stillWanted() {
  if (typeof window === "undefined") return true;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return true;
  return new URLSearchParams(window.location.search).get("still") === "1";
}

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
/** A paper object: the cards, slips and notes that sit on the page, with a soft neutral shadow. */
const PAPER = "border border-border bg-card text-card-foreground shadow-[0_10px_24px_var(--tl-shadow),0_1px_2px_rgb(23_21_15/0.05)]";
const MONO = "font-mono";
/** The rise for content a click just replaced; only set after a click, so first render and still frames never play it. */
const RISE = "animate-[kn-rise_var(--kn-dur-slow)_var(--kn-ease-out)_both] motion-reduce:animate-none";

function Mark({ name }: { name: string }) {
  return (
    <span className="flex items-center gap-2 font-semibold tracking-[-0.01em]">
      <span aria-hidden className="grid size-6 place-items-center rounded-[7px] bg-primary text-primary-foreground">
        <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d="M4 4.5h8M4 8h8M4 11.5h5" />
        </svg>
      </span>
      {name}
    </span>
  );
}

function Face({ src, size = 36, className }: { src: string; size?: number; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- the kit is framework-neutral; a Next app can pass an optimized URL
  return <img src={src} alt="" aria-hidden width={size} height={size} className={cn("flex-none rounded-full bg-[#dff1ec] ring-2 ring-card", className)} style={{ width: size, height: size }} />;
}

/** The page's device: a round paper stamp, "OUT [n]" and one word, in the accent, at an angle. Decorative. */
function Stamp({ n, label, size = 96, rotate = -12, className }: { n: number; label: string; size?: number; rotate?: number; className?: string }) {
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, transform: `rotate(${rotate}deg)` }}
      className={cn("pointer-events-none grid flex-none place-content-center justify-items-center rounded-full border-[2.5px] border-primary bg-card text-primary", MONO, className)}
    >
      <span className="text-[0.11em] leading-none tracking-[0.12em] uppercase" style={{ fontSize: size * 0.11 }}>Out</span>
      <span className="font-medium leading-none" style={{ fontSize: size * 0.27, marginBlock: size * 0.05 }}>[{n}]</span>
      <span className="leading-none tracking-[0.1em] uppercase" style={{ fontSize: size * 0.1 }}>{label}</span>
    </span>
  );
}

/** A cell head: the mono gutter label, the heading and one sentence. `tone="band"` for the ink bands. */
function SectionHead({ kicker, title, lead, tone = "page", center = false, className }: { kicker: string; title: string; lead: string; tone?: "page" | "band"; center?: boolean; className?: string }) {
  const band = tone === "band";
  return (
    <div className={cn("flex max-w-[900px] flex-col gap-2.5 lg:gap-3.5", center && "mx-auto items-center text-center", className)}>
      <p className={cn(MONO, "text-[11px] leading-4 tracking-[0.04em] lg:text-[13px]", band ? "text-[#8ea2f5]" : "text-primary")}>{kicker}</p>
      <h2 className={cn("text-balance text-[38px] leading-[42px] font-semibold tracking-[-0.03em] lg:text-[68px] lg:leading-[70px] lg:tracking-[-0.035em]", band ? "text-[#f3f0e8]" : "text-foreground")}>{title}</h2>
      <p className={cn("max-w-[600px] text-[16px] leading-6 lg:text-[18px] lg:leading-7", band ? "text-[#a39e90]" : "text-muted-foreground")}>{lead}</p>
    </div>
  );
}

/** Colours `key` inside a sentence (the first match). */
function withKey(text: string, key: string): ReactNode {
  const i = text.indexOf(key);
  if (i < 0) return text;
  return (
    <>
      {text.slice(0, i)}
      <span className="text-primary">{key}</span>
      {text.slice(i + key.length)}
    </>
  );
}

function Arrow({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("grid size-[34px] place-items-center rounded-full border-[1.5px] border-primary bg-card text-primary", className)}>
      <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 8h10M9 4l4 4-4 4" />
      </svg>
    </span>
  );
}

/* ── Hero: the product window ── */

function StepLabel({ n, children }: { n: number; children: ReactNode }) {
  return (
    <p className={cn(MONO, "flex items-center gap-2.5 text-[12px] font-medium tracking-[0.06em] text-primary uppercase")}>
      <span className="grid min-w-[22px] place-items-center rounded-full border-[1.2px] border-primary px-1.5 py-px text-[11.5px]">{n}</span>
      {children}
    </p>
  );
}

/** The ask, the answer and its proof, in one window. Chips and a typed question ask again. */
function ProductWindow({ brand }: { brand: string }) {
  const H = PAGE.hero;
  const id = useId();
  const [qid, setQid] = useState(PAGE.questions[0]!.id);
  const [draft, setDraft] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [moved, setMoved] = useState(false);
  const timer = useRef<number | null>(null);
  const q = PAGE.questions.find((x) => x.id === qid) ?? PAGE.questions[0]!;
  const shares = useMemo(() => barShares(q.bars.map((b) => b.value)), [q]);
  const value = draft ?? q.ask;

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  const ask = (next: string) => {
    setDraft(null);
    setQid(next);
    if (stillWanted()) return;
    setMoved(true);
    // A short beat of reading the table, then the answer rises and the bars grow from the new values.
    setReading(true);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setReading(false), 700);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    ask(matchQuestion(value, PAGE.questions, PAGE.questions[0]!.id));
  };

  return (
    <div className={cn("relative w-full overflow-visible rounded-2xl", PAPER, "shadow-[0_30px_60px_-10px_rgb(13_10_5/0.28),0_2px_6px_rgb(13_10_5/0.12)]")}>
      <div className="flex h-[46px] items-center gap-2.5 border-b px-4 lg:px-5">
        <span aria-hidden className="flex gap-2.5">
          <span className="size-2.5 rounded-full bg-[#d9d1bf] dark:bg-[#4a463c]" />
          <span className="size-2.5 rounded-full bg-[#d9d1bf] dark:bg-[#4a463c]" />
          <span className="size-2.5 rounded-full bg-[#d9d1bf] dark:bg-[#4a463c]" />
        </span>
        <span className="ms-2 text-[14px] font-semibold">{brand}</span>
        <span className={cn(MONO, "hidden text-[12.5px] text-muted-foreground lg:inline")}>/&nbsp; {H.window.place} &nbsp;/&nbsp; {H.window.view}</span>
        <span className={cn(MONO, "ms-auto flex items-center gap-1.5 rounded-full bg-[#eef0e4] px-2.5 py-1 text-[12px] dark:bg-[#23261d]")}>
          <span aria-hidden className="size-[7px] rounded-full bg-(--tl-ok)" />
          <span className="lg:hidden">{H.window.sourceShort}</span>
          <span className="hidden lg:inline">{H.window.source}</span>
        </span>
      </div>
      <div className="grid lg:grid-cols-[350px_470px_minmax(0,1fr)]">
        {/* 1 · You ask */}
        <div className="flex flex-col gap-4 px-5 pt-[22px] pb-6 lg:gap-[18px] lg:px-[30px] lg:pt-[26px] lg:pb-[30px]">
          <StepLabel n={1}>{H.steps[0]}</StepLabel>
          <div className="flex items-center gap-2.5">
            <Face src={H.asker.avatar} />
            <span className="flex flex-col">
              <span className="text-[14.5px] font-semibold">{H.asker.name}</span>
              <span className="text-[13px] text-muted-foreground">{H.asker.role}</span>
            </span>
          </div>
          <form onSubmit={submit} className="flex flex-col gap-3.5 rounded-xl border-[1.5px] border-primary/55 bg-white px-[18px] py-4 focus-within:border-primary dark:bg-[#141310]">
            <label htmlFor={id} className="sr-only">{H.askLabel}</label>
            <textarea
              id={id}
              rows={2}
              value={value}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
              spellCheck={false}
              className="w-full resize-none bg-transparent text-[22px] leading-7 font-medium tracking-[-0.01em] outline-none lg:text-[23px] lg:leading-[30px]"
            />
            <div className="flex items-center justify-between gap-3">
              <span className={cn(MONO, "text-[11.5px] text-muted-foreground")}>{H.hint}</span>
              <button type="submit" className={cn("inline-flex h-11 items-center rounded-[8px] bg-primary px-3.5 text-[13px] font-semibold text-primary-foreground transition-transform duration-(--kn-dur-fast) ease-(--kn-ease-out) active:scale-[.97] motion-reduce:transform-none lg:h-8", FOCUS)}>{H.ask}</button>
            </div>
          </form>
          <p className={cn(MONO, "text-[12px] leading-[18px] text-muted-foreground")} aria-live="polite">{reading ? `${H.reading}…` : q.took}</p>
          <ul className="flex flex-wrap gap-2" aria-label="Follow-up questions">
            {PAGE.questions.filter((x) => x.chip).map((x) => (
              <li key={x.id}>
                <button
                  type="button"
                  aria-pressed={x.id === qid}
                  onClick={() => ask(x.id)}
                  className={cn("min-h-11 rounded-full border px-3.5 text-[12.5px] font-medium transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:border-foreground/40 aria-pressed:border-primary aria-pressed:text-primary lg:min-h-8", FOCUS)}
                >
                  {x.chip}
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* 2 · The answer */}
        <div className="relative flex flex-col gap-4 border-t px-5 pt-[30px] pb-6 lg:gap-[18px] lg:border-t-0 lg:border-s lg:px-[30px] lg:pt-[26px] lg:pb-[30px]">
          <Arrow className="absolute -top-[17px] right-6 rotate-90 lg:top-[196px] lg:right-auto lg:-left-[17px] lg:rotate-0" />
          <StepLabel n={2}>{H.steps[1]}</StepLabel>
          <div aria-live="polite" className="min-h-[62px] lg:min-h-[68px]">
            {reading ? (
              <div aria-hidden className="flex flex-col gap-2.5 pt-1.5">
                <span className="block h-6 w-11/12 rounded-md bg-muted" />
                <span className="block h-6 w-6/12 rounded-md bg-muted" />
              </div>
            ) : (
              <p key={q.id} className={cn(moved && RISE, "text-[25px] leading-[31px] font-semibold tracking-[-0.03em] lg:text-[27px] lg:leading-[34px]")}>{withKey(q.answer, q.key)}</p>
            )}
          </div>
          <figure className="flex flex-col gap-3 pt-1.5">
            <figcaption className="sr-only">{q.bars.map((b) => `${b.label} ${b.display}`).join(", ")}</figcaption>
            {q.bars.map((b, i) => (
              <div key={b.label} aria-hidden className="grid grid-cols-[96px_minmax(0,1fr)] items-center gap-3 lg:grid-cols-[104px_minmax(0,1fr)]">
                <span className={cn("text-[13.5px] font-medium", i === 0 ? "text-foreground" : "text-muted-foreground")}>{b.label}</span>
                <span className="flex items-center gap-2">
                  <span
                    className={cn("block h-[22px] origin-left rounded-e-[4px] transition-transform duration-(--kn-dur-slow) ease-(--kn-ease-out) motion-reduce:transition-none", i === 0 ? "bg-primary" : "bg-(--tl-bar)")}
                    style={{ width: `${Math.max(4, shares[i]! * 68)}%`, transform: `scaleX(${reading ? 0 : 1})` }}
                  />
                  <span className={cn(MONO, "text-[13px] whitespace-nowrap tabular-nums", i === 0 ? "font-medium text-foreground" : "text-muted-foreground")}>{b.display}</span>
                </span>
              </div>
            ))}
            <span aria-hidden className="mt-1 block h-[1.5px] bg-foreground" />
            <div className="grid grid-cols-[96px_minmax(0,1fr)] items-center gap-3 lg:grid-cols-[104px_minmax(0,1fr)]">
              <span className="text-[13.5px] font-semibold">{q.total.label}</span>
              <span className={cn(MONO, "text-[13px] font-medium tabular-nums")}>{q.total.value}</span>
            </div>
          </figure>
        </div>

        {/* 3 · How it got this */}
        <div className="relative flex min-w-0 flex-col gap-4 border-t px-5 pt-[30px] pb-6 lg:gap-[18px] lg:border-t-0 lg:border-s lg:px-[30px] lg:pt-[26px] lg:pb-[30px]">
          <Arrow className="absolute -top-[17px] right-6 rotate-90 lg:top-[196px] lg:right-auto lg:-left-[17px] lg:rotate-0" />
          <StepLabel n={3}>{H.steps[2]}</StepLabel>
          <pre className={cn(MONO, "overflow-x-auto rounded-[10px] bg-(--tl-code) px-4 py-3.5 text-[12.5px] leading-5 lg:text-[13px]")}>
            <code>{q.sql}</code>
          </pre>
          <table className={cn(MONO, "w-full border-collapse text-[12px] lg:text-[12.5px]")}>
            <thead>
              <tr className="border-b text-muted-foreground">
                {q.columns.map((c, i) => (
                  <th key={c} scope="col" className={cn("py-2 font-normal", i === 2 ? "text-end" : "text-start", i === 0 && "w-[78px] lg:w-[96px]")}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {q.rows.map((r) => (
                <tr key={r[0]} className="border-b">
                  <td className="py-2">{r[0]}</td>
                  <td className="py-2 pe-2">{r[1]}</td>
                  <td className="py-2 text-end tabular-nums">{r[2]}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className={cn(MONO, "-mt-1.5 flex items-center justify-between gap-3 text-[12px]")}>
            <span className="text-muted-foreground">{q.more}</span>
            <span className="font-medium text-(--tl-ok)">✓ {q.check}</span>
          </p>
        </div>
      </div>
      <Stamp n={H.stamp.n} label={H.stamp.label} size={104} rotate={-14} className="absolute right-2 -bottom-[84px] lg:-right-[46px] lg:-bottom-[74px]" />
    </div>
  );
}

/** A photograph behind a stage, full bleed. */
function Photo({ img, className }: { img: { src: string; small: string; alt: string }; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- the kit is framework-neutral; a Next app can pass an optimized URL
  return <img src={img.src} srcSet={`${img.small} 800w, ${img.src} 1344w`} sizes="100vw" alt={img.alt} aria-hidden={img.alt ? undefined : true} className={cn("absolute inset-0 -z-10 size-full object-cover", className)} />;
}

/* ── In [5]: click a number ── */

function WorkingSection() {
  const W = PAGE.working;
  const [pick, setPick] = useState(0);
  const [moved, setMoved] = useState(false);
  const src = W.sources[pick] ?? W.sources[0]!;

  // Split the sentence around the clickable phrases, in reading order.
  const parts = useMemo(() => {
    const found = W.sources.map((s, i) => ({ i, text: s.text, at: W.sentence.indexOf(s.text) })).filter((p) => p.at >= 0).sort((a, b) => a.at - b.at);
    const out: (string | { i: number; text: string })[] = [];
    let cursor = 0;
    for (const f of found) {
      if (f.at < cursor) continue;
      out.push(W.sentence.slice(cursor, f.at));
      out.push({ i: f.i, text: f.text });
      cursor = f.at + f.text.length;
    }
    out.push(W.sentence.slice(cursor));
    return out;
  }, [W]);

  return (
    <div className="flex flex-col gap-10 lg:gap-12">
      <SectionHead kicker={W.kicker} title={W.title} lead={W.lead} />
      <div className="relative grid gap-0 lg:grid-cols-[760px_minmax(0,1fr)] lg:gap-[132px] lg:pt-10 lg:pb-[100px]">
        <div className="relative">
          <div className={cn("flex flex-col gap-[18px] rounded-[6px] px-[22px] py-6 lg:-rotate-1 lg:p-10", PAPER, "-rotate-1")}>
            <p className={cn(MONO, "text-[13px] text-muted-foreground")}>{W.out}&nbsp;&nbsp;<span className="lg:hidden">{W.hint}</span><span className="hidden lg:inline">{W.hintWide}</span></p>
            <p className="text-[26px] leading-8 font-semibold tracking-[-0.03em] lg:text-[40px] lg:leading-[48px]">
              {parts.map((p, k) =>
                typeof p === "string" ? (
                  <span key={k}>{p}</span>
                ) : (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={p.i === pick}
                    onClick={() => {
                      setPick(p.i);
                      setMoved(!stillWanted());
                    }}
                    className={cn("rounded-[0.1em] underline decoration-primary/45 decoration-dotted decoration-[0.06em] underline-offset-[0.18em] transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:decoration-primary aria-pressed:text-primary aria-pressed:no-underline", FOCUS)}
                  >
                    {p.i === pick ? <Marker>{p.text}</Marker> : p.text}
                  </button>
                ),
              )}
            </p>
          </div>
          <div className={cn("relative z-10 ms-auto -mt-2 me-0 flex w-fit -rotate-3 items-center gap-2 rounded-xl p-3 lg:absolute lg:top-[210px] lg:left-[380px] lg:mt-0", PAPER)}>
            <Face src={W.checking.avatar} size={30} />
            <span className="text-[14px]">{W.checking.name} {W.checking.text} {src.text}</span>
          </div>
        </div>

        {/* The connector: across on a wide screen, down on a phone */}
        <svg aria-hidden viewBox="0 0 128 40" className="absolute top-[92px] left-[760px] hidden h-10 w-32 overflow-visible text-primary lg:block" fill="none">
          <path d="M0 36 C 50 36, 70 4, 124 4" stroke="currentColor" strokeWidth="2" strokeDasharray="4 5" strokeLinecap="round" />
          <circle cx="124" cy="4" r="5" fill="currentColor" />
        </svg>
        <span aria-hidden className="ms-11 flex flex-col items-center lg:hidden">
          <span className="h-[30px] w-0.5 bg-primary" />
          <span className="size-2.5 rounded-full bg-primary" />
        </span>

        <div className="relative">
          <div key={src.text} aria-live="polite" className={cn(moved && RISE, "flex flex-col gap-3 rounded-[10px] p-[22px] lg:rotate-2", PAPER, "rotate-[1.5deg]")}>
            <p className="flex items-baseline gap-2 text-[14px]">
              <span className={cn(MONO, "font-medium text-primary")}>{src.text}</span>
              <span className="text-muted-foreground">{W.comesFrom}</span>
            </p>
            <p className={cn(MONO, "text-[15px]")}>{src.sum}</p>
            <pre className={cn(MONO, "rounded-[8px] bg-(--tl-code) p-3 text-[12.5px] leading-5 whitespace-pre-wrap")}>{src.sql}</pre>
            <table className={cn(MONO, "w-full border-collapse text-[12.5px]")}>
              <tbody>
                {src.rows.map((r) => (
                  <tr key={r[0]} className="border-t">
                    <td className="py-2 text-muted-foreground">{r[0]}</td>
                    <td className="py-2 font-sans text-[13.5px]">{r[1]}</td>
                    <td className="py-2 text-end tabular-nums">{r[2]}</td>
                  </tr>
                ))}
                <tr className="border-t">
                  <td className="py-2 text-muted-foreground">…</td>
                  <td colSpan={2} className="py-2 font-sans text-[13.5px] text-muted-foreground">{src.more}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <Stamp n={W.stamp.n} label={W.stamp.label} size={88} rotate={10} className="absolute -right-1 -bottom-14 lg:right-6 lg:-bottom-16" />
        </div>
      </div>
    </div>
  );
}

/* ── In [6]: the rules ride along ── */

function RulesSection() {
  const R = PAGE.rules;
  const [rules, setRules] = useState({ mask: true, eu: true });
  const rows = rowsUnderRules(R.rows, rules);
  return (
    <div className="flex flex-col gap-10 lg:gap-12">
      <SectionHead tone="band" kicker={R.kicker} title={R.title} lead={R.lead} />
      <div className="relative grid gap-6 lg:grid-cols-[520px_520px] lg:justify-center lg:gap-[60px] lg:pt-[70px] lg:pb-[90px]">
        <div className={cn("flex flex-col gap-[18px] rounded-[14px] p-6 lg:p-7", PAPER, "rotate-1 lg:rotate-[1.5deg]")}>
          <div className="flex items-center gap-3">
            <Face src={R.who.avatar} size={44} />
            <span className="flex flex-col">
              <span className="text-[16px] font-semibold">{R.who.name} {R.setRule}</span>
              <span className="text-[13.5px] text-muted-foreground">{R.who.role}</span>
            </span>
          </div>
          <ul className="flex flex-col">
            {R.switches.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-4 border-t py-3.5">
                <span className="flex flex-col gap-0.5">
                  <span className="text-[15px] font-medium">{s.label}</span>
                  <span className="text-[13.5px] text-muted-foreground">{s.hint}</span>
                </span>
                <Switch checked={rules[s.id as "mask" | "eu"]} onCheckedChange={(v) => setRules((cur) => ({ ...cur, [s.id]: v }))} aria-label={s.label} />
              </li>
            ))}
            <li className="flex items-center justify-between gap-4 border-t py-3.5">
              <span className="flex flex-col gap-0.5">
                <span className="text-[15px] font-medium">{R.readOnly.label}</span>
                <span className="text-[13.5px] text-muted-foreground">{R.readOnly.hint}</span>
              </span>
              <Switch checked disabled aria-label={R.readOnly.label} />
            </li>
          </ul>
        </div>
        <div className="relative lg:pt-10">
          <div className={cn("overflow-hidden rounded-[14px]", PAPER, "-rotate-[1.5deg] lg:-rotate-2")} aria-live="polite">
            <div className={cn(MONO, "flex items-center justify-between gap-3 border-b px-4 py-4 text-[12.5px] lg:px-6")}>
              <span>{rules.eu ? R.table.eu : R.table.all}</span>
              <span className={cn("flex-none", rules.eu ? "text-primary" : "text-muted-foreground")}>{rules.eu ? R.table.added : R.table.none}</span>
            </div>
            <table className="w-full border-collapse text-[12.5px]">
              <caption className="sr-only">Accounts as this teammate sees them</caption>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b last:border-b-0">
                    <td className={cn(MONO, "hidden w-[112px] py-4 ps-6 text-muted-foreground lg:table-cell")}>{r.id}</td>
                    <td className={cn(MONO, "py-4 ps-4 pe-2 break-all lg:ps-0")}>{r.email}</td>
                    <td className="py-4 pe-4 text-end text-[13.5px] lg:pe-6">{r.plan}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Stamp n={R.stamp.n} label={R.stamp.label} size={84} rotate={-10} className="absolute -right-1 -bottom-14 lg:-right-8 lg:-bottom-16" />
        </div>
      </div>
    </div>
  );
}

/* ── In [7]: the alert ── */

function AlertSection() {
  const A = PAGE.alert;
  const [muted, setMuted] = useState(false);
  const [open, setOpen] = useState(false);
  const min = Math.min(...A.trend);
  const max = Math.max(...A.trend);
  const peakX = (A.peak.at / (A.trend.length - 1)) * 100;
  const peakY = (1 - ((A.trend[A.peak.at] ?? max) - min) / (max - min || 1)) * 100;
  return (
    <div className="flex flex-col gap-10 lg:gap-12">
      <SectionHead kicker={A.kicker} title={A.title} lead={A.lead} />
      <div className="relative grid gap-5 rounded-[20px] bg-(--tl-stage) px-4 pt-7 pb-8 lg:grid-cols-[1fr_640px_1fr] lg:items-start lg:rounded-[32px] lg:px-6 lg:py-[50px]">
        <div className={cn("order-2 flex items-center gap-3 rounded-[14px] p-[18px] lg:order-1 lg:mt-[186px] lg:-me-10 lg:rotate-3 lg:self-start", PAPER, "rotate-2")}>
          <Face src={A.sentTo.avatar} size={44} />
          <span className="flex flex-col">
            <span className="text-[15px] font-semibold">{A.sentTo.name}</span>
            <span className="text-[13.5px] text-muted-foreground">{A.sentTo.text}</span>
          </span>
        </div>
        <div className={cn("relative z-10 order-1 flex flex-col gap-5 rounded-2xl p-5 lg:order-2 lg:p-8", PAPER, "-rotate-1")}>
          <p className="flex items-center gap-2.5">
            <span className={cn("rounded-[5px] px-2 py-0.5 text-[12px] font-medium", muted ? "bg-muted text-muted-foreground" : "bg-primary/12 text-primary")}>{muted ? A.muted : A.watching}</span>
            <span className={cn(MONO, "text-[12.5px] text-muted-foreground")}>
              <span className="lg:hidden">{A.metricShort}</span>
              <span className="hidden lg:inline">{A.metric}</span>
            </span>
          </p>
          <p className="text-[24px] leading-[30px] font-semibold tracking-[-0.025em] lg:text-[32px] lg:leading-[38px]">{A.headline}</p>
          <p className="text-[16px] leading-[26px] text-muted-foreground lg:text-[17px]">{A.body}</p>
          <div className="relative h-[120px] text-foreground">
            <Sparkline values={A.trend} label="Refunds an hour, EU, Tuesday" color="currentColor" fluid height={120} className="h-full" />
            <span aria-hidden className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-primary" style={{ left: `${peakX}%`, top: `${peakY}%` }} />
            <span aria-hidden className={cn(MONO, "absolute -translate-x-full -translate-y-1/2 pe-3 text-[12px] whitespace-nowrap text-primary")} style={{ left: `${peakX}%`, top: `${peakY}%` }}>{A.peak.label}</span>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button type="button" aria-pressed={open} onClick={() => setOpen((v) => !v)} className={cn(buttonClass("primary", "md"), "h-11 lg:h-8")}>{A.open}</button>
            <button type="button" aria-pressed={muted} onClick={() => setMuted((v) => !v)} className={cn(buttonClass("secondary", "md"), "h-11 lg:h-8")}>{muted ? A.unmute : A.mute}</button>
          </div>
        </div>
        <div className="relative order-3 lg:mt-[200px] lg:-ms-6">
          <div className={cn("flex w-[250px] flex-col gap-1 rounded-[2px] bg-(--tl-receipt) p-[18px] transition-shadow duration-(--kn-dur) ease-(--kn-ease-out)", PAPER, "rotate-3 lg:w-[280px] lg:rotate-[4deg]", open && "ring-2 ring-primary")}>
            {A.sum.lines.map((l) => (
              <p key={l.label} className={cn(MONO, "flex items-baseline justify-between gap-3 py-1 text-[13.5px]")}>
                <span>{l.label}</span>
                <span className="tabular-nums">{l.value}</span>
              </p>
            ))}
            <span aria-hidden className="my-1 block h-[1.5px] bg-foreground" />
            <p className={cn(MONO, "flex items-baseline justify-between gap-3 py-1 text-[14.5px]")}>
              <span>{A.sum.total.label}</span>
              <span className="font-semibold text-primary tabular-nums">{A.sum.total.value}</span>
            </p>
          </div>
        </div>
        <Stamp n={A.stamp.n} label={A.stamp.label} size={90} rotate={-12} className="absolute top-auto right-3 bottom-[92px] lg:top-[90px] lg:right-[150px] lg:bottom-auto" />
      </div>
    </div>
  );
}

/* ── In [8]: the seat receipt ── */

function PricingSection() {
  const P = PAGE.pricing;
  const [seats, setSeats] = useState(P.seats.start);
  const [yearly, setYearly] = useState(true);
  const r = receiptFor(seats, P.seatPrice, yearly, P.yearlyOff);
  const set = (n: number) => setSeats(clampSeats(n, P.seats.min, P.seats.max));
  const step = cn("grid size-11 place-items-center text-[18px] text-muted-foreground transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:text-foreground disabled:opacity-40", FOCUS);
  return (
    <div className="flex flex-col gap-10 lg:gap-12">
      <SectionHead kicker={P.kicker} title={P.title} lead={P.lead} />
      <div className="grid gap-10 lg:grid-cols-[440px_420px] lg:items-center lg:gap-[120px] lg:ps-20">
        <div className={cn("flex flex-col gap-1.5 rounded-[2px] bg-(--tl-receipt) p-6 lg:p-8", PAPER, "-rotate-1 lg:-rotate-[1.5deg]")}>
          <span aria-hidden className="mb-2 block border-t-2 border-dotted border-border" />
          <p className={cn(MONO, "text-[12px] tracking-[0.06em] text-muted-foreground uppercase")}>{P.receipt}</p>
          <div className="mt-2 flex items-center justify-between gap-3 pt-2 pb-3.5">
            <span className="text-[15px]">{P.people}</span>
            <span className="flex items-center rounded-[10px] border">
              <button type="button" aria-label="One fewer person" disabled={r.seats <= P.seats.min} onClick={() => set(r.seats - 1)} className={step}>−</button>
              <input
                aria-label={P.people}
                inputMode="numeric"
                value={r.seats}
                onChange={(e) => set(Number(e.target.value.replace(/\D/g, "")) || P.seats.min)}
                className={cn(MONO, "h-11 w-12 border-x bg-transparent text-center text-[15px] tabular-nums outline-none focus-visible:bg-muted")}
              />
              <button type="button" aria-label="One more person" disabled={r.seats >= P.seats.max} onClick={() => set(r.seats + 1)} className={step}>+</button>
            </span>
          </div>
          <p className={cn(MONO, "flex items-baseline justify-between gap-3 py-2 text-[14.5px]")}>
            <span>{r.seats} {r.seats === 1 ? "person" : "people"} × ${P.seatPrice}</span>
            <span className="tabular-nums">{money(r.gross)}</span>
          </p>
          <label className={cn(MONO, "flex cursor-pointer items-center justify-between gap-3 py-2 text-[13px] text-muted-foreground lg:text-[14px]")}>
            <span className="flex items-center gap-2.5">
              <Switch checked={yearly} onCheckedChange={setYearly} aria-label={P.yearly} />
              {P.yearly}
            </span>
            <span className="whitespace-nowrap tabular-nums">{yearly ? `− ${money(r.discount)}` : money(0)}</span>
          </label>
          <span aria-hidden className="my-1.5 block h-[1.5px] bg-foreground" />
          <div className="flex items-center justify-between gap-3 py-1" aria-live="polite">
            <span className={cn(MONO, "text-[15px]")}>{P.month}</span>
            <span className="text-[44px] leading-[52px] font-semibold tracking-[-0.03em] tabular-nums">
              <Marker><AnimatedNumber value={r.total} format={{ style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }} /></Marker>
            </span>
          </div>
          <p className={cn(MONO, "pb-3 text-[12.5px] text-muted-foreground")}>{P.included}</p>
          <a href="#" className={cn(buttonClass("primary", "lg"), "h-12 w-full justify-center lg:h-10 lg:w-fit")}>{P.trial}</a>
          <span aria-hidden className="mt-3 block border-t-2 border-dotted border-border" />
        </div>
        <ul className="flex flex-col">
          {P.notes.map((n, i) => (
            <li key={n.title} className={cn("flex flex-col gap-1 py-[18px]", i > 0 && "border-t")}>
              <span className="text-[16px] font-semibold">{n.title}</span>
              <span className="text-[14.5px] leading-6 text-muted-foreground">{n.text}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/* ── In [9]: the questions before you connect ── */

function FaqSection() {
  const F = PAGE.faq;
  const C = F.cell;
  const [listed, setListed] = useState(false);
  const [copied, setCopied] = useState(false);
  const copy = () => {
    void navigator.clipboard?.writeText(C.sql).catch(() => undefined);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };
  return (
    <div className="grid gap-12 lg:grid-cols-[700px_520px] lg:gap-20">
      <div className="flex flex-col gap-10 lg:gap-0">
        <SectionHead tone="band" kicker={F.kicker} title={F.title} lead={F.lead} className="lg:pb-9" />
        <Accordion type="single" defaultValue={F.items[0]!.id} className="border-t border-white/15">
          {F.items.map((it) => (
            <AccordionItem key={it.id} value={it.id} className="border-white/15">
              <AccordionTrigger className="min-h-11 py-4 text-[17px] text-[#f3f0e8] hover:text-white lg:py-5 lg:text-[19px] [&_svg]:text-[#a39e90]">{it.q}</AccordionTrigger>
              <AccordionContent className="max-w-[600px] text-[15.5px] leading-[26px] text-[#a39e90] lg:text-[16.5px]">{it.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
      <div className="relative flex flex-col gap-8 lg:block lg:min-h-[640px]">
        <div className={cn("relative flex flex-col gap-3 rounded-[6px] p-[22px] lg:absolute lg:top-5 lg:left-[30px] lg:w-[460px]", PAPER, "rotate-1 lg:rotate-[1.5deg]")}>
          <p className={cn(MONO, "flex justify-between text-[11.5px] text-muted-foreground")}>
            <span>{C.head}</span>
            <span>{C.time}</span>
          </p>
          <p className="text-[18px] leading-6 font-medium">{C.ask}</p>
          <pre className={cn(MONO, "rounded-[8px] bg-(--tl-code) px-3.5 py-3 text-[12.5px] leading-[19px] whitespace-pre-wrap")}>{C.sql}</pre>
          <span aria-hidden className="block h-px bg-border" />
          <div className="flex flex-col gap-1.5" aria-live="polite">
            <p className={cn(MONO, "text-[11.5px] text-primary")}>{C.out}</p>
            <p className="text-[14.5px] leading-[22px]">{listed ? C.listed : C.refused}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" aria-pressed={listed} onClick={() => setListed(true)} className={cn(buttonClass("primary", "md"), "h-11 lg:h-8")}>{C.list}</button>
            <button type="button" onClick={copy} className={cn(buttonClass("secondary", "md"), "h-11 lg:h-8")}>{copied ? C.copied : C.copy}</button>
          </div>
          <Stamp n={F.stamp.n} label={F.stamp.label} size={96} rotate={-12} className="absolute -top-12 -right-2 lg:top-auto lg:-right-6 lg:-bottom-14" />
        </div>
        <div className={cn("flex w-[320px] max-w-full flex-col gap-3 rounded-[6px] p-5 lg:absolute lg:top-[420px] lg:left-[120px] lg:w-[330px]", PAPER, "-rotate-[1.5deg] lg:-rotate-2")}>
          <div className="flex items-center gap-3">
            <Face src={F.helper.avatar} size={40} />
            <span className="flex flex-col">
              <span className="text-[15px] font-semibold">{F.helper.name}</span>
              <span className="text-[13px] text-muted-foreground">{F.helper.role}</span>
            </span>
          </div>
          <p className="text-[15px] leading-[22px]">{F.helper.quote}</p>
          <p className="flex items-center gap-2.5">
            <a href="#" className={cn("inline-flex h-11 items-center rounded-[8px] bg-foreground px-3.5 text-[13px] font-medium text-background lg:h-8", FOCUS)}>{F.helper.action}</a>
            <span className={cn(MONO, "text-[11.5px] text-muted-foreground")}>{F.helper.when}</span>
          </p>
        </div>
      </div>
    </div>
  );
}

/* ── Closing ── */

function Closing({ animate }: { animate: boolean }) {
  const C = PAGE.closing;
  const id = useId();
  const [text, setText] = useState("");
  return (
    <section id="start" className="flex flex-col">
      <div className="px-5 pt-16 lg:pt-[120px]">
        <SectionHead kicker={C.kicker} title={C.title} lead={C.lead} center />
      </div>
      <div className="relative isolate mt-12 flex min-h-[560px] flex-col items-center gap-6 overflow-hidden px-5 pt-12 pb-16 lg:mt-12 lg:block lg:h-[620px] lg:p-0">
        <Photo img={PAGE.images.window} />
        <form
          onSubmit={(e) => e.preventDefault()}
          className={cn("relative flex w-full max-w-[560px] flex-col gap-[18px] rounded-[4px] p-6 lg:absolute lg:top-[160px] lg:left-[calc(50%-284px)] lg:p-7", PAPER, "-rotate-[1.5deg]")}
        >
          <div className="flex items-center gap-3">
            <span aria-hidden className="grid size-11 place-items-center rounded-full border border-dashed border-muted-foreground/60 text-[11px] text-muted-foreground">{C.you}</span>
            <span className="flex flex-col">
              <span className="text-[15px] font-semibold">{C.asked}</span>
              <span className={cn(MONO, "text-[12px] text-muted-foreground")}>{C.where}</span>
            </span>
          </div>
          <label htmlFor={id} className="sr-only">{C.placeholder}</label>
          <span className="flex items-center border-b-[1.5px] border-foreground pb-2.5">
            <input id={id} value={text} onChange={(e) => setText(e.target.value)} placeholder={C.placeholder} className="min-w-0 flex-1 bg-transparent text-[18px] tracking-[-0.01em] outline-none placeholder:text-muted-foreground/80 sm:text-[21px] lg:text-[26px]" />
            {text === "" ? <span aria-hidden data-tl-caret="" className="ms-0.5 h-7 w-0.5 bg-primary" style={animate ? { animation: "tl-caret 1.1s steps(1) infinite" } : undefined} /> : null}
          </span>
          <div className="flex items-center justify-between gap-3">
            <span className={cn(MONO, "text-[12.5px] text-primary")}>{C.cell}</span>
            <button type="submit" className={cn(buttonClass("primary", "lg"), "h-12 lg:h-10")}>{C.action}</button>
          </div>
        </form>
        <div className={cn("relative flex w-[290px] items-center gap-2.5 rounded-[14px] p-3.5 lg:absolute lg:top-[380px] lg:left-[156px] lg:w-[282px]", PAPER, "rotate-2 lg:rotate-[2.5deg]")}>
          <span className="flex -space-x-2.5">
            {C.faces.map((f) => (
              <Face key={f} src={f} size={34} />
            ))}
          </span>
          <span className="text-[13.5px] leading-[18px]">{C.waiting}</span>
        </div>
        <div aria-hidden className={cn("hidden w-[250px] flex-col gap-1.5 rounded-[2px] bg-(--tl-receipt) p-[22px] lg:absolute lg:top-[150px] lg:left-[calc(50%+346px)] lg:flex", PAPER, "rotate-[4deg]")}>
          <span className="block border-t-2 border-dotted border-border" />
          <p className={cn(MONO, "pt-1 text-[11px] tracking-[0.06em] text-muted-foreground uppercase")}>{C.blankSum.title}</p>
          <p className={cn(MONO, "py-1.5 text-muted-foreground")}>…</p>
          <p className={cn(MONO, "py-1.5 text-muted-foreground")}>…</p>
          <span className="block h-[1.5px] bg-foreground" />
          <p className={cn(MONO, "flex justify-between py-2 text-[15px]")}>
            <span>{C.blankSum.answer}</span>
            <span className="font-semibold text-primary">{C.blankSum.value}</span>
          </p>
          <span className="block border-t-2 border-dotted border-border" />
        </div>
        <Stamp n={C.stamp.n} label={C.stamp.label} size={104} rotate={-10} className="absolute right-4 bottom-24 lg:top-[160px] lg:right-auto lg:bottom-auto lg:left-[176px]" />
        <p className={cn(MONO, "absolute bottom-6 left-5 text-[10.5px] tracking-[0.04em] text-[#f3f0e8] uppercase lg:bottom-auto lg:top-[580px] lg:left-16 lg:text-[11px]")}>{C.figure}</p>
      </div>
      <div className="flex flex-col items-center gap-2.5 px-5 pt-14 text-center lg:gap-3 lg:pt-[72px]">
        <p className={cn(MONO, "text-[11px] text-primary lg:text-[13px]")}>{C.giantKicker}</p>
        <p className="max-w-[880px] text-[20px] leading-[27px] font-medium tracking-[-0.015em] lg:text-[30px] lg:leading-[38px]">
          {C.giantLine1}
          <br />
          <span className="text-muted-foreground">{C.giantLine2}</span>
        </p>
      </div>
      <div aria-hidden className="mt-8 h-[0.62em] overflow-hidden text-center text-[clamp(200px,54vw,640px)] leading-none font-semibold tracking-[-0.05em] text-primary lg:mt-12">
        <span className="relative -top-[0.1em] block">{C.giant}</span>
      </div>
    </section>
  );
}

/* ── The page ── */

/** The accent and the tokens that follow it. */
const accentStyle = (accent?: string) => ({ "--tl-accent": accent ?? "var(--tl-accent-default)", "--primary": "var(--tl-accent)", "--ring": "var(--tl-accent)", "--kn-accent": "var(--tl-accent)", "--chart-1": "var(--tl-accent)" }) as CSSProperties;

export function AnalyticsLandingTemplate({ scrollRoot, brand = PAGE.brand, accent, theme = "auto", className }: AnalyticsLandingTemplateProps) {
  const H = PAGE.hero;
  const [animate, setAnimate] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- read after mount so SSR and hydration match
  useEffect(() => setAnimate(!stillWanted()), []);

  return (
    <div data-palette="tallow" data-theme={theme === "auto" ? undefined : theme} style={accentStyle(accent)} className={cn("relative w-full overflow-x-clip bg-background text-foreground", theme === "dark" && "dark", className)}>
      <style href="kn-palette-tallow" precedence="default">{PAGE_CSS}</style>
      <SiteHeader brand={<Mark name={brand} />} brandLabel={brand} nav={PAGE.nav} signIn={{ label: PAGE.signIn, href: "#" }} cta={{ label: PAGE.cta, href: "#start" }} scrollRoot={scrollRoot} />
      <main>
        {/* The promise */}
        <section className="mx-auto flex max-w-[1440px] flex-col gap-[18px] px-5 pt-6 pb-9 lg:gap-8 lg:px-16 lg:pt-14 lg:pb-14">
          <p className={cn(MONO, "text-[11px] tracking-[0.06em] text-primary uppercase lg:text-[13px]")}>{H.eyebrow}</p>
          <h1 className="text-[46px] leading-[48px] font-semibold tracking-[-0.04em] sm:text-[64px] sm:leading-[66px] lg:text-[90px] lg:leading-[96px] lg:tracking-[-0.035em]">
            {H.line1}{" "}
            <br />
            <span className="text-primary">{H.line2}</span>
          </h1>
          <div className="flex flex-col gap-[18px] lg:flex-row lg:items-end lg:justify-between lg:gap-16">
            <p className="max-w-[600px] text-[16px] leading-6 text-foreground/80 lg:text-[19px] lg:leading-[29px]">{H.lead}</p>
            <div className="flex flex-col gap-1 lg:gap-3.5">
              <div className="flex flex-col gap-1 pt-1.5 lg:flex-row lg:items-center lg:gap-4 lg:pt-0">
                <a href="#start" className={cn(buttonClass("primary", "lg"), "h-[50px] justify-center rounded-xl text-[16px] font-semibold lg:h-10 lg:rounded-[10px] lg:text-[15px]")}>{H.primary}</a>
                <a href="#ask" className={cn("inline-flex h-11 items-center justify-center text-[15px] font-medium underline underline-offset-4 lg:h-10", FOCUS)}>{H.secondary}</a>
              </div>
              <p className={cn(MONO, "text-center text-[11px] leading-[17px] text-muted-foreground lg:text-start lg:text-[12px] lg:leading-[19px]")}>
                {H.works}
                <br />
                {H.readOnly}
              </p>
            </div>
          </div>
        </section>

        {/* The product doing its job, on the wall of charts */}
        <section id="ask" aria-labelledby="tl-ask-title" className="relative isolate overflow-hidden px-5 pt-10 pb-[100px] lg:px-[100px] lg:pt-[122px] lg:pb-[170px]">
          <h2 id="tl-ask-title" className="sr-only">{H.stageTitle}</h2>
          <Photo img={PAGE.images.wall} />
          <div className="mx-auto max-w-[1240px]">
            <ProductWindow brand={brand} />
          </div>
          <p className={cn(MONO, "absolute bottom-8 left-5 rounded-[4px] bg-[#fffdf8]/90 px-2 py-1 text-[10.5px] tracking-[0.04em] text-[#17150f] uppercase lg:bottom-6 lg:left-16 lg:text-[11px]")}>
            <span className="lg:hidden">{H.figureShort}</span>
            <span className="hidden lg:inline">{H.figure}</span>
          </p>
        </section>

        <section id="working" className="mx-auto max-w-[1440px] px-5 py-16 lg:px-16 lg:pt-[112px] lg:pb-10">
          <WorkingSection />
        </section>

        <section id="rules" className="bg-(--tl-band) text-[#f3f0e8]">
          <div className="mx-auto max-w-[1440px] px-5 py-16 lg:px-16 lg:pt-[112px] lg:pb-12">
            <RulesSection />
          </div>
        </section>

        <section id="alerts" className="mx-auto max-w-[1440px] px-5 py-16 lg:px-16 lg:pt-[112px] lg:pb-0">
          <AlertSection />
        </section>

        <section id="pricing" className="mx-auto max-w-[1440px] px-5 py-16 lg:px-16 lg:pt-[112px] lg:pb-0">
          <PricingSection />
        </section>

        <section id="faq" className="mt-0 bg-(--tl-band) lg:mt-[112px]">
          <div className="mx-auto max-w-[1440px] px-5 py-16 lg:px-16 lg:pt-[112px] lg:pb-[120px]">
            <FaqSection />
          </div>
        </section>

        <Closing animate={animate} />
      </main>
      <FooterMinimal brand={<Mark name={brand} />} brandLabel={brand} links={PAGE.footer.links} copyright={`© ${brand}. ${PAGE.footer.note}`} />
    </div>
  );
}

export default AnalyticsLandingTemplate;
