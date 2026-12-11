"use client";
/** @registry name="template-browser-agent-landing" type="block" title="Browser agent landing page" description="A landing page for an agent that works in a browser, built as a product you can play with: a large browser window where an agent cursor fills in a purchase order (pause, step back, take control, jump to any step), a scrubbable run trace with console and network lines, an approval with a cart diff, an allow list and spend cap that the hero obeys live, a board of today's runs and a usage slider for pricing. Light and dark." */

/**
 * BrowserAgentLandingTemplate: one page for an agent that works the web for you while you stay in control. The hero
 * is a believable browser (a made-up supplier site drawn in an 800 by 500 stage) with an agent cursor; the page below
 * lets you replay the run step by step, approve the spend, and change the allow list and spend cap, which the hero
 * obeys at once. The palette is two sets of CSS variables (LIGHT, DARK) scoped with paletteCss, so the page follows
 * the host theme (theme="auto") or keeps one. The made-up site inside the browser stays light in both themes, as a
 * website does.
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn, paletteCss, type PaletteVars } from "@/registry/knowns/lib/knowns/utils";
import type { Actor, Approval } from "@/registry/knowns/lib/knowns/types";
import { SiteHeader } from "../site/site-header";
import { wantsStill } from "../marketing/device-frame";
import { FaqSection, type FaqItem } from "../marketing/faq-section";
import { FooterMinimal } from "../marketing/footer-minimal";
import { FrameCell, FrameGrid, FrameRoot, FrameSection } from "../marketing/frame";
import { DisplayHeading } from "../marketing/display-heading";
import { ApprovalPrompt } from "../../approval-prompt/approval-prompt";
import { CursorPointer, CursorTag } from "../../agent-cursors/cursor-parts";
import { SettingsRow, SettingsSection } from "../settings/settings-layout";
import { Switch } from "../../switch";
import { Slider } from "../../slider";
import { Input } from "../../input";
import { Tag } from "../../tag";
import { Button, buttonClass } from "../../button";

export interface BrowserAgentLandingTemplateProps {
  /** Product name in the header, the cursor tag and the footer. Default "Trawl". */
  brand?: string;
  /** The one accent colour, any CSS colour. Default hot magenta. */
  accent?: string;
  /** "auto" (default) follows the host page's theme; "light" or "dark" keeps one. */
  theme?: "auto" | "light" | "dark";
  className?: string;
}

/** The look: a light and a dark palette. `--accent-ink` is the accent as text, darkened on light so it reads. */
const DARK: PaletteVars = {
  "--background": "oklch(0.15 0.03 280)",
  "--foreground": "oklch(0.96 0.01 280)",
  "--card": "oklch(0.2 0.035 280)",
  "--card-foreground": "oklch(0.96 0.01 280)",
  "--popover": "oklch(0.22 0.04 280)",
  "--popover-foreground": "oklch(0.96 0.01 280)",
  "--muted": "oklch(0.24 0.04 280)",
  "--muted-foreground": "oklch(0.72 0.03 280)",
  "--border": "oklch(1 0 0 / 0.1)",
  "--input": "oklch(1 0 0 / 0.14)",
  "--secondary": "oklch(0.26 0.045 280)",
  "--secondary-foreground": "oklch(0.96 0.01 280)",
  "--accent": "oklch(0.26 0.045 280)",
  "--accent-foreground": "oklch(0.96 0.01 280)",
  "--accent-ink": "color-mix(in oklch, var(--kn-accent) 80%, white)",
  "--ink-muted": "oklch(0.72 0.03 280)",
  "--ink-border": "oklch(1 0 0 / 0.1)",
};
const LIGHT: PaletteVars = {
  "--background": "oklch(0.985 0.008 290)",
  "--foreground": "oklch(0.2 0.04 280)",
  "--card": "oklch(1 0 0)",
  "--card-foreground": "oklch(0.2 0.04 280)",
  "--popover": "oklch(1 0 0)",
  "--popover-foreground": "oklch(0.2 0.04 280)",
  "--muted": "oklch(0.95 0.014 285)",
  "--muted-foreground": "oklch(0.44 0.03 280)",
  "--border": "oklch(0.2 0.04 280 / 0.12)",
  "--input": "oklch(0.2 0.04 280 / 0.2)",
  "--secondary": "oklch(0.94 0.018 285)",
  "--secondary-foreground": "oklch(0.2 0.04 280)",
  "--accent": "oklch(0.94 0.018 285)",
  "--accent-foreground": "oklch(0.2 0.04 280)",
  "--accent-ink": "color-mix(in oklch, var(--kn-accent) 62%, black)",
  "--ink-muted": "oklch(0.44 0.03 280)",
  "--ink-border": "oklch(0.2 0.04 280 / 0.12)",
};
const PALETTE_CSS = paletteCss("browser-agent-landing", LIGHT, DARK);

const NAV = [
  { label: "Watch", href: "#watch" },
  { label: "Trace", href: "#trace" },
  { label: "Control", href: "#control" },
  { label: "Runs", href: "#runs" },
  { label: "Pricing", href: "#pricing" },
];

