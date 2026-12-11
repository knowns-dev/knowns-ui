"use client";
/** @registry name="template-desktop-app-landing" type="block" title="Desktop app landing page" description="A landing page for a native trace client, in light and dark: a result window lifted off the app onto a night desk photo, a cell you edit that shows the exact UPDATE before Write, a query that runs, an agent write that waits for approval, an open file format, a licence ticket priced by what you connect, and a closing where the status bar is the download bar." */

/**
 * DesktopAppLandingTemplate: one page for a native client of a developer product. The app window is an object lifted
 * onto a stage (a photo of a desk at night, the bare page, a dark band, a sticky-note stage, a tray), with props around
 * it: a sticky note with the exact statement, a question card with a face and a round amber stamp that recurs.
 *
 * Everything you can touch is shared state: pick a row in the hero, double-click its status, and the same edit shows
 * in the band below, the printed file and the closing window. All copy, the brand and the accent live in CONFIG.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { SiteHeader } from "../site/site-header";
import { DataTable, type DataColumn } from "../../data-table/data-table";
import { CodeBlock } from "../../code-block/code-block";
import { ApprovalPrompt } from "../../approval-prompt/approval-prompt";
import { Avatar } from "../../avatar";
import { buttonClass } from "../../button";
import { wantsStill } from "../marketing/device-frame";
import { Flash, MOTION } from "@/registry/knowns/lib/knowns/motion";
import type { Actor, Approval, ApprovalDecision } from "@/registry/knowns/lib/knowns/types";
import { cn, paletteCss, type PaletteVars } from "@/registry/knowns/lib/knowns/utils";
import { cleanCell, downloadLabel, isChange, licenceQuote, updateStatement, type Platform } from "./desktop-app-landing-utils";

export interface DesktopAppLandingTemplateProps {
  /** "auto" (default) follows the host page's theme; "light" or "dark" keeps one. */
  theme?: "auto" | "light" | "dark";
  /** Product name in the header, the copy, the closing wordmark and the footer. Default CONFIG.brand. */
  brand?: string;
  /** The one accent colour, any CSS colour. Default CONFIG.accent, an amber. */
  accent?: string;
  /** Which download the buttons offer. Default "mac". */
  platform?: Platform;
  className?: string;
}

/* ── Config: every word, the brand and the accent ── */

export const CONFIG = {
  brand: "Tracer",
  accent: "oklch(0.78 0.16 72)",
  version: "2.4",
  photo: { src: "/demo/desktop/desk-night.webp", small: "/demo/desktop/desk-night-800.webp", width: 1344, height: 768 },
  nav: [
    { label: "Query", href: "#query" },
    { label: "Edit", href: "#edit" },
    { label: "Agents", href: "#agents" },
    { label: "Pricing", href: "#pricing" },
  ],
  hero: {
    eyebrow: ["Fig. 1", "Run 09:14", "7.7 s", "orders-staging"],
    line1: "Find the slow call.",
    line2: { before: "Read the", selected: "fix", after: "first." },
    lead: "A native client for agent traces that shows the exact statement before anything is written.",
    linux: "Linux .deb and AppImage",
    caption: ["Fig. 1", "The result window, lifted off the app"],
    captionPhone: ["Fig. 1", "The result window"],
    question: { name: "Priya Nair", face: "/demo/avatars/priya-nair.svg", meta: "09:20 · on call", text: "Why did run 09:14 take 7.7 s?" },
    stamp: { big: "4.8 s", small: "of 7.7 s" },
  },
  query: {
    label: "Query",
    title: "Ask in words. Read the SQL.",
    lead: "Tracer writes the query in the editor, where you can read it before it runs.",
    question: { name: "Leo Duarte", face: "/demo/avatars/leo-duarte.svg", meta: "typed in the editor", text: "Which calls in run 09:14 were not ok, slowest first?" },
    window: "Query 3 · read-only",
    sql: "SELECT id, agent, tool, ms\nFROM spans\nWHERE run = '09:14'\n  AND status <> 'ok'\nORDER BY ms DESC;",
    result: "1 row · 14 ms · read-only connection",
    stamp: { big: "1 row", small: "14 ms" },
  },
  edit: {
    label: "Edit in place",
    title: ["Edit in place.", "Read it first."],
    lead: "Double-click a cell and type; nothing is written until you read the statement.",
    sheet: "Write 1 row to orders-staging?",
    history: "kept in History for 30 days",
  },
  agents: {
    label: "Agents",
    title: "An agent, read-only by default.",
    lead: "Every query it runs is logged, and a write waits for your yes.",
    agent: "support-agent",
    log: [
      { sql: "SELECT count(*) FROM spans\n  WHERE status = 'error'", kind: "read" },
      { sql: "SELECT id, ms FROM spans\n  ORDER BY ms DESC LIMIT 5", kind: "read" },
    ],
    write: { title: "Change 1 row on orders-prod", sql: "UPDATE orders SET refund = 39.00\nWHERE id = 4821;" },
    reviewer: { name: "Ana Costa", face: "/demo/avatars/ana-costa.svg", text: "Ana Costa is on review" },
  },
  files: {
    label: "Files",
    title: "The format stays open.",
    lead: "One span per line in plain text, Apache-2.0, readable by any client.",
    file: "traces.ndjson",
    licence: { name: "Apache-2.0", what: "engine · formats · MCP server", formats: ["ndjson", "parquet", "sqlite"] },
  },
  pricing: {
    label: "Pricing",
    title: "Free locally. Pay for prod.",
    lead: "Local files and staging cost nothing; a licence adds production connections.",
    prices: { once: 189, monthly: 14, seat: 24 },
    key: "TRCR-7Q4M-K2X9-LP3D",
  },
  closing: {
    caption: ["07 / 07", "The status bar is the download bar"],
    meta: "macOS 13 or later · 38 MB",
    written: "Written 09:31",
    reply: { name: "Priya Nair", face: "/demo/avatars/priya-nair.svg", meta: "09:32", text: "Found it. 09:14 is fixed." },
  },
  footer: ["Changelog", "Privacy", "Licence"],
} as const;

/* ── Palette ── */

