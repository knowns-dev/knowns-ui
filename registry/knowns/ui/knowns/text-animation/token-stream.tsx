"use client";
/** @registry name="token-stream" type="ui" title="Token stream" description="Text arriving token by token, like a model's reply; or follow a real stream. The newest words are warm and cool as the next ones land, and the caret glides along." */

import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { EASE as GLIDE, MOTION } from "@/registry/knowns/lib/knowns/motion";
import { EASE, hash01, TextShell, useLive, useStep } from "./text-core";

export interface TokenStreamProps {
  text: string;
  /**
   * true (default): the component plays the text out token by token.
   * false: you stream `text` yourself (append as chunks arrive); new words arrive as below, and the caret and
   * the warm words show while `streaming`.
   */
  simulate?: boolean;
  /** With simulate=false: the reply is still arriving (shows the caret). */
  streaming?: boolean;
  /** Tokens per second when simulating. Default 32. */
  speed?: number;
  /** Ms before starting when simulating. Default 300. */
  delay?: number;
  /** Replay after this many ms once done (simulate only). */
  loop?: number;
  /** Show a caret while tokens arrive. Default true. */
  caret?: boolean;
  /**
   * The newest words sit on a wash that cools as the next ones land. Default true. It is mixed from the text's own
   * colour; set `--kn-tok-tint` for another. Turn it off where the text already sits on a highlight.
   */
  trail?: boolean;
  onDone?: () => void;
  /** Start with the whole text already shown (the finished state), then replay on `loop`. For posters and previews. */
  startComplete?: boolean;
  paused?: boolean;
  className?: string;
}

/**
 * Split text into LLM-like tokens: a word keeps its leading space, long words break into 3–4 character
 * pieces. Joining the tokens gives the text back exactly.
 */
export function tokenize(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/\s*\S+|\s+/g)) {
    const chunk = m[0];
    const lead = chunk.match(/^\s*/)![0];
    const word = chunk.slice(lead.length);
    if (word.length <= 6) {
      out.push(chunk);
      continue;
    }
    let i = 0;
    let first = true;
    while (i < word.length) {
      const len = first ? 4 : i % 2 ? 3 : 4;
      out.push((first ? lead : "") + word.slice(i, i + len));
      i += len;
      first = false;
    }
  }
  return out;
}

/** How many tokens of `next` are already shown, given `shown` tokens of `prev` were visible. */
export function keptTokens(prev: string, next: string, shown: number): number {
  const p = tokenize(prev).slice(0, shown).join("");
  return next.startsWith(p) ? tokenize(p).length : 0;
}

