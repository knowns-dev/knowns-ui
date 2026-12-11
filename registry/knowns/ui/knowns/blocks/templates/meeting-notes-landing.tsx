"use client";
/** @registry name="template-meeting-notes-landing" type="block" title="Meeting notes agent landing page" description="A poster-scale landing page for a meeting notes agent, set in one meeting room from morning to midnight: highlight a transcript line on the printed page and it peels off as a task, three lines thread into three tasks, an unanswered question is asked again until someone picks, the day folds into four cards with a follow-up email to approve, the meetings answer a plain question with the line they came from, and pricing is a receipt for the hours you meet. Light and dark." */

/**
 * MeetingNotesLandingTemplate: the Quorum landing. One concept: "a meeting, highlighted into tasks, folded at 24:00".
 * The page is a meeting room seen through glass (a photo stage) in the morning and at night, with the printed transcript
 * lying on top. The highlighter is the one accent device: marking a line is the signature interaction, and the marks the
 * visitor makes in the hero carry into the threads below, the folded day and the closing page. All copy, the brand, the
 * highlighter colour and the two photos live in CONFIG at the top. Light and dark palettes go through paletteCss; the
 * photo stages keep their look in both. Nothing plays on first render; under reduced motion and `?still=1` every change
 * is instant.
 */
