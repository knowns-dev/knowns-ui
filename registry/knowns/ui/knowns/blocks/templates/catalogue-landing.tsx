"use client";
/** @registry name="template-catalogue-landing" type="block" title="Shelfmark decision catalogue landing page" description="A landing page for a made-up card catalogue of everything a team decided, for people and their agents. Ask the cabinet in the hero and the matching index cards stand up; open the first one and turn it over for the call it came from; pull a drawer by kind; watch an agent ask the same question over MCP and cite the same cards; scrub the year and see which cards a newer decision replaced. Light and dark." */

/**
 * CatalogueLandingTemplate: "Look it up, don't ask around." The world is a wooden card catalogue: birch by day, walnut
 * by night, typewritten index cards, and one index-tab blue for the card that holds the answer (the accent device).
 *
 * One chain: the question asked at the cabinet (`query`) picks the cards (findCards). The first card is the one opened
 * in section 2, an agent asks the same question over MCP in section 4 and cites the same cards, and the closing card
 * repeats the question and the start of the answer. All copy is in CONFIG; the cards live in catalogue-landing-utils.
 * Nothing plays on first render; reduced motion and ?still=1 hold the sample search still on its first question.
 */
import { useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type ImgHTMLAttributes } from "react";
import { cn, focusRing, paletteCss, type PaletteVars } from "@/registry/knowns/lib/knowns/utils";
import type { Actor, Approval, ApprovalDecision, Span } from "@/registry/knowns/lib/knowns/types";
import { SiteHeader } from "../site/site-header";
import { InlineObjectHeadline } from "../marketing/inline-object-headline";
import { TypedSearchDemo } from "../marketing/typed-search-demo";
import { EASE, MOTION, stagger } from "@/registry/knowns/lib/knowns/motion";
import { railKeyTarget } from "../marketing/use-case-rail-utils";
import { ToolCallCard } from "../../tool-call-card/tool-call-card";
import { ApprovalPrompt } from "../../approval-prompt/approval-prompt";
import { CodeBlock } from "../../code-block/code-block";
import { SegmentedControl } from "../../segmented-control";
import { Slider } from "../../slider";
import { buttonClass } from "../../button";
import { CARDS, KINDS, MONTHS, QUERIES, answerFor, cabinetPrice, cardById, cardCount, findCards, staleAt, type IndexCard, type Kind } from "./catalogue-landing-utils";

/* ── Everything a buyer edits: brand, colours and copy ── */

export const CONFIG = {
  brand: "Shelfmark",
  /** Index-tab blue: the one accent, on birch. */
  accent: "#2f5bd3",
  /** Rich cobalt-indigo tuned for contrast on dark walnut. */
  accentNight: "#4671eb",
  nav: [
    { label: "Cards", href: "#card" },
    { label: "Drawers", href: "#drawers" },
    { label: "Agents", href: "#agents" },
    { label: "Price", href: "#price" },
  ],
  cta: { primary: "Open a cabinet", secondary: "Ask it something" },
  hero: {
    kicker: "Your team's card catalogue",
    lead: "Every decision, promise and call on a card, with who decided and what they said. Ask the cabinet, or let your agents ask it.",
    label: "Ask the cabinet",
    placeholder: "Ask what the team decided",
  },
  card: { kicker: "One card", title: "The whole story on one card", lead: "Turn it over for the call it came from and who was in the room.", front: "Turn over", back: "Turn back" },
  drawers: { kicker: "Drawers", title: "Pull a drawer by kind", lead: "Six drawers, one per kind of thing a team decides. Pull one to see its cards." },
  agents: {
    kicker: "Agents use the cabinet too",
    title: "Your agents read the same cards",
    lead: "Connect the cabinet over MCP. An agent asks in plain words, gets the cards and cites them, and only reads what you allow.",
    scope: "Let it read decisions and promises",
  },
  stale: { kicker: "Out of date", title: "Newer cards replace older ones", lead: "Scrub the year. A card turns grey the day a newer decision replaces it, with a pointer to the one that did." },
  price: { kicker: "Price", title: "One cabinet, priced by cards", lead: "The first 500 cards are free. Then $12 for every 1,000 started, everyone included." },
  closing: { line: "You asked", footer: ["Docs", "MCP", "Security", "Changelog"], demo: "Demo content" },
};

/* ── Palette ── */

