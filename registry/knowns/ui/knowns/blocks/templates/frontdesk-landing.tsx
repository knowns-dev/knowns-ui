"use client";
/** @registry name="template-frontdesk-landing" type="block" title="Frontdesk AI receptionist landing page" description="A landing page for a made-up AI receptionist for local service businesses. Pick your trade in the hero and the same call is answered, booked and filed across the page: a live call transcript that becomes a booking, a day that fills itself, a review reply you approve, usage pricing and a night closing. Light and dark." */

/**
 * FrontdeskLandingTemplate: "Never lose a job to a missed call."
 *
 * One chain: the trade picked in the hero (`tradeId`) sets the caller, the job, the day and the price example, so
 * every section is about the same shop. The hero call becomes the booking in section 2, the booking appears in the
 * day in section 3, and the review in section 4 is the one that job leaves behind. All copy is in CONFIG. Nothing
 * animates on first render except the live voice strip in the hero (a running signal, paused offscreen); the closing
 * heading inks itself in letter by letter when it enters; state changes use the house tokens and honour reduced motion.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { MotionStyle, SwapText, stagger, usePlay } from "@/registry/knowns/lib/knowns/motion";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { SegmentedControl } from "../../segmented-control";
import { Slider } from "../../slider";
import { buttonClass } from "../../button";

/* ── Everything a buyer edits ── */

type TradeId = "plumbing" | "salon" | "dental" | "auto";

interface Trade {
  id: TradeId;
  label: string;
  business: string;
  caller: string;
  need: string;
  job: string;
  when: string;
  estimate: string;
  address: string;
  staff: string;
  review: string;
  avatar: string;
  phone: string;
  visits: string;
  jobId: string;
  photo: string;
  photoLine: string;
}

const TRADES: Trade[] = [
  {
    id: "plumbing",
    label: "Plumbing",
    business: "Cedar Plumbing",
    caller: "Maya Okafor",
    need: "Water is leaking under the kitchen sink.",
    job: "Kitchen sink leak",
    when: "Tue 9:40",
    estimate: "$180",
    address: "14 Cedar Row",
    staff: "Ivo",
    review: "Ivo found the leak in ten minutes and the price did not move. Booking was one call.",
    avatar: "maya-okafor",
    phone: "(415) 555-0142",
    visits: "3rd visit this year",
    jobId: "4821",
    photo: "/demo/frontdesk/trade-plumbing.webp",
    photoLine: "A leak under the sink, booked before the van leaves the drive.",
  },
  {
    id: "salon",
    label: "Salon",
    business: "Foxtail Salon",
    caller: "Noor Haddad",
    need: "Can I get a balayage and a trim this weekend?",
    job: "Balayage + trim",
    when: "Sat 11:00",
    estimate: "$240",
    address: "3 Mill Lane",
    staff: "Lena",
    review: "They had my usual color on file and a chair ready. I did not explain anything twice.",
    avatar: "noor-haddad",
    phone: "(415) 555-0188",
    visits: "Every 6 weeks",
    jobId: "1174",
    photo: "/demo/frontdesk/trade-salon.webp",
    photoLine: "A color appointment held while the chair is still full.",
  },
  {
    id: "dental",
    label: "Dental",
    business: "Northgate Dental",
    caller: "Ivo Brandt",
    need: "I chipped a molar and it hurts when I bite.",
    job: "Emergency exam",
    when: "Mon 8:20",
    estimate: "$150",
    address: "88 Northgate",
    staff: "Ana",
    review: "I called at seven in the morning and had an appointment before eight. That never happens.",
    avatar: "ivo-brandt",
    phone: "(415) 555-0131",
    visits: "New patient",
    jobId: "9053",
    photo: "/demo/frontdesk/trade-dental.webp",
    photoLine: "A chipped tooth at 07:10, in a chair by 08:20.",
  },
  {
    id: "auto",
    label: "Auto",
    business: "Kiln Auto",
    caller: "Lena Fischer",
    need: "The brakes are grinding, can someone look today?",
    job: "Pads + rotors",
    when: "Wed 15:00",
    estimate: "$310",
    address: "5 Kiln Yard",
    staff: "Theo",
    review: "They texted the estimate, I approved it from my phone, and the car was ready after lunch.",
    avatar: "lena-fischer",
    phone: "(415) 555-0176",
    visits: "2nd visit",
    jobId: "2260",
    photo: "/demo/frontdesk/trade-auto.webp",
    photoLine: "Brakes grinding at breakfast, on the lift after lunch.",
  },
];

const CONFIG = {
  brand: "Frontdesk",
  nav: [
    { label: "The morning", href: "#queue" },
    { label: "The day", href: "#day" },
    { label: "Trades", href: "#trades" },
    { label: "Pricing", href: "#price" },
  ],
  cta: { primary: "Start free", secondary: "Hear a call" },
  hero: {
    lead: "Frontdesk answers the shop phone, books the job and writes the customer record, so you can stay under the car, in the chair or with the next patient.",
    pick: "Your trade",
    evidence: "Answered in two rings. Booked and filed in 46 seconds.",
  },
  queue: {
    title: "The whole morning, answered.",
    lead: "Five calls before nine. Frontdesk answered four, called one back, and every one of them has a record you can open.",
    evidence: "Every call ends with a job, a text or a callback. Nothing sits in a voicemail box.",
  },
  day: {
    title: "A day that fills itself.",
    lead: "Open the morning and the work is already on it. Tap a row to see what Frontdesk wrote down before you picked up a wrench.",
  },
  reviews: {
    title: "Follow up until the review lands.",
    lead: "Frontdesk drafts the reply from the job notes. You read it, change a word if you want, then approve it.",
  },
  proof: {
    quote: "We used to lose three calls a day to the truck. Now I find out about the leak job from the calendar.",
    name: "Marta Reyes",
    role: "Owner, Reyes Heating",
    stats: [
      { value: "92%", label: "of calls answered live" },
      { value: "1,148", label: "jobs booked last month" },
      { value: "38%", label: "fewer no-shows" },
    ],
  },
  price: {
    title: "One price. Per booked job.",
    lead: "The first 20 booked jobs each month are free. After that it is $4 a job, capped at $199, so a busy month never surprises you.",
    base: 0,
    freeJobs: 20,
    perJob: 4,
    cap: 199,
  },
  closing: {
    title: "Your next call is already answered.",
    lead: "Set it up once. It answers while you work, and the calendar is full when you look.",
  },
  footer: ["How it works", "Pricing", "Customers", "Privacy", "Terms"],
} as const;

/* ── Tokens ── */

const PALETTE_CSS = `
[data-palette="frontdesk"] { --kn-accent: #c2410c; --kn-accent-foreground: #fff7ed; }
.dark [data-palette="frontdesk"]:not([data-theme="light"]), [data-palette="frontdesk"][data-theme="dark"] { --kn-accent: #fb923c; --kn-accent-foreground: #1c1917; }
`;