/** Scripts written without spaces: a run of them is many words. */
const DENSE = "\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}\\p{Script=Thai}\\p{Script=Lao}\\p{Script=Khmer}\\p{Script=Myanmar}";
const HAS_DENSE = new RegExp(`[${DENSE}]`, "u");
const PIECES = new RegExp(`[${DENSE}]{1,2}[\\p{M}\\p{P}]*|[^${DENSE}]+`, "gu");
/** A word no line can break inside: only such a word may be a box of its own, so it wraps the same once it settles. */
const SOLID = /^[\p{P}\p{S}]*[\p{L}\p{M}\p{N}]+(?:['’.,][\p{L}\p{M}\p{N}]+)*[\p{P}\p{S}]*$/u;
const BREAKS_INSIDE = new RegExp(`[${DENSE}\\p{Script=Hangul}]`, "u");

export interface StreamWord {
  /** The space before it. */
  lead: string;
  text: string;
  /** Where its first letter is in the text. */
  at: number;
}

/**
 * What warms and cools as one: a word, or up to two characters where a script has no spaces. Joining lead and text gives
 * the text back, and text that grows at the end never changes the words before its last one.
 */
export function streamWords(text: string): StreamWord[] {
  const out: StreamWord[] = [];
  for (const m of text.matchAll(/(\s*)(\S+)|\s+$/g)) {
    const body = m[2];
    if (body === undefined) {
      out.push({ lead: m[0], text: "", at: m.index + m[0].length });
      continue;
    }
    const lead = m[1] ?? "";
    let at = m.index + lead.length;
    const pieces = HAS_DENSE.test(body) ? (body.match(PIECES) ?? [body]) : [body];
    pieces.forEach((piece, i) => {
      out.push({ lead: i ? "" : lead, text: piece, at });
      at += piece.length;
    });
  }
  return out;
}

/** Words are drawn in blocks. The last two are live; the ones before are plain text, so a long reply costs no more per token than a short one. */
const BLOCK = 24;

/** How many of the newest words are warm. */
const WARM = 4;

/* The warmth is one wash, not a box per word: each word runs from the heat of the one before it (--kntx-a) to its own
   (--kntx-b), spaces included, so it fades out behind the caret and wraps with the text. Registered, so it can ease.
   The newest word's wash runs on under the caret and ends round at its edge, so the two are one shape; the room it takes
   there is given back by the margin. Dark ink on white shows more than light ink on black, so light is weaker. */
const CSS = `
@property --kntx-a { syntax: "<percentage>"; inherits: false; initial-value: 0%; }
@property --kntx-b { syntax: "<percentage>"; inherits: false; initial-value: 0%; }
@keyframes kntx-word { from { opacity: 0; transform: translateY(.3em) } }
@keyframes kntx-warm { from { --kntx-a: 0%; --kntx-b: 0% } }
[data-kn-text="token-stream"] [data-wash] { padding-block: .12em; background-image: linear-gradient(to right, color-mix(in srgb, var(--kn-tok-tint, currentColor) var(--kntx-a), transparent), color-mix(in srgb, var(--kn-tok-tint, currentColor) var(--kntx-b), transparent)); transition: --kntx-a var(--kn-dur-slow, 280ms) ${EASE}, --kntx-b var(--kn-dur-slow, 280ms) ${EASE}; animation: kntx-warm var(--kn-dur, 180ms) ${EASE} backwards; }
[data-kn-text="token-stream"] [data-wash]:dir(rtl) { background-image: linear-gradient(to left, color-mix(in srgb, var(--kn-tok-tint, currentColor) var(--kntx-a), transparent), color-mix(in srgb, var(--kn-tok-tint, currentColor) var(--kntx-b), transparent)); }
[data-kn-text="token-stream"] { --kntx-top: 11%; }
.dark [data-kn-text="token-stream"] { --kntx-top: 16%; }
[data-kn-text="token-stream"] [data-heat="0"] { --kntx-a: calc(var(--kntx-top) * .62); --kntx-b: var(--kntx-top); --kntx-end: calc(.06em + max(.08em, 2px)); padding-inline-end: var(--kntx-end); margin-inline-end: calc(var(--kntx-end) * -1); border-start-end-radius: .2em; border-end-end-radius: .2em; }
[data-kn-text="token-stream"] [data-heat="1"] { --kntx-a: calc(var(--kntx-top) * .3); --kntx-b: calc(var(--kntx-top) * .62); }
[data-kn-text="token-stream"] [data-heat="2"] { --kntx-a: calc(var(--kntx-top) * .12); --kntx-b: calc(var(--kntx-top) * .3); }
[data-kn-text="token-stream"] [data-heat="3"] { --kntx-b: calc(var(--kntx-top) * .12); }
[data-kn-text="token-stream"] [data-word="solid"] { display: inline-block; white-space: nowrap; }
[data-kn-text="token-stream"] [data-in] { animation: kntx-word var(--kn-dur-slow, 280ms) ${EASE} backwards; }
`;

/** One live word. Letters that join it later fade in on their own; the ones already there never replay. */
const Word = memo(function Word({ lead, text, solo, heat, still, delay }: { lead: string; text: string; solo: boolean; heat?: number; still: boolean; delay: number }) {
  // How it arrived, kept from the first render: a later one must not restart it.
  const [enter] = useState({ still, delay });
  const [parts, setParts] = useState([text]);
  const had = parts.join("");
  if (had !== text) setParts(text.startsWith(had) ? [...parts, text.slice(had.length)] : [text]);
  const solid = solo && text.length <= 24 && SOLID.test(text) && !BREAKS_INSIDE.test(text);
  const late = enter.delay ? { animationDelay: `${enter.delay}ms` } : undefined;
  return (
    <span data-wash="" data-heat={heat} style={late}>
      {lead}
      <span data-word={solid ? "solid" : "open"} data-in={enter.still ? undefined : ""} style={late}>
        {parts.map((p, i) => (i ? <span key={i} data-in="">{p}</span> : p))}
      </span>
    </span>
  );
});

/**
 * The caret takes no room in the line, so it never wraps by itself or moves the text when it goes. It glides forward
 * along a line and simply starts the next one: it never flies back across the text.
 */
function GlideCaret() {
  const seat = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const run = useRef<Animation | null>(null);
  useLayoutEffect(() => {
    const el = bar.current;
    if (!seat.current || !el || typeof el.animate !== "function") return;
    const now = { x: seat.current.offsetLeft, y: seat.current.offsetTop };
    const was = last.current;
    last.current = now;
    if (!was || (was.x === now.x && was.y === now.y)) return;
    // Where it is drawn right now, mid-glide or not.
    const drawn = run.current?.playState === "running" ? new DOMMatrixReadOnly(getComputedStyle(el).transform).m41 : 0;
    run.current?.cancel();
    // Another line, or a text that starts over: it is simply there.
    if (Math.abs(was.y - now.y) > 2 || now.x < was.x) return;
    run.current = el.animate([{ transform: `translateX(${was.x + drawn - now.x}px)` }, { transform: "none" }], { duration: MOTION.base, easing: GLIDE.out });
    run.current.finished?.catch(() => {});
  });
  useEffect(() => () => run.current?.cancel(), []);
  return (
    <span ref={seat} data-caret="" className="relative inline-block h-[1.05em] w-0 translate-y-[.16em] align-baseline">
      <span ref={bar} className="absolute inset-y-0 left-[.06em] w-[.08em] min-w-[2px] rounded-full bg-current opacity-70" />
    </span>
  );
}

/**
 * Text arriving token by token, like a model's reply. Plays itself, or follows a real stream
 * (simulate={false}). A new word rises into place on a wash that cools as the next words land, not with time: when
 * the stream waits, the last words stay warm and show where it stopped. Screen readers get the whole text; reduced motion shows it at once.
 * Pauses offscreen and in hidden tabs.
 */
export function TokenStream({ text, simulate = true, streaming, speed = 32, delay = 300, loop, caret = true, trail = true, onDone, startComplete, paused, className }: TokenStreamProps) {
  const root = useRef<HTMLSpanElement>(null);
  const { live, reduced } = useLive(root, paused);
  const tokens = useMemo(() => tokenize(text), [text]);
  const [n, setN] = useState(simulate && !startComplete ? 0 : tokens.length);
  const [cycle, setCycle] = useState(0);
  const words = useMemo(() => streamWords(text), [text]);
  const blocks = useMemo(() => {
    const out: string[] = [];
    for (let i = 0; i < words.length; i += BLOCK) out.push(words.slice(i, i + BLOCK).map((w) => w.lead + w.text).join(""));
    return out;
  }, [words]);
  const ends = useMemo(() => {
    let at = 0;
    return tokens.map((t) => (at += t.length));
  }, [tokens]);
  /** Words before this one were there from the start, or came with a new text: they do not play. */
  const [still, setStill] = useState(simulate || streaming ? 0 : words.length);

  // Keep what is already shown when the text grows (a stream) or restart when it changes.
  // Adjusted during render, so the new text never paints with the old count.
  const [prevText, setPrevText] = useState(text);
  if (prevText !== text) {
    setPrevText(text);
    const kept = keptTokens(prevText, text, n);
    setN(simulate ? kept : tokens.length);
    if (!kept) setStill(simulate || !prevText ? 0 : words.length);
  } else if (!simulate && n !== tokens.length) setN(tokens.length);

  const done = n >= tokens.length;
  const doneRef = useRef(onDone);
  useLayoutEffect(() => {
    doneRef.current = onDone;
  });
  useEffect(() => {
    if (simulate && done && tokens.length) doneRef.current?.();
  }, [simulate, done, tokens.length, cycle]);

  // Each token waits about 1/speed, with a little jitter and a longer beat after punctuation.
  const base = 1000 / Math.max(1, speed);
  const prevTok = tokens[n - 1] ?? "";
  const wait = n === 0 ? delay : base * (0.55 + hash01(n, cycle) * 0.9) * (/[.!?:]$/.test(prevTok) ? 4 : /,$/.test(prevTok) ? 2 : 1);
  useStep(live && simulate, done ? (loop !== undefined ? loop : null) : wait, () => {
    if (done) {
      setN(0);
      setCycle((c) => c + 1);
    } else {
      // Sometimes two tokens land in one frame, like a real stream.
      setN((k) => Math.min(tokens.length, k + (hash01(k, 7) > 0.8 ? 2 : 1)));
    }
  }, `${n}:${cycle}`);

  const shown = reduced ? tokens.length : n;
  const showCaret = caret && !reduced && (simulate ? !done : !!streaming);

  // The letters out so far (never half of a surrogate pair), and the word the last one is in.
  let out = shown ? (ends[shown - 1] ?? 0) : 0;
  if (/[\udc00-\udfff]/.test(text[out] ?? "")) out--;
  const last = wordAt(words, out);
  // Trailing space is not a word: the newest real one stays the warmest.
  const tip = words[last]?.text ? last : last - 1;
  // Words that land together come in one after another, within 160ms.
  const [batch, setBatch] = useState({ last, from: 0 });
  if (batch.last !== last) setBatch({ last, from: last > batch.last ? batch.last + 1 : 0 });
  const step = Math.min(24, 160 / Math.max(1, last - batch.from + 1));
  const writing = !reduced && (simulate ? n > 0 && !done : !!streaming);
  const lastBlock = Math.floor(last / BLOCK);
  const plain = reduced || (startComplete && cycle === 0);

  return (
    <TextShell kind="token-stream" label={text} live={live} css={CSS} rootRef={root} className={className}>
      <span className="whitespace-pre-wrap">
        {plain ? (
          <span data-still="">{text.slice(0, out)}</span>
        ) : (
          blocks.slice(0, lastBlock + 1).map((block, b) =>
            b < lastBlock - 1 ? (
              <span key={`${cycle}-${b}`}>{block}</span>
            ) : (
              <span key={`${cycle}-${b}`}>
                {words.slice(b * BLOCK, Math.min(last + 1, (b + 1) * BLOCK)).map((w, k) => {
                  const i = b * BLOCK + k;
                  const age = tip - i;
                  // Space on both sides: not a piece of a longer run.
                  const solo = (!i || w.lead !== "") && words[i + 1]?.lead !== "";
                  return <Word key={i} lead={w.lead} text={i === last ? w.text.slice(0, out - w.at) : w.text} solo={solo} heat={trail && writing && age >= 0 && age < WARM ? age : undefined} still={i < still} delay={Math.round(Math.max(0, i - batch.from) * step)} />;
                })}
              </span>
            ),
          )
        )}
        {showCaret && <GlideCaret key={cycle} />}
      </span>
    </TextShell>
  );
}

/** The last word that has started once `out` letters are shown, or -1. */
function wordAt(words: readonly StreamWord[], out: number): number {
  let lo = 0;
  let hi = words.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    const w = words[mid]!;
    if (w.at - (w.text ? 0 : 1) < out) lo = mid + 1;
    else hi = mid;
  }
  return lo - 1;
}

export default TokenStream;