/* ── The run: made up ── */

type SiteId = "harbor" | "ledger";

interface Step {
  site: SiteId;
  label: string;
  /** Where the cursor goes, in the 800 by 500 stage. */
  at: [number, number];
  tag: string;
  time: string;
  kind: string;
  console: string[];
  net: string[];
}

const STEPS: Step[] = [
  { site: "harbor", label: "Open the supplier portal", at: [400, 34], tag: "opening", time: "0:00", kind: "navigate", console: ["navigate portal.harbor-supply.example/orders/new", "page ready in 612 ms"], net: ["GET /orders/new 200 184 ms", "GET /static/app.js 200 61 ms"] },
  { site: "harbor", label: "Search for cable ties", at: [230, 146], tag: "typing", time: "0:04", kind: "type", console: ["type #item “cable ties 200 mm”", "suggestion picked: Cable ties 200 mm, black"], net: ["GET /api/catalogue?q=cable+ties 200 92 ms"] },
  { site: "harbor", label: "Set the quantity to 12", at: [230, 214], tag: "typing", time: "0:09", kind: "type", console: ["type #boxes “12”", "unit price $17.90, total $214.80"], net: ["POST /api/quote 200 141 ms"] },
  { site: "harbor", label: "Pick the Leeds depot", at: [230, 282], tag: "choosing", time: "0:12", kind: "select", console: ["select #shipto “Leeds depot, bay 4”"], net: ["GET /api/depots 200 77 ms"] },
  { site: "ledger", label: "Check the last price in Ledgerline", at: [330, 236], tag: "reading", time: "0:17", kind: "read", console: ["navigate app.ledgerline.example/invoices", "found invoice LL-3318: 10 boxes at $17.40"], net: ["GET /invoices?q=cable 200 210 ms"] },
  { site: "harbor", label: "Place the order, after you say yes", at: [640, 392], tag: "waiting for you", time: "0:21", kind: "approve", console: ["click #place-order held", "approval requested: $214.80"], net: ["no request sent"] },
];
const LAST = STEPS.length - 1;
const TOTAL = 214.8;

interface Domain {
  id: string;
  name: string;
  note: string;
  on: boolean;
  site?: SiteId;
}

const DOMAINS: Domain[] = [
  { id: "harbor", name: "portal.harbor-supply.example", note: "Orders", on: true, site: "harbor" },
  { id: "ledger", name: "app.ledgerline.example", note: "Invoices, read only", on: true, site: "ledger" },
  { id: "clinic", name: "bookings.northside-clinic.example", note: "Book and cancel slots", on: true },
  { id: "parcel", name: "tracker.parcelhub.example", note: "Read only", on: false },
];

const RUNS = [
  { id: "482", title: "Reorder cable ties", site: "portal.harbor-supply.example", state: "waiting", at: "09:12", lines: ["6 steps in 21 s", "Stopped at Place order", "Needs a yes: $214.80"] },
  { id: "481", title: "Copy the March invoices", site: "app.ledgerline.example", state: "running", at: "09:05", lines: ["Row 31 of 41", "No rows skipped yet", "About 40 s left"] },
  { id: "480", title: "Book the depot slot", site: "bookings.northside-clinic.example", state: "done", at: "08:40", lines: ["Thursday 09:40 booked", "Ref NS-2291, added to your calendar", "34 s"] },
  { id: "479", title: "Check the parcel tracker", site: "tracker.parcelhub.example", state: "blocked", at: "08:15", lines: ["Site is switched off on your list", "Nothing was opened", "Turn it on to run it again"] },
] as const;

const FAQ: FaqItem[] = [
  { question: "Can it spend money by itself?", answer: "Only up to the cap you set, and never on a step that sends, pays or deletes. Those wait for a yes in the approval card." },
  { question: "Does it use my own browser?", answer: "No. It works in its own profile, in a window you can watch or close. It never reads your tabs or your saved passwords." },
  { question: "What happens when a site changes?", answer: "It reads the page like a person, so small changes do not break it. If it cannot find a button, it stops and shows you the page instead of guessing." },
];

/* ── Parts ── */