const accentText = "text-[color:var(--kn-accent,var(--primary))]";

/* ── Small pieces ── */

function Mark({ className }: { className?: string }) {
  return <img src="/demo/frontdesk/logo.png" alt="" aria-hidden="true" className={cn("size-7 shrink-0 rounded-[7px] object-cover", className)} />;
}

const SEQ_CSS = `
@keyframes fd-seq { from { opacity: 0; transform: translateY(10px); } }
[data-fd-seq] > * { animation: fd-seq var(--kn-dur) var(--kn-ease-out) both; }
[data-fd-seq] > *:nth-child(2) { animation-delay: var(--kn-dur-fast); }
[data-fd-seq] > *:nth-child(3) { animation-delay: calc(var(--kn-dur-fast) * 2); }
@media (prefers-reduced-motion: reduce) { [data-fd-seq] > * { animation: none; } }
`;

const HERO_CSS = `
@keyframes fd-hero-frame { from { opacity: 0; transform: scale(.985); } }
[data-hero-in] { animation: fd-hero-frame var(--kn-dur-slow) var(--kn-ease-out) both; }
@keyframes fd-hero { from { opacity: 0; transform: translateY(24px); } }
[data-hero-in] > * { animation: fd-hero var(--kn-dur-slow) var(--kn-ease-out) both; }
[data-hero-in] > *:nth-child(2) { animation-delay: var(--kn-dur-fast); }
[data-hero-in] > *:nth-child(3) { animation-delay: calc(var(--kn-dur-fast) * 2); }
[data-hero-in] > *:nth-child(4) { animation-delay: calc(var(--kn-dur-fast) * 3); }
[data-hero-in] > *:nth-child(5) { animation-delay: calc(var(--kn-dur-fast) * 4); }
[data-hero-in] > *:nth-child(6) { animation-delay: calc(var(--kn-dur-fast) * 5); }
@media (prefers-reduced-motion: reduce) { [data-hero-in], [data-hero-in] > * { animation: none; } }
`;

const REVEAL_CSS = `
[data-reveal] { opacity: 0; transform: translateY(48px); }
[data-reveal].is-in { opacity: 1; transform: none; transition: opacity var(--kn-dur-travel) var(--kn-ease-out), transform var(--kn-dur-travel) var(--kn-ease-out); }
[data-reveal][data-rv="1"].is-in { transition-delay: var(--kn-dur-fast); }
[data-reveal][data-rv="2"].is-in { transition-delay: calc(var(--kn-dur-fast) * 2); }
@media (prefers-reduced-motion: reduce) { [data-reveal], [data-reveal].is-in { opacity: 1; transform: none; transition: none; } }
`;

const DAY_CSS = `
@keyframes fd-now { from { opacity: 0; } }
[data-fd-now] { animation: fd-now var(--kn-dur-slow) var(--kn-ease-out) both; }
@media (prefers-reduced-motion: reduce) { [data-fd-now] { animation: none; } }
[data-still] [data-hero-in], [data-still] [data-hero-in] > *, [data-still] [data-fd-seq] > *, [data-still] [data-fd-now] { animation: none; }
`;

/** The closing heading inks itself in: each character runs ghost -> accent -> ink, one after the next. */
const SWEEP_CSS = `
@keyframes fd-sweep {
  from { color: color-mix(in oklab, var(--foreground) 14%, transparent); }
  38% { color: var(--kn-accent, var(--primary)); }
  to { color: var(--foreground); }
}
[data-sweep-char] { color: color-mix(in oklab, var(--foreground) 14%, transparent); }
.is-in [data-sweep-char] { animation: fd-sweep var(--kn-dur-slow) var(--kn-ease-out) both; animation-delay: calc(var(--i, 0) * (var(--kn-dur-fast) / 8)); }
@media (prefers-reduced-motion: reduce) { .is-in [data-sweep-char] { animation: none; color: inherit; } }
[data-still] [data-sweep-char] { color: inherit; }
`;

/** The still frame a showcase shot asks for: no entrance, no reveal, everything in place. */
function stillWanted() {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get("still") === "1";
}

const STOPS = [
  { id: "top", time: "06:40", label: "The first call" },
  { id: "queue", time: "07:58", label: "The morning" },
  { id: "day", time: "09:30", label: "The day" },
  { id: "trades", time: "11:00", label: "The trades" },
  { id: "reviews", time: "15:20", label: "The review" },
  { id: "price", time: "17:40", label: "The bill" },
];

/** The day, as a sticky rail: the current section is marked as you scroll. */
function Rail() {
  const [active, setActive] = useState("top");
  useEffect(() => {
    const els = STOPS.map((s) => document.getElementById(s.id)).filter((el): el is HTMLElement => Boolean(el));
    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        const on = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (on[0]) setActive(on[0].target.id);
      },
      { rootMargin: "-42% 0px -52% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return (
    <nav aria-label="The day" className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur">
      <div className="mx-auto flex max-w-[1200px] items-center gap-5 overflow-x-auto px-4 py-2.5 sm:px-8">
        {STOPS.map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            aria-current={active === s.id ? "true" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-2 font-mono text-[10.5px] tracking-[0.06em] uppercase transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out)",
              active === s.id ? "text-foreground" : "text-muted-foreground hover:text-foreground",
              focusRing,
            )}
          >
            <span aria-hidden="true" className={cn("size-1.5 rounded-full transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out)", active === s.id ? "bg-[color:var(--kn-accent,var(--primary))]" : "bg-border")} />
            <span className="tabular-nums">{s.time}</span>
            <span className="hidden normal-case tracking-normal text-[11px] text-muted-foreground sm:inline">{s.label}</span>
          </a>
        ))}
      </div>
    </nav>
  );
}