const LIGHT = {
  "--background": "oklch(0.935 0.006 80)",
  "--foreground": "oklch(0.21 0.005 270)",
  "--card": "oklch(0.985 0.004 85)",
  "--card-foreground": "oklch(0.21 0.005 270)",
  "--popover": "oklch(0.985 0.004 85)",
  "--popover-foreground": "oklch(0.21 0.005 270)",
  "--muted": "oklch(0.9 0.007 80)",
  "--muted-foreground": "oklch(0.47 0.012 80)",
  "--border": "oklch(0.21 0.005 270 / 0.12)",
  "--input": "oklch(0.21 0.005 270 / 0.16)",
  "--secondary": "oklch(0.9 0.007 80)",
  "--secondary-foreground": "oklch(0.21 0.005 270)",
  "--accent": "oklch(0.9 0.007 80)",
  "--accent-foreground": "oklch(0.21 0.005 270)",
  "--accent-ink": "color-mix(in oklab, var(--kn-accent) 50%, black)",
  "--tr-tray": "oklch(0.905 0.007 80)",
  "--tr-chrome": "oklch(0.905 0.007 80)",
  "--tr-band": "oklch(0.21 0.005 270)",
  "--tr-band-ink": "oklch(0.95 0.006 85)",
  "--tr-ok": "oklch(0.5 0.13 150)",
  "--tr-ok-bg": "oklch(0.6 0.15 150 / 0.14)",
  "--tr-bad": "oklch(0.52 0.18 27)",
  "--tr-bad-bg": "oklch(0.6 0.2 27 / 0.13)",
} satisfies PaletteVars;

const DARK = {
  "--background": "oklch(0.17 0.005 270)",
  "--foreground": "oklch(0.95 0.006 85)",
  "--card": "oklch(0.22 0.006 270)",
  "--card-foreground": "oklch(0.95 0.006 85)",
  "--popover": "oklch(0.22 0.006 270)",
  "--popover-foreground": "oklch(0.95 0.006 85)",
  "--muted": "oklch(0.26 0.007 270)",
  "--muted-foreground": "oklch(0.72 0.01 80)",
  "--border": "oklch(1 0 0 / 0.1)",
  "--input": "oklch(1 0 0 / 0.14)",
  "--secondary": "oklch(0.26 0.007 270)",
  "--secondary-foreground": "oklch(0.95 0.006 85)",
  "--accent": "oklch(0.26 0.007 270)",
  "--accent-foreground": "oklch(0.95 0.006 85)",
  "--accent-ink": "var(--kn-accent)",
  "--tr-tray": "oklch(0.21 0.006 270)",
  "--tr-chrome": "oklch(0.27 0.007 270)",
  "--tr-band": "oklch(0.23 0.006 270)",
  "--tr-band-ink": "oklch(0.95 0.006 85)",
  "--tr-ok": "oklch(0.8 0.14 150)",
  "--tr-ok-bg": "oklch(0.7 0.15 150 / 0.16)",
  "--tr-bad": "oklch(0.78 0.14 27)",
  "--tr-bad-bg": "oklch(0.65 0.2 27 / 0.18)",
} satisfies PaletteVars;

const ID = "desktop-app-landing";
const decl = (v: PaletteVars, scheme: "light" | "dark") => `${Object.entries(v).map(([k, val]) => `${k}:${val}`).join(";")};color-scheme:${scheme}`;
/** The page palette, plus `.tr-light`: objects that sit on a photo or the sticky-note stage stay light in either theme. */
const PALETTE_CSS = `${paletteCss(ID, LIGHT, DARK)}[data-palette="${ID}"] .tr-light{${decl(LIGHT, "light")};color:var(--foreground)}`;

/* ── Data: all invented ── */

interface Row {
  id: string;
  agent: string;
  tool: string;
  status: string;
  ms: number;
  /** Where the span starts in the run, ms. */
  at: number;
}

const ROWS: Row[] = [
  { id: "tr_7a10", agent: "planner", tool: "llm.plan", status: "ok", ms: 820, at: 0 },
  { id: "tr_7a11", agent: "search", tool: "web_search", status: "ok", ms: 1240, at: 820 },
  { id: "tr_9f3c", agent: "writer", tool: "db.query", status: "error", ms: 4812, at: 2060 },
  { id: "tr_7a13", agent: "writer", tool: "llm.write", status: "ok", ms: 2050, at: 5400 },
  { id: "tr_7a14", agent: "checker", tool: "lint", status: "ok", ms: 310, at: 7390 },
];
const RUN_MS = 7700;
const SLOW = "tr_9f3c";
const T0 = Date.UTC(2026, 10, 18, 9, 14, 2);
const fmtMs = (n: number) => n.toLocaleString("en-US");

/* ── Small parts ── */

const LIFT = "shadow-[0_22px_44px_rgb(0_0_0/0.22),0_2px_4px_rgb(0_0_0/0.1)]";
const LIFT_SOFT = "shadow-[0_10px_26px_rgb(0_0_0/0.1),0_2px_4px_rgb(0_0_0/0.06)]";

function Mark({ name }: { name: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-[19px] font-semibold tracking-tight">
      <span aria-hidden className="grid size-[22px] place-items-center rounded-[6px] bg-foreground">
        <span className="h-[3px] w-[11px] rounded-full bg-(--kn-accent)" />
      </span>
      {name}
    </span>
  );
}

/** A row of tiny mono labels, the page's figure captions. */
function Mono({ parts, className }: { parts: readonly string[]; className?: string }) {
  return (
    <p className={cn("flex flex-wrap gap-x-5 gap-y-1 font-mono text-[11px] tracking-[0.08em] uppercase", className)}>
      {parts.map((p) => (
        <span key={p}>{p}</span>
      ))}
    </p>
  );
}

/** The recurring device: a round amber stamp. */
function Stamp({ big, small, className }: { big: ReactNode; small: ReactNode; className?: string }) {
  return (
    <div className={cn("grid size-[96px] flex-none place-items-center rounded-full bg-(--kn-accent) text-center text-[oklch(0.3_0.06_70)]", LIFT_SOFT, className)}>
      <div>
        <p className="font-mono text-[22px] leading-none font-semibold tracking-tight">{big}</p>
        <p className="mx-auto mt-1.5 max-w-[72px] text-[10.5px] leading-tight font-semibold tracking-[0.06em] uppercase">{small}</p>
      </div>
    </div>
  );
}

/**
 * Places an object at its spot on a stage. From 1280px up the stage is a fixed-height board and the object sits at
 * (x, y) of a `base`-wide drawing, turned by `r` degrees (Figma's sign: positive turns left). From 640 to 1279px it
 * flows in a column. Below 640px, `m` places it again on the phone drawing (Mobile 390 v3): x and w on a `b`-wide
 * board (390 by default), y in px. Its width shrinks to keep the drawing's side margins on a narrower phone, unless
 * `bleed` lets it run off the edge on purpose.
 */