const LIGHT: PaletteVars = {
  "--background": "#efe7da",
  "--foreground": "#2a1d14",
  "--card": "#fbf7ef",
  "--card-foreground": "#2a1d14",
  "--popover": "#fbf7ef",
  "--popover-foreground": "#2a1d14",
  "--muted": "#e5dac9",
  "--muted-foreground": "#6f5f50",
  "--border": "rgb(42 29 20 / 0.14)",
  "--input": "rgb(42 29 20 / 0.2)",
  "--secondary": "#e5dac9",
  "--secondary-foreground": "#2a1d14",
  "--accent": "#e5dac9",
  "--accent-foreground": "#2a1d14",
  "--primary": "#2a1d14",
  "--primary-foreground": "#fbf7ef",
};
const DARK: PaletteVars = {
  "--background": "#17110c",
  "--foreground": "#f1e8da",
  "--card": "#211913",
  "--card-foreground": "#f1e8da",
  "--popover": "#261d16",
  "--popover-foreground": "#f1e8da",
  "--muted": "#261d16",
  "--muted-foreground": "#b2a28f",
  "--border": "rgb(255 240 220 / 0.12)",
  "--input": "rgb(255 240 220 / 0.18)",
  "--secondary": "#2b2119",
  "--secondary-foreground": "#f1e8da",
  "--accent": "#2b2119",
  "--accent-foreground": "#f1e8da",
  "--primary": "#f1e8da",
  "--primary-foreground": "#17110c",
};
const PALETTE_CSS = paletteCss("catalogue-landing", LIGHT, DARK);
const EXTRA_CSS = `
[data-palette="catalogue-landing"] {
  --shelf-tab: var(--shelf-tab-day);
  --kn-accent: var(--shelf-tab);
  --shelf-paper: #fbf6ea;
  --shelf-ink: #2a1d14;
  --shelf-rule: rgb(47 91 211 / 0.13);
  --shelf-card-border: rgb(42 29 20 / 0.11);
  --shelf-card-shadow: 0 16px 26px -18px rgb(42 29 20 / 0.38);
  --shelf-console: rgb(251 247 239 / 0.96);
  --shelf-console-border: rgb(42 29 20 / 0.14);
}
.dark [data-palette="catalogue-landing"]:not([data-theme="light"]),
[data-palette="catalogue-landing"][data-theme="dark"] {
  --shelf-tab: var(--shelf-tab-night);
  --shelf-paper: #221b15;
  --shelf-ink: #efe6d5;
  --shelf-rule: rgb(224 198 158 / 0.08);
  --shelf-card-border: rgb(224 198 158 / 0.16);
  --shelf-card-shadow: 0 20px 34px -18px rgb(0 0 0 / 0.72), inset 0 1px 0 rgb(255 244 226 / 0.06);
  --shelf-console: rgb(24 18 13 / 0.95);
  --shelf-console-border: rgb(224 198 158 / 0.16);
}
[data-palette="catalogue-landing"] [data-shelf-card-controls] {
  --foreground: var(--shelf-ink);
  --muted-foreground: color-mix(in srgb, var(--shelf-ink) 64%, transparent);
  --muted: color-mix(in srgb, var(--shelf-ink) 12%, var(--shelf-paper));
  --border: var(--shelf-card-border);
  --background: var(--shelf-paper);
  --primary: var(--shelf-ink);
  --primary-foreground: var(--shelf-paper);
}
`;

/** A fixed clock for the "ago" lines, so server and client agree. */
const NOW = Date.UTC(2026, 10, 30, 10, 12);

/* ── Small parts ── */

/** The page's one image element: the kit is framework-neutral, so a Next app can swap in its own image component here. */
export function Img(props: ImgHTMLAttributes<HTMLImageElement>) {
  // eslint-disable-next-line @next/next/no-img-element -- the kit is framework-neutral; a Next app can pass an optimized URL
  return <img alt="" decoding="async" {...props} />;
}


function Mark({ name }: { name: string }) {
  return (
    <span className="flex items-center gap-2.5 text-[19px] font-semibold tracking-[-0.02em]">
      <span aria-hidden="true" className="relative grid h-6 w-5 place-items-end rounded-[3px] bg-(--shelf-paper) shadow-[0_0_0_1px_var(--shelf-card-border)]">
        <span className="absolute -top-1 right-0.5 h-1.5 w-2.5 rounded-t-[2px] bg-(--shelf-tab)" />
      </span>
      {name}
    </span>
  );
}

/** The accent device: a crisp archival index tab above a section heading. */
const Tab = ({ children, className }: { children?: ReactNode; className?: string }) => (
  <span className={cn("inline-flex h-5 items-center rounded-[4px] bg-(--shelf-tab) px-2 font-mono text-[10px] font-medium tracking-[0.08em] text-white uppercase", className)}>{children}</span>
);

function Head({ kicker, title, lead, className }: { kicker: string; title: string; lead?: string; className?: string }) {
  return (
    <div className={cn("max-w-2xl", className)}>
      <Tab>{kicker}</Tab>
      <h2 className="mt-4 text-[38px] leading-[1.02] font-semibold tracking-[-0.035em] text-balance sm:text-[56px]">{title}</h2>
      {lead && <p className="mt-5 max-w-xl text-[16px] leading-7 text-muted-foreground">{lead}</p>}
    </div>
  );
}