function Glyph({ d, className }: { d: string; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className={cn("size-4", className)} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

function Mark({ name }: { name: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-[17px] font-semibold tracking-tight">
      <span aria-hidden className="grid size-7 place-items-center rounded-[9px] bg-(--kn-accent) text-[oklch(0.15_0.03_280)]">
        <svg viewBox="0 0 16 16" className="size-4" fill="currentColor">
          <path d="M3 2.5l10 4.8-4.2 1.4-1.5 4.3z" />
        </svg>
      </span>
      {name}
    </span>
  );
}

/** The page's motif: the agent's path, a dashed trail that ends in its cursor. Decorative. */
function Trail({ className, steps = 4 }: { className?: string; steps?: number }) {
  const pts = Array.from({ length: steps }, (_, i) => [8 + i * (150 / steps), i % 2 ? 10 : 30] as const);
  const end = pts[pts.length - 1]!;
  return (
    <svg aria-hidden viewBox="0 0 180 44" className={cn("h-11 w-[180px] text-(--kn-accent)", className)} fill="none">
      <polyline points={pts.map((p) => p.join(",")).join(" ")} stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 4" strokeLinecap="round" strokeLinejoin="round" />
      {pts.map(([x, y], i) => (i < pts.length - 1 ? <circle key={i} cx={x} cy={y} r="2.5" fill="currentColor" /> : null))}
      <path d={`M${end[0] + 2} ${end[1] - 2}l14 7-6 1.6-3 6z`} fill="currentColor" stroke="var(--background)" strokeWidth="1" strokeLinejoin="round" />
    </svg>
  );
}

const H2 = "text-[clamp(2.1rem,4.4vw,3.5rem)] [line-height:1.04] font-semibold tracking-[-0.03em] text-balance";

function Head({ title, text, trail, trailClass }: { title: string; text: string; trail?: number; trailClass?: string }) {
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
      <div className="max-w-[58ch]">
        <h2 className={H2}>{title}</h2>
        <p className="mt-2 text-[15.5px] leading-relaxed text-muted-foreground">{text}</p>
      </div>
      {trail ? <Trail steps={trail} className={cn("hidden sm:block", trailClass)} /> : null}
    </div>
  );
}

/** Draws children in an 800 by 500 space and scales them to the width of the box. */
function Stage({ children, onMove, className }: { children: ReactNode; onMove?: (x: number, y: number) => void; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(0.6);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => setK(el.clientWidth / 800);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      className={cn("relative w-full overflow-hidden", className)}
      style={{ aspectRatio: "800 / 500" }}
      onPointerMove={onMove ? (e) => {
        const r = e.currentTarget.getBoundingClientRect();
        onMove((e.clientX - r.left) / k, (e.clientY - r.top) / k);
      } : undefined}
    >
      <div className="absolute top-0 left-0 origin-top-left" style={{ width: 800, height: 500, transform: `scale(${k})` }}>
        {children}
      </div>
    </div>
  );
}

const SITE_INK = "oklch(0.2 0.02 280)";
const FIELD = "h-9 rounded-[8px] bg-white px-3 text-[13px] leading-9 shadow-[0_0_0_1px_oklch(0.2_0.02_280/0.18)]";

/** The made-up pages. They are websites, so they stay light in a dark host. */
function PageView({ i, cap, blocked, cursor, brand }: { i: number; cap: number; blocked: boolean; cursor?: { at: [number, number]; tag: string; mine?: boolean }; brand: string }) {
  const step = STEPS[i]!;
  const [x, y] = cursor?.at ?? step.at;
  const tag = cursor?.tag ?? step.tag;
  return (
    <div className="relative size-full bg-[oklch(0.97_0.005_280)]" style={{ color: SITE_INK }}>
      {step.site === "harbor" ? (
        <>
          <div className="flex h-14 items-center justify-between bg-white px-10 shadow-[0_1px_0_oklch(0.2_0.02_280/0.1)]">
            <span className="text-[17px] font-semibold">Harbor Supply</span>
            <span className="flex gap-6 text-[13px] opacity-70"><span>Catalogue</span><span>Orders</span><span>Account</span></span>
          </div>
          <p className="absolute top-[76px] left-10 text-[20px] font-semibold">New purchase order</p>
          <div className="absolute top-[118px] left-10 flex w-[340px] flex-col gap-[18px]">
            {[
              ["Item", i >= 1 ? "Cable ties 200 mm, black" : ""],
              ["Boxes", i >= 2 ? "12" : ""],
              ["Ship to", i >= 3 ? "Leeds depot, bay 4" : ""],
            ].map(([l, v]) => (
              <div key={l} className="text-[11.5px] opacity-90">
                <span className="mb-1 block opacity-60">{l}</span>
                <span className={cn(FIELD, "block truncate")}>{v}</span>
              </div>
            ))}
          </div>
          <div className="absolute top-[112px] right-10 w-[300px] rounded-[12px] bg-white p-5 text-[13px] shadow-[0_0_0_1px_oklch(0.2_0.02_280/0.12)]">
            <p className="mb-3 text-[14px] font-semibold">Order summary</p>
            {[
              ["Cable ties × " + (i >= 2 ? "12" : "0"), i >= 2 ? "$214.80" : "$0.00"],
              ["Shipping", i >= 3 ? "$0.00" : "-"],
            ].map(([a, b]) => (
              <p key={a} className="flex justify-between py-1.5 opacity-80"><span>{a}</span><span className="tabular-nums">{b}</span></p>
            ))}
            <p className="mt-2 flex justify-between border-t border-[oklch(0.2_0.02_280/0.12)] pt-3 text-[15px] font-semibold"><span>Total</span><span className="tabular-nums">{i >= 2 ? "$214.80" : "$0.00"}</span></p>
          </div>
          <span className={cn("absolute right-10 bottom-[48px] flex h-10 w-[200px] items-center justify-center rounded-[9px] text-[13.5px] font-medium text-white", i === LAST ? "bg-[color-mix(in_oklch,var(--kn-accent)_70%,black)]" : "bg-[oklch(0.45_0.02_280)]")}>Place order</span>
          {i === LAST && TOTAL > cap && <span className="absolute right-10 bottom-[16px] text-[11.5px] text-[oklch(0.5_0.2_25)]">Over your ${cap} cap, so it asks first</span>}
        </>
      ) : (
        <>
          <div className="flex h-14 items-center justify-between bg-white px-10 shadow-[0_1px_0_oklch(0.2_0.02_280/0.1)]">
            <span className="text-[17px] font-semibold">Ledgerline</span>
            <span className="text-[13px] opacity-70">Invoices</span>
          </div>
          <p className="absolute top-[76px] left-10 text-[20px] font-semibold">Invoices</p>
          <div className="absolute top-[118px] right-10 left-10 overflow-hidden rounded-[12px] bg-white text-[13px] shadow-[0_0_0_1px_oklch(0.2_0.02_280/0.12)]">
            {[
              ["LL-3322", "Packing tape, clear", "24 × $2.10", "4 Nov"],
              ["LL-3318", "Cable ties 200 mm, black", "10 × $17.40", "29 Oct"],
              ["LL-3311", "Label rolls", "6 × $9.60", "22 Oct"],
              ["LL-3304", "Pallet wrap", "4 × $12.00", "15 Oct"],
            ].map((r) => (
              <p key={r[0]} className={cn("grid grid-cols-[90px_1fr_130px_70px] gap-3 px-4 py-3 not-first:border-t border-[oklch(0.2_0.02_280/0.08)]", r[0] === "LL-3318" && "bg-[color-mix(in_oklch,var(--kn-accent)_16%,white)]")}>
                {r.map((c) => <span key={c} className="tabular-nums">{c}</span>)}
              </p>
            ))}
          </div>
        </>
      )}
      {blocked && (
        <div className="absolute inset-0 grid place-items-center bg-[oklch(0.15_0.03_280/0.62)]">
          <p className="max-w-[420px] rounded-[12px] bg-white px-6 py-5 text-center text-[15px] leading-snug shadow-[0_20px_50px_-20px_oklch(0.1_0.04_280/0.6)]">
            <span className="mb-1 block font-semibold text-[oklch(0.5_0.2_25)]">Blocked</span>
            app.ledgerline.example is not on your allow list, so {brand} stopped here.
          </p>
        </div>
      )}
      <div aria-hidden className="pointer-events-none absolute top-0 left-0 z-10 transition-transform duration-(--kn-dur-slow) ease-(--kn-ease-inout) motion-reduce:transition-none" style={{ transform: `translate(${x}px, ${y}px)` }}>
        <CursorPointer color={cursor?.mine ? "oklch(0.65 0.17 250)" : "var(--kn-accent)"} className="scale-[1.5] origin-top-left" />
        <CursorTag name={cursor?.mine ? "You" : brand} status={blocked ? "blocked" : tag} color={cursor?.mine ? "oklch(0.65 0.17 250)" : "var(--kn-accent)"} className="mt-3 ml-5 origin-top-left scale-[1.4]" />
      </div>
    </div>
  );
}

function Chrome({ i, children }: { i: number; children: ReactNode }) {
  const site = STEPS[i]!.site;
  const tabs: [SiteId, string][] = [["harbor", "Harbor Supply"], ["ledger", "Ledgerline"]];
  return (
    <div className="overflow-hidden rounded-[16px] bg-card shadow-[0_24px_60px_-28px_oklch(0.1_0.05_280/0.55),0_0_0_1px_var(--border)]">
      <div className="flex items-end gap-1 bg-muted/70 px-3 pt-2">
        <span aria-hidden className="mr-2 mb-2.5 flex gap-1.5">
          {[0, 1, 2].map((d) => <span key={d} className="size-2.5 rounded-full bg-foreground/20" />)}
        </span>
        {tabs.map(([id, name]) => (
          <span key={id} className={cn("rounded-t-[9px] px-3.5 py-1.5 text-[12px] transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out)", site === id ? "bg-card text-foreground" : "text-muted-foreground")}>{name}</span>
        ))}
      </div>
      <div className="flex items-center gap-3 border-b border-border bg-card px-3 py-2">
        <span className="min-w-0 flex-1 truncate rounded-full bg-muted/70 px-3 py-1 text-[12px] text-muted-foreground">{site === "harbor" ? "portal.harbor-supply.example/orders/new" : "app.ledgerline.example/invoices"}</span>
      </div>
      {children}
    </div>
  );
}

/* ── 1. Hero ── */

function Hero({ brand, allowed, cap }: { brand: string; allowed: Record<SiteId, boolean>; cap: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(LAST);
  const [playing, setPlaying] = useState(false);
  const [control, setControl] = useState(false);
  const [mine, setMine] = useState<[number, number]>([420, 250]);
  const blockedAt = STEPS.findIndex((s) => !allowed[s.site]);
  const limit = blockedAt >= 0 ? blockedAt : LAST;
  const shown = Math.min(i, limit);
  const blocked = blockedAt >= 0 && shown === blockedAt;

  useEffect(() => {
    const el = ref.current;
    if (!el || wantsStill() || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => {
      if (!e?.isIntersecting) return;
      io.disconnect();
      setI(0);
      setPlaying(true);
    }, { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!playing || control) return;
    const t = setInterval(() => {
      setI((n) => {
        if (n >= limit) {
          setPlaying(false);
          return Math.min(n, limit);
        }
        return n + 1;
      });
    }, 1700);
    return () => clearInterval(t);
  }, [playing, control, limit]);

  const jump = (k: number) => { setI(k); setPlaying(false); };
  const atEnd = shown >= limit;
  return (
    <div ref={ref} className="grid items-start gap-5 text-left lg:grid-cols-[1.9fr_1fr]">
      <div className="flex flex-col gap-3">
        <Chrome i={shown}>
          <Stage onMove={control ? (x, y) => setMine([x, y]) : undefined} className={control ? "cursor-none" : undefined}>
            <PageView i={shown} cap={cap} blocked={blocked} brand={brand} cursor={control ? { at: mine, tag: "your turn", mine: true } : undefined} />
          </Stage>
        </Chrome>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" disabled={shown === 0} onClick={() => jump(Math.max(0, shown - 1))}>Back</Button>
          <Button size="sm" variant="primary" onClick={() => { if (atEnd) setI(0); setPlaying((p) => (atEnd ? true : !p)); setControl(false); }}>{playing && !atEnd ? "Pause" : atEnd ? "Replay" : "Play"}</Button>
          <Button size="sm" variant="secondary" disabled={atEnd} onClick={() => jump(Math.min(limit, shown + 1))}>Step</Button>
          <Button size="sm" variant={control ? "primary" : "secondary"} aria-pressed={control} onClick={() => { setControl((c) => !c); setPlaying(false); }}>{control ? "Hand back" : "Take control"}</Button>
          <span className="ml-auto text-[12.5px] text-muted-foreground tabular-nums" aria-live="polite">{control ? "You hold the cursor" : `Step ${shown + 1} of ${STEPS.length}`}</span>
        </div>
      </div>
      <div className="flex flex-col gap-4 rounded-[16px] bg-card p-4 ring-1 ring-border">
        <p className="text-[12px] font-medium tracking-wide text-muted-foreground uppercase">Run 482, reorder cable ties</p>
        <ol aria-label="Steps" className="flex flex-col gap-1">
          {STEPS.map((s, k) => {
            const state = k < shown ? "done" : k === shown ? "now" : "next";
            const off = k > limit;
            return (
              <li key={s.label}>
                <button type="button" onClick={() => jump(k)} aria-current={state === "now" ? "step" : undefined} className={cn("flex w-full items-center gap-3 rounded-[12px] px-3 py-2.5 text-left text-[13.5px] outline-none transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) focus-visible:ring-2 focus-visible:ring-(--kn-accent)", state === "now" ? "bg-(--kn-accent)/15 text-foreground ring-1 ring-(--kn-accent)/40" : "text-muted-foreground hover:bg-muted/70 hover:text-foreground", off && "opacity-50")}>
                  <span aria-hidden className={cn("grid size-5 flex-none place-items-center rounded-full text-[10.5px] font-medium tabular-nums", state === "done" ? "bg-(--kn-accent) text-[oklch(0.15_0.03_280)]" : "bg-muted")}>
                    {state === "done" ? <Glyph d="M4.5 8.5l2.2 2.2 4.8-5" className="size-3" /> : k + 1}
                  </span>
                  <span className={cn("min-w-0 flex-1", state === "done" && "line-through decoration-foreground/30")}>{s.label}</span>
                  <span className="text-[11.5px] tabular-nums">{s.time}</span>
                </button>
              </li>
            );
          })}
        </ol>
        <p className="text-[12.5px] leading-relaxed text-muted-foreground">{blockedAt >= 0 ? "A site you switched off is in this run, so it stops there." : "It stops before anything that spends."}</p>
      </div>
    </div>
  );
}

/* ── 2. Trace ── */

function Trace({ cap, allowed, brand }: { cap: number; allowed: Record<SiteId, boolean>; brand: string }) {
  const [j, setJ] = useState(4);
  const step = STEPS[j]!;
  const blocked = !allowed[step.site];
  return (
    <FrameSection id="trace" ticks>
      <Head trail={6} title="Every click, on the record" text="Each run keeps a frame, the console and the network calls for every step. Drag the scrubber, or pick a frame." />
      <div className="grid items-start gap-5 lg:grid-cols-[0.8fr_1.4fr]">
        <ol className="flex flex-col gap-1 rounded-[16px] bg-card p-2 ring-1 ring-border">
          {STEPS.map((s, k) => (
            <li key={s.label}>
              <button type="button" onClick={() => setJ(k)} aria-current={k === j ? "step" : undefined} className={cn("grid w-full grid-cols-[40px_1fr_auto] items-center gap-2 rounded-[11px] px-3 py-2.5 text-left text-[13px] outline-none transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) focus-visible:ring-2 focus-visible:ring-(--kn-accent)", k === j ? "bg-(--kn-accent)/15 text-foreground" : "text-muted-foreground hover:bg-muted/70 hover:text-foreground")}>
                <span className="font-mono text-[11.5px] tabular-nums">{s.time}</span>
                <span className="truncate">{s.label}</span>
                <Tag size="sm" tone={s.kind === "approve" ? "warning" : s.kind === "read" ? "info" : "neutral"}>{s.kind}</Tag>
              </button>
            </li>
          ))}
        </ol>
        <div className="flex flex-col gap-3">
          <Chrome i={j}>
            <Stage>
              <PageView i={j} cap={cap} blocked={blocked} brand={brand} />
            </Stage>
          </Chrome>
          <Slider value={j} min={0} max={LAST} step={1} onValueChange={setJ} aria-label="Step" formatValue={(v) => STEPS[v]?.time ?? ""} marks={STEPS.map((s, k) => ({ value: k, label: s.time }))} hideValue />
          <div className="mt-4 grid grid-cols-6 gap-2">
            {STEPS.map((s, k) => (
              <button key={s.label} type="button" aria-label={`Frame at ${s.time}`} aria-pressed={k === j} onClick={() => setJ(k)} className={cn("overflow-hidden rounded-[8px] outline-none ring-1 transition-[box-shadow,opacity] duration-(--kn-dur-fast) ease-(--kn-ease-out) focus-visible:ring-2 focus-visible:ring-(--kn-accent)", k === j ? "ring-2 ring-(--kn-accent)" : "opacity-70 ring-border hover:opacity-100")}>
                <Stage>
                  <PageView i={k} cap={cap} blocked={false} brand={brand} />
                </Stage>
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {[["Console", step.console], ["Network", step.net]].map(([title, lines]) => (
              <div key={title as string} className="rounded-[14px] bg-card p-3 ring-1 ring-border">
                <p className="mb-2 text-[11.5px] font-medium text-muted-foreground">{title as string}</p>
                <ul className="flex flex-col gap-1 font-mono text-[11.5px] leading-relaxed">
                  {(lines as string[]).map((l) => <li key={l} className="break-words">{l}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
    </FrameSection>
  );
}

/* ── 3 and 4. Control ── */

const actorsFor = (brand: string): Actor[] => [{ id: "ag", type: "agent", label: brand, root: true, state: "busy", activity: "Waiting for a yes" }];
const UNIT = 17.9;
const LAST_UNIT = 17.4;
const money = (n: number) => `$${n.toFixed(2)}`;

function ApproveCard({ now, brand }: { now: number; brand: string }) {
  const [qty, setQty] = useState(12);
  const [editing, setEditing] = useState(false);
  const [outcome, setOutcome] = useState<string | null>(null);
  const total = qty * UNIT;
  const approvals: Approval[] = [{ id: "ap", actor: "ag", title: `Place order: ${qty} boxes of cable ties, ${money(total)}`, detail: "", requestedAt: now - 45_000 }];
  return (
    <div className="flex flex-col gap-3">
      <ApprovalPrompt
        approvals={approvals}
        actors={actorsFor(brand)}
        live={false}
        history={2}
        onEdit={() => setEditing((e) => !e)}
        onDecision={(_, d) => setOutcome(d === "approved" ? `Approved. Order placed for ${money(total)}.` : "Denied. Nothing was sent.")}
        renderDetail={() => (
          <div className="flex flex-col gap-2 px-4 pb-4 font-sans text-[13px]">
            <p className="grid grid-cols-[1fr_auto_auto] gap-x-4 text-[11.5px] text-muted-foreground"><span>Cable ties 200 mm, black</span><span>Last order</span><span>This order</span></p>
            <p className="grid grid-cols-[1fr_auto_auto] items-center gap-x-4 tabular-nums"><span>Boxes</span><span className="text-muted-foreground line-through">10</span>
              <span className="flex items-center gap-1.5 font-medium">
                {editing && <button type="button" aria-label="One less box" onClick={() => setQty((q) => Math.max(1, q - 1))} className="grid size-5 place-items-center rounded-[6px] bg-muted outline-none hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-(--kn-accent)">-</button>}
                {qty}
                {editing && <button type="button" aria-label="One more box" onClick={() => setQty((q) => q + 1)} className="grid size-5 place-items-center rounded-[6px] bg-muted outline-none hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-(--kn-accent)">+</button>}
              </span>
            </p>
            <p className="grid grid-cols-[1fr_auto_auto] gap-x-4 tabular-nums"><span>Unit price</span><span className="text-muted-foreground line-through">{money(LAST_UNIT)}</span><span className="font-medium">{money(UNIT)}</span></p>
            <p className="grid grid-cols-[1fr_auto_auto] gap-x-4 border-t border-border pt-2 tabular-nums"><span>Total</span><span className="text-muted-foreground line-through">{money(10 * LAST_UNIT)}</span><span className="font-semibold">{money(total)}</span></p>
          </div>
        )}
      />
      {outcome && <p role="status" className="rounded-[12px] bg-muted/70 px-3 py-2 text-[13px]">{outcome}</p>}
    </div>
  );
}

function AllowList({ domains, setDomains, cap, setCap }: { domains: Domain[]; setDomains: (d: Domain[]) => void; cap: number; setCap: (n: number) => void }) {
  const [draft, setDraft] = useState("");
  const [bad, setBad] = useState(false);
  const add = () => {
    const name = draft.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(name) || domains.some((d) => d.name === name)) return setBad(true);
    setDomains([...domains, { id: name, name, note: "Added just now", on: true }]);
    setDraft("");
    setBad(false);
  };
  const live = domains.filter((d) => d.on).length;
  return (
    <SettingsSection title="Allowed sites" description="It opens only these. Anything else is refused and shows as a blocked step in the run." footer={<span>{live} of {domains.length} sites on. The run above obeys this at once.</span>}>
      <div className="divide-y divide-border">
        {domains.map((d) => (
          <SettingsRow key={d.id} label={<span className="font-mono text-[12.5px]">{d.name}</span>} description={d.note}>
            <Switch checked={d.on} onCheckedChange={(v) => setDomains(domains.map((x) => (x.id === d.id ? { ...x, on: v } : x)))} aria-label={`Allow ${d.name}`} />
          </SettingsRow>
        ))}
        <SettingsRow label="Spend cap per task" description={`It asks above ${money(cap)}.`}>
          <div className="w-[220px]">
            <Slider value={cap} min={0} max={500} step={10} onValueChange={setCap} aria-label="Spend cap" formatValue={money} hideValue />
          </div>
        </SettingsRow>
        <SettingsRow label="Add a site" description="A bare domain, no path.">
          <div className="flex items-center gap-2">
            <Input size="sm" value={draft} invalid={bad} onChange={(e) => { setDraft(e.target.value); setBad(false); }} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="shop.example" aria-label="Domain to allow" className="w-[190px]" />
            <Button size="sm" variant="secondary" onClick={add}>Add</Button>
          </div>
        </SettingsRow>
      </div>
    </SettingsSection>
  );
}

/* ── 5. Runs today ── */

const STATE_TONE = { waiting: "warning", running: "info", done: "success", blocked: "danger" } as const;

function Runs() {
  const [open, setOpen] = useState<string | null>("482");
  return (
    <>
      <FrameSection id="runs" ticks>
        <Head trail={4} title="Runs today" text="Four runs, four states. Open one to see where it is." />
      </FrameSection>
      <FrameSection pad="none" ticks>
        <FrameGrid cols={2}>
          {RUNS.map((r) => {
            const isOpen = open === r.id;
            return (
              <FrameCell key={r.id} pad="none">
                <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : r.id)} className="flex w-full items-start justify-between gap-3 p-6 text-left outline-none transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-(--kn-accent) focus-visible:ring-inset sm:p-8">
                  <span className="min-w-0">
                    <span className="block text-[16px] font-semibold">{r.title}</span>
                    <span className="mt-1 block truncate font-mono text-[11.5px] text-muted-foreground">{r.site}</span>
                  </span>
                  <span className="flex flex-none flex-col items-end gap-1.5">
                    <Tag size="sm" tone={STATE_TONE[r.state]}>{r.state}</Tag>
                    <span className="text-[11.5px] text-muted-foreground tabular-nums">{r.at}</span>
                  </span>
                </button>
                <div className={cn("grid transition-[grid-template-rows] duration-(--kn-dur) ease-(--kn-ease-out) motion-reduce:transition-none", isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
                  <ul className="min-h-0 overflow-hidden px-6 text-[13.5px] text-muted-foreground sm:px-8">
                    {r.lines.map((l) => <li key={l} className="border-t border-border py-2.5 last:mb-6 sm:last:mb-8">{l}</li>)}
                  </ul>
                </div>
              </FrameCell>
            );
          })}
        </FrameGrid>
      </FrameSection>
    </>
  );
}

/* ── 6. Pricing: a usage slider ── */

const PLANS = [
  { name: "Solo", upTo: 300, price: 19, text: "One person, one browser profile" },
  { name: "Team", upTo: 3000, price: 79, text: "Shared allow lists, run history for 90 days" },
  { name: "Scale", upTo: 20000, price: 249, text: "Parallel runs, audit export, priority queue" },
];

function Pricing({ brand }: { brand: string }) {
  const [runs, setRuns] = useState(1500);
  const plan = PLANS.find((p) => runs <= p.upTo) ?? PLANS[PLANS.length - 1]!;
  return (
    <FrameSection id="pricing" ticks>
      <Head title="Pay for the runs you use" text="Drag to your month. The plan follows." />
      <div className="grid items-center gap-6 rounded-[20px] bg-card p-6 ring-1 ring-border sm:p-8 lg:grid-cols-[1.3fr_1fr]">
        <div className="flex flex-col gap-4">
          <p className="text-[13px] text-muted-foreground">Runs per month</p>
          <p className="text-[clamp(2rem,4vw,3rem)] leading-none font-semibold tabular-nums">{runs.toLocaleString("en-US")}</p>
          <Slider value={runs} min={100} max={20000} step={100} largeStep={1000} onValueChange={setRuns} aria-label="Runs per month" formatValue={(v) => v.toLocaleString("en-US")} marks={PLANS.map((p) => ({ value: p.upTo, label: p.name }))} hideValue />
        </div>
        <div className="flex flex-col gap-3 rounded-[16px] bg-muted/60 p-5">
          <p className="text-[13px] text-muted-foreground">{plan.name}</p>
          <p className="text-[34px] leading-none font-semibold tabular-nums">${plan.price}<span className="text-[14px] font-normal text-muted-foreground"> a month</span></p>
          <p className="text-[13px] leading-relaxed text-muted-foreground">{plan.text}. About ${(plan.price / runs).toFixed(3)} a run at this volume.</p>
          <a href="#watch" className={cn(buttonClass("primary", "md"), "mt-1 w-fit rounded-full")}>Start with {plan.name}</a>
          <span className="sr-only">{brand}</span>
        </div>
      </div>
    </FrameSection>
  );
}

/* ── The page ── */

export function BrowserAgentLandingTemplate({ brand = "Trawl", accent = "oklch(0.72 0.2 340)", theme = "auto", className }: BrowserAgentLandingTemplateProps) {
  const [now, setNow] = useState(0);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- read after mount so SSR and hydration match
  useEffect(() => setNow(Date.now()), []);
  const [domains, setDomains] = useState<Domain[]>(DOMAINS);
  const [cap, setCap] = useState(250);
  const allowed: Record<SiteId, boolean> = { harbor: domains.find((d) => d.id === "harbor")?.on ?? false, ledger: domains.find((d) => d.id === "ledger")?.on ?? false };
  return (
    <div data-palette="browser-agent-landing" data-theme={theme === "auto" ? undefined : theme} className={cn("relative isolate w-full overflow-x-clip bg-background text-foreground", theme === "dark" && "dark", className)} style={{ "--kn-accent": accent, "--primary": accent, "--primary-foreground": "oklch(0.15 0.03 280)" } as CSSProperties}>
      <style href="kn-palette-browser-agent-landing" precedence="default">{PALETTE_CSS}</style>
      <SiteHeader brand={<Mark name={brand} />} brandLabel={brand} nav={NAV} signIn={{ label: "Sign in", href: "#" }} cta={{ label: "Run a task", href: "#watch" }} />
      <FrameRoot as="main">
        <FrameSection id="watch" ticks>
          <div className="flex flex-col items-center gap-6 pt-4 text-center sm:pt-8">
            <DisplayHeading accent="word" highlight="Watch" size="lg" className="max-w-[14ch] sm:max-w-none">Give it a task. Watch it do the clicking.</DisplayHeading>
            <p className="max-w-[54ch] text-[16px] leading-relaxed text-pretty text-muted-foreground">{brand} opens a browser, reads the page like a person and works through forms and portals that have no API, then stops and asks before it spends or sends. Pause it, step through it, or take the cursor yourself.</p>
            <div className="mt-4 w-full">
              <Hero brand={brand} allowed={allowed} cap={cap} />
            </div>
          </div>
        </FrameSection>

        <Trace cap={cap} allowed={allowed} brand={brand} />

        <FrameSection id="control" tone="accent" bleed>
          <Head trail={5} trailClass="text-white" title="It stops before money moves" text="The approval shows what changed against your last order. Edit the quantity, approve or deny. Below, the sites it may open and how much it may spend." />
          <div className="grid items-start gap-5 text-card-foreground [--border:var(--ink-border)] [--muted-foreground:var(--ink-muted)] lg:grid-cols-[1fr_1.1fr]">
            {now > 0 ? <ApproveCard now={now} brand={brand} /> : <div />}
            <AllowList domains={domains} setDomains={setDomains} cap={cap} setCap={setCap} />
          </div>
        </FrameSection>

        <Runs />
        <Pricing brand={brand} />

        <FrameSection id="faq" pad="none" ticks>
          <FaqSection title="Questions" items={FAQ} categories={[]} search={false} contact={false} layout="stacked" />
        </FrameSection>

        <FrameSection tone="dark" ticks>
          <div className="relative flex flex-col items-start gap-8 pt-6 sm:pt-12">
            <DisplayHeading accent="stop" size="xl" as="p" className="max-w-[12ch]">Hand it the tab you keep putting off.</DisplayHeading>
            <a href="#watch" className={cn(buttonClass("primary", "lg"), "rounded-full")}>Run a task</a>
            <Trail steps={6} className="absolute end-6 top-10 hidden h-14 w-[260px] sm:block" />
            <div className="mt-10 w-full border-t border-border pt-2">
              <FooterMinimal className="border-0 border-border bg-transparent" brand={<Mark name={brand} />} brandLabel={brand} links={[{ label: "Trace", href: "#trace" }, { label: "Control", href: "#control" }, { label: "Pricing", href: "#pricing" }]} copyright={`© ${brand}. Demo content for a made-up product.`} />
            </div>
          </div>
        </FrameSection>
      </FrameRoot>
    </div>
  );
}

export default BrowserAgentLandingTemplate;