interface PhoneSpot {
  x: number;
  y: number;
  r?: number;
  w?: number;
  b?: number;
  bleed?: boolean;
}
function Placed({ x, y, r = 0, base = 1312, m, z, className, children }: { x: number; y: number; r?: number; base?: number; m?: PhoneSpot; z?: number; className?: string; children: ReactNode }) {
  const mb = m?.b ?? 390;
  const mw = !m?.w ? "auto" : m.bleed ? `${m.w}px` : `min(${m.w}px, calc(100% - ${Math.max(0, m.x) + Math.max(0, mb - m.x - m.w)}px))`;
  const phone: Record<string, string> = m ? { "--mx": `${(m.x / mb) * 100}%`, "--my": `${m.y}px`, "--mr": `${-(m.r ?? 0)}deg`, "--mw": mw } : {};
  return (
    <div className={cn(m ? "absolute top-(--my) left-(--mx) w-(--mw) rotate-(--mr) sm:relative sm:top-auto sm:left-auto sm:w-full sm:rotate-none" : "relative w-full", "xl:absolute xl:top-(--y) xl:left-(--x) xl:w-auto xl:rotate-(--r)", className)} style={{ "--x": `${(x / base) * 100}%`, "--y": `${y}px`, "--r": `${-r}deg`, ...phone, zIndex: z } as CSSProperties}>
      {children}
    </div>
  );
}

/** A stage: a board on wide screens and on phones (`mh` tall), a column of objects in between. */
function Stage({ h, mh, base = 1312, className, children, label }: { h: number; mh: number; base?: number; className?: string; children: ReactNode; label?: string }) {
  return (
    <div role={label ? "group" : undefined} aria-label={label} className={cn("relative mx-auto block h-(--mh) w-full sm:flex sm:h-auto sm:flex-col sm:items-center sm:gap-6 xl:block xl:h-(--h)", className)} style={{ "--h": `${h}px`, "--mh": `${mh}px`, maxWidth: base } as CSSProperties}>
      {children}
    </div>
  );
}

function Window({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col overflow-hidden rounded-2xl bg-card text-card-foreground ring-1 ring-border", className)}>
      <div className="flex h-10 flex-none items-center gap-2 bg-(--tr-chrome) px-4">
        <span aria-hidden className="flex gap-1.5">
          <span className="size-3 rounded-full bg-foreground/15" />
          <span className="size-3 rounded-full bg-foreground/15" />
          <span className="size-3 rounded-full bg-foreground/15" />
        </span>
        <span className="mx-auto truncate text-[13px] font-medium text-muted-foreground">{title}</span>
        <span className="w-12" aria-hidden />
      </div>
      {children}
    </div>
  );
}

function Person({ name, face, meta, text, className }: { name: string; face: string; meta: string; text: string; className?: string }) {
  return (
    <figure className={cn("w-full max-w-[354px] rounded-2xl bg-card p-4 text-card-foreground ring-1 ring-border", LIFT, className)}>
      <figcaption className="flex items-center gap-3">
        <Avatar label={name} src={face} shape="circle" size="md" />
        <span>
          <span className="block text-[15px] font-semibold">{name}</span>
          <span className="block text-[13px] text-muted-foreground">{meta}</span>
        </span>
      </figcaption>
      <blockquote className="mt-2.5 text-[15px] leading-snug sm:mt-3 sm:text-[16px] font-medium">{text}</blockquote>
    </figure>
  );
}

function StatusPill({ value }: { value: string }) {
  const ok = value === "ok";
  const bad = value === "error";
  return <span className={cn("inline-flex h-6 items-center rounded-[6px] px-2 font-mono text-[13px]", ok ? "bg-(--tr-ok-bg) text-(--tr-ok)" : bad ? "bg-(--tr-bad-bg) text-(--tr-bad)" : "bg-(--kn-accent)/25 text-(--accent-ink)")}>{value}</span>;
}

/** A section head: an 11px figure label, a 68px line and one sentence. */
function Head({ n, label, title, lead, id, dark }: { n: number; label: string; title: ReactNode; lead: string; id: string; dark?: boolean }) {
  return (
    <div className={cn("mx-auto grid w-full max-w-[1440px] items-end gap-4 px-5 pt-16 pb-7 sm:gap-5 sm:px-16 sm:pt-20 sm:pb-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-14", dark && "px-0 pt-0 sm:px-0 sm:pt-0")}>
      <div className="flex flex-col gap-4">
        <Mono parts={[`0${n} / 07`, label]} className={dark ? "text-(--kn-accent)" : "text-muted-foreground"} />
        <h2 id={id} className="text-[38px] leading-[1.02] sm:text-[clamp(40px,5.4vw,68px)] sm:leading-[1] font-semibold tracking-[-0.035em] text-balance">{title}</h2>
      </div>
      <p className={cn("text-[15.5px] leading-relaxed sm:text-[16px]", dark ? "text-(--tr-band-ink)/65" : "text-muted-foreground")}>{lead}</p>
    </div>
  );
}

