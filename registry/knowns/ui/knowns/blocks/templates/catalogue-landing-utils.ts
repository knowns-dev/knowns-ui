/** @registry part-of="template-catalogue-landing" */
/**
 * The page's chain, as pure data: the question asked at the cabinet picks the drawer and the cards, the first card is
 * the one opened, an agent later asks the same question and cites the same cards, and the closing card repeats it.
 * A made-up company (Halvorsen), people and decisions.
 */

export type Kind = "decision" | "promise" | "incident" | "call" | "spec" | "contract";

export const KINDS: { id: Kind; label: string; drawer: string }[] = [
  { id: "decision", label: "Decisions", drawer: "A to K" },
  { id: "promise", label: "Promises", drawer: "To customers" },
  { id: "incident", label: "Incidents", drawer: "2025 to 2026" },
  { id: "call", label: "Calls", drawer: "Recorded" },
  { id: "spec", label: "Specs", drawer: "Product" },
  { id: "contract", label: "Contracts", drawer: "Signed" },
];

export interface IndexCard {
  id: string;
  kind: Kind;
  /** Card number, as typed on the card ("D-114"). */
  no: string;
  title: string;
  /** The decision or fact itself, one or two sentences. */
  body: string;
  by: { name: string; face: string };
  date: string;
  /** Month index 0-10 (Jan-Nov 2026) for the date strip. */
  month: number;
  /** Who was in the room. */
  room: string[];
  /** Two lines of the call it came from. */
  said?: [string, string];
  /** The card that replaced this one. */
  supersededBy?: string;
  /** Extra words a search matches. */
  tags: string;
}

const face = (slug: string) => `/demo/avatars/${slug}.svg`;