/** A typewritten index card. `tab` highlights the archival top rule and catalog code pill without breaking the grid baseline. */
function Card({ card, tab, compact, className }: { card: IndexCard; tab?: boolean; compact?: boolean; className?: string }) {
  const kind = KINDS.find((k) => k.id === card.kind)?.label ?? "";
  return (
    <article aria-label={`${card.no}: ${card.title}`} className={cn("relative h-full", className)}>
      <div
        className={cn(
          "flex h-full flex-col rounded-[8px] border border-(--shelf-card-border) bg-(--shelf-paper) bg-[repeating-linear-gradient(to_bottom,transparent_0,transparent_23px,var(--shelf-rule)_23px,var(--shelf-rule)_24px)] bg-[length:100%_24px] bg-[position:0_44px] p-4 text-(--shelf-ink) [box-shadow:var(--shelf-card-shadow)]",
          tab && "border-t-2 border-t-(--shelf-tab)",
        )}
      >
        <div className="flex items-center justify-between gap-2 border-b border-(--shelf-card-border) pb-2 font-mono text-[10.5px] tracking-[0.07em] uppercase">
          <span className="truncate text-(--shelf-ink)/65">{kind}</span>
          <span
            className={cn(
              "flex-none rounded-[4px] px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.06em] tabular-nums",
              tab ? "bg-(--shelf-tab) text-white" : "bg-(--shelf-ink)/[0.08] text-(--shelf-ink)/75",
            )}
          >
            {card.no}
          </span>
        </div>
        <p className={cn("mt-3 font-mono font-semibold leading-6", compact ? "text-[14px]" : "text-[17px]")}>{card.title}</p>
        {!compact && <p className="mt-1.5 font-mono text-[13px] leading-6 text-(--shelf-ink)/85">{card.body}</p>}
        <p className="mt-auto flex items-center gap-2 pt-4 font-mono text-[11px] text-(--shelf-ink)/68">
          <Img src={card.by.face} alt="" className="size-5 rounded-full bg-[#f3ead8] ring-1 ring-(--shelf-card-border)" />
          <span className="truncate">
            {card.by.name} · {card.date}
          </span>
        </p>
      </div>
    </article>
  );
}

/** The cabinet photo, one per theme. */
function Cabinet({ className, children }: { className?: string; children?: ReactNode }) {
  return (
    <div className={cn("relative overflow-hidden", className)}>
      <Img src="/demo/catalogue/cabinet-light.webp" srcSet="/demo/catalogue/cabinet-light-800.webp 800w, /demo/catalogue/cabinet-light.webp 2000w" sizes="100vw" alt="" className="absolute inset-0 size-full object-cover dark:hidden" />
      <Img src="/demo/catalogue/cabinet-dark.webp" srcSet="/demo/catalogue/cabinet-dark-800.webp 800w, /demo/catalogue/cabinet-dark.webp 2000w" sizes="100vw" alt="" className="absolute inset-0 hidden size-full object-cover dark:block" />
      <div className="relative w-full">{children}</div>
    </div>
  );
}

/* ── Sections ── */

