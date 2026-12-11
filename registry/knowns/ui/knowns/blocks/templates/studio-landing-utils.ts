/** @registry part-of="template-studio-landing" */
/** Pure helpers for the studio landing page: the plan a month of credits fits, how the credits might split, the takes a render shows and the wall filter. No React. */

/** Credit steps the price sheet's slider moves through. */
export const CREDIT_STOPS = [60, 120, 300, 600, 900, 1200, 1800, 2400, 3600, 4800, 6000] as const;

export interface StudioPlan {
  id: "free" | "studio" | "lab";
  name: string;
  /** Credits a month the plan includes. */
  credits: number;
  /** Dollars a month, billed yearly. */
  yearly: number;
  /** Dollars a month, billed monthly. */
  monthly: number;
}

export const STUDIO_PLANS: StudioPlan[] = [
  { id: "free", name: "Free", credits: 60, yearly: 0, monthly: 0 },
  { id: "studio", name: "Studio", credits: 1200, yearly: 24, monthly: 29 },
  { id: "lab", name: "Lab", credits: 6000, yearly: 96, monthly: 115 },
];

const num = (n: number) => n.toLocaleString("en-US");

/** The smallest plan that covers a month of credits (the largest when nothing covers it). */
export function planFor(credits: number, plans: StudioPlan[] = STUDIO_PLANS): StudioPlan {
  return plans.find((p) => credits <= p.credits) ?? plans[plans.length - 1]!;
}

/** The price sheet's one line: "1,200 credits a month fits Studio: $24 a month, billed yearly." */
export function planSentence(credits: number, plans: StudioPlan[] = STUDIO_PLANS): string {
  const p = planFor(credits, plans);
  if (p.yearly === 0) return `${num(credits)} credits a month fits Free: $0, no card.`;
  return `${num(credits)} credits a month fits ${p.name}: $${p.yearly} a month, billed yearly.`;
}

/** What one thing costs, in credits. */
export const COSTS = { image: 1, fullSize: 2, clipSecond: 10, upscale: 6 } as const;

export interface SplitPart {
  id: "images" | "fullSize" | "clips" | "upscales";
  /** Credits this part takes. */
  credits: number;
  /** How many of the thing those credits buy. */
  count: number;
  label: string;
}

/** Shares of a month's credits in the example split: a quarter on images, a sixth on full size, half on clips, the rest on upscales. */
const SHARES = { images: 3, fullSize: 2, clips: 6, upscales: 1 } as const;

/** One way a month of credits might split. The credits add up to the total exactly; counts round down. */
export function creditSplit(total: number): SplitPart[] {
  const whole = SHARES.images + SHARES.fullSize + SHARES.clips + SHARES.upscales;
  const images = Math.round((total * SHARES.images) / whole);
  const fullSize = Math.round((total * SHARES.fullSize) / whole);
  const clips = Math.round((total * SHARES.clips) / whole);
  const upscales = total - images - fullSize - clips;
  const n = (credits: number, cost: number) => Math.floor(credits / cost);
  return [
    { id: "images", credits: images, count: n(images, COSTS.image), label: `${num(n(images, COSTS.image))} images, standard` },
    { id: "fullSize", credits: fullSize, count: n(fullSize, COSTS.fullSize), label: `${num(n(fullSize, COSTS.fullSize))} full-size images` },
    { id: "clips", credits: clips, count: n(clips, COSTS.clipSecond), label: `${num(n(clips, COSTS.clipSecond))} seconds of clips` },
    { id: "upscales", credits: upscales, count: n(upscales, COSTS.upscale), label: `${num(n(upscales, COSTS.upscale))} upscales to 4K` },
  ];
}

export type TakeStatus = "done" | "rendering" | "queued";

export interface TakeState {
  status: TakeStatus;
  /** 0 to 100. */
  pct: number;
}

/**
 * The takes of one render, `elapsed` ms after Generate: they render one after another, `msPerTake` each.
 * At 0 every take is queued but the first, which starts at 0%.
 */
export function takesAt(elapsed: number, takes: number, msPerTake: number): TakeState[] {
  return Array.from({ length: takes }, (_, i) => {
    const t = elapsed - i * msPerTake;
    if (t >= msPerTake) return { status: "done", pct: 100 };
    if (t >= 0) return { status: "rendering", pct: Math.floor((t / msPerTake) * 100) };
    return { status: "queued", pct: 0 };
  });
}

/**
 * The line under a take on the wall: "4 s · saved", "62% · about 2 s · take 4 queued" or "queued".
 * `queuedAfter` is the number of the next queued take, if any.
 */
export function takeNote(take: TakeState, secondsPerTake: number, queuedAfter?: number): string {
  if (take.status === "done") return `${secondsPerTake} s · saved`;
  if (take.status === "queued") return "queued";
  const left = Math.max(1, Math.ceil(((100 - take.pct) / 100) * secondsPerTake));
  return `${take.pct}% · about ${left} s${queuedAfter ? ` · take ${queuedAfter} queued` : ""}`;
}

/** Credits left after a render of `takes` takes, never below zero; null when there is not enough. */
export function spend(left: number, takes: number, perTake = COSTS.image): number | null {
  const cost = takes * perTake;
  return cost > left ? null : left - cost;
}

export type WallFilter = "all" | "image" | "clip" | "style";

export interface WallPiece {
  kind: "image" | "clip";
  /** Whether a saved style came from this piece. */
  style?: boolean;
}

/** Whether a piece stays lit under a wall filter. */
export function shows(piece: WallPiece, filter: WallFilter): boolean {
  if (filter === "all") return true;
  if (filter === "style") return !!piece.style;
  return piece.kind === filter;
}

export interface QueueJob {
  id: string;
  /** Credits the job costs. */
  credits: number;
  /** 0 to 100; 100 is ready. */
  pct: number;
  /** Seconds the whole job takes. */
  seconds: number;
}

/** Credits still held by jobs that are not ready. */
export const held = (jobs: QueueJob[]) => jobs.reduce((s, j) => s + (j.pct < 100 ? j.credits : 0), 0);

/** "about 20 s left" for a job at `pct`. */
export const secondsLeft = (job: QueueJob) => Math.max(1, Math.round(((100 - job.pct) / 100) * job.seconds));

/**
 * One tick of the queue: the first job that is not ready gains `step` percent; a job that reaches 100 is ready and
 * the next one starts on the following tick. Paused queues do not move.
 */
export function tickQueue(jobs: QueueJob[], step: number, paused = false): QueueJob[] {
  if (paused) return jobs;
  const i = jobs.findIndex((j) => j.pct < 100);
  if (i < 0) return jobs;
  return jobs.map((j, k) => (k === i ? { ...j, pct: Math.min(100, j.pct + step) } : j));
}