export const CARDS: IndexCard[] = [
  { id: "d114", kind: "decision", no: "D-114", title: "Annual billing goes away", body: "New customers pay monthly only. Annual plans renew once more, then move to monthly with the same price.", by: { name: "Ines Duarte", face: face("ines-duarte") }, date: "4 Sep 2026", month: 8, room: ["ines-duarte", "jonas-berg", "maya-okafor"], said: ["Annual was 9 percent of revenue and 40 percent of refunds.", "Then we stop selling it. Renewals once, then monthly."], tags: "annual billing pricing plans refunds monthly", supersededBy: undefined },
  { id: "d097", kind: "decision", no: "D-097", title: "Annual plans get 2 months free", body: "Annual stays, with two months free instead of 20 percent off.", by: { name: "Jonas Berg", face: face("jonas-berg") }, date: "12 Mar 2026", month: 2, room: ["jonas-berg", "ines-duarte"], tags: "annual billing pricing discount", supersededBy: "d114" },
  { id: "p031", kind: "promise", no: "P-031", title: "Halvorsen keeps annual until 2027", body: "Their contract renews annually at the old price until March 2027, then moves to monthly.", by: { name: "Maya Okafor", face: face("maya-okafor") }, date: "18 Mar 2026", month: 2, room: ["maya-okafor", "leo-duarte"], said: ["Can we keep paying once a year?", "Until March 2027, yes. In writing."], tags: "halvorsen annual billing customer promise march" },
  { id: "c212", kind: "call", no: "C-212", title: "Pricing review, September", body: "41 minutes. Annual billing, refunds, the trial length.", by: { name: "Ines Duarte", face: face("ines-duarte") }, date: "4 Sep 2026", month: 8, room: ["ines-duarte", "jonas-berg", "maya-okafor", "noor-haddad"], tags: "pricing review annual refunds trial call" },
  { id: "d120", kind: "decision", no: "D-120", title: "EU data moves to Frankfurt", body: "All EU workspaces move to the Frankfurt region by 30 November. Ivo owns the move; support owns the emails.", by: { name: "Ivo Brandt", face: face("ivo-brandt") }, date: "18 Oct 2026", month: 9, room: ["ivo-brandt", "noor-haddad", "lena-fischer"], said: ["Who owns it end to end?", "I do. Support sends the emails, I do the rest."], tags: "eu data move frankfurt region owner gdpr" },
  { id: "s044", kind: "spec", no: "S-044", title: "EU region, cut-over plan", body: "Read-only window of 20 minutes per workspace, Sundays 02:00 CET, 9 pages.", by: { name: "Lena Fischer", face: face("lena-fischer") }, date: "22 Oct 2026", month: 9, room: ["lena-fischer", "ivo-brandt"], tags: "eu data move frankfurt plan cutover spec" },
  { id: "i019", kind: "incident", no: "I-019", title: "EU exports slow for 3 hours", body: "Exports from EU workspaces queued behind the move. Fixed by a separate worker pool.", by: { name: "Noor Haddad", face: face("noor-haddad") }, date: "9 Nov 2026", month: 10, room: ["noor-haddad", "ivo-brandt"], tags: "eu data move exports incident slow" },
  { id: "d088", kind: "decision", no: "D-088", title: "The trial stays at 14 days", body: "Fourteen days, no card. A 30 day trial converted worse in the August test.", by: { name: "Maya Okafor", face: face("maya-okafor") }, date: "21 Aug 2026", month: 7, room: ["maya-okafor", "jonas-berg"], said: ["Thirty days got more sign-ups and fewer payers.", "Then fourteen, and no card."], tags: "trial length 14 days 30 days conversion" },
  { id: "d061", kind: "decision", no: "D-061", title: "Trial goes to 30 days", body: "A longer trial for the summer test.", by: { name: "Jonas Berg", face: face("jonas-berg") }, date: "2 Jun 2026", month: 5, room: ["jonas-berg"], tags: "trial length 30 days test", supersededBy: "d088" },
  { id: "k007", kind: "contract", no: "K-007", title: "Halvorsen master agreement", body: "Signed 18 March. Annual billing until March 2027, EU data residency, 99.9 percent uptime.", by: { name: "Leo Duarte", face: face("leo-duarte") }, date: "18 Mar 2026", month: 2, room: ["leo-duarte", "maya-okafor"], tags: "halvorsen contract agreement annual eu residency uptime" },
  { id: "d121", kind: "decision", no: "D-121", title: "Support hours move to 07:00 to 22:00", body: "One shift starts earlier so Asia gets answers the same day. Weekends stay on call.", by: { name: "Noor Haddad", face: face("noor-haddad") }, date: "28 Oct 2026", month: 9, room: ["noor-haddad", "maya-okafor"], tags: "support hours shift weekend asia" },
  { id: "p032", kind: "promise", no: "P-032", title: "Pellum gets a weekly export", body: "Every Friday by 18:00, a CSV of their usage lands in their bucket.", by: { name: "Leo Duarte", face: face("leo-duarte") }, date: "6 May 2026", month: 4, room: ["leo-duarte"], tags: "pellum export weekly csv customer promise" },
  { id: "p033", kind: "promise", no: "P-033", title: "Two-hour replies on Enterprise", body: "Enterprise tickets get a first human reply within two working hours.", by: { name: "Noor Haddad", face: face("noor-haddad") }, date: "14 Jul 2026", month: 6, room: ["noor-haddad", "ines-duarte"], tags: "enterprise support reply time sla promise" },
  { id: "p034", kind: "promise", no: "P-034", title: "Minna keeps its price until July 2027", body: "Their seat price stays the same through the next renewal.", by: { name: "Maya Okafor", face: face("maya-okafor") }, date: "30 Jul 2026", month: 6, room: ["maya-okafor", "leo-duarte"], tags: "minna price renewal promise" },
  { id: "i020", kind: "incident", no: "I-020", title: "Sign-in emails 40 minutes late", body: "A mail provider queue backed up. Moved to a second sender for sign-in mail.", by: { name: "Lena Fischer", face: face("lena-fischer") }, date: "2 Apr 2026", month: 3, room: ["lena-fischer", "noor-haddad"], tags: "sign in email late incident mail" },
  { id: "i021", kind: "incident", no: "I-021", title: "Billing page showed old prices", body: "A cached page showed last year's prices for 3 hours. No one was charged them.", by: { name: "Ivo Brandt", face: face("ivo-brandt") }, date: "11 Sep 2026", month: 8, room: ["ivo-brandt", "ines-duarte"], tags: "billing page prices cache incident" },
  { id: "c213", kind: "call", no: "C-213", title: "Onboarding review, October", body: "36 minutes. The first-run checklist, the empty states, the welcome email.", by: { name: "Maya Okafor", face: face("maya-okafor") }, date: "15 Oct 2026", month: 9, room: ["maya-okafor", "jonas-berg", "lena-fischer"], tags: "onboarding review checklist email call" },
  { id: "c214", kind: "call", no: "C-214", title: "Halvorsen quarterly check-in", body: "52 minutes. Usage, the EU move dates, one feature request.", by: { name: "Leo Duarte", face: face("leo-duarte") }, date: "21 Oct 2026", month: 9, room: ["leo-duarte", "ivo-brandt"], tags: "halvorsen quarterly check-in customer call" },
  { id: "c215", kind: "call", no: "C-215", title: "Support staffing", body: "24 minutes. Two hires, the earlier shift, the weekend rota.", by: { name: "Noor Haddad", face: face("noor-haddad") }, date: "27 Oct 2026", month: 9, room: ["noor-haddad", "maya-okafor"], tags: "support staffing hires shift call" },
  { id: "c216", kind: "call", no: "C-216", title: "Roadmap for the first quarter", body: "61 minutes. Three bets, two parked, one cut.", by: { name: "Jonas Berg", face: face("jonas-berg") }, date: "4 Nov 2026", month: 10, room: ["jonas-berg", "ines-duarte", "maya-okafor"], tags: "roadmap quarter planning bets call" },
  { id: "s045", kind: "spec", no: "S-045", title: "Usage meter on the billing page", body: "Seats and runs this month against the plan, with the day it resets.", by: { name: "Jonas Berg", face: face("jonas-berg") }, date: "9 Sep 2026", month: 8, room: ["jonas-berg", "lena-fischer"], tags: "usage meter billing page spec" },
  { id: "s046", kind: "spec", no: "S-046", title: "Audit log export", body: "CSV and JSON, filtered by person and date, kept for 400 days.", by: { name: "Lena Fischer", face: face("lena-fischer") }, date: "1 Oct 2026", month: 9, room: ["lena-fischer", "ivo-brandt"], tags: "audit log export csv json spec" },
  { id: "s047", kind: "spec", no: "S-047", title: "Two-step sign-in for admins", body: "Required for every admin from 1 January; a passkey or an app code.", by: { name: "Ivo Brandt", face: face("ivo-brandt") }, date: "19 Oct 2026", month: 9, room: ["ivo-brandt"], tags: "two step sign in admins passkey security spec" },
  { id: "k008", kind: "contract", no: "K-008", title: "Pellum data processing addendum", body: "Signed 6 May. EU processing, 30 day deletion, two named subprocessors.", by: { name: "Leo Duarte", face: face("leo-duarte") }, date: "6 May 2026", month: 4, room: ["leo-duarte"], tags: "pellum contract data processing addendum" },
  { id: "k009", kind: "contract", no: "K-009", title: "Minna reseller agreement", body: "Signed 30 July. Resale in the Nordics, 20 percent margin, yearly review.", by: { name: "Maya Okafor", face: face("maya-okafor") }, date: "30 Jul 2026", month: 6, room: ["maya-okafor", "leo-duarte"], tags: "minna reseller contract nordics" },
];