import { useId, useState, type CSSProperties, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { cn, paletteCss, type PaletteVars } from "@/registry/knowns/lib/knowns/utils";
import type { Actor, Approval, ApprovalDecision } from "@/registry/knowns/lib/knowns/types";
import { SiteHeader } from "../site/site-header";
import { DisplayHeading } from "../marketing/display-heading";
import { ApprovalPrompt } from "../../approval-prompt/approval-prompt";
import { buttonClass } from "../../button";
import { answerFor, barcode, cents, markCount, money, receiptFor, tasksFrom, threadPath, toggleMark, FREE_HOURS, type AskEntry, type TranscriptLine } from "./meeting-notes-landing-utils";

/* ── Everything a buyer edits: brand, colours, photos and copy ── */

const AVATARS = "/demo/avatars";

export const CONFIG = {
  brand: "Quorum",
  /** The highlighter. The one accent: marks, stickers, the price band. */
  highlighter: "#ffe14d",
  /** Ink on the highlighter. */
  highlighterInk: "#5c4a00",
  images: {
    room: { src: "/demo/meeting-notes/room.webp", small: "/demo/meeting-notes/room-800.webp", alt: "An empty meeting room seen through a glass wall in the morning, a long pale table and chairs." },
    night: { src: "/demo/meeting-notes/night.webp", small: "/demo/meeting-notes/night-800.webp", alt: "The same kind of meeting room at night, one pendant lamp lit over the table, the city dark outside." },
  },
  faces: { Priya: `${AVATARS}/priya-nair.svg`, Ivo: `${AVATARS}/ivo-brandt.svg`, Lena: `${AVATARS}/lena-fischer.svg`, Jonah: `${AVATARS}/jonah-feld.svg` } as Record<string, string>,
  nav: [
    { label: "Transcript", href: "#transcript" },
    { label: "Tasks", href: "#tasks" },
    { label: "Search", href: "#search" },
    { label: "Pricing", href: "#pricing" },
  ],
  cta: { primary: "Record a meeting", secondary: "Try this transcript" },
  hero: {
    eyebrow: "Tue 09:30 · Weekly planning · 42 min · 4 people",
    title: "Highlight the line. Get the task.",
    marker: "Get the task.",
    lead: "Quorum writes the transcript while you talk; highlight a line and it becomes a task.",
    caption: "Fig. 1  Room 3, Tuesday 09:30, line 14",
    hint: "Click a line to highlight it.",
  },
  meeting: { title: "Pricing review", when: "Tue Nov 25 · 10:00 to 10:42", page: "page 2 of 3" },
  threads: { eyebrow: "02 / 07   Fig. 2  Threads", title: ["Three lines,", "three tasks."], lead: "Each highlight keeps a thread back to the minute it came from." },
  open: { eyebrow: "03 / 07   Open question", title: ["It notices what", "nobody answered."], lead: "A question with no reply is not a decision, so Quorum asks again.", asked: "At 10:40 Quorum asked the room", choices: ["15%", "Two months free"] },
  day: { eyebrow: "04 / 07   00:00", title: ["Your day,", "folded at midnight."], lead: "Four meetings become one card each: decided, tasks, still open." },
  ask: { eyebrow: "05 / 07   Search", title: ["Ask the meetings,", "get the minute."], lead: "Ask in plain words and the answer quotes the line and links to the second." },
  price: { eyebrow: "06 / 07   Price", title: ["Priced by the hours", "you meet."], lead: "Count the hours your team meets a month: that is the whole question." },
  closing: { eyebrow: "07 / 07   23:59 · Day folded · 4 of 4 done", title: ["Every line kept.", "Every task owned."], giant: "24:00" },
  footer: { links: ["Privacy", "Security", "Terms"], note: "Meeting notes you highlight into tasks. Demo content." },
};

/** The meeting, line by line. Lines with a task can be highlighted. */
const LINES: TranscriptLine[] = [
  { at: "10:02", who: "Priya", text: "Goal today: does annual billing ship with the December release?" },
  { at: "10:05", who: "Ivo", text: "Three of the five accounts asked for it. Two would sign this quarter." },
  { at: "10:14", who: "Jonah", text: "I can ship the annual toggle behind a flag by Friday if the copy is final Thursday.", task: { text: "Ship the annual toggle behind a flag", owner: "Jonah", due: "Fri 28" } },
  { at: "10:16", who: "Priya", text: "Fine. Lena owns the copy, final by Thursday.", task: { text: "Final pricing copy, monthly and yearly", owner: "Lena", due: "Thu 27" } },
  { at: "10:24", who: "Ivo", text: "So, 15% or two months free?", question: true },
  { at: "10:31", who: "Ivo", text: "I will send annual terms to both accounts on Monday.", task: { text: "Send annual terms to both accounts", owner: "Ivo", due: "Mon 1" } },
];
const HERO_LINES = LINES.slice(0, 5);

const DAY = [
  { id: "review", title: "Pricing review", at: "10:00", decided: "Annual billing ships in December", tasks: 3, open: 1, notes: [["10:14", "Jonah ships the annual toggle behind a flag, Fri 28"], ["10:16", "Lena owns the pricing copy, Thu 27"], ["10:24", "15% or two months free: asked again at 10:40"]] },
  { id: "standup", title: "Standup", at: "11:30", decided: "Flag is in", tasks: 1, open: 0, notes: [["11:32", "Jonah: the annual flag is merged, off for everyone"], ["11:36", "Lena takes the copy review with support"]] },
  { id: "customer", title: "Customer call", at: "14:00", decided: "Annual if the invoice shows the saving", tasks: 1, open: 0, notes: [["14:08", "Northfield wants the saving printed on the invoice"], ["14:21", "Ivo sends a sample invoice Monday"]] },
  { id: "lena", title: "1:1, Lena", at: "16:00", decided: "Support reviews copy first", tasks: 1, open: 0, notes: [["16:04", "Support reads the copy before it goes live"], ["16:12", "Lena books 20 minutes with support, Wed"]] },
] as const;

const ASK: AskEntry[] = [
  { keys: ["copy", "pricing copy", "lena", "thursday", "when"], answer: "Lena owns it, final by Thursday, Nov 27.", quote: { at: "10:16", who: "Priya", meeting: "Pricing review", text: "Fine. Lena owns the copy, final by Thursday." } },
  { keys: ["toggle", "flag", "ship", "annual billing", "jonah"], answer: "Jonah ships the annual toggle behind a flag by Friday, Nov 28.", quote: { at: "10:14", who: "Jonah", meeting: "Pricing review", text: "I can ship the annual toggle behind a flag by Friday." } },
  { keys: ["terms", "accounts", "ivo", "monday", "send"], answer: "Ivo sends annual terms to both accounts on Monday, Dec 1.", quote: { at: "10:31", who: "Ivo", meeting: "Pricing review", text: "I will send annual terms to both accounts on Monday." } },
  { keys: ["invoice", "saving", "northfield", "customer"], answer: "Northfield signs annual if the invoice shows the saving.", quote: { at: "14:08", who: "Ivo", meeting: "Customer call", text: "They want the saving printed on the invoice." } },
];
const SUGGESTED = ["Who owns the pricing copy, and by when?", "When does the annual toggle ship?", "What does Northfield need?"];

const FAQ = [
  { q: "Does everyone know it is recording?", a: "A banner shows on every screen." },
  { q: "Where does the audio go?", a: "Kept 7 days, then only the text." },
  { q: "Can I fix a wrong name?", a: "Yes, on any line." },
];

const HOURS = [20, 40, 80] as const;

/* ── Palette: light grey and highlighter yellow; dark = graphite with yellow ── */

const LIGHT: PaletteVars = {
  "--background": "#f2f1ec",
  "--foreground": "#17181a",
  "--card": "#ffffff",
  "--card-foreground": "#17181a",
  "--popover": "#ffffff",
  "--popover-foreground": "#17181a",
  "--muted": "#e8e6df",
  "--muted-foreground": "#63666b",
  "--border": "rgb(23 24 26 / 0.12)",
  "--input": "rgb(23 24 26 / 0.18)",
  "--secondary": "#e8e6df",
  "--secondary-foreground": "#17181a",
  "--accent": "#e8e6df",
  "--accent-foreground": "#17181a",
  "--primary": "#17181a",
  "--primary-foreground": "#fafaf9",
  "--q-paper": "#fdfcf8",
  "--q-stage": "#1d1e21",
  "--q-tray": "#e2dfd5",
};
const DARK: PaletteVars = {
  "--background": "#141517",
  "--foreground": "#f2f1ec",
  "--card": "#1f2023",
  "--card-foreground": "#f2f1ec",
  "--popover": "#232427",
  "--popover-foreground": "#f2f1ec",
  "--muted": "#2a2b2e",
  "--muted-foreground": "#a9abaf",
  "--border": "rgb(255 255 255 / 0.11)",
  "--input": "rgb(255 255 255 / 0.16)",
  "--secondary": "#2a2b2e",
  "--secondary-foreground": "#f2f1ec",
  "--accent": "#2a2b2e",
  "--accent-foreground": "#f2f1ec",
  "--primary": "#f2f1ec",
  "--primary-foreground": "#17181a",
  "--q-paper": "#fdfcf8",
  "--q-stage": "#0d0e10",
  "--q-tray": "#1f2023",
};
const PALETTE_CSS = paletteCss("meeting-notes-landing", LIGHT, DARK);

/** The paper objects (transcript pages, receipt) stay paper in both themes, so they set their own light tokens. */
const PAPER = "bg-(--q-paper) text-[#17181a] [--foreground:#17181a] [--muted-foreground:#63666b] [--border:rgb(23_24_26/0.12)] [--card:#ffffff]";
/** A card that sits on paper or on a photo: always light. */
const CARD = "bg-white text-[#17181a] [--foreground:#17181a] [--muted-foreground:#63666b] [--border:rgb(23_24_26/0.12)] [--card:#ffffff] [--muted:#e8e6df] [--primary:#17181a] [--primary-foreground:#fafaf9] [--kn-accent:#17181a] [--kn-accent-foreground:#fafaf9] [--card-foreground:#17181a] [--popover:#ffffff] [--popover-foreground:#17181a] [--secondary:#e8e6df] [--secondary-foreground:#17181a] [--accent:#e8e6df] [--accent-foreground:#17181a] [--input:rgb(23_24_26/0.18)]";
/** A neutral drop shadow for objects lying on a surface. Never coloured. */
const LIFT = "shadow-[0_12px_32px_rgb(0_0_0/0.14)]";

const CSS = `@keyframes kn-q-peel { from { opacity: 0; transform: translateY(8px) rotate(var(--q-rot, 0deg)); } to { opacity: 1; transform: rotate(var(--q-rot, 0deg)); } }
.kn-q-peel { animation: kn-q-peel var(--kn-dur-slow, 280ms) var(--kn-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) both; }
@keyframes kn-q-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
.kn-q-in { animation: kn-q-in var(--kn-dur, 180ms) var(--kn-ease-out, cubic-bezier(0.22, 1, 0.36, 1)) both; }
@media (prefers-reduced-motion: reduce) { .kn-q-peel, .kn-q-in { animation: none; } }`;

/* ── Small parts ── */

function Mono({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("font-mono text-[11px] tracking-[0.08em] whitespace-pre-wrap uppercase", className)}>{children}</p>;
}

function Face({ who, size = 32, className }: { who: string; size?: number; className?: string }) {
  const src = CONFIG.faces[who];
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element -- the kit is framework-neutral; a Next app can pass an optimized URL
    <img src={src} alt="" aria-hidden width={size} height={size} className={cn("flex-none rounded-full bg-[#f2f1ec] ring-2 ring-white", className)} style={{ width: size, height: size }} />
  ) : null;
}

function Mark({ name }: { name: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-[17px] font-semibold tracking-tight">
      <span aria-hidden className="grid size-7 place-items-center rounded-[8px] bg-(--q-hl) text-[#17181a]">
        <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
          <path d="M3.5 5h9M3.5 8h6M3.5 11h9" />
        </svg>
      </span>
      {name}
    </span>
  );
}