function Hero({ onQuery }: { onQuery: (q: string) => void }) {
  const queries = useMemo(() => QUERIES.map((q) => ({ query: q.query, results: q.ids.map(cardById).filter((c): c is IndexCard => Boolean(c)) })), []);
  return (
    <section aria-label={CONFIG.hero.kicker} className="flex flex-col lg:min-h-[836px]">
      <div className="mx-auto grid w-full max-w-[1280px] gap-6 px-4 pt-7 pb-7 sm:px-8 sm:pt-9 sm:pb-8 lg:grid-cols-[minmax(0,1.28fr)_minmax(340px,420px)] lg:items-end lg:gap-10 lg:px-12 lg:pt-9 lg:pb-9">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <Tab>{CONFIG.hero.kicker}</Tab>
            <span className="font-mono text-[11px] tracking-[0.08em] text-muted-foreground uppercase">Cat. 01 · {CARDS.length} cards · MCP ready</span>
          </div>
          <InlineObjectHeadline
            pop={false}
            className="mt-4 max-w-none whitespace-pre-line text-[34px] leading-[1.03] font-semibold tracking-[-0.045em] sm:text-[50px] lg:text-[56px] xl:text-[62px]"
            objectSize="0.76em"
            parts={[
              "Ask the cabinet.",
              { node: <Img src="/demo/catalogue/drawer-800.webp" alt="" style={{ objectPosition: "50% 30%" }} />, tilt: -3 },
              "\nIt remembers who decided.",
            ]}
          />
        </div>
        <div className="flex flex-col justify-end lg:border-l lg:border-border/80 lg:pl-10 lg:pb-1">
          <p className="font-mono text-[10.5px] tracking-[0.09em] text-muted-foreground uppercase">Archive ledger · Read-only MCP</p>
          <p className="mt-2.5 max-w-md text-[15px] leading-6.5 text-muted-foreground">{CONFIG.hero.lead}</p>
          <div className="mt-5 flex flex-wrap items-center gap-4">
            <a href="#price" className={cn(buttonClass("primary", "lg"), "rounded-full px-6 text-white dark:text-white")}>
              {CONFIG.cta.primary}
            </a>
            <a href="#ask" className={cn("inline-flex h-11 items-center gap-1.5 px-1 text-[14px] font-medium underline decoration-foreground/25 underline-offset-4 transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:decoration-foreground", focusRing)}>
              {CONFIG.cta.secondary}
              <span aria-hidden="true">↓</span>
            </a>
          </div>
        </div>
      </div>
      <Cabinet className="flex flex-1 items-center border-y border-border">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/[0.08] via-transparent to-black/[0.16] dark:from-black/38 dark:via-black/14 dark:to-black/42" />
        <div id="ask" className="mx-auto w-full max-w-[1140px] scroll-mt-20 px-4 py-10 sm:px-8 sm:py-14 lg:py-16">
          <div className="overflow-hidden rounded-[18px] border border-(--shelf-console-border) bg-(--shelf-console) shadow-[0_32px_68px_-28px_rgb(0_0_0/.58)] backdrop-blur-md">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-(--shelf-console-border) px-5 py-3 font-mono text-[11px] tracking-[0.08em] text-muted-foreground uppercase sm:px-6">
              <span className="inline-flex items-center gap-2 font-medium text-foreground">
                <span aria-hidden="true" className="size-2 rounded-[2px] bg-(--shelf-tab)" />
                {CONFIG.brand} index · Live search
              </span>
              <span className="tabular-nums">{KINDS.length} drawers · {CARDS.length} filed cards · MCP read-only</span>
            </div>
            <div className="p-4 sm:p-6">
              <TypedSearchDemo<IndexCard>
                label={CONFIG.hero.label}
                placeholder={CONFIG.hero.placeholder}
                queries={queries}
                resultText={(c) => `${c.title} ${c.body} ${c.tags} ${c.by.name}`}
                resultKey={(c) => c.id}
                renderResult={(c, i) => <Card card={c} tab={i === 0} compact />}
                resultsClassName="grid grid-cols-1 items-stretch gap-3.5 pt-2 sm:grid-cols-3"
                onQueryChange={(q) => onQuery(q)}
                empty="No card answers that yet. File it as a question."
              />
            </div>
          </div>
        </div>
      </Cabinet>
    </section>
  );
}

function OneCard({ card, onOpen }: { card: IndexCard; onOpen: (id: string) => void }) {
  const [back, setBack] = useState(false);
  const replaced = card.supersededBy ? cardById(card.supersededBy) : undefined;
  const replaces = CARDS.find((c) => c.supersededBy === card.id);
  return (
    <section id="card" className="mx-auto grid max-w-[1200px] scroll-mt-16 items-center gap-12 px-4 py-24 sm:px-8 lg:grid-cols-[1fr_520px] lg:py-32">
      <div>
        <Head kicker={CONFIG.card.kicker} title={CONFIG.card.title} lead={CONFIG.card.lead} />
        <div className="mt-8 flex flex-wrap gap-2">
          {replaces && (
            <button type="button" onClick={() => onOpen(replaces.id)} className={cn(buttonClass("secondary", "sm"), "rounded-full")}>
              Replaces {replaces.no}
            </button>
          )}
          {replaced && (
            <button type="button" onClick={() => onOpen(replaced.id)} className={cn(buttonClass("secondary", "sm"), "rounded-full")}>
              Replaced by {replaced.no}
            </button>
          )}
        </div>
      </div>
      <div className="[perspective:1600px]">
        <div className={cn("relative min-h-[252px] transition-transform duration-(--kn-dur-travel) ease-(--kn-ease-inout) [transform-style:preserve-3d] motion-reduce:transition-none", back && "[transform:rotateY(180deg)]")}>
          <div className="h-full [backface-visibility:hidden]" aria-hidden={back} inert={back}>
            <Card card={card} tab className="min-h-[252px] [&>div]:min-h-[252px]" />
          </div>
          <div className="absolute inset-0 [transform:rotateY(180deg)] [backface-visibility:hidden]" aria-hidden={!back} inert={!back}>
            <div className="flex h-full min-h-[252px] flex-col gap-3 rounded-[8px] border border-(--shelf-card-border) border-t-2 border-t-(--shelf-tab) bg-(--shelf-paper) p-5 font-mono text-[13px] leading-6 text-(--shelf-ink) [box-shadow:var(--shelf-card-shadow)]">
              <p className="border-b border-(--shelf-card-border) pb-2 text-[10.5px] tracking-[0.07em] text-(--shelf-ink)/65 uppercase">From the call · {card.date}</p>
              {card.said ? (
                <>
                  <p>“{card.said[0]}”</p>
                  <p>“{card.said[1]}”</p>
                </>
              ) : (
                <p>No call recorded. Decided in writing.</p>
              )}
              <div className="mt-auto flex items-center gap-2">
                <span className="text-[11px] text-(--shelf-ink)/65">In the room</span>
                <span className="flex -space-x-1.5">
                  {card.room.map((r) => (
                    <Img key={r} src={`/demo/avatars/${r}.svg`} alt="" className="size-6 rounded-full bg-[#f3ead8] ring-2 ring-(--shelf-paper)" />
                  ))}
                </span>
              </div>
            </div>
          </div>
        </div>
        <button type="button" onClick={() => setBack((b) => !b)} aria-pressed={back} className={cn(buttonClass("secondary", "md"), "mt-5 rounded-full")}>
          {back ? CONFIG.card.back : CONFIG.card.front}
        </button>
      </div>
    </section>
  );
}