/** The run as bars: the slow call is the long amber one. A row is a button that picks the same span in the window. */
function RunCard({ rows, selected, onPick }: { rows: Row[]; selected: string; onPick: (id: string) => void }) {
  return (
    <div className={cn("w-full max-w-[425px] rounded-2xl bg-card p-4 text-card-foreground ring-1 ring-border sm:p-5", LIFT)}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <p className="font-mono text-[14px] sm:text-[16px] font-semibold">run 09:14</p>
        <p className="text-[12px] text-muted-foreground sm:text-[14px]"><span className="hidden sm:inline">7 spans · </span>7.7 s</p>
      </div>
      <ul className="flex flex-col gap-1">
        {rows.map((r) => {
          const on = r.id === selected;
          const slow = r.id === SLOW;
          return (
            <li key={r.id}>
              <button type="button" aria-pressed={on} onClick={() => onPick(r.id)} className={cn("block w-full rounded-[8px] px-1.5 py-1 text-left transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-muted", on && "bg-muted")}>
                <span className={cn("block font-mono text-[14px]", slow ? "font-semibold text-(--accent-ink)" : "text-muted-foreground")}>{slow ? `${r.id} ${r.agent}` : r.agent}</span>
                <span className="mt-1 block h-2 rounded-full bg-foreground/[0.06]">
                  <span className={cn("block h-2 rounded-full", slow ? "bg-(--kn-accent)" : "bg-foreground/25")} style={{ marginLeft: `${(r.at / RUN_MS) * 100}%`, width: `${Math.min(100 - (r.at / RUN_MS) * 100, (r.ms / RUN_MS) * 100)}%` }} />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ── The page ── */

export function DesktopAppLandingTemplate({ brand = CONFIG.brand, accent = CONFIG.accent, platform = "mac", theme = "auto", className }: DesktopAppLandingTemplateProps) {
  const C = CONFIG;
  const still = useStill();
  const [selected, setSelected] = useState<string>(SLOW);
  const [saved, setSaved] = useState<Record<string, string>>({});
  /** The open edit on the selected row's status. The page opens mid-edit, as in Fig. 1. */
  const [draft, setDraft] = useState<string | null>("retried");
  const [writtenAt, setWrittenAt] = useState<string | null>(null);
  const [runs, setRuns] = useState(0);
  const [running, setRunning] = useState(false);
  const [decision, setDecision] = useState<ApprovalDecision | null>(null);
  const [connect, setConnect] = useState({ production: true, shared: false });
  const inputRef = useRef<HTMLInputElement>(null);
  const [askedAt, setAskedAt] = useState(T0);
  const [decidedAt, setDecidedAt] = useState(T0);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- read after mount so SSR and hydration match
  useEffect(() => setAskedAt(Date.now() - 2 * 60_000), []);
  const narrow = useNarrow();

  const rows = useMemo(() => ROWS.map((r) => ({ ...r, status: saved[r.id] ?? r.status })), [saved]);
  const row = rows.find((r) => r.id === selected) ?? rows[2]!;
  const dirty = isChange(row.status, draft);
  const statement = updateStatement(row.id, dirty ? draft : row.status);
  const quote = licenceQuote(connect, C.pricing.prices);
  const download = downloadLabel(platform);
  const words1 = C.hero.line1.split(" ");
  const line1Head = words1.slice(0, -2).join(" ");
  const line1Tail = words1.slice(-2).join(" ");

  const pick = (id: string) => {
    if (id === selected) return;
    setSelected(id);
    setDraft(null);
  };
  const startEdit = (id: string) => {
    setSelected(id);
    setDraft((rows.find((r) => r.id === id) ?? row).status);
    setWrittenAt(null);
  };
  const write = () => {
    if (!isChange(row.status, draft)) return;
    setSaved((m) => ({ ...m, [row.id]: cleanCell(draft!) }));
    setDraft(null);
    setWrittenAt("09:31");
  };
  const cancel = () => setDraft(null);
  const run = () => {
    setRuns((n) => n + 1);
    if (still) return;
    setRunning(true);
  };
  useEffect(() => {
    if (!running) return;
    const t = setTimeout(() => setRunning(false), MOTION.slow);
    return () => clearTimeout(t);
  }, [running]);

  const notOk = rows.filter((r) => r.status !== "ok").sort((a, b) => b.ms - a.ms);
  const writes = decision === "approved" ? 1 : 0;
  const approval: Approval = { id: "ap1", actor: C.agents.agent, title: C.agents.write.title, detail: C.agents.write.sql, requestedAt: askedAt, decision: decision ?? undefined, decidedAt: decision ? decidedAt : undefined };
  const actors: Actor[] = [{ id: C.agents.agent, type: "agent", label: C.agents.agent }];

  /** The status cell: a pill you double-click (or press Enter on) to edit; the selected row's edit is a live input. */
  const statusCell = (r: Row) => {
    if (r.id === selected && draft != null)
      return (
        <input
          ref={inputRef}
          aria-label={`Status of ${r.id}`}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => {
            if (e.key === "Escape") cancel();
            if (e.key === "Enter") write();
          }}
          className="h-7 w-[80px] rounded-[7px] bg-card px-2 font-mono text-[13px] sm:w-[112px] sm:text-[14px] shadow-[0_0_0_2px_var(--kn-accent)] outline-none"
        />
      );
    return (
      <button type="button" aria-label={`Edit status of ${r.id}, now ${r.status}`} onDoubleClick={() => startEdit(r.id)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), startEdit(r.id))} className="rounded-[6px] outline-none focus-visible:shadow-[0_0_0_2px_var(--kn-accent)]">
        <StatusPill value={r.status} />
      </button>
    );
  };

  const columns: DataColumn<Row>[] = [
    { id: "id", header: "id", accessor: "id", width: narrow ? 58 : 112, cell: (r) => <span className="font-mono text-[13px] sm:text-[15px]">{r.id}</span> },
    { id: "agent", header: "agent", accessor: "agent", width: narrow ? 58 : 112, cell: (r) => <span className="font-mono text-[13px] sm:text-[15px]">{r.agent}</span> },
    ...(narrow ? [] : [{ id: "tool", header: "tool", accessor: "tool", cell: (r: Row) => <span className="font-mono text-[13px] sm:text-[15px]">{r.tool}</span> } satisfies DataColumn<Row>]),
    { id: "status", header: "status", accessor: "status", width: narrow ? 82 : 140, cell: statusCell },
    { id: "ms", header: "ms", accessor: "ms", align: "end", width: narrow ? 44 : 90, cell: (r) => <span className={cn("font-mono text-[13px] sm:text-[15px] tabular-nums", r.id === SLOW && "font-semibold text-(--accent-ink)")}>{fmtMs(r.ms)}</span> },
  ];

  const sticky = (
    <div className="tr-light w-full max-w-[389px] rounded-[6px] bg-[oklch(0.91_0.08_90)] p-4 sm:p-6 text-[oklch(0.3_0.06_70)] shadow-[0_18px_36px_rgb(0_0_0/0.25)]">
      {dirty ? (
        <>
          <p className="text-[14px] font-semibold">Will run on Write</p>
          <pre className="mt-2 font-mono text-[12.5px] sm:text-[16px] leading-[1.45] whitespace-pre-wrap">{statement}</pre>
          <div className="mt-4 flex items-center gap-3">
            <button type="button" onClick={write} className={cn(buttonClass("primary", "md"), "h-11 bg-[oklch(0.21_0.005_270)] px-4 text-white sm:h-8 sm:px-3")}>
              Write 1 row
            </button>
            <span className="text-[12px] sm:text-[14px]">kept in History</span>
          </div>
        </>
      ) : writtenAt ? (
        <>
          <p className="text-[14px] font-semibold">Written {writtenAt}</p>
          <p className="mt-2 font-mono text-[15px] leading-[1.45]">1 row on orders-staging<br />kept in History</p>
        </>
      ) : (
        <>
          <p className="text-[14px] font-semibold">Nothing pending</p>
          <p className="mt-2 text-[15px] leading-snug">Double-click a status cell and type. The statement shows here before anything is written.</p>
        </>
      )}
    </div>
  );

  return (
    <div data-palette={ID} data-theme={theme === "auto" ? undefined : theme} className={cn("relative isolate w-full overflow-x-clip bg-background text-foreground", theme === "dark" && "dark", className)} style={{ "--kn-accent": accent, "--primary": accent, "--primary-foreground": "oklch(0.25 0.05 70)" } as CSSProperties}>
      <style href="kn-palette-desktop-app-landing" precedence="default">{PALETTE_CSS}</style>
      <SiteHeader brand={<Mark name={brand} />} brandLabel={brand} nav={[...C.nav]} cta={{ label: "Download", href: "#download" }} variant="minimal" />

      <main>
        {/* Hero: two lines, the second changed by the amber selection. */}
        <section aria-labelledby="tr-hero" className="relative mx-auto flex w-full max-w-[1440px] flex-col gap-7 px-5 pt-5 pb-14 sm:gap-8 sm:px-16 sm:pt-14 xl:pb-14">
          <div className="flex min-w-0 flex-col gap-6">
            <Mono parts={C.hero.eyebrow} className="text-muted-foreground" />
            <h1 id="tr-hero" className="text-[60px] leading-[0.96] font-semibold tracking-[-0.04em] sm:text-[clamp(56px,8.6vw,124px)]">
              {/* On a phone each sentence breaks before its last two words: four lines, two sentences. */}
              <span className="block xl:whitespace-nowrap">
                {line1Head}
                <br className="sm:hidden" /> {line1Tail}
              </span>
              <span className="block">
                {C.hero.line2.before}
                <br className="sm:hidden" />{" "}
                <span className="inline-block rounded-[0.07em] bg-(--kn-accent) px-[0.11em] pb-[0.06em] text-[oklch(0.21_0.005_270)]">{C.hero.line2.selected}</span>{" "}
                {C.hero.line2.after}
              </span>
            </h1>
          </div>
          <div className="flex flex-col gap-6 sm:max-w-[420px] sm:gap-5 xl:absolute xl:right-16 xl:bottom-16 xl:w-[330px]">
            <p className="text-[16px] leading-relaxed text-muted-foreground sm:text-[17px]">{C.hero.lead}</p>
            <div className="flex flex-col items-stretch gap-4 sm:flex-row sm:flex-wrap sm:items-center">
              <a href="#download" className={cn(buttonClass("primary", "lg"), "h-11 justify-center rounded-[12px] sm:h-9 sm:rounded-[10px]")}>{download}</a>
              <a href="#download" className="text-center text-[14px] font-medium underline underline-offset-4">{C.hero.linux}</a>
            </div>
          </div>
        </section>

        {/* Fig. 1: the result window on a desk at night, full bleed. */}
        <section aria-label="Fig. 1, the result window" className="relative isolate overflow-hidden bg-[oklch(0.16_0.01_60)] sm:px-8 sm:py-12 xl:p-0">
          {/* eslint-disable-next-line @next/next/no-img-element -- the kit is framework-neutral; a Next app can pass an optimized URL */}
          <img src={C.photo.src} srcSet={`${C.photo.small} 800w, ${C.photo.src} ${C.photo.width}w`} sizes="100vw" alt="" width={C.photo.width} height={C.photo.height} fetchPriority="high" className="absolute inset-0 -z-10 size-full object-cover object-[45%_center] sm:object-center" />
          <Stage h={820} mh={640} base={1440}>
            <Placed x={372} y={209} r={-1} base={1440} m={{ x: 16, y: 150, r: -1, w: 358 }} z={2} className="xl:w-[814px]">
              <Window title="spans · orders-staging" className={LIFT}>
                <DataTable rows={rows} columns={columns} getRowId={(r) => r.id} controls={false} search={false} pageSize={false} density={narrow ? "compact" : "comfortable"} onRowClick={(r) => pick(r.id)} rowClassName={(r) => (r.id === selected ? "bg-(--kn-accent)/20" : undefined)} className="rounded-none border-0 border-border max-sm:[&_td]:px-2 max-sm:[&_th]:px-2" />
                <p className="flex items-center gap-2 bg-(--tr-chrome) px-4 py-2.5 text-[14px] text-muted-foreground">
                  <span aria-hidden className="size-2 rounded-full bg-(--kn-accent)" />
                  {dirty ? `Editing ${row.id}.status · nothing written yet` : writtenAt ? `${row.id} written ${writtenAt}` : `${rows.length} rows · read-write`}
                  <span className="ml-auto hidden sm:inline">Esc cancels</span>
                </p>
              </Window>
            </Placed>
            <Placed x={63} y={268} r={6} base={1440} m={{ x: -14, y: 64, r: 6, w: 200 }} z={1}>
              <RunCard rows={rows} selected={selected} onPick={pick} />
            </Placed>
            <Placed x={1076} y={169} r={-3} base={1440} m={{ x: 168, y: 34, r: -3, w: 206 }} z={3}>
              <Person {...C.hero.question} />
            </Placed>
            <Placed x={1011} y={545} r={4} base={1440} m={{ x: 140, y: 404, r: 4, w: 226 }} z={3}>
              {sticky}
            </Placed>
            <Placed x={99} y={554} r={-8} base={1440} m={{ x: 26, y: 466, r: -8 }} z={4} className="sm:max-xl:hidden">
              <Stamp big={C.hero.stamp.big} small={C.hero.stamp.small} className="xl:size-[123px] xl:[&_p:first-child]:text-[26px]" />
            </Placed>
            <div className="absolute inset-x-5 bottom-4 flex justify-between gap-4 text-[oklch(0.85_0.02_80)] sm:relative sm:inset-auto sm:w-full xl:absolute xl:inset-x-16 xl:bottom-8 xl:w-auto">
              <Mono parts={C.hero.captionPhone} className="sm:hidden" />
              <Mono parts={C.hero.caption} className="hidden sm:flex" />
              <Mono parts={["01 / 07"]} />
            </div>
          </Stage>
        </section>

        {/* 02: the query, objects on the bare page. */}
        <section id="query" aria-labelledby="tr-query">
          <Head n={2} id="tr-query" label={C.query.label} title={C.query.title} lead={C.query.lead} />
          <Stage h={535} mh={480} className="sm:px-16 sm:pb-12 xl:px-0 xl:pb-0">
            <Placed x={70} y={83} r={3} m={{ x: 20, y: 0, r: 3, w: 260 }}>
              <Person {...C.query.question} />
            </Placed>
            <Placed x={473} y={103} r={-1} m={{ x: 16, y: 118, r: -1, w: 354 }} className="xl:w-[720px]">
              <Window title={C.query.window} className={LIFT}>
                <CodeBlock code={C.query.sql} language="sql" lineNumbers flush copy={false} wrapToggle={false} />
                <Flash value={runs} className="block">
                  <div className={cn("grid grid-cols-[1fr_1fr_1fr_auto] gap-3 bg-(--kn-accent)/20 px-5 py-3 font-mono text-[15px]", running && "opacity-50")}>
                    {notOk.length ? (
                      <>
                        <span>{notOk[0]!.id}</span>
                        <span>{notOk[0]!.agent}</span>
                        <span>{notOk[0]!.tool}</span>
                        <span className="font-semibold tabular-nums">{fmtMs(notOk[0]!.ms)}</span>
                      </>
                    ) : (
                      <span className="col-span-4 text-muted-foreground">0 rows: every call in run 09:14 is ok now</span>
                    )}
                  </div>
                </Flash>
                <div className="flex items-center gap-4 bg-(--tr-chrome) px-4 py-2.5">
                  <button type="button" onClick={run} disabled={running} className={cn(buttonClass("primary", "sm"), "h-11 rounded-[10px] px-4 sm:h-7 sm:rounded-[8px] sm:px-3")}>
                    Run <kbd className="ml-1 font-sans opacity-70">⌘↵</kbd>
                  </button>
                  <span aria-live="polite" className="text-[14px] text-muted-foreground">{running ? "Running…" : `${notOk.length} row${notOk.length === 1 ? "" : "s"} · 14 ms · read-only connection`}</span>
                </div>
              </Window>
            </Placed>
            <Placed x={1140} y={363} r={-7} m={{ x: 284, y: 356, r: -7 }}>
              <Stamp big={`${notOk.length} row${notOk.length === 1 ? "" : "s"}`} small={C.query.stamp.small} />
            </Placed>
          </Stage>
        </section>

        {/* 03: edit in place, the dark band. The same edit as the hero, step by step. */}
        <section id="edit" aria-labelledby="tr-edit" className="mx-auto mt-8 w-full max-w-[1440px] px-3 sm:mt-16 sm:px-16 xl:mt-28">
          <div className="rounded-[28px] bg-(--tr-band) px-5 py-12 text-(--tr-band-ink) sm:px-14 sm:py-16">
            <Head n={3} id="tr-edit" label={C.edit.label} dark title={<>{C.edit.title[0]}<br />{C.edit.title[1]}</>} lead={C.edit.lead} />
            <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,520px)_40px_minmax(0,560px)] lg:justify-between">
              <Window title="spans · orders-staging" className="tr-light">
                <ul>
                  {rows.slice(1, 4).map((r) => (
                    <li key={r.id} className={cn("grid grid-cols-[1fr_1fr_auto] items-center gap-3 border-t border-border px-5 py-3 font-mono text-[16px] first:border-t-0", r.id === selected && "bg-(--kn-accent)/20")}>
                      <span>{r.id}</span>
                      <span>{r.agent}</span>
                      {r.id === selected && draft != null ? <span className="rounded-[7px] bg-card px-2 py-0.5 shadow-[0_0_0_2px_var(--kn-accent)]">{draft || " "}</span> : <button type="button" onClick={() => startEdit(r.id)} aria-label={`Edit status of ${r.id}`}><StatusPill value={r.status} /></button>}
                    </li>
                  ))}
                </ul>
              </Window>
              <div aria-hidden className="flex flex-col items-center text-(--kn-accent) lg:gap-1">
                <span className="font-mono text-[12px]">Enter</span>
                <span className="rotate-90 text-[28px] lg:rotate-0">→</span>
              </div>
              <div className={cn("tr-light -mt-3 rotate-[-1.5deg] rounded-2xl bg-card p-5 sm:mt-0 sm:rotate-0 sm:p-6 sm:shadow-none", LIFT)}>
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[17px] font-semibold">{C.edit.sheet}</p>
                  <span className="rounded-[6px] bg-(--kn-accent)/25 px-2 py-0.5 text-[12.5px] font-medium text-(--accent-ink)">read-write</span>
                </div>
                <pre className="mt-4 rounded-xl bg-(--tr-chrome) p-4 font-mono text-[15px] leading-[1.5] whitespace-pre-wrap">{statement}</pre>
                <p className="mt-4 flex items-center gap-2 font-mono text-[14px]">
                  status <StatusPill value={row.status} /> <span aria-hidden>→</span> <StatusPill value={dirty ? cleanCell(draft!) : row.status} />
                </p>
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <button type="button" onClick={write} disabled={!dirty} className={cn(buttonClass("primary", "md"), "h-11 px-5 sm:h-8 sm:px-3")}>Write 1 row</button>
                  <button type="button" onClick={cancel} disabled={draft == null} className={cn(buttonClass("secondary", "md"), "h-11 px-5 sm:h-8 sm:px-3")}>Cancel</button>
                  <span className="text-[13.5px] text-muted-foreground">{writtenAt && !dirty ? `Written ${writtenAt}, ${C.edit.history}` : C.edit.history}</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 04: agents, on the sticky-note stage. */}
        <section id="agents" aria-labelledby="tr-agents">
          <Head n={4} id="tr-agents" label={C.agents.label} title={C.agents.title} lead={C.agents.lead} />
          <div className="mx-auto w-full max-w-[1440px] px-3 sm:px-16">
            <div className="tr-light rounded-[24px] bg-[oklch(0.91_0.08_90)] sm:rounded-[28px] sm:px-8 sm:py-10 xl:p-0">
              <Stage h={442} mh={566}>
                <Placed x={70} y={100} r={2} m={{ x: 20, y: 44, r: 2, w: 296, b: 366 }}>
                  <div className={cn("w-full max-w-[470px] rounded-2xl bg-card p-5", LIFT_SOFT)}>
                    <p className="text-[15px] font-semibold">{C.agents.agent} · last 3 queries</p>
                    <ul className="mt-3 flex flex-col gap-2">
                      {[...C.agents.log, { sql: C.agents.write.sql.replace("\n", "\n  "), kind: decision === "approved" ? "written" : decision === "denied" ? "denied" : "waits" }].map((q, i) => (
                        <li key={i} className={cn("flex items-start justify-between gap-3 rounded-xl px-3 py-2.5", q.kind === "read" ? "bg-muted" : "bg-(--kn-accent)/30")}>
                          <pre className="font-mono text-[12px] sm:text-[13.5px] leading-[1.45] whitespace-pre-wrap">{q.sql}</pre>
                          <span className="font-mono text-[12.5px] text-muted-foreground">{q.kind}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </Placed>
                <Placed x={645} y={130} r={-2} m={{ x: 26, y: 250, r: -2, w: 318, b: 366 }} className="xl:w-[520px]">
                  <div className={cn("w-full rounded-2xl bg-card p-2", LIFT)}>
                    <ApprovalPrompt approvals={[approval]} actors={actors} live={false} history={1} onDecision={(_, d) => (setDecidedAt(Date.now()), setDecision(d))} className="border-0 border-border shadow-none" />
                    <p className="flex items-center gap-2 px-3 pt-1 pb-2 text-[13.5px] text-muted-foreground">
                      <Avatar label={C.agents.reviewer.name} src={C.agents.reviewer.face} shape="circle" size="sm" />
                      {decision ? `${decision === "approved" ? "Approved" : "Denied"} by ${C.agents.reviewer.name}` : C.agents.reviewer.text}
                    </p>
                  </div>
                </Placed>
                <Placed x={1150} y={80} r={9} m={{ x: 276, y: -8, r: 9, b: 366 }}>
                  <Stamp big={writes} small={writes === 1 ? "agent write" : "agent writes"} className="bg-[oklch(0.21_0.005_270)] text-[oklch(0.91_0.08_90)]" />
                </Placed>
              </Stage>
            </div>
          </div>
        </section>

        {/* 05: the open format, a printed page on the bare page. The edited row prints as saved. */}
        <section aria-labelledby="tr-files">
          <Head n={5} id="tr-files" label={C.files.label} title={C.files.title} lead={C.files.lead} />
          <Stage h={379} mh={340} className="sm:px-16 sm:pb-12 xl:px-0 xl:pb-0">
            <Placed x={94} y={65} r={-2} m={{ x: 20, y: 0, r: -2, w: 470, bleed: true }} className="xl:w-[760px]">
              <div className={cn("w-full overflow-x-auto rounded-[6px] bg-card p-6", LIFT_SOFT)}>
                <p className="font-mono text-[14px] font-semibold text-muted-foreground">{C.files.file}</p>
                <div className="mt-3 flex flex-col gap-1 font-mono text-[13.5px] leading-[1.5]">
                  {rows.map((r) => (
                    <code key={r.id} className={cn("block rounded-[4px] px-1 whitespace-pre", r.id === SLOW && "bg-(--kn-accent)/30")}>
                      {JSON.stringify({ id: r.id, agent: r.agent, tool: r.tool, status: r.status, ms: r.ms })}
                    </code>
                  ))}
                </div>
              </div>
            </Placed>
            <Placed x={930} y={155} r={4} m={{ x: 150, y: 176, r: 4, w: 220 }}>
              <div className={cn("w-full max-w-[300px] rounded-2xl bg-card p-5", LIFT)}>
                <p className="font-mono text-[22px] font-semibold">{C.files.licence.name}</p>
                <p className="mt-1 text-[14px] text-muted-foreground">{C.files.licence.what}</p>
                <p className="mt-3 flex gap-1.5">
                  {C.files.licence.formats.map((f) => (
                    <span key={f} className="rounded-[6px] bg-muted px-2 py-0.5 font-mono text-[13px]">{f}</span>
                  ))}
                </p>
              </div>
            </Placed>
          </Stage>
        </section>

        {/* 06: pricing, a licence ticket on the tray, priced by what you connect. */}
        <section id="pricing" aria-labelledby="tr-pricing">
          <Head n={6} id="tr-pricing" label={C.pricing.label} title={C.pricing.title} lead={C.pricing.lead} />
          <div className="mx-auto w-full max-w-[1440px] px-3 sm:px-16">
            <div className="rounded-[24px] bg-(--tr-tray) sm:rounded-[28px] sm:px-8 sm:py-10 xl:p-0">
              <Stage h={444} mh={630}>
                <Placed x={88} y={87} r={-2} m={{ x: 18, y: 24, r: -1.5, w: 330, b: 366 }}>
                  <fieldset className={cn("w-full max-w-[420px] rounded-2xl bg-card p-5", LIFT_SOFT)}>
                    <legend className="sr-only">What you connect</legend>
                    <p aria-hidden className="mb-2 text-[15px] font-semibold">What you connect</p>
                    {([
                      ["Local trace files", "free", null],
                      ["Staging databases", "free", null],
                      ["Production, read-write", "licence", "production"],
                      ["Shared queries and audit log", "team", "shared"],
                    ] as const).map(([label, tag, key]) => {
                      const on = key ? connect[key] : true;
                      return (
                        <label key={label} className={cn("flex min-h-11 items-center gap-3 border-t border-border py-2.5 first-of-type:border-t-0 sm:py-3", !key && "opacity-80")}>
                          <input type="checkbox" checked={on} disabled={!key} onChange={() => key && setConnect((c) => ({ ...c, [key]: !c[key] }))} className="size-4 accent-[var(--kn-accent)]" />
                          <span className="flex-1 text-[15px]">{label}</span>
                          <span className={cn("text-[13.5px]", on && key ? "font-semibold text-(--accent-ink)" : "text-muted-foreground")}>{tag}</span>
                        </label>
                      );
                    })}
                  </fieldset>
                </Placed>
                <Placed x={560} y={117} r={2} m={{ x: 18, y: 266, r: 1.5, w: 330, b: 366 }} className="xl:w-[640px]">
                  <div className={cn("grid w-full overflow-hidden rounded-2xl bg-card sm:grid-cols-[1fr_210px]", LIFT)}>
                    <div className="flex flex-col gap-2 p-6">
                      <p className="text-[14px] font-medium text-muted-foreground">{brand} {quote.plan === "team" ? "Team" : quote.plan === "licence" ? "Pro" : "Free"} · {quote.plan === "team" ? "seats" : "licence"}</p>
                      <p className="flex items-baseline gap-2">
                        <Flash value={quote.amount} className="text-[60px] leading-none font-semibold tracking-[-0.03em] tabular-nums">{quote.amount}</Flash>
                        <span className="text-[16px] text-muted-foreground">{quote.per}</span>
                      </p>
                      <p className="text-[15px] text-muted-foreground">{quote.note}</p>
                      <a href="#download" className={cn(buttonClass("primary", "md"), "mt-2 h-11 justify-center self-stretch sm:h-8 sm:self-start")}>{quote.cta}</a>
                    </div>
                    <div className="flex flex-col justify-center gap-1 border-t border-dashed border-border bg-(--tr-chrome) p-6 sm:border-t-0 sm:border-l-2">
                      <p className="text-[13px] text-muted-foreground">Licence key</p>
                      <p className="font-mono text-[15px] leading-snug">{quote.plan === "free" ? "none needed" : <>{C.pricing.key.slice(0, 9)}<br className="hidden sm:inline" />{C.pricing.key.slice(9)}</>}</p>
                      <p className="text-[13px] text-muted-foreground">{quote.plan === "team" ? "per person · any machine" : "1 person · 3 Macs"}</p>
                    </div>
                  </div>
                </Placed>
                <Placed x={1130} y={65} r={-8} m={{ x: 262, y: 238, r: -8, b: 366 }}>
                  <Stamp big={quote.amount} small={quote.per === "once" ? "one time" : quote.per === "free" ? "free" : "a seat"} />
                </Placed>
              </Stage>
            </div>
          </div>
        </section>

        {/* 07: the closing mirrors the hero. The same window, written, and its status bar is the download bar. */}
        <section id="download" aria-labelledby="tr-ready" className="relative isolate mt-10 overflow-hidden bg-[oklch(0.16_0.01_60)] text-[oklch(0.95_0.006_85)] sm:mt-20 sm:px-8 sm:pt-14 xl:mt-28 xl:px-0 xl:pt-0">
          {/* eslint-disable-next-line @next/next/no-img-element -- the kit is framework-neutral; a Next app can pass an optimized URL */}
          <img src={C.photo.src} srcSet={`${C.photo.small} 800w, ${C.photo.src} ${C.photo.width}w`} sizes="100vw" alt="" width={C.photo.width} height={C.photo.height} loading="lazy" className="absolute inset-0 -z-10 size-full object-cover object-[50%_center] opacity-55" />
          <Stage h={640} mh={660} base={1440}>
            <Mono parts={C.closing.caption} className="absolute top-8 left-5 text-[oklch(0.85_0.02_80)] sm:relative sm:top-auto sm:left-auto sm:w-full xl:absolute xl:top-10 xl:left-16 xl:w-auto" />
            <h2 id="tr-ready" className="absolute inset-x-5 top-[62px] text-center text-[48px] leading-none font-semibold tracking-[-0.035em] sm:relative sm:inset-auto sm:w-full sm:text-[clamp(40px,5vw,72px)] xl:absolute xl:top-[104px]">
              {brand} {C.version}
              <br className="sm:hidden" /> is ready.
            </h2>
            <Placed x={400} y={230} r={-1} base={1440} m={{ x: 30, y: 196, r: -1, w: 330 }} z={2} className="xl:w-[640px]">
              <Window title="spans · orders-staging" className={LIFT}>
                <ul>
                  {rows.slice(1, 4).map((r) => (
                    <li key={r.id} className={cn("grid grid-cols-[1fr_1fr_auto_64px] items-center gap-3 border-t border-border px-5 py-3 font-mono text-[15px] first:border-t-0", r.id === SLOW && "bg-(--kn-accent)/20")}>
                      <span>{r.id}</span>
                      <span>{r.agent}</span>
                      <StatusPill value={r.id === SLOW && r.status === "error" ? "retried" : r.status} />
                      <span className="text-right tabular-nums">{fmtMs(r.ms)}</span>
                    </li>
                  ))}
                </ul>
                <div className="flex flex-col gap-2 bg-(--tr-chrome) px-4 py-3">
                  <div className="flex flex-col items-stretch gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
                    <span className="text-[12.5px] text-muted-foreground sm:text-[14px]">{brand} {C.version} · {C.closing.meta}</span>
                    <a href="#" className={cn(buttonClass("primary", "sm"), "h-11 justify-center rounded-[10px] text-[15px] sm:h-7 sm:rounded-[8px] sm:text-[13px]")}>{download}</a>
                  </div>
                  <span aria-hidden className="h-1 rounded-full bg-(--kn-accent)" />
                </div>
              </Window>
            </Placed>
            <Placed x={1064} y={400} r={5} base={1440} m={{ x: 196, y: 486, r: 5, w: 180 }} z={4}>
              <div className="tr-light w-full max-w-[260px] rounded-[6px] bg-[oklch(0.91_0.08_90)] p-5 text-[oklch(0.3_0.06_70)] shadow-[0_18px_36px_rgb(0_0_0/0.25)]">
                <p className="text-[13px] font-semibold">{C.closing.written}</p>
                <p className="mt-1 font-mono text-[14px] leading-[1.45]">1 row on orders-staging<br />kept in History</p>
              </div>
            </Placed>
            <Placed x={134} y={370} r={-4} base={1440} m={{ x: 10, y: 452, r: -4, w: 226 }} z={3}>
              <Person name={C.closing.reply.name} face={C.closing.reply.face} meta={C.closing.reply.meta} text={C.closing.reply.text} className="max-w-[270px]" />
            </Placed>
            <Placed x={968} y={176} r={7} base={1440} m={{ x: 284, y: 160, r: 7 }} z={4} className="sm:max-xl:hidden">
              <Stamp big="1 row" small="written" />
            </Placed>
            <a href="#" className="absolute inset-x-0 top-[614px] text-center text-[14px] font-medium underline underline-offset-4 sm:relative sm:inset-auto sm:top-auto sm:w-full xl:absolute xl:top-[560px]">Also for Linux: .deb and AppImage</a>
          </Stage>
          <p aria-hidden className="pointer-events-none -mb-[0.26em] -ml-2 text-left text-[186px] leading-[0.8] font-semibold tracking-[-0.05em] whitespace-nowrap select-none sm:-mx-8 sm:mt-10 sm:text-center sm:text-[clamp(120px,36vw,520px)] xl:mx-0 xl:mt-0">{brand}</p>
        </section>
      </main>

      <footer className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-6 sm:px-16">
        <span className="flex-1 text-[15px] font-semibold">{brand}</span>
        {C.footer.map((l) => (
          <a key={l} href="#" className="text-[13px] text-muted-foreground hover:text-foreground">{l}</a>
        ))}
        <span className="text-[13px] text-muted-foreground">Demo content</span>
      </footer>
    </div>
  );
}

/** Still for shots and reduced motion: `?still=1` or prefers-reduced-motion. Read after mount so SSR matches. */
function useStill() {
  const [still, setStill] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- read after mount so SSR and hydration match
  useEffect(() => setStill(wantsStill()), []);
  return still;
}

/** Below 640px the hero table drops its tool column so the status cell stays in view. */
function useNarrow() {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(max-width: 639px)");
    const on = () => setNarrow(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return narrow;
}