function Header({ trade }: { trade: Trade }) {
  return (
    <header className="border-b border-border bg-background">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center gap-6 px-4 sm:px-8">
        <a href="#top" className={cn("flex items-center gap-2 text-[15px] font-semibold tracking-[-0.01em]", focusRing)}>
          <Mark />
          {CONFIG.brand}
        </a>
        <nav aria-label="Primary" className="ml-2 hidden items-center gap-5 md:flex">
          {CONFIG.nav.map((item) => (
            <a key={item.href} href={item.href} className={cn("text-[13.5px] text-muted-foreground transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:text-foreground", focusRing)}>
              {item.label}
            </a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <a href="#price" className={cn("hidden text-[13.5px] text-muted-foreground hover:text-foreground sm:inline", focusRing)}>
            Sign in
          </a>
          <a href="#price" className={cn(buttonClass("primary", "sm"), "rounded-full")}>
            {CONFIG.cta.primary}
          </a>
        </div>
      </div>
      <p className="sr-only">{trade.business}</p>
    </header>
  );
}

function Line({ at, who, children }: { at: string; who: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[58px_1fr] gap-2">
      <span className="pt-0.5 font-mono text-[10.5px] tabular-nums text-muted-foreground">{at}</span>
      <p className="text-[12.5px] leading-5">
        <span className="mr-1.5 text-[10.5px] font-medium tracking-[0.04em] text-muted-foreground uppercase">{who}</span>
        {children}
      </p>
    </div>
  );
}

/** A speech-like loudness at t seconds (0 to 1): syllables inside phrases, with a short pause between phrases.
 *  Local to this page, so the Free template carries no Pro illustration dependency. */
function voiceAt(t: number): number {
  const phrase = t % 3.4;
  const gate = phrase < 2.5 ? Math.min(1, phrase / 0.22) : Math.max(0, 1 - (phrase - 2.5) / 0.28);
  const syllable = Math.abs(Math.sin(t * 12.9) * Math.cos(t * 3.1 + 0.6));
  return Math.min(1, 0.14 + 0.86 * gate * (0.22 + 0.78 * syllable));
}

/**
 * The voice on the line as an ordered-dither strip: each column is a bar drawn in Bayer cells, and the heights
 * follow the kit's speech envelope, so the strip reads as someone talking. It is a live signal (the progress
 * kind), so it runs while the card is on screen, pauses offscreen, and draws one still frame under reduced motion
 * or ?still=1. Canvas, no layout animation.
 */
function DitherVoice({ className, height = 36, playing = true }: { className?: string; height?: number; playing?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    const CELL = 3;
    const reduced = (typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) || stillWanted();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let w = 0;
    let h = 0;
    let cols = 0;
    let rows = 0;
    let raf = 0;
    let visible = true;
    let started = -1;
    const fit = () => {
      const r = canvas.getBoundingClientRect();
      w = r.width;
      h = r.height;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.max(1, Math.floor(w / CELL));
      rows = Math.max(1, Math.floor(h / CELL));
    };
    const draw = (at: number) => {
      if (started < 0) started = at;
      const t = (at - started) / 1000;
      const color = getComputedStyle(canvas).getPropertyValue("--kn-accent").trim() || "#c2410c";
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = color;
      for (let x = 0; x < cols; x++) {
        const level = voiceAt(t + x * 0.045) * rows;
        for (let y = 0; y < rows; y++) {
          const cover = level - (rows - y - 1);
          if (cover <= 0) continue;
          if (cover < 1 && cover * 16 < BAYER[(y % 4) * 4 + (x % 4)]!) continue;
          ctx.globalAlpha = cover >= 1 ? 0.95 : 0.6;
          ctx.fillRect(x * CELL, y * CELL, CELL - 1, CELL - 1);
        }
      }
      ctx.globalAlpha = 1;
    };
    const loop = (at: number) => {
      draw(at);
      raf = visible ? requestAnimationFrame(loop) : 0;
    };
    fit();
    draw(0);
    if (!reduced && playing) raf = requestAnimationFrame(loop);
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(() => { fit(); draw(performance.now()); }) : null;
    ro?.observe(canvas);
    const io = typeof IntersectionObserver === "function" ? new IntersectionObserver((entries) => {
      visible = Boolean(entries[0]?.isIntersecting);
      if (visible && !reduced && !raf) raf = requestAnimationFrame(loop);
      if (!visible && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    }) : null;
    io?.observe(canvas);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      ro?.disconnect();
      io?.disconnect();
    };
  }, [playing]);
  return <canvas ref={ref} aria-hidden="true" style={{ height }} className={cn("block w-full", className)} />;
}

function CallCard({ trade }: { trade: Trade }) {
  const [seq, setSeq] = useState(0);
  const prev = useRef(trade.id);
  useEffect(() => {
    if (prev.current !== trade.id) {
      prev.current = trade.id;
      setSeq((n) => n + 1);
    }
  }, [trade.id]);
  const delays = stagger(2, "first");
  return (
    <div className="rounded-2xl border border-border bg-card p-3 shadow-[0_30px_60px_-30px_rgb(0_0_0/.55)]">
      <div className="rounded-xl bg-background p-3">
        <div className="flex items-center justify-between text-[10.5px]">
          <span className="flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-300">
            <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
            Answered
          </span>
          <span className="font-mono tabular-nums text-muted-foreground">07:58 · 0:46</span>
        </div>
        <div className="mt-2.5 flex items-center gap-2">
          <img src={`/demo/avatars/${trade.avatar}.svg`} alt="" className="size-8 shrink-0 rounded-full bg-muted" />
          <div className="min-w-0 leading-tight">
            <p className="truncate text-[13px] font-semibold">{trade.caller}</p>
            <p className="truncate text-[10.5px] text-muted-foreground">{trade.phone} · {trade.visits}</p>
          </div>
        </div>
        <div key={`${trade.id}-${seq}`} data-fd-seq={seq > 0 ? "" : undefined}>
          <DitherVoice className="mt-3" />
          <div className="mt-3 space-y-1.5 border-t border-border pt-2.5" style={{ animationDelay: `${delays[0]}ms` }}>
            <Line at="07:58:12" who="Caller">{trade.need}</Line>
            <Line at="07:58:19" who="Frontdesk">I can get {trade.staff} out {trade.when.split(" ")[0]} at {trade.when.split(" ")[1]}. Does that work?</Line>
            <Line at="07:58:26" who="Caller">Yes, that works.</Line>
            <Line at="07:58:31" who="Frontdesk">Booked. I am texting you the address and the gate code.</Line>
          </div>
          <div className="mt-3 rounded-lg border border-border p-2.5" style={{ animationDelay: `${delays[1]}ms` }}>
            <p className="font-mono text-[10px] tracking-[0.06em] text-muted-foreground uppercase">Booked</p>
            <p className="mt-0.5 text-[12.5px] font-semibold">{trade.job} · {trade.when} · {trade.estimate}</p>
            <p className="mt-0.5 text-[10.5px] text-muted-foreground">Job #{trade.jobId} · written to {trade.business}</p>
          </div>
        </div>
        <p className="mt-2.5 flex items-center justify-between text-[10px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <span className="size-1 rounded-full bg-emerald-500" aria-hidden="true" />
            Text sent 07:58:31
          </span>
          <span>Transcript saved</span>
        </p>
      </div>
    </div>
  );
}

function SectionHead({ title, lead, id, time, phase, rv = 0 }: { title: ReactNode; lead: string; id?: string; time?: string; phase?: string; rv?: number }) {
  return (
    <div data-rv={rv} className="max-w-[640px]">
      {time && (
        <p className="mb-5 flex items-center gap-3 border-t border-border pt-3 font-mono text-[10.5px] tracking-[0.08em] text-muted-foreground uppercase">
          <span className="tabular-nums">{time}</span>
          <span aria-hidden="true" className="h-px w-8 bg-border" />
          <span>{phase}</span>
        </p>
      )}
      <h2 id={id} className="text-balance text-[36px] leading-[1.02] font-semibold tracking-[-0.04em] sm:text-[56px]">
        {title}
      </h2>
      <p className="mt-4 max-w-[52ch] text-[15px] leading-7 text-muted-foreground">{lead}</p>
    </div>
  );
}

/** One heading, split into characters so the colour sweep can run through them in order. */
function SweepHeading({ text, className }: { text: string; className?: string }) {
  return (
    <h2 aria-label={text} className={className}>
      <span aria-hidden="true">
        {Array.from(text).map((ch, i) => (
          <span key={i} data-sweep-char="" style={{ "--i": i } as CSSProperties}>
            {ch}
          </span>
        ))}
      </span>
    </h2>
  );
}

/* ── Sections ── */

function Hero({ trade, onTrade }: { trade: Trade; onTrade: (id: TradeId) => void }) {
  return (
    <section id="top" className="relative overflow-hidden border-b border-border">
      <img src="/demo/frontdesk/bench-phone.webp" alt="A cream telephone on a worn wooden workbench, the receiver off the hook" className="absolute inset-0 size-full object-cover object-[68%_50%]" />
      <div className="relative mx-auto flex max-w-[1200px] items-stretch px-4 sm:px-8">
        <div className="my-8 w-full max-w-[680px] bg-background p-6 shadow-[0_30px_80px_-40px_rgb(0_0_0/.35)] sm:my-12 sm:p-10 lg:my-20 lg:px-10 lg:py-12">
      <div data-hero-in>
        <p className="mb-5 flex items-center gap-3 font-mono text-[10.5px] tracking-[0.08em] text-muted-foreground uppercase">
          <span className="tabular-nums">06:40</span>
          <span aria-hidden="true" className="h-px w-8 bg-border" />
          <span>The first call</span>
        </p>
        <h1 className="text-balance text-[44px] leading-[1] font-semibold tracking-[-0.05em] sm:text-[64px] sm:leading-[0.96] lg:text-[76px] lg:leading-[0.94] xl:text-[92px] xl:leading-[0.93]">
          Never lose a job
          <br className="hidden sm:block" />
          {" "}to a missed call.
        </h1>
        <p className="mt-6 max-w-[46ch] text-[16px] leading-7 text-muted-foreground">{CONFIG.hero.lead}</p>
        <div className="mt-7 flex flex-wrap items-center gap-3">
          <a href="#price" className={cn(buttonClass("primary", "lg"), "rounded-full px-6")}>
            {CONFIG.cta.primary}
          </a>
          <a href="#queue" className={cn("inline-flex h-11 items-center gap-1.5 px-2 text-[14px] font-medium underline decoration-foreground/25 underline-offset-4 hover:decoration-foreground", focusRing)}>
            {CONFIG.cta.secondary}
            <span aria-hidden="true">↓</span>
          </a>
        </div>
        <div className="mt-9">
          <p className="mb-2 text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">{CONFIG.hero.pick}</p>
          <SegmentedControl
            aria-label={CONFIG.hero.pick}
            options={TRADES.map((t) => ({ value: t.id, label: t.label }))}
            value={trade.id}
            onValueChange={(v) => onTrade(v as TradeId)}
            tone="accent"
            size="sm"
            className="w-full max-w-[420px] justify-between"
          />
        </div>
      </div>
        </div>
        <div data-hero-in className="hidden w-[400px] shrink-0 self-center pl-10 lg:block">
          <CallCard trade={trade} />
          <p className="mt-3 text-center text-[12px] text-[#f7ece0]/90 drop-shadow">{CONFIG.hero.evidence}</p>
        </div>
      </div>
    </section>
  );
}

type QueueState = "booked" | "recovered" | "sms" | "voicemail";

interface QueueCall {
  time: string;
  caller: string;
  avatar: string;
  need: string;
  state: QueueState;
  note: string;
}

function CallChip({ state }: { state: QueueState }) {
  if (state === "booked") return <span className="shrink-0 rounded-full bg-[color:var(--kn-accent,var(--primary))]/12 px-1.5 py-0.5 text-[10px] font-semibold text-[color:var(--kn-accent,var(--primary))]">Booked</span>;
  if (state === "recovered") return <span className="shrink-0 rounded-full bg-emerald-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">Recovered</span>;
  if (state === "sms") return <span className="shrink-0 rounded-full bg-sky-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700 dark:text-sky-300">SMS sent</span>;
  return <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">Voicemail</span>;
}

function Queue({ trade }: { trade: Trade }) {
  const calls: QueueCall[] = [
    { time: "07:41", caller: "Jonas Berg", avatar: "jonas-berg", need: "No heat since last night", state: "recovered", note: "Missed at 07:41. Frontdesk called back at 07:43, booked 11:20 with Ivo." },
    { time: "07:58", caller: trade.caller, avatar: trade.avatar, need: trade.need.replace(/\.$/, ""), state: "booked", note: `Booked ${trade.when} with ${trade.staff}. Job #${trade.jobId}, estimate ${trade.estimate}.` },
    { time: "08:12", caller: "Ines Duarte", avatar: "ines-duarte", need: "Radiator valve is leaking", state: "booked", note: "Booked 13:00 with Theo. The caller sent a photo of the valve after the call." },
    { time: "08:30", caller: "Theo Park", avatar: "theo-park", need: "Quote for a new boiler", state: "sms", note: "Not a booking yet. Frontdesk texted the quote form at 08:32 and set a reminder for Thursday." },
    { time: "09:02", caller: "Ana Costa", avatar: "ana-costa", need: "Annual service, upstairs radiators", state: "voicemail", note: "The caller hung up at 09:02. Frontdesk texted a booking link and flagged it for a callback." },
  ];
  const [selected, setSelected] = useState(1);
  const [touched, setTouched] = useState(false);
  const [playing, setPlaying] = useState(true);
  const call = calls[selected] ?? calls[1]!;
  const isHero = selected === 1;
  const steps = [
    { at: "07:58:05", label: "Answered by Frontdesk" },
    { at: "07:58:12", label: `Checked ${trade.staff}'s calendar` },
    { at: "07:58:26", label: `Booked ${trade.when}` },
    { at: "07:58:31", label: `Texted ${call.caller.split(" ")[0]} the confirmation` },
  ];

  return (
    <section id="queue" data-section="" className="mx-auto max-w-[1200px] scroll-mt-20 px-4 py-16 sm:px-8 sm:py-20">
      <SectionHead time="07:58" phase="Incoming" title={<>The whole morning, <span className={accentText}>answered.</span></>} lead={CONFIG.queue.lead} />
      <div data-rv="1" className="mt-10 grid gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
        <ul className="overflow-hidden rounded-2xl border border-border bg-card">
          {calls.map((c, i) => (
            <li key={`${c.time}-${c.caller}`}>
              <button
                type="button"
                aria-pressed={selected === i}
                onClick={() => {
                  setSelected(i);
                  setTouched(true);
                }}
                className={cn(
                  "flex w-full items-center gap-3 border-b border-border px-4 py-3 text-left transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) last:border-0",
                  selected === i ? "bg-muted/60" : "hover:bg-muted/35",
                )}
              >
                <span className="w-10 shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">{c.time}</span>
                <img src={`/demo/avatars/${c.avatar}.svg`} alt="" className="size-7 shrink-0 rounded-full bg-muted" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-medium">{c.caller}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">{c.need}</span>
                </span>
                <CallChip state={c.state} />
              </button>
            </li>
          ))}
        </ul>

        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center gap-3">
            <img src={`/demo/avatars/${call.avatar}.svg`} alt="" className="size-9 rounded-full bg-muted" />
            <div className="leading-tight">
              <p className="text-[14px] font-semibold">{call.caller}</p>
              <p className="text-[11.5px] text-muted-foreground">{call.time} · 0:46 · {call.state === "voicemail" ? "hung up" : "answered"}</p>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <CallChip state={call.state} />
              <span className="rounded-full border border-border px-2 py-0.5 font-mono text-[10px] text-muted-foreground">Recording</span>
            </div>
          </div>

          <div className="mt-4 rounded-lg border border-border bg-background p-3.5">
            <div className="mb-3 flex items-center gap-3 border-b border-border pb-3">
              <button
                type="button"
                aria-label={playing ? "Pause the recording" : "Play the recording"}
                aria-pressed={playing}
                onClick={() => setPlaying((p) => !p)}
                className={cn(
                  "grid size-7 shrink-0 place-items-center rounded-full border border-border transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-muted",
                  focusRing,
                )}
              >
                {playing ? (
                  <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3" fill="currentColor">
                    <rect x="4" y="3" width="2.6" height="10" rx="0.6" />
                    <rect x="9.4" y="3" width="2.6" height="10" rx="0.6" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 16 16" aria-hidden="true" className="ml-0.5 size-3" fill="currentColor">
                    <path d="M5 3.2v9.6a.6.6 0 0 0 .92.5l7-4.8a.6.6 0 0 0 0-1L5.92 2.7A.6.6 0 0 0 5 3.2Z" />
                  </svg>
                )}
              </button>
              <DitherVoice height={22} playing={playing} className={cn("min-w-0 flex-1 transition-opacity duration-(--kn-dur) ease-(--kn-ease-out)", !playing && "opacity-45")} />
              <span className="shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground">0:46</span>
            </div>
            <div key={`${call.time}-${selected}`} data-fd-seq={touched ? "" : undefined} className="space-y-1.5">
              <Line at={call.time} who="Caller">{call.need}.</Line>
              {isHero ? (
                <>
                  <Line at="07:58:19" who="Frontdesk">I can get {trade.staff} out {trade.when.split(" ")[0]} at {trade.when.split(" ")[1]}. Does that work?</Line>
                  <Line at="07:58:26" who="Caller">Yes, that works.</Line>
                </>
              ) : call.state === "voicemail" ? (
                <Line at={call.time} who="Caller">The line went quiet after the greeting.</Line>
              ) : (
                <>
                  <Line at={call.time} who="Frontdesk">I can get someone out this afternoon. Would 13:00 work?</Line>
                  <Line at={call.time} who="Caller">Yes, and I can send a photo.</Line>
                </>
              )}
            </div>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_200px]">
            <ol className="space-y-2">
              {steps.map((st, i) => (
                <li key={st.at} className="flex items-center gap-2.5 text-[12px]">
                  <span className={cn("grid size-4 shrink-0 place-items-center rounded-full", i === 0 ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-muted text-muted-foreground")}>
                    <svg viewBox="0 0 12 12" className="size-2.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M2.5 6.5 5 9l4.5-5.5" /></svg>
                  </span>
                  <span className="flex-1">{st.label}</span>
                  <span className="font-mono text-[10.5px] tabular-nums text-muted-foreground">{st.at}</span>
                </li>
              ))}
            </ol>
            <div className="rounded-lg bg-muted/50 p-3">
              <p className="text-[10.5px] font-medium tracking-[0.06em] text-muted-foreground uppercase">What happened</p>
              <p className="mt-1.5 text-[12px] leading-5">{call.note}</p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3">
            <button type="button" className={cn(buttonClass("secondary", "sm"), "rounded-full")}>Open job #{isHero ? trade.jobId : "4880"}</button>
            <button type="button" className={cn(buttonClass("ghost", "sm"), "rounded-full")}>Listen to the call</button>
            <span className="ml-auto text-[11px] text-muted-foreground">Transcript saved with the record</span>
          </div>
        </div>
      </div>
      <p className="mt-4 text-[13px] text-muted-foreground">{CONFIG.queue.evidence}</p>
    </section>
  );
}

const DAY_MOMENTS = [
  {
    at: "07:58",
    kicker: "Booked",
    title: "The call lands on the day",
    body: "The leak is a 9:40 slot with Ivo before the caller has put the phone down. Gate code, card and notes are on the job.",
    row: 1,
  },
  {
    at: "11:30",
    kicker: "Confirmed",
    title: "Yesterday's text is doing the work",
    body: "The customer replied Y at 17:12. Frontdesk filed the reply against the job and put it at the top of the desk's morning list.",
    row: 3,
  },
  {
    at: "14:00",
    kicker: "Still open",
    title: "One gap left, already offered",
    body: "The only open hour sits in the call script. The next caller who asks for today hears 14:00 offered first.",
    row: 4,
  },
  {
    at: "15:40",
    kicker: "Followed up",
    title: "The follow-up is a booking",
    body: "A callback request became 15:40 with Noor, filed on the same record as the first visit. Nothing was retyped.",
    row: 5,
  },
] as const;

function Day({ trade }: { trade: Trade }) {
  const rows = useMemo(
    () => [
      { time: "8:20", job: "Emergency exam", who: "Ivo Brandt", price: "$150", state: "done", note: "Closed at 07:52. The invoice went out by text and the payment landed at 08:40." },
      {
        time: trade.when.split(" ")[1],
        job: trade.job,
        who: trade.caller,
        price: trade.estimate,
        state: "booked",
        note: `Frontdesk took this call at 07:58. It offered ${trade.when}, booked ${trade.staff}, and filed ${trade.address}. Job #${trade.jobId}. Note: gate code 4411, dog in the yard.`,
      },
      { time: "10:10", job: "Boiler quote", who: "Theo Park", price: "Free", state: "confirmed", note: "The quote visit is free. Frontdesk booked it from the morning queue and texted the five questions Ivo wants answered." },
      { time: "11:30", job: "Annual service", who: "Theo Marsh", price: "$240", state: "confirmed", note: "Confirmed by text the day before at 17:12. The customer replied Y." },
      { time: "14:00", job: "Open", who: "", price: "", state: "open", note: "" },
      { time: "15:40", job: "Follow-up visit", who: "Noor Haddad", price: "$90", state: "confirmed", note: "Booked from a callback request at 15:12, on the same record as the first visit." },
      { time: "16:30", job: "Callback", who: "Jonas Berg", price: "$120", state: "confirmed", note: "Frontdesk called Jonas back after the 07:41 miss and booked the boiler check for 16:30." },
    ],
    [trade],
  );
  const [open, setOpen] = useState<number | null>(1);
  const [moment, setMoment] = useState(0);
  const momentsRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const list = momentsRef.current;
    if (!list || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        const on = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (on[0]) setMoment(Number((on[0].target as HTMLElement).dataset.dayMoment));
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    for (const el of list.querySelectorAll<HTMLElement>("[data-day-moment]")) io.observe(el);
    return () => io.disconnect();
  }, []);
  const active = DAY_MOMENTS[moment]?.row ?? 1;
  const bookedTotal = rows.reduce((n, r) => n + (Number(r.price.replace(/[^0-9]/g, "")) || 0), 0);

  return (
    <section id="day" data-section="" className="mx-auto max-w-[1200px] scroll-mt-20 px-4 py-16 sm:px-8 sm:py-20">
      <SectionHead time="09:30" phase="Booked" title={<>A day that <span className={accentText}>fills itself.</span></>} lead={CONFIG.day.lead} />
      <div className="mt-10 grid gap-10 lg:mt-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)] lg:items-start lg:gap-16">
        <div data-rv="1" className="w-full overflow-hidden rounded-2xl border border-border bg-card lg:order-2 lg:sticky lg:top-[max(6rem,calc(50vh-15.5rem))]">
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
            <p className="truncate text-[13.5px] font-semibold">{trade.business}</p>
            <p className="shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">Tue 12 May · {DAY_MOMENTS[moment]?.at}</p>
          </div>
          <ul className="divide-y divide-border">
            {rows.map((row, i) => {
              const isOpen = open === i;
              const isNow = active === i;
              return (
                <li key={`${row.time}-${row.job}`}>
                  <button
                    type="button"
                    aria-expanded={row.state === "open" ? undefined : isOpen}
                    onClick={() => row.state !== "open" && setOpen(isOpen ? null : i)}
                    className={cn(
                      "relative flex w-full items-center gap-3 px-5 py-3 text-left transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out)",
                      isOpen ? "bg-muted/45" : "hover:bg-muted/35",
                      focusRing,
                    )}
                  >
                    {isNow && <span key={`now-${active}`} aria-hidden="true" data-fd-now className="pointer-events-none absolute inset-0 bg-[color:var(--kn-accent,var(--primary))]/10" />}
                    <span className={cn("relative w-12 shrink-0 font-mono text-[12px] tabular-nums", isNow ? "font-medium text-[color:var(--kn-accent,var(--primary))]" : "text-muted-foreground")}>{row.time}</span>
                    <span className={cn("relative min-w-0 flex-1 truncate text-[13.5px]", row.state === "open" ? "text-muted-foreground" : "font-medium")}>{row.job}</span>
                    {row.who && <span className="relative hidden w-28 shrink-0 truncate text-[12px] text-muted-foreground sm:block">{row.who}</span>}
                    <span className="relative w-12 shrink-0 text-right font-mono text-[12px] tabular-nums text-muted-foreground">{row.price}</span>
                    <span className="relative"><State state={row.state} /></span>
                  </button>
                  {isOpen && row.state !== "open" && (
                    <div className="border-t border-border bg-muted/30 px-5 py-3 text-[12.5px] text-muted-foreground">{row.note}</div>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="flex items-center justify-between border-t border-border bg-muted/30 px-5 py-2.5 font-mono text-[10.5px] tabular-nums text-muted-foreground">
            <span>{rows.length} jobs · 1 open</span>
            <span>${bookedTotal.toLocaleString("en-US")} booked today</span>
          </div>
        </div>

        <ol ref={momentsRef} className="lg:order-1">
          {DAY_MOMENTS.map((m, i) => (
            <li
              key={m.at}
              data-day-moment={i}
              data-rv="2"
              className="border-t border-border pt-6 first:border-0 first:pt-0 lg:flex lg:min-h-[60vh] lg:flex-col lg:justify-center lg:border-t-0 lg:pt-0"
            >
              <p className="flex items-center gap-2.5 font-mono text-[11px] tracking-[0.06em] text-muted-foreground">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-[color:var(--kn-accent,var(--primary))]" />
                <span className="tabular-nums">{m.at}</span>
                <span className="h-px w-6 bg-border" aria-hidden="true" />
                <span className="uppercase">{m.kicker}</span>
              </p>
              <h3 className="mt-3 text-[24px] leading-[1.1] font-semibold tracking-[-0.03em] sm:text-[30px]">{m.title}</h3>
              <p className="mt-3 max-w-[42ch] text-[13.5px] leading-6 text-muted-foreground">{m.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function State({ state }: { state: string }) {
  if (state === "booked") return <span className="shrink-0 rounded-full bg-[color:var(--kn-accent,var(--primary))]/12 px-2 py-0.5 text-[10.5px] font-semibold text-[color:var(--kn-accent,var(--primary))]">Booked</span>;
  if (state === "done") return <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10.5px] font-medium text-muted-foreground">Done</span>;
  if (state === "confirmed") return <span className="shrink-0 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10.5px] font-medium text-emerald-700 dark:text-emerald-300">Confirmed</span>;
  return <span className="shrink-0 rounded-full border border-dashed border-border px-2 py-0.5 text-[10.5px] font-medium text-muted-foreground">Open</span>;
}

function Trades({ trade, onTrade }: { trade: Trade; onTrade: (id: TradeId) => void }) {
  const others = TRADES.filter((t) => t.id !== trade.id);
  return (
    <section id="trades" data-section="" className="mx-auto max-w-[1200px] scroll-mt-20 px-4 py-16 sm:px-8 sm:py-20">
      <SectionHead
        time="11:00"
        phase="On site"
        title={<>One desk, <span className={accentText}>every trade.</span></>}
        lead="The words, the jobs and the calendar are set up for the trade you pick. Switch it here and the hero, the queue and the day follow."
      />
      <div className="mt-10 grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <figure data-rv="1" className="overflow-hidden rounded-2xl border border-border bg-card">
          <img key={trade.id} src={trade.photo} alt="" className="aspect-[3/2] w-full object-cover" />
          <figcaption className="flex flex-wrap items-baseline justify-between gap-3 p-4">
            <div>
              <p className="text-[14px] font-semibold">{trade.label}</p>
              <p className="mt-0.5 text-[12.5px] text-muted-foreground">{trade.photoLine}</p>
            </div>
            <span className="font-mono text-[10.5px] text-muted-foreground">{trade.business}</span>
          </figcaption>
        </figure>
        <ul data-rv="2" className="grid content-start gap-3">
          {others.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => onTrade(t.id)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-xl border border-border bg-card p-2.5 text-left transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:bg-muted/40",
                  focusRing,
                )}
              >
                <img src={t.photo} alt="" className="h-16 w-24 shrink-0 rounded-lg object-cover" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] font-semibold">{t.label}</span>
                  <span className="mt-0.5 block truncate text-[11.5px] text-muted-foreground">{t.business} · {t.when}</span>
                </span>
                <span aria-hidden="true" className="pr-1 text-muted-foreground">→</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Reviews({ trade }: { trade: Trade }) {
  const [approved, setApproved] = useState(false);
  const play = usePlay(approved, (prev, next) => (next && !prev ? "confirm" : undefined));
  return (
    <section id="reviews" data-section="" className="mx-auto max-w-[1200px] scroll-mt-20 px-4 py-16 sm:px-8 sm:py-20">
      <div className="grid gap-10 lg:grid-cols-2 lg:items-center lg:gap-16">
        <SectionHead time="15:20" phase="Follow-up" title={<>Follow up until the <span className={accentText}>review</span> lands.</>} lead={CONFIG.reviews.lead} />
        <div data-rv="1" className="w-full rounded-2xl border border-border bg-card p-5 lg:max-w-[520px] lg:justify-self-end">
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-semibold">{trade.caller}</p>
            <p className="font-mono text-[11px] text-muted-foreground">4.9 / 5</p>
          </div>
          <p className="mt-2 text-[13.5px] leading-6">{trade.review}</p>
          <div className="mt-4 rounded-[12px] border border-border bg-background p-4">
            <p className="text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">Draft reply</p>
            <p className="mt-2 text-[13.5px] leading-6">
              {approved
                ? `Thanks, ${trade.caller.split(" ")[0]}. We are glad the ${trade.job.toLowerCase()} is sorted. ${trade.staff} left the notes on your record for next time.`
                : `Thanks, ${trade.caller.split(" ")[0]}. We are glad the ${trade.job.toLowerCase()} is sorted. ${trade.staff} left the notes on your record for next time.`}
            </p>
          </div>
          <div className="mt-4 flex items-center gap-2">
            <button type="button" onClick={() => setApproved(true)} disabled={approved} className={cn(buttonClass(approved ? "secondary" : "primary", "sm"), "rounded-full")}>
              {approved ? (
                <span className="inline-flex items-center gap-1.5">
                  <span data-kn-m={play} className="grid place-items-center">
                    <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <path d="M3 8.5 6.5 12 13 4.5" />
                    </svg>
                  </span>
                  Replied
                </span>
              ) : (
                "Approve reply"
              )}
            </button>
            <button type="button" className={cn(buttonClass("ghost", "sm"), "rounded-full")}>Edit first</button>
            <span aria-live="polite" className="ml-auto text-[12px] text-muted-foreground">
              <SwapText value={approved}>{approved ? "Sent 2 min ago" : "Drafted from the job notes"}</SwapText>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

function Proof() {
  return (
    <section data-section="" className="border-y border-border bg-muted/40 py-16 sm:py-20">
      <div className="mx-auto grid max-w-[1200px] gap-12 px-4 sm:px-8 lg:grid-cols-2 lg:items-center lg:gap-16">
        <figure data-rv="0">
          <p aria-hidden="true" className="mb-4 font-mono text-[11px] tracking-[0.1em] text-muted-foreground">OWNERS, NOT VENDORS</p>
          <blockquote className="text-[27px] leading-[1.2] font-medium tracking-[-0.025em] sm:text-[36px]">“{CONFIG.proof.quote}”</blockquote>
          <figcaption className="mt-6 text-[13px] text-muted-foreground">
            <span className="font-semibold text-foreground">{CONFIG.proof.name}</span> · {CONFIG.proof.role}
          </figcaption>
        </figure>
        <dl data-rv="1" className="grid grid-cols-3 gap-6 lg:grid-cols-1">
          {CONFIG.proof.stats.map((s) => (
            <div key={s.label} className="border-t border-border pt-4 first:border-0 first:pt-0 lg:border-t lg:pt-4 lg:first:border-0 lg:first:pt-0">
              <dd className="font-mono text-[36px] leading-none font-semibold tabular-nums tracking-[-0.03em] sm:text-[48px]">{s.value}</dd>
              <dt className="mt-2 text-[12px] text-muted-foreground">{s.label}</dt>
            </div>
          ))}
          <div className="border-t border-border pt-4">
            <dt className="text-[11px] text-muted-foreground">Calls answered, last 7 days</dt>
            <div className="mt-2 flex h-16 items-end gap-1.5 border-b border-border pb-px">
              {[34, 58, 47, 71, 63, 80, 94].map((v, i) => (
                <span key={i} className={cn("w-full rounded-t-[2px]", i === 6 ? "bg-[color:var(--kn-accent,var(--primary))]" : "bg-foreground/12")} style={{ height: `${v}%` }} />
              ))}
            </div>
            <p className="mt-1 flex justify-between font-mono text-[9.5px] text-muted-foreground">
              <span>Mon</span>
              <span>Sun</span>
            </p>
          </div>
        </dl>
      </div>
      <p className="mx-auto mt-8 max-w-[1200px] px-4 text-[11.5px] text-muted-foreground sm:px-8">Across 214 shops, last 30 days. Demo content.</p>
    </section>
  );
}

function Pricing() {
  const [jobs, setJobs] = useState(45);
  const perMonth = Math.min(CONFIG.price.cap, Math.max(CONFIG.price.base, (jobs - CONFIG.price.freeJobs) * CONFIG.price.perJob));
  return (
    <section id="price" data-section="" className="mx-auto max-w-[1200px] scroll-mt-20 px-4 py-16 sm:px-8 sm:py-20">
      <div className="rounded-2xl border border-border bg-card p-6 sm:p-10">
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div>
            <SectionHead time="17:40" phase="The bill" title={<>One price. <span className={accentText}>Per booked job.</span></>} lead={CONFIG.price.lead} />
            <div className="mt-8" data-rv="1">
              <Slider
                label="Booked jobs a month"
                value={jobs}
                onValueChange={setJobs}
                min={0}
                max={140}
                step={5}
                formatValue={(v) => `${v} jobs`}
                marks={[0, 20, 60, 100, 140]}
                tooltip={false}
              />
              <p className="mt-6 text-[12.5px] text-muted-foreground">Most shops land between 40 and 90 booked jobs a month. The cap means a busy summer never doubles the bill.</p>
            </div>
          </div>
          <div data-rv="2" className="rounded-xl border border-border bg-background p-6">
            <p className="text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">This month</p>
            <p className="mt-2 flex items-baseline gap-1">
              <span className="font-mono text-[44px] leading-none font-semibold tabular-nums tracking-[-0.02em]">${perMonth}</span>
              <span className="text-[13px] text-muted-foreground">/ month</span>
            </p>
            <p className="mt-2 text-[13px] text-muted-foreground">
              {jobs <= CONFIG.price.freeJobs ? `${CONFIG.price.freeJobs} free jobs included` : `$${CONFIG.price.perJob} for each job past ${CONFIG.price.freeJobs}, capped at $${CONFIG.price.cap}`}
            </p>
            <ul className="mt-5 space-y-2 text-[13.5px]">
              {["Every call answered, day or night", "Bookings and customer records", "Review drafts you approve", "No card for the first 20 jobs"].map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <svg viewBox="0 0 16 16" aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-[color:var(--kn-accent,var(--primary))]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                    <path d="M3 8.5 6.5 12 13 4.5" />
                  </svg>
                  {line}
                </li>
              ))}
            </ul>
            <a href="#top" className={cn(buttonClass("primary", "md"), "mt-6 w-full justify-center rounded-full")}>{CONFIG.cta.primary}</a>
            <p className="mt-3 text-center text-[11.5px] text-muted-foreground">Cancel any time. The records stay yours.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function FooterCol({ title, links }: { title: string; links: string[] }) {
  return (
    <div>
      <p className="font-mono text-[10.5px] tracking-[0.08em] text-muted-foreground uppercase">{title}</p>
      <ul className="mt-3 space-y-2">
        {links.map((l) => (
          <li key={l}>
            <a href="#top" className={cn("text-[12.5px] text-muted-foreground transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) hover:text-foreground", focusRing)}>
              {l}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Closing() {
  return (
    <section data-section="" className="border-t border-border">
      <div className="relative overflow-hidden">
        <img src="/demo/frontdesk/trade-salon.webp" alt="" className="absolute inset-0 size-full object-cover object-[60%_45%]" />
        <div className="relative mx-auto flex max-w-[1200px] px-4 py-16 sm:px-8 sm:py-24">
          <div data-rv="0" className="w-full max-w-[560px] bg-background p-7 shadow-[0_30px_80px_-40px_rgb(0_0_0/.35)] sm:p-10">
            <SweepHeading text={CONFIG.closing.title} className="text-balance text-[36px] leading-[1.02] font-semibold tracking-[-0.04em] sm:text-[56px]" />
            <p className="mt-4 text-[15px] leading-7 text-muted-foreground">{CONFIG.closing.lead}</p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <a href="#top" className={cn(buttonClass("primary", "lg"), "rounded-full px-6")}>{CONFIG.cta.primary}</a>
              <a href="#price" className={cn("inline-flex h-11 items-center px-2 text-[14px] font-medium text-foreground underline decoration-foreground/25 underline-offset-4 hover:decoration-foreground", focusRing)}>
                See the price
              </a>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-[color:var(--kn-accent,var(--primary))]/10">
        <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-8 sm:py-16">
          <div data-rv="1" className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <span className="flex items-center gap-2 text-[14px] font-semibold text-foreground">
                <Mark />
                {CONFIG.brand}
              </span>
              <p className="mt-3 max-w-[28ch] text-[12.5px] leading-6 text-muted-foreground">The front desk that answers while you work.</p>
              <p className="mt-4 flex items-center gap-2 text-[12px] text-muted-foreground">
                <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                All lines answered · 0 waiting
              </p>
            </div>
            <FooterCol title="Product" links={["The morning", "The day", "Pricing", "Customers"]} />
            <FooterCol title="Company" links={["About", "Careers", "Contact", "Blog"]} />
            <div>
              <p className="font-mono text-[10.5px] tracking-[0.08em] text-muted-foreground uppercase">Talk to a human</p>
              <p className="mt-3 font-mono text-[13px] tabular-nums">(415) 555-0100</p>
              <p className="mt-1 text-[12.5px] text-muted-foreground">Answered in two rings, 24 hours</p>
              <div className="mt-4 flex gap-4 text-[12px] text-muted-foreground">
                <a href="#top" className="hover:text-foreground">Privacy</a>
                <a href="#top" className="hover:text-foreground">Terms</a>
              </div>
              <p className="mt-4 text-[11px] text-muted-foreground">Demo content</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ── Page ── */

export interface FrontdeskLandingTemplateProps {
  theme?: "auto" | "light" | "dark";
  className?: string;
}

export function FrontdeskLandingTemplate({ theme = "auto", className }: FrontdeskLandingTemplateProps) {
  const [tradeId, setTradeId] = useState<TradeId>("plumbing");
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    if (stillWanted()) {
      root.setAttribute("data-still", "");
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.06 },
    );
    for (const el of root.querySelectorAll<HTMLElement>("[data-rv]")) {
      el.setAttribute("data-reveal", "");
      if (el.getBoundingClientRect().top < window.innerHeight * 1.1) el.classList.add("is-in");
      io.observe(el);
    }
    return () => io.disconnect();
  }, []);
  const trade = TRADES.find((t) => t.id === tradeId) ?? TRADES[0]!;
  return (
    <div
      ref={rootRef}
      data-palette="frontdesk"
      data-theme={theme === "auto" ? undefined : theme}
      className={cn("relative isolate w-full overflow-x-clip bg-background text-foreground", theme === "dark" && "dark", className)}
    >
      <MotionStyle />
      <style href="kn-palette-frontdesk" precedence="default">{PALETTE_CSS}</style>
      <style href="kn-frontdesk-motion" precedence="default">{`${SEQ_CSS}${HERO_CSS}${REVEAL_CSS}${DAY_CSS}${SWEEP_CSS}`}</style>
      <Header trade={trade} />
      <Rail />
      <main>
        <Hero trade={trade} onTrade={setTradeId} />
        <Queue trade={trade} />
        <Day trade={trade} />
        <Trades trade={trade} onTrade={setTradeId} />
        <Reviews trade={trade} />
        <Proof />
        <Pricing />
        <Closing />
      </main>
    </div>
  );
}