/** Where the brass label holder sits on each drawer photo, in percent of the front (light: birch, dark: walnut). */
const HOLDER = "left-[34.2%] top-[19%] h-[21.5%] w-[31.9%] dark:left-[36%] dark:top-[22.4%] dark:h-[21%] dark:w-[27.9%]";

/** The stand-up of the cards in an opened drawer: from lying back in the drawer to upright, on the glide spring. */
const STAND_CSS = `@keyframes knsh-stand { from { opacity: 0; transform: translateY(18px) rotateX(38deg); } }
[data-shelf-tray] [data-stand] { transform-origin: 50% 100%; animation: knsh-stand var(--kn-dur-glide, ${MOTION.glide}ms) var(--kn-ease-glide, ${EASE.glide}) both; }
@media (prefers-reduced-motion: reduce) { [data-shelf-tray] [data-stand] { animation: none; } }`;

function Drawers() {
  const [open, setOpen] = useState<Kind>("decision");
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const index = KINDS.findIndex((k) => k.id === open);
  const kind = KINDS[index] ?? KINDS[0]!;
  const cards = CARDS.filter((c) => c.kind === open);
  const delays = stagger(cards.length, "first");
  const onKey = (e: KeyboardEvent) => {
    const next = railKeyTarget(e.key, index, KINDS.length);
    if (next === null) return;
    e.preventDefault();
    const k = KINDS[next];
    if (!k) return;
    setOpen(k.id);
    tabs.current[next]?.focus();
  };
  return (
    <section id="drawers" className="scroll-mt-16 border-y border-border bg-card/50">
      <style>{STAND_CSS}</style>
      <div className="mx-auto max-w-[1100px] px-4 py-24 sm:px-8 lg:py-32">
        <Head kicker={CONFIG.drawers.kicker} title={CONFIG.drawers.title} lead={CONFIG.drawers.lead} />
        {/* The cabinet: six photographed drawer fronts, the kind typed into each brass holder. */}
        <div role="tablist" aria-label="Drawers" onKeyDown={onKey} className="relative mt-12 grid grid-cols-2 gap-1.5 overflow-hidden rounded-[10px] bg-[#6b4f35] p-1.5 shadow-[0_24px_40px_-28px_rgb(42_29_20/.6)] sm:grid-cols-3 dark:bg-[#0d0906]">
          {KINDS.map((k, i) => {
            const on = k.id === open;
            const n = CARDS.filter((c) => c.kind === k.id).length;
            return (
              <button
                key={k.id}
                ref={(el) => {
                  tabs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`drawer-${k.id}`}
                aria-selected={on}
                aria-controls="drawer-open"
                tabIndex={on ? 0 : -1}
                aria-label={`${k.label}, ${cardCount(n)}`}
                onClick={() => setOpen(k.id)}
                className={cn(
                  "group relative z-0 aspect-[900/570] overflow-visible rounded-[4px] transition-transform motion-reduce:transition-none",
                  // Pulled out on the glide spring; pushed back without one (exits never spring).
                  on ? "z-10 [transform:translateY(8px)_scale(1.035)] duration-(--kn-dur-glide) ease-(--kn-ease-glide)" : "duration-(--kn-dur-fast) ease-(--kn-ease-out)",
                  focusRing,
                )}
              >
                <Img src="/demo/catalogue/drawer-front-light.webp" alt="" className="absolute inset-0 size-full rounded-[4px] object-cover dark:hidden" />
                <Img src="/demo/catalogue/drawer-front-dark.webp" alt="" className="absolute inset-0 hidden size-full rounded-[4px] object-cover dark:block" />
                {/* A drawer pulled out throws a shadow onto the one below; its opacity fades, the blur never moves. */}
                <span aria-hidden="true" className={cn("pointer-events-none absolute inset-0 -z-10 rounded-[4px] shadow-[0_18px_28px_-10px_rgb(0_0_0/.55)] transition-opacity duration-(--kn-dur) ease-(--kn-ease-out)", on ? "opacity-100" : "opacity-0")} />
                <span aria-hidden="true" className={cn("absolute flex flex-col items-center justify-center px-1 text-center font-mono leading-tight text-[#2a1d14]", HOLDER)}>
                  <span className="truncate text-[9px] font-semibold tracking-[0.06em] uppercase sm:text-[12px]">{k.label}</span>
                  <span className="hidden text-[10px] opacity-70 sm:block">{cardCount(n)}</span>
                </span>
                {on && <span aria-hidden="true" className="absolute top-[19%] right-[30%] h-[7%] w-[5%] rounded-t-[2px] bg-(--shelf-tab) dark:top-[22.4%] dark:right-[32%]" />}
              </button>
            );
          })}
        </div>
        {/* The open drawer: the photo of its inside, and the kind's cards standing up out of it. */}
        <div id="drawer-open" role="tabpanel" aria-labelledby={`drawer-${kind.id}`} className="relative mt-10 overflow-hidden rounded-[10px] bg-[#3b2a1c]">
          <Img src="/demo/catalogue/drawer.webp" srcSet="/demo/catalogue/drawer-800.webp 800w, /demo/catalogue/drawer.webp 1400w" sizes="(min-width: 1100px) 1040px, 100vw" alt="" className="absolute inset-0 size-full object-cover object-[50%_35%] opacity-90" />
          <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(to_bottom,rgb(23_17_12/.55),rgb(23_17_12/.15)_45%,rgb(23_17_12/.6))]" />
          <div className="relative px-4 pt-6 pb-8 sm:px-8">
            <p className="font-mono text-[12px] tracking-[0.08em] text-[#f3ead8] uppercase">
              {kind.label} · {kind.drawer} · {cardCount(cards.length)}
            </p>
            <ul key={open} data-shelf-tray="" className="mt-5 flex gap-3 overflow-x-auto pb-2 [perspective:900px] [scrollbar-width:thin]">
              {cards.map((c, i) => (
                <li key={c.id} data-stand="" className={cn("w-[220px] flex-none", i % 2 ? "rotate-[0.8deg]" : "-rotate-[0.6deg]")} style={{ animationDelay: `${delays[i] ?? 0}ms` }}>
                  <Card card={c} tab={i === 0} />
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

const AGENT_CHOICES = [
  { value: "support", label: "Support agent" },
  { value: "planning", label: "Planning agent" },
  { value: "ide", label: "Editor agent" },
];

function Agents({ query, found }: { query: string; found: IndexCard[] }) {
  const [agent, setAgent] = useState("support");
  const [decision, setDecision] = useState<ApprovalDecision | null>(null);
  const [cited, setCited] = useState<number | null>(null);
  const name = AGENT_CHOICES.find((a) => a.value === agent)?.label ?? "Agent";
  const actors: Actor[] = [
    { id: "agent", type: "agent", label: name },
    { id: "catalogue.lookup", type: "tool", label: "catalogue.lookup" },
  ];
  const approval: Approval = { id: "scope", actor: "agent", title: CONFIG.agents.scope, detail: "Read only. Contracts and calls stay closed to agents.", requestedAt: NOW - 60_000, decision: decision ?? undefined, decidedAt: decision ? NOW : undefined };
  const span: Span = { id: "lookup", from: "agent", to: "catalogue.lookup", startedAt: NOW - 4_000, endedAt: NOW - 3_200, outcome: decision === "denied" ? "failure" : "success", summary: `${found.length} cards for “${query}”`, error: decision === "denied" ? "Not allowed: no read scope" : undefined };
  const answer = answerFor(query, found);
  const parts = answer.split(/(\[\d\])/g);
  const config = `{
  "mcpServers": {
    "shelfmark": {
      "url": "https://mcp.shelfmark.example/halvorsen",
      "scopes": ["decisions:read", "promises:read"]
    }
  }
}`;
  return (
    <section id="agents" className="mx-auto grid max-w-[1200px] scroll-mt-16 gap-12 px-4 py-24 sm:px-8 lg:grid-cols-2 lg:py-32">
      <div className="min-w-0">
        <Head kicker={CONFIG.agents.kicker} title={CONFIG.agents.title} lead={CONFIG.agents.lead} />
        <SegmentedControl className="mt-8" aria-label="Agent" options={AGENT_CHOICES} value={agent} onValueChange={setAgent} size="sm" />
        <CodeBlock className="mt-4" language="json" filename="mcp.json" code={config} />
      </div>
      <div className="flex min-w-0 flex-col gap-3 self-start rounded-[18px] border border-border bg-card p-4 sm:p-5">
        <p className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-foreground px-3.5 py-2 text-[14px] text-background">{query || "why did annual billing go away"}</p>
        <ApprovalPrompt approvals={[approval]} actors={actors} history={1} live={false} now={NOW} labels={{ approve: "Allow", deny: "Keep closed" }} onDecision={(_, d) => setDecision(d)} />
        {decision && <ToolCallCard span={span} actors={actors} variant="line" now={NOW} />}
        {decision === "approved" && (
          <>
            <p aria-live="polite" className="text-[15px] leading-7">
              {parts.map((p, i) => {
                const m = p.match(/^\[(\d)\]$/);
                if (!m) return <span key={i}>{p}</span>;
                const n = Number(m[1]);
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setCited(cited === n ? null : n)}
                    aria-pressed={cited === n}
                    className={cn("mx-0.5 inline-grid h-5 min-w-5 place-items-center rounded-md px-1 align-[2px] font-mono text-[11px] transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out)", cited === n ? "bg-(--shelf-tab) text-white" : "bg-muted text-muted-foreground hover:text-foreground", focusRing)}
                  >
                    {n}
                  </button>
                );
              })}
            </p>
            <ul className="grid gap-2 sm:grid-cols-3">
              {found.slice(0, 3).map((c, i) => (
                <li key={c.id} className={cn("transition-opacity duration-(--kn-dur-fast) ease-(--kn-ease-out)", cited !== null && cited !== i + 1 && "opacity-40")}>
                  <Card card={c} compact tab={cited === i + 1} />
                </li>
              ))}
            </ul>
          </>
        )}
        {decision === "denied" && <p className="text-[14px] text-muted-foreground">The agent answers without the cabinet, and says so.</p>}
      </div>
    </section>
  );
}

function Stale() {
  const [month, setMonth] = useState(8);
  const cards = CARDS.filter((c) => c.kind === "decision" || c.kind === "promise").sort((a, b) => a.month - b.month);
  return (
    <section className="border-y border-border bg-card/50">
      <div className="mx-auto max-w-[1200px] px-4 py-24 sm:px-8 lg:py-32">
        <Head kicker={CONFIG.stale.kicker} title={CONFIG.stale.title} lead={CONFIG.stale.lead} />
        <div className="mt-10 max-w-xl">
          <Slider label="Looking at" min={0} max={10} value={month} onValueChange={setMonth} formatValue={(v) => `${MONTHS[v] ?? ""} 2026`} marks={MONTHS.map((m, i) => ({ value: i, label: i % 2 === 0 ? m : "" }))} />
        </div>
        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((c) => {
            const future = c.month > month;
            const stale = staleAt(c, month);
            const by = c.supersededBy ? cardById(c.supersededBy) : undefined;
            return (
              <li key={c.id} className={cn("relative transition-[opacity,filter] duration-(--kn-dur) ease-(--kn-ease-out)", future && "opacity-25", stale && "opacity-55 grayscale")}>
                <Card card={c} />
                {stale && by && (
                  <span className="absolute top-12 right-4 -rotate-6 rounded-md border-2 border-(--shelf-tab) bg-(--shelf-paper)/95 px-2 py-0.5 font-mono text-[10.5px] font-semibold tracking-[0.08em] text-(--shelf-tab) uppercase">Replaced by {by.no}</span>
                )}
                {future && <span className="sr-only">Not decided yet in {MONTHS[month]}</span>}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

function Price() {
  const [n, setN] = useState(2400);
  return (
    <section id="price" className="mx-auto grid max-w-[1200px] scroll-mt-16 items-center gap-12 px-4 py-24 sm:px-8 lg:grid-cols-2 lg:py-32">
      <Head kicker={CONFIG.price.kicker} title={CONFIG.price.title} lead={CONFIG.price.lead} />
      {/* The price on an index card, like everything else in the cabinet. */}
      <div className="relative -rotate-[0.8deg]">
        <div
          data-shelf-card-controls=""
          className="rounded-[8px] border border-(--shelf-card-border) border-t-2 border-t-(--shelf-tab) bg-(--shelf-paper) bg-[repeating-linear-gradient(to_bottom,transparent_0,transparent_31px,var(--shelf-rule)_31px,var(--shelf-rule)_32px)] p-7 font-mono text-(--shelf-ink) [box-shadow:var(--shelf-card-shadow)] sm:p-8"
        >
          <div className="mb-6 flex items-center justify-between border-b border-(--shelf-card-border) pb-3 text-[10.5px] tracking-[0.08em] uppercase">
            <span className="text-(--shelf-ink)/65">Cabinet plan</span>
            <Tab>One plan</Tab>
          </div>
          <Slider label="Cards in the cabinet" min={100} max={20000} step={100} value={n} onValueChange={setN} formatValue={(v) => `${v.toLocaleString("en-US")} cards`} />
          <p className="mt-9 text-[60px] leading-none font-semibold tracking-[-0.05em] tabular-nums sm:text-[78px]">
            ${cabinetPrice(n)}
            <span className="ml-2 text-[16px] font-normal tracking-normal text-(--shelf-ink)/65">a month</span>
          </p>
          <p className="mt-4 text-[14px] text-(--shelf-ink)/68">Every person and every agent included.</p>
        </div>
      </div>
    </section>
  );
}

function Closing({ brand, query, found }: { brand: string; query: string; found: IndexCard[] }) {
  const first = answerFor(query, found).split(/(?<=\.)\s/)[0]?.replace(/\s*\[\d\]/g, "") ?? "";
  return (
    <footer className="overflow-hidden">
      <Cabinet className="border-t border-border">
        <div className="mx-auto flex max-w-[1200px] flex-col items-center px-4 pt-24 pb-10 sm:px-8">
          <div className="w-full max-w-[460px] -rotate-[1.2deg]">
            <article className="relative">
              <div className="rounded-[8px] border border-(--shelf-card-border) border-t-2 border-t-(--shelf-tab) bg-(--shelf-paper) bg-[repeating-linear-gradient(to_bottom,transparent_0,transparent_23px,var(--shelf-rule)_23px,var(--shelf-rule)_24px)] bg-[position:0_44px] p-5 font-mono text-(--shelf-ink) [box-shadow:var(--shelf-card-shadow)]">
                <div className="mb-3 flex items-center justify-between border-b border-(--shelf-card-border) pb-2 text-[10.5px] tracking-[0.07em] uppercase">
                  <span className="text-(--shelf-ink)/65">Summary card</span>
                  <Tab>{CONFIG.closing.line}</Tab>
                </div>
                <p className="text-[18px] leading-6 font-semibold">{query || "why did annual billing go away"}</p>
                <p className="mt-2 text-[14px] leading-6 text-(--shelf-ink)/85">{first}</p>
                <p className="mt-3 text-[11px] text-(--shelf-ink)/65">{found.length} cards · filed today</p>
              </div>
            </article>
          </div>
          <a href="#ask" className={cn(buttonClass("primary", "lg"), "mt-10 rounded-full px-6 text-white dark:text-white")}>
            {CONFIG.cta.secondary}
          </a>
          <nav aria-label="Footer" className="mt-20 flex w-full flex-wrap items-center justify-between gap-4 rounded-2xl bg-background/90 px-5 py-4 text-[13px] text-muted-foreground backdrop-blur">
            <Mark name={brand} />
            <ul className="flex flex-wrap gap-5">
              {CONFIG.closing.footer.map((l) => (
                <li key={l}>
                  <a href="#" className={cn("hover:text-foreground", focusRing)}>
                    {l}
                  </a>
                </li>
              ))}
            </ul>
            <span>{CONFIG.closing.demo}</span>
          </nav>
        </div>
      </Cabinet>
      <p aria-hidden="true" className="-mb-[0.2em] bg-background text-center text-[21vw] leading-[0.85] font-semibold tracking-[-0.06em] text-foreground/[.07] select-none">
        {brand}
      </p>
    </footer>
  );
}

/* ── Page ── */

export interface CatalogueLandingTemplateProps {
  brand?: string;
  /** The one accent on birch; dark uses CONFIG.accentNight. */
  accent?: string;
  theme?: "auto" | "light" | "dark";
  className?: string;
}

export function CatalogueLandingTemplate({ brand = CONFIG.brand, accent = CONFIG.accent, theme = "auto", className }: CatalogueLandingTemplateProps) {
  const [query, setQuery] = useState(QUERIES[0]?.query ?? "");
  const [opened, setOpened] = useState<string | null>(null);
  const found = useMemo(() => findCards(query), [query]);
  const card = (opened ? cardById(opened) : undefined) ?? found[0] ?? CARDS[0]!;
  return (
    <div
      data-palette="catalogue-landing"
      data-theme={theme === "auto" ? undefined : theme}
      className={cn("relative isolate w-full overflow-x-clip bg-background text-foreground", theme === "dark" && "dark", className)}
      style={{ "--shelf-tab-day": accent, "--shelf-tab-night": CONFIG.accentNight } as CSSProperties}
    >
      <style href="kn-palette-catalogue-landing" precedence="default">{`${PALETTE_CSS}${EXTRA_CSS}`}</style>
      <SiteHeader brand={<Mark name={brand} />} brandLabel={brand} nav={CONFIG.nav} signIn={{ label: "Sign in", href: "#" }} cta={{ label: CONFIG.cta.primary, href: "#price" }} containerClassName="max-w-[1280px] sm:px-8 lg:px-12" />
      <main>
        <Hero
          onQuery={(q) => {
            if (!q.trim()) return;
            setQuery(q);
            setOpened(null);
          }}
        />
        <OneCard key={card.id} card={card} onOpen={setOpened} />
        <Drawers />
        <Agents query={query} found={found} />
        <Stale />
        <Price />
      </main>
      <Closing brand={brand} query={query} found={found} />
    </div>
  );
}

export default CatalogueLandingTemplate;
