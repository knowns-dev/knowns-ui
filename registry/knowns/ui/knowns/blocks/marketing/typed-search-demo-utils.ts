/** @registry part-of="typed-search-demo" */
/**
 * The script of a typed search demo: every visible state of the field, the wait before it, and which query's results
 * are on show. A query's results arrive when its last letter is typed and stay while it is deleted, so the results
 * area is never empty and never flickers between queries.
 */
import { typeFrames, type TypeStep } from "../../text-animation/typewriter";

export interface SearchFrame {
  /** Text in the field. */
  text: string;
  /** Ms before this frame shows. */
  wait: number;
  /** Index of the query whose results are on show. */
  active: number;
}

/**
 * Frames for a list of queries: type, hold, delete, next. The first frame is the first query already typed (so a
 * poster or a still shows a full field and its results), and the list loops back to it.
 */
export function searchTimeline(queries: readonly string[], { hold = 1800, typeSpeed = 60, deleteSpeed = 24 }: { hold?: number; typeSpeed?: number; deleteSpeed?: number } = {}): SearchFrame[] {
  const first = queries[0];
  if (first === undefined) return [];
  if (queries.length === 1) return [{ text: first, wait: 0, active: 0 }];
  // Start from the first query fully typed: hold, delete it, type each other query (hold, delete), then type the
  // first again. That last frame is frame 0, so it is dropped and its wait moves to frame 0 for the loop.
  const gap = 280;
  // typeFrames starts from an empty field, so the script types the first query too and those frames are dropped.
  const typedFirst = Array.from(first).length;
  const script: TypeStep[] = [first, { pause: hold }, { back: typedFirst }, { pause: gap }];
  for (const q of queries.slice(1)) script.push(q, { pause: hold }, { back: Array.from(q).length }, { pause: gap });
  script.push(first);
  const frames = typeFrames(script, typeSpeed, deleteSpeed).slice(typedFirst);
  const out: SearchFrame[] = [{ text: first, wait: 0, active: 0 }];
  let active = 0;
  let next = 1;
  for (const f of frames) {
    if (next < queries.length && f.text === queries[next]) {
      active = next;
      next += 1;
    }
    out.push({ text: f.text, wait: f.wait, active });
  }
  const last = out.pop();
  if (out[0] && last) out[0].wait = last.wait;
  return out;
}

/** Lower case words of a string, for matching. */
const words = (s: string) => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/**
 * Items whose text holds every word of the query (as a word start), in their original order, without repeats.
 * An empty query matches nothing (the caller shows the demo's own results then).
 */
export function matchResults<T>(items: readonly T[], query: string, text: (item: T) => string, key: (item: T) => string): T[] {
  const q = words(query);
  if (q.length === 0) return [];
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    const k = key(item);
    if (seen.has(k)) continue;
    const w = words(text(item));
    if (q.every((part) => w.some((x) => x.startsWith(part)))) {
      seen.add(k);
      out.push(item);
    }
  }
  return out;
}