export const QUERIES: { query: string; ids: string[]; answer: string }[] = [
  { query: "why did annual billing go away", ids: ["d114", "c212", "p031"], answer: "Annual billing was dropped on 4 Sep because it was 9 percent of revenue and 40 percent of refunds [1][2]. Existing annual customers renew once more; Halvorsen keeps annual until March 2027 [3]." },
  { query: "who owns the EU data move", ids: ["d120", "s044", "i019"], answer: "Ivo Brandt owns the EU move end to end; support sends the emails [1]. The cut-over runs Sundays at 02:00 CET [2]. One incident so far: slow exports on 9 Nov [3]." },
  { query: "what we told Halvorsen in March", ids: ["p031", "k007", "d097"], answer: "In March we promised Halvorsen annual billing at the old price until March 2027 [1], and it is in the signed agreement [2]. The annual discount itself changed later [3]." },
];

export const cardById = (id: string) => CARDS.find((c) => c.id === id);

/** The cards a question finds: a sample query's own cards, else every card that holds all its words. */
export function findCards(query: string): IndexCard[] {
  const q = query.trim().toLowerCase();
  const sample = QUERIES.find((x) => x.query.toLowerCase() === q);
  if (sample) return sample.ids.map(cardById).filter((c): c is IndexCard => Boolean(c));
  const words = q.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1 && !STOP.has(w));
  if (!words.length) return [];
  return CARDS.filter((c) => {
    const hay = `${c.title} ${c.body} ${c.tags} ${c.by.name}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

const STOP = new Set(["the", "a", "an", "we", "did", "do", "who", "what", "why", "in", "on", "of", "to", "go", "goes", "away", "is", "was", "it", "our", "us", "how", "when"]);

/** The agent's answer for a question: the sample's own words, or a line built from the cards found. */
export function answerFor(query: string, found: IndexCard[]): string {
  const sample = QUERIES.find((x) => x.query.toLowerCase() === query.trim().toLowerCase());
  if (sample) return sample.answer;
  if (!found.length) return "Nothing in the cabinet answers that yet. File it as a question and the next decision will.";
  return found
    .slice(0, 3)
    .map((c, i) => `${c.title} (${c.date}) [${i + 1}]`)
    .join(". ") + ".";
}

/** Whether a card is out of date at a month on the date strip: its replacement was decided by then. */
export function staleAt(card: IndexCard, month: number): boolean {
  const next = card.supersededBy ? cardById(card.supersededBy) : undefined;
  return Boolean(next && next.month <= month);
}

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov"];

/** "1 card", "5 cards". */
export const cardCount = (n: number) => `${n} ${n === 1 ? "card" : "cards"}`;

/** Price a month by cards in the cabinet: $0 to 500 cards, then $12 per 1,000 started. */
export function cabinetPrice(cards: number): number {
  const n = Math.max(0, Math.round(cards));
  if (n <= 500) return 0;
  return Math.ceil((n - 500) / 1000) * 12;
}