/** A round yellow sticker: the page's stamp. */
function Sticker({ big, small, className, tone = "yellow" }: { big: string; small: string; className?: string; tone?: "yellow" | "white" }) {
  return (
    <span aria-hidden className={cn("grid size-[92px] flex-none place-content-center rounded-full text-center sm:size-[108px]", tone === "yellow" ? "bg-(--q-hl)" : "bg-white", LIFT, className)}>
      <span className="text-[21px] leading-none font-bold tracking-[-0.02em] text-[#17181a] sm:text-[24px]">{big}</span>
      <span className="mt-1 font-mono text-[9.5px] tracking-[0.08em] text-(--q-hl-ink) uppercase">{small}</span>
    </span>
  );
}

/** The highlighter pen, drawn. */
function Pen({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 250 46" className={cn("h-auto w-[180px] sm:w-[250px]", className)}>
      <path d="M2 23 L30 14 L30 32 Z" fill="var(--q-hl)" />
      <rect x="30" y="10" width="26" height="26" rx="3" fill="#2a2b2e" />
      <rect x="56" y="6" width="150" height="34" rx="8" fill="#17181a" />
      <rect x="206" y="9" width="40" height="28" rx="6" fill="#2a2b2e" />
      <rect x="64" y="12" width="90" height="4" rx="2" fill="rgb(255 255 255 / 0.18)" />
    </svg>
  );
}

function Buttons({ dark }: { dark?: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5">
      <a href="#pricing" className={cn(buttonClass("primary", "lg"), "max-sm:h-11 max-sm:px-2", dark && "bg-[#17181a] text-white hover:bg-[#2a2b2e]")}>{CONFIG.cta.primary}</a>
      <a href="#transcript" className={cn(buttonClass("secondary", "lg"), "max-sm:h-11 max-sm:px-2 bg-(--q-hl) text-[#17181a] shadow-none hover:bg-(--q-hl) hover:brightness-95 dark:bg-(--q-hl) dark:text-[#17181a] dark:hover:bg-(--q-hl)")}>{CONFIG.cta.secondary}</a>
    </div>
  );
}

/** A section head: mono eyebrow, a two-line 68px heading (second line muted), one sentence on the right. */
function Head({ eyebrow, title, lead, id, tone = "page" }: { eyebrow: string; title: string[]; lead: string; id?: string; tone?: "page" | "dark" | "band" }) {
  const sub = tone === "dark" ? "text-white/60" : tone === "band" ? "text-[#17181a]/62" : "text-muted-foreground";
  return (
    <div className="grid items-end gap-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-14">
      <div className="min-w-0">
        <Mono className={cn("mb-4", tone === "dark" ? "text-white/55" : tone === "band" ? "text-[#5c4a00]" : "text-muted-foreground")}>{eyebrow}</Mono>
        <h2 id={id} className="text-[38px] leading-[1.04] font-medium tracking-[-0.03em] text-balance sm:text-[56px] lg:text-[68px] lg:leading-[1.02] lg:tracking-[-0.035em]">
          {title[0]}
          <br />
          <span className={sub}>{title[1]}</span>
        </h2>
      </div>
      <p className={cn("max-w-[44ch] text-[16px] leading-relaxed sm:text-[17px]", sub)}>{lead}</p>
    </div>
  );
}

/* ── 01 The hero: the printed transcript on the room photo ── */

function TranscriptPage({ lines, marked, onMark, folded, className }: { lines: TranscriptLine[]; marked: string[]; onMark?: (l: TranscriptLine) => void; folded?: boolean; className?: string }) {
  return (
    <div className={cn("relative rounded-[3px] px-6 py-7 sm:px-9 sm:py-8", PAPER, LIFT, className)}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[20px] font-bold tracking-[-0.01em] sm:text-[22px]">{CONFIG.meeting.title}</p>
          <p className={cn("mt-0.5 text-[12px] text-[#63666b]", folded && "font-mono")}>{folded ? "folded at 24:00" : CONFIG.meeting.when}</p>
        </div>
        <span className="flex -space-x-2">
          {Object.keys(CONFIG.faces).map((w) => <Face key={w} who={w} size={30} />)}
        </span>
      </div>
      <ol aria-label={`${CONFIG.meeting.title} transcript`} className="flex flex-col">
        {lines.map((l) => {
          const on = marked.includes(l.at);
          const can = !!l.task && !!onMark;
          const body = (
            <>
              <span className="pt-[3px] font-mono text-[11.5px] text-[#63666b] tabular-nums">{l.at}</span>
              <span className="min-w-0">
                <span className="block text-[12.5px] font-semibold text-[#63666b]">{l.who}</span>
                <span className={cn("text-[15px] leading-[1.5] sm:text-[17px]", on || folded ? "text-[#17181a]" : l.at === lines[0]?.at ? "text-[#17181a]" : "text-[#63666b]")}>
                  <span className={cn("rounded-[2px] px-1 [-webkit-box-decoration-break:clone] [box-decoration-break:clone]", (on || (folded && (l.task || l.question))) && "bg-(--q-hl) text-[#17181a]", "transition-colors duration-(--kn-dur) ease-(--kn-ease-out)")}>{l.text}</span>
                </span>
              </span>
            </>
          );
          return (
            <li key={l.at}>
              {can ? (
                <button type="button" aria-pressed={on} aria-label={`${on ? "Remove highlight from" : "Highlight"} ${l.who} at ${l.at}: ${l.text}`} onClick={() => onMark?.(l)} className="group -mx-2 grid w-[calc(100%+16px)] cursor-pointer grid-cols-[44px_1fr] gap-3 rounded-[6px] px-2 py-2 text-left outline-none transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-[#17181a]/[0.04] focus-visible:ring-2 focus-visible:ring-[#17181a]">
                  {body}
                </button>
              ) : (
                <div className="grid grid-cols-[44px_1fr] gap-3 py-2">{body}</div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function TaskCard({ task, from, fresh, className, style }: { task: { text: string; owner: string; due: string }; from: string; fresh?: boolean; className?: string; style?: CSSProperties }) {
  return (
    <div className={cn("w-[260px] rounded-[12px] p-4 sm:w-[300px] sm:p-[18px]", CARD, LIFT, className)} style={style}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[12px] tabular-nums">from {from}</span>
        {fresh ? <span className="rounded-[5px] bg-(--q-hl) px-[7px] py-[2px] text-[11px] font-medium text-(--q-hl-ink)">New</span> : null}
      </div>
      <p className="mt-2.5 text-[16px] leading-[1.3] font-medium sm:text-[17px]">{task.text}</p>
      <p className="mt-2.5 flex items-center gap-2 text-[13.5px]">
        <Face who={task.owner} size={26} />
        <span className="flex-1 font-medium">{task.owner}</span>
        <span className="text-[#63666b]">{task.due}</span>
      </p>
    </div>
  );
}

function Hero({ marked, onMark }: { marked: string[]; onMark: (l: TranscriptLine) => void }) {
  const tasks = tasksFrom(LINES, marked);
  const last = [...tasks].reverse().find((t) => HERO_LINES.some((l) => l.at === t.from));
  const { n, of } = markCount(LINES, marked);
  return (
    <section aria-labelledby="q-hero" className="relative">
      <div className="mx-auto max-w-[1440px] px-4 pt-10 pb-10 sm:px-8 sm:pt-14 lg:px-16 lg:pt-14 lg:pb-14">
        <Mono className="mb-5 text-muted-foreground">{CONFIG.hero.eyebrow}</Mono>
        <div className="grid items-end gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8">
          <DisplayHeading as="h1" size="2xl" accent="marker" highlight={CONFIG.hero.marker} className="max-w-[7.7em] font-medium [text-wrap:wrap] [--kn-marker:var(--q-hl)] [&_mark]:px-[0.04em] dark:[&_mark]:bg-none dark:[&_mark]:bg-(--q-hl) dark:[&_mark]:text-[#17181a] max-sm:[&_mark]:inline-block">
            {CONFIG.hero.title}
          </DisplayHeading>
          <div className="flex flex-col gap-5 lg:pb-3">
            <p className="text-[17px] leading-relaxed sm:text-[19px]">{CONFIG.hero.lead}</p>
            <Buttons />
          </div>
        </div>
      </div>
      {/* The stage: the room photo, full bleed, with the printed meeting lying on top. */}
      <div id="transcript" className="relative isolate overflow-hidden bg-[#2a2b2e]">
        {/* eslint-disable-next-line @next/next/no-img-element -- the kit is framework-neutral; a Next app can pass an optimized URL */}
        <img src={CONFIG.images.room.src} srcSet={`${CONFIG.images.room.small} 800w, ${CONFIG.images.room.src} 1344w`} sizes="100vw" alt={CONFIG.images.room.alt} className="absolute inset-0 -z-10 size-full object-cover" />
        <div className="relative mx-auto flex max-w-[1440px] flex-col items-center gap-6 px-[18px] pt-6 pb-14 sm:px-8 lg:block lg:h-[780px] lg:px-16 lg:py-0">
          <div className="relative w-full max-w-[540px] lg:absolute lg:top-[90px] lg:left-[490px] lg:w-[540px]">
            <div aria-hidden className={cn("absolute inset-0 translate-x-[44px] translate-y-[10px] rotate-[6deg] rounded-[3px] lg:translate-x-[130px] lg:translate-y-[30px]", PAPER, LIFT)}>
              <p className="px-9 pt-7 text-right font-mono text-[11px] text-[#63666b]">{CONFIG.meeting.page}</p>
            </div>
            <TranscriptPage lines={HERO_LINES} marked={marked} onMark={onMark} className="-rotate-2" />
          </div>
          {last ? (
            <div key={last.from} className="kn-q-peel relative z-10 max-lg:-mt-10 max-lg:mr-1 max-lg:self-end lg:absolute lg:top-[555px] lg:left-[827px]" style={{ "--q-rot": "4deg" } as CSSProperties}>
              <TaskCard task={last} from={last.from} fresh />
            </div>
          ) : (
            <p className="relative z-10 rounded-[12px] bg-white/90 px-4 py-3 text-[13.5px] text-[#17181a] lg:absolute lg:top-[580px] lg:left-[840px]">No line highlighted yet.</p>
          )}
          <Pen className="hidden rotate-[12deg] lg:absolute lg:top-[650px] lg:left-[480px] lg:block" />
          <Sticker big={`${n} of ${of}`} small={n === 1 ? "task" : "tasks"} className="absolute top-12 right-3 z-20 -rotate-[10deg] lg:top-[90px] lg:right-auto lg:left-[1060px]" />
          <Mono className="self-start text-white max-lg:order-first lg:absolute lg:bottom-[32px] lg:left-16">{CONFIG.hero.caption}</Mono>
        </div>
      </div>
      <p className="sr-only" aria-live="polite">{last ? `Task from ${last.from}: ${last.text}, ${last.owner}, ${last.due}.` : "No task yet."}</p>
    </section>
  );
}

/* ── 02 Three lines, three tasks: the threads ── */

const ROW = 64;
const CARD_PITCH = 112;

function Threads({ marked, onMark }: { marked: string[]; onMark: (l: TranscriptLine) => void }) {
  const lines = LINES.filter((l) => l.at !== "10:02" && l.at !== "10:05");
  const withTask = lines.filter((l) => l.task);
  const tasks = tasksFrom(LINES, marked);
  return (
    <div className="relative grid items-start gap-6 lg:grid-cols-[480px_1fr_340px] lg:gap-0">
      <ol aria-label="Lines from Pricing review" className={cn("relative rounded-[3px] px-5 py-4 sm:px-6", PAPER, LIFT, "lg:-rotate-1")}>
        {lines.map((l) => {
          const on = marked.includes(l.at);
          return (
            <li key={l.at} className="flex items-center lg:h-[64px]">
              <button type="button" disabled={!l.task} aria-pressed={l.task ? on : undefined} onClick={() => onMark(l)} className="grid w-full grid-cols-[40px_1fr] gap-3 rounded-[6px] py-1.5 text-left outline-none transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) enabled:cursor-pointer enabled:hover:bg-[#17181a]/[0.04] focus-visible:ring-2 focus-visible:ring-[#17181a] disabled:cursor-default">
                <span className="pt-0.5 font-mono text-[11px] text-[#63666b] tabular-nums">{l.at}</span>
                <span className="min-w-0 text-[14px] leading-snug">
                  <span className="block text-[11.5px] font-semibold text-[#63666b]">{l.who}</span>
                  <span className={cn("rounded-[2px] px-1 [box-decoration-break:clone] transition-colors duration-(--kn-dur) ease-(--kn-ease-out)", on && "bg-(--q-hl)")}>{l.text}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      {/* The threads: drawn only between a marked line and its task card. */}
      <svg aria-hidden viewBox={`0 0 200 ${withTask.length * CARD_PITCH}`} className="hidden h-auto w-full overflow-visible lg:block" preserveAspectRatio="none" style={{ height: withTask.length * CARD_PITCH }}>
        {withTask.map((l, j) => {
          if (!marked.includes(l.at)) return null;
          const i = lines.indexOf(l);
          return <path key={l.at} className="kn-q-in" d={threadPath(i, j, 200, ROW, CARD_PITCH, 16, 0)} vectorEffect="non-scaling-stroke" fill="none" stroke="currentColor" strokeWidth="1.25" strokeDasharray="3 4" />;
        })}
      </svg>
      <ul aria-label="Tasks" className="flex flex-col gap-4 lg:gap-0">
        {withTask.map((l, j) => {
          const t = tasks.find((x) => x.from === l.at);
          return (
            <li key={l.at} className="lg:flex lg:h-[112px] lg:items-center" style={{ "--q-rot": `${[-1.5, 1, -0.5][j] ?? 0}deg` } as CSSProperties}>
              {t ? (
                <TaskCard key={`on-${l.at}`} task={t} from={t.from} className="kn-q-peel w-full sm:w-[320px]" />
              ) : (
                <p className="flex h-[96px] w-full items-center rounded-[12px] border border-dashed border-border px-4 text-[13.5px] text-muted-foreground sm:w-[320px]">Highlight {l.at} to make this a task.</p>
              )}
            </li>
          );
        })}
      </ul>
      <Sticker big={String(tasks.length)} small={tasks.length === 1 ? "task" : "tasks"} className="absolute -top-16 -right-1 z-10 rotate-[8deg] lg:-top-12 lg:right-auto lg:left-[420px]" />
    </div>
  );
}

/* ── 03 The open question, on a dark stage ── */

function OpenQuestion({ chosen, onChoose }: { chosen: string | null; onChoose: (c: string | null) => void }) {
  return (
    <div className="relative flex flex-col gap-4 lg:min-h-[330px]">
      <div className={cn("relative rounded-[12px] p-5 sm:p-6 lg:w-[480px] lg:-rotate-1", CARD, LIFT)}>
        <p className="flex items-center gap-2 text-[13px]">
          <Face who="Ivo" size={26} />
          <span className="font-semibold">Ivo</span>
          <span className="font-mono text-[12px] text-[#63666b]">10:24</span>
        </p>
        <p className="mt-3 text-[22px] leading-tight font-medium tracking-[-0.01em] sm:text-[26px]">So, 15% or two months free?</p>
        <p className="mt-3 flex items-center justify-between gap-3 text-[13px] text-[#63666b]">
          <span>{chosen ? `Decided at 10:40: ${chosen}` : "No reply in the next 18 minutes"}</span>
          <span className={cn("rounded-[5px] px-[7px] py-[2px] text-[11px] font-medium", chosen ? "bg-[#17181a] text-white" : "bg-(--q-hl) text-(--q-hl-ink)")}>{chosen ? "Decided" : "Open"}</span>
        </p>
      </div>
      <div className="rounded-[12px] bg-white/[0.07] p-5 text-white ring-1 ring-white/10 lg:ml-[180px] lg:w-[420px] lg:rotate-1">
        <p className="text-[12.5px] text-white/60">{CONFIG.open.asked}</p>
        <p className="mt-1.5 text-[15px]">“Annual discount: 15% or two months free?”</p>
        <div role="group" aria-label="Answer the open question" className="mt-3 flex flex-wrap gap-2">
          {CONFIG.open.choices.map((c) => (
            <button key={c} type="button" aria-pressed={chosen === c} onClick={() => onChoose(chosen === c ? null : c)} className={cn("h-11 rounded-[8px] px-4 text-[14px] sm:h-8 sm:px-3 sm:text-[13.5px] font-medium outline-none transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) focus-visible:ring-2 focus-visible:ring-white active:scale-[.97]", chosen === c ? "bg-(--q-hl) text-[#17181a]" : "bg-white text-[#17181a] hover:bg-white/90")}>
              {c}
            </button>
          ))}
        </div>
      </div>
      <Sticker big={chosen ? "0" : "1"} small="open" className="absolute -top-10 right-0 rotate-[8deg] lg:top-[-30px] lg:right-[40px]" />
      <p className="sr-only" aria-live="polite">{chosen ? `Decided: ${chosen}.` : ""}</p>
    </div>
  );
}

/* ── 04 The day, folded: four cards, the picked one's notes and its follow-up ── */

const AGENT: Actor[] = [{ id: "quorum", type: "agent", label: "Quorum" } as Actor];

function Day({ chosen, marked }: { chosen: string | null; marked: string[] }) {
  const [pick, setPick] = useState<string>("review");
  const [decisions, setDecisions] = useState<Record<string, ApprovalDecision>>({});
  const m = DAY.find((d) => d.id === pick) ?? DAY[0];
  const tasks = DAY.reduce((s, d) => s + d.tasks, 0);
  const decided = DAY.length;
  const ask: Approval = {
    id: `fu-${m.id}`,
    actor: "quorum",
    title: `Send the ${m.title} follow-up to ${m.id === "customer" ? "Northfield" : "the team"}`,
    detail: m.notes.map(([at, t]) => `${at}  ${t}`).join("\n") + (m.id === "review" && chosen ? `\n10:40  Decided: ${chosen}` : ""),
    task: `${m.title}, ${m.at}`,
    requestedAt: Date.UTC(2026, 10, 25, 23, 59),
    decision: decisions[m.id],
  };
  return (
    <div className="flex flex-col gap-8">
      <div role="radiogroup" aria-label="Meetings today" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
        {DAY.map((d, i) => {
          const on = d.id === pick;
          return (
            <button
              key={d.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setPick(d.id)}
              className={cn("rounded-[10px] p-4 text-left outline-none transition-[transform] duration-(--kn-dur) ease-(--kn-ease-inout) focus-visible:ring-2 focus-visible:ring-[#17181a]", CARD, on ? "shadow-[0_0_0_2px_#17181a,0_12px_32px_rgb(0_0_0/0.14)] dark:shadow-[0_0_0_3px_var(--q-hl),0_12px_32px_rgb(0_0_0/0.3)]" : LIFT)}
              style={{ transform: on ? "none" : `rotate(${[-2, 1.5, -1, 2][i]}deg)` }}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="text-[15px] font-semibold">{d.title}</span>
                <span className="font-mono text-[11px] text-[#63666b] tabular-nums">{d.at}</span>
              </span>
              <span className="mt-2 flex items-start gap-2 text-[13px]">
                <span aria-hidden className="mt-1 size-2 flex-none rounded-full bg-(--q-hl) ring-1 ring-[#5c4a00]/30" />
                {d.decided}
              </span>
              <span className="mt-1.5 block text-[12.5px] text-[#63666b]">
                {d.tasks} {d.tasks === 1 ? "task" : "tasks"}
                {d.id === "review" ? (chosen ? ", 0 open" : `, ${d.open} open question`) : ""}
              </span>
            </button>
          );
        })}
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_440px]">
        <div key={m.id} className="kn-q-in">
          <p className="font-mono text-[11px] tracking-[0.08em] text-muted-foreground uppercase">Summary · {m.title} · {m.at}</p>
          <ol className="mt-3 flex flex-col gap-2">
            {m.notes.map(([at, t]) => (
              <li key={at} className="grid grid-cols-[52px_1fr] gap-3 text-[15px]">
                <span className="font-mono text-[12px] text-muted-foreground tabular-nums">{at}</span>
                <span>{at === "10:24" && chosen ? `15% or two months free: ${chosen}, decided at 10:40` : t}</span>
              </li>
            ))}
          </ol>
          <p className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#17181a] px-3.5 py-2 text-[13px] text-white">
            <span className="font-mono text-(--q-hl)">24:00</span>
            Day folded. {tasks} tasks, {decided + (chosen ? 1 : 0)} decided, {chosen ? 0 : 1} open. {marked.length > 0 ? `${marked.length} highlighted by you.` : ""}
          </p>
        </div>
        <div className={cn("rounded-[14px] p-1", CARD, LIFT)}>
          <ApprovalPrompt approvals={[ask]} actors={AGENT} history={1} live={false} onDecision={(_, dec) => setDecisions((s) => ({ ...s, [m.id]: dec }))} />
        </div>
      </div>
    </div>
  );
}

/* ── 05 Ask the meetings, with the helper card ── */

function Ask() {
  const id = useId();
  const [q, setQ] = useState(SUGGESTED[0]!);
  const [asked, setAsked] = useState(SUGGESTED[0]!);
  const hit = answerFor(asked, ASK);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setAsked(q);
  };
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1fr_400px] lg:gap-16">
      <div className={cn("rounded-[14px] p-4 sm:p-5", CARD, LIFT, "lg:-rotate-[0.6deg]")}>
        <form onSubmit={submit} className="flex items-center gap-2 rounded-[10px] bg-[#f2f1ec] p-1.5 pl-3.5">
          <label htmlFor={id} className="sr-only">Ask your meetings</label>
          <input id={id} value={q} onChange={(e) => setQ(e.target.value)} className="h-9 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-[#63666b]" placeholder="Ask anything that was said" />
          <button type="submit" className={cn(buttonClass("primary", "md"), "bg-[#17181a] text-white")}>Ask</button>
        </form>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {SUGGESTED.map((s) => (
            <button key={s} type="button" onClick={() => { setQ(s); setAsked(s); }} className={cn("rounded-full px-2.5 py-1 text-[12.5px] outline-none transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) focus-visible:ring-2 focus-visible:ring-[#17181a]", asked === s ? "bg-[#17181a] text-white" : "bg-[#f2f1ec] text-[#63666b] hover:text-[#17181a]")}>
              {s}
            </button>
          ))}
        </div>
        <div key={asked} className="kn-q-in mt-5" aria-live="polite">
          {hit ? (
            <>
              <p className="text-[20px] leading-snug font-medium tracking-[-0.01em] sm:text-[22px]">{hit.answer}</p>
              <figure className="mt-3 rounded-[10px] bg-[#f2f1ec] p-3.5">
                <figcaption className="flex items-center gap-2 text-[12.5px] text-[#63666b]">
                  <a href="#transcript" className="font-mono text-[#17181a] underline decoration-[#17181a]/30 underline-offset-2">{hit.quote.at}</a>
                  {hit.quote.who}, {hit.quote.meeting}
                </figcaption>
                <blockquote className="mt-1.5 text-[15px]">
                  <span className="rounded-[2px] bg-(--q-hl) px-1 [box-decoration-break:clone]">{hit.quote.text}</span>
                </blockquote>
              </figure>
            </>
          ) : (
            <p className="text-[15px] text-[#63666b]">No line in today’s meetings says that. Try the owner, a date or a word someone used.</p>
          )}
        </div>
      </div>
      <aside aria-label="Before you record" className="rounded-[14px] bg-[#17181a] p-5 text-white ring-1 ring-white/10 sm:p-6 lg:rotate-1">
        <p className="text-[17px] font-semibold">Before you record</p>
        <dl className="mt-3 flex flex-col">
          {FAQ.map((f) => (
            <div key={f.q} className="border-t border-white/12 py-3">
              <dt className="text-[14.5px] font-medium">{f.q}</dt>
              <dd className="mt-0.5 text-[13.5px] text-white/62">{f.a}</dd>
            </div>
          ))}
        </dl>
      </aside>
    </div>
  );
}

/* ── 06 The price: a receipt for the hours you meet, on the yellow band ── */

function Receipt({ brand }: { brand: string }) {
  const [hours, setHours] = useState<number>(40);
  const r = receiptFor(hours);
  const ref = `Q-2511-${String(hours).padStart(3, "0")}`;
  const usage: [string, string][] = [["meetings", String(r.meetings)], ["tasks from lines", String(r.tasks)], ["open questions", String(r.open)]];
  const charges: [string, string][] = [["hours recorded", `${r.hours} h`], [`first ${FREE_HOURS} h free`, `-${r.free} h`], [`${r.billable} h × ${cents(r.rate)}`, cents(r.total)]];
  const dash = <p aria-hidden className="my-3 w-0 min-w-full overflow-hidden font-mono text-[11px] whitespace-nowrap text-[#99998f]">{"- ".repeat(40)}</p>;
  const pick = (i: number) => setHours(HOURS[(i + HOURS.length) % HOURS.length]!);
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = HOURS.indexOf(hours as (typeof HOURS)[number]);
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (i + step + HOURS.length) % HOURS.length;
    pick(next);
    e.currentTarget.querySelectorAll<HTMLButtonElement>("[role=radio]")[next]?.focus();
  };
  return (
    <div className="relative mx-auto w-full max-w-[400px] lg:mx-0 lg:rotate-[2deg]">
      {/* The paper hangs in teeth at the bottom: points down, the band showing between them. The shadow is a filter on a wrapper, so the teeth cast it too. */}
      <div className="[filter:drop-shadow(0_12px_18px_rgb(0_0_0/0.13))]">
      <div className={cn("relative px-6 pt-6 pb-8 font-mono text-[13px] text-[#17181a] [mask:linear-gradient(#000,#000)_top/100%_calc(100%-10px)_no-repeat,conic-gradient(from_-45deg_at_bottom,#000_90deg,#0000_0)_bottom/14px_10px_repeat-x]", PAPER)}>
        <p className="text-center text-[14px] tracking-[0.3em]">{brand.toUpperCase()}</p>
        <p className="mt-1 text-center text-[11px] text-[#63666b]">one month · team of 8</p>
        {dash}
        <dl className="flex flex-col gap-1.5">
          {usage.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4">
              <dt>{k}</dt>
              <dd className="tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
        {dash}
        <p id="q-hours" className="text-center text-[11px] tracking-[0.12em] text-[#63666b] uppercase">Hours you meet a month</p>
        {/* The hours choice, printed: three options, the picked one punched through. A real radio group with arrow keys. */}
        <div role="radiogroup" aria-labelledby="q-hours" onKeyDown={onKey} className="mt-1.5 grid grid-cols-3">
          {HOURS.map((h) => {
            const on = h === hours;
            return (
              <button key={h} type="button" role="radio" aria-checked={on} tabIndex={on ? 0 : -1} onClick={() => setHours(h)} className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-[4px] text-[13px] outline-none transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-[#17181a]/[0.05] focus-visible:ring-2 focus-visible:ring-[#17181a] sm:h-9">
                <span aria-hidden className={cn("grid size-[15px] place-items-center rounded-full border-[1.5px] border-[#17181a] transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out)", on && "bg-[#17181a]")}>
                  {on ? <span className="size-[5px] rounded-full bg-(--q-paper)" /> : null}
                </span>
                <span className={cn("tabular-nums", on ? "font-semibold" : "text-[#63666b]")}>{h} h</span>
              </button>
            );
          })}
        </div>
        {dash}
        <dl className="flex flex-col gap-1.5" aria-live="polite">
          {charges.map(([k, v], i) => (
            <div key={i} className={cn("flex justify-between gap-4", i === 1 && "text-[#63666b]")}>
              <dt>{k}</dt>
              <dd className="tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
        <div aria-hidden className="mt-3.5 h-[5px] border-y-[1.5px] border-[#17181a]" />
        <div className="mt-2.5 flex items-baseline justify-between gap-4">
          <span className="text-[13px] tracking-[0.12em]">TOTAL</span>
          <span className="text-right">
            <span className="text-[28px] leading-none font-semibold tracking-[-0.02em] tabular-nums">{cents(r.total)}</span>
            <span className="block text-[11px] text-[#63666b]">per month</span>
          </span>
        </div>
        <p className="mt-5 text-center text-[11px] tracking-[0.14em] text-[#63666b] uppercase">Thank you · meet less, decide more</p>
        <div aria-hidden className="mx-auto mt-3 flex h-9 w-[180px] items-stretch justify-center gap-[2px]">
          {barcode(`${brand}${ref}`).map((w, i) => (
            <span key={i} className={i % 2 ? "bg-transparent" : "bg-[#17181a]"} style={{ width: w * 1.5 }} />
          ))}
        </div>
        <p className="mt-1 text-center text-[10.5px] tracking-[0.18em] text-[#63666b]">REF {ref}</p>
        {/* The stub: torn off along the perforation, with the stamped button. */}
        <div className="-mx-6 mt-5 border-t-2 border-dotted border-[#17181a]/25 px-6 pt-5">
          <a href="#pricing" className="block -rotate-[1.2deg] rounded-[6px] border-2 border-[#17181a] py-3 text-center text-[14px] font-semibold tracking-[0.22em] text-[#17181a] uppercase shadow-[inset_0_0_0_3px_var(--q-paper),inset_0_0_0_4.5px_#17181a] outline-none transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-[#17181a] hover:text-white hover:shadow-none focus-visible:ring-2 focus-visible:ring-[#17181a] focus-visible:ring-offset-2 active:scale-[.98]">
            Start recording
          </a>
        </div>
      </div>
      </div>
      <Sticker big={money(r.total)} small="per month" tone="white" className="absolute -top-8 -right-4 rotate-[10deg] sm:-right-10" />
    </div>
  );
}

/* ── 07 The closing: the room at night, the day folded ── */

function Closing({ chosen }: { chosen: string | null }) {
  const done = [
    { t: "Annual toggle shipped", on: true },
    { t: "Pricing copy final", on: true },
    { t: `${chosen ?? "15%"} chosen at 10:40`, on: true },
    { t: "Terms sent", on: true },
  ];
  const n = done.filter((d) => d.on).length;
  return (
    <section aria-labelledby="q-closing" className="relative isolate overflow-hidden bg-[#0d0e10] text-white">
      {/* eslint-disable-next-line @next/next/no-img-element -- the kit is framework-neutral; a Next app can pass an optimized URL */}
      <img src={CONFIG.images.night.src} srcSet={`${CONFIG.images.night.small} 800w, ${CONFIG.images.night.src} 1344w`} sizes="100vw" alt={CONFIG.images.night.alt} className="absolute inset-0 -z-10 size-full object-cover" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-black/20" />
      <div className="relative mx-auto max-w-[1440px] px-4 pt-16 pb-0 sm:px-8 lg:h-[1140px] lg:px-16 lg:pt-24">
        <Mono className="mb-5 text-white/75">{CONFIG.closing.eyebrow}</Mono>
        <h2 id="q-closing" className="text-[42px] leading-[1] font-medium tracking-[-0.04em] sm:text-[84px] lg:text-[112px]">
          {CONFIG.closing.title[0]}
          <br />
          <span className="text-white/55">{CONFIG.closing.title[1]}</span>
        </h2>
        <div className="mt-10">
          <Buttons dark />
        </div>
        <div className="relative mt-12 flex flex-col items-center gap-5 lg:absolute lg:top-[470px] lg:right-16 lg:mt-0 lg:block lg:w-[460px]">
          <TranscriptPage lines={LINES.filter((l) => l.task || l.question)} marked={[]} folded className="w-full max-w-[440px] lg:rotate-[3deg]" />
          <div className={cn("z-10 w-[270px] -rotate-2 rounded-[12px] p-4 max-lg:-mt-12 max-lg:self-start lg:absolute lg:top-[40px] lg:-left-[300px]", CARD, LIFT)}>
            <p className="text-[12.5px] text-[#63666b]">This meeting</p>
            <ul className="mt-2 flex flex-col gap-1.5 text-[13.5px]">
              {done.map((d) => (
                <li key={d.t} className="flex items-center gap-2">
                  <span aria-hidden className={cn("grid size-4 place-items-center rounded-[4px]", d.on ? "bg-[#17181a] text-white" : "ring-1 ring-[#17181a]/30")}>
                    {d.on ? (
                      <svg viewBox="0 0 16 16" className="size-3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 8.5l2.5 2.5 5-5.5" /></svg>
                    ) : null}
                  </span>
                  <span className={cn(!d.on && "text-[#63666b]")}>{d.t}</span>
                </li>
              ))}
            </ul>
          </div>
          <Sticker big={`${n} of 4`} small="done" className="absolute -top-8 right-2 rotate-[8deg] lg:-top-10 lg:-right-8" />
        </div>
        {/* The giant closing line: the minute the day folds, on a highlighter swipe, cropped by the bottom edge. */}
        <p aria-hidden className="pointer-events-none relative mt-10 -mb-[0.2em] text-[44vw] leading-[0.82] font-medium tracking-[-0.06em] select-none lg:absolute lg:bottom-[-58px] lg:left-10 lg:mt-0 lg:mb-0 lg:text-[380px]">
          <span className="relative">
            <span aria-hidden className="absolute inset-x-[-0.03em] top-[52%] bottom-[2%] -z-10 -rotate-[0.6deg] bg-(--q-hl)" />
            {CONFIG.closing.giant}
          </span>
        </p>
      </div>
    </section>
  );
}

/* ── The page ── */

export interface MeetingNotesLandingTemplateProps {
  /** Product name in the header, the receipt and the footer. Default CONFIG.brand ("Quorum"). */
  brand?: string;
  /** The highlighter colour, the page's one accent. Default CONFIG.highlighter (yellow). */
  accent?: string;
  /** "auto" (default) follows the host page's theme; "light" or "dark" keeps one. The photo stages look the same in both. */
  theme?: "auto" | "light" | "dark";
  className?: string;
}

export function MeetingNotesLandingTemplate({ brand = CONFIG.brand, accent = CONFIG.highlighter, theme = "auto", className }: MeetingNotesLandingTemplateProps) {
  const [marked, setMarked] = useState<string[]>(["10:14"]);
  const [chosen, setChosen] = useState<string | null>(null);
  const onMark = (l: TranscriptLine) => setMarked((m) => toggleMark(m, l));
  return (
    <div
      data-palette="meeting-notes-landing"
      data-theme={theme === "auto" ? undefined : theme}
      className={cn("relative isolate w-full overflow-x-clip bg-background font-[family-name:var(--q-font)] text-foreground", theme === "dark" && "dark", className)}
      style={{ "--q-hl": accent, "--q-hl-ink": CONFIG.highlighterInk, "--q-font": "'Helvetica Neue', Helvetica, ui-sans-serif, system-ui, 'Segoe UI', Arial, sans-serif", "--kn-accent": "var(--primary)" } as CSSProperties}
    >
      <style href="kn-palette-meeting-notes-landing" precedence="default">{PALETTE_CSS}</style>
      <style>{CSS}</style>
      <SiteHeader brand={<Mark name={brand} />} brandLabel={brand} nav={CONFIG.nav} signIn={{ label: "Sign in", href: "#" }} cta={{ label: CONFIG.cta.primary, href: "#pricing" }} />
      <main>
        <Hero marked={marked} onMark={onMark} />

        <section id="tasks" aria-labelledby="q-threads" className="mx-auto max-w-[1440px] px-4 py-20 sm:px-8 lg:px-16 lg:py-[104px]">
          <Head id="q-threads" {...CONFIG.threads} />
          <div className="mt-14 lg:mt-16">
            <Threads marked={marked} onMark={onMark} />
          </div>
        </section>

        <section aria-labelledby="q-open" className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-16">
          <div className="grid gap-10 rounded-[28px] bg-(--q-stage) p-6 text-white sm:p-10 lg:grid-cols-[minmax(0,1fr)_560px] lg:rounded-[36px] lg:p-16">
            <div>
              <Mono className="mb-4 text-white/55">{CONFIG.open.eyebrow}</Mono>
              <h2 id="q-open" className="text-[38px] leading-[1.04] font-medium tracking-[-0.03em] sm:text-[56px] lg:text-[60px] lg:leading-[1.02] lg:tracking-[-0.035em]">
                {CONFIG.open.title[0]}
                <br />
                <span className="text-white/60">{CONFIG.open.title[1]}</span>
              </h2>
              <p className="mt-5 max-w-[40ch] text-[16px] leading-relaxed text-white/60 sm:text-[17px]">{CONFIG.open.lead}</p>
            </div>
            <OpenQuestion chosen={chosen} onChoose={setChosen} />
          </div>
        </section>

        <section id="day" aria-labelledby="q-day" className="mx-auto max-w-[1440px] px-4 py-20 sm:px-8 lg:px-16 lg:py-[104px]">
          <Head id="q-day" {...CONFIG.day} />
          <div className="mt-12 rounded-[28px] bg-(--q-tray) p-5 sm:p-8 lg:mt-14 lg:rounded-[36px] lg:p-12">
            <Day chosen={chosen} marked={marked} />
          </div>
        </section>

        <section id="search" aria-labelledby="q-ask" className="mx-auto max-w-[1440px] px-4 pb-20 sm:px-8 lg:px-16 lg:pb-[104px]">
          <Head id="q-ask" {...CONFIG.ask} />
          <div className="mt-12 lg:mt-14">
            <Ask />
          </div>
        </section>

        <section id="pricing" aria-labelledby="q-price" className="bg-(--q-hl) text-[#17181a]">
          <div className="relative mx-auto grid max-w-[1440px] items-center gap-14 px-4 py-20 sm:px-8 lg:grid-cols-[minmax(0,1fr)_440px] lg:px-16 lg:py-24">
            <div>
              <Mono className="mb-4 text-(--q-hl-ink)">{CONFIG.price.eyebrow}</Mono>
              <h2 id="q-price" className="text-[38px] leading-[1.04] font-medium tracking-[-0.03em] sm:text-[56px] lg:text-[60px] lg:leading-[1.02] lg:tracking-[-0.035em]">
                {CONFIG.price.title[0]}
                <br />
                <span className="text-[#17181a]/62">{CONFIG.price.title[1]}</span>
              </h2>
              <p className="mt-5 max-w-[40ch] text-[16px] leading-relaxed text-[#17181a]/70 sm:text-[17px]">{CONFIG.price.lead}</p>
              <Pen className="mt-14 hidden rotate-[8deg] lg:block" />
            </div>
            <Receipt brand={brand} />
          </div>
        </section>
      </main>
      <Closing chosen={chosen} />
      <footer className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-7 text-[13.5px] sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-16">
        <div className="flex items-center gap-6">
          <Mark name={brand} />
          {CONFIG.footer.links.map((l) => (
            <a key={l} href="#" className="text-muted-foreground transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:text-foreground">
              {l}
            </a>
          ))}
        </div>
        <p className="text-muted-foreground">{CONFIG.footer.note}</p>
      </footer>
    </div>
  );
}

export default MeetingNotesLandingTemplate;
