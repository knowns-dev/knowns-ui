"use client";
/** @registry name="magnet-chips" type="ui" title="Magnet chips" description="Prompt suggestions that answer the pointer: chips lean toward it, a picked one flies into the input and types itself in while its neighbours are nudged away in order of distance. Any key finishes the typing at once; Enter sends." */

/**
 * MagnetChips: suggestions above a prompt input. Near chips lean a few px toward the pointer (each on its own spring, so
 * the lean follows the hand without a jolt). Picking one tells you at once (`onPick`), pushes the others away along their
 * bearing, nearest first, flies a copy into the input and types the prompt in. A key, a click in the input or reduced
 * motion finishes the typing at once.
 *
 * Motion: lean up to 6px on SPRING.glide; the push carries a kick into the same springs (14 to 55ms a step, 240ms in all);
 * the flight is MOTION.travel, ease in-out; typing takes 420ms at most; the chip presses to 0.94. The whole pick fits
 * MOTION.celebrate. Reduced motion: no lean, no push, no flight; the prompt is in the input at once.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { cn, focusRing } from "@/registry/knowns/lib/knowns/utils";
import { EASE, MOTION, SPRING, createSpring, prefersReducedMotion, type SpringHandle } from "@/registry/knowns/lib/knowns/motion";
import { lean, pushes, typedAt, type Point } from "./magnet-chips-utils";

export { lean, pushes, typeMs, typedAt, type Point, type Push } from "./magnet-chips-utils";

export interface MagnetSuggestion {
  id: string;
  /** On the chip, e.g. "Summarise this thread". */
  label: string;
  /** What goes into the input. Default the label. */
  prompt?: string;
  icon?: ReactNode;
}

export interface MagnetChipsProps {
  suggestions: MagnetSuggestion[];
  /** The input's text. Controlled when set. */
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** A chip was picked; called at once, before the flight and the typing. */
  onPick?: (s: MagnetSuggestion) => void;
  /** Enter (without Shift) or the send button. */
  onSubmit?: (value: string) => void;
  placeholder?: string;
  /** Name of the input for assistive tech. Default "Message". */
  label?: string;
  /** Chips lean toward the pointer. Default true. */
  magnet?: boolean;
  className?: string;
}

type Springs = { x: SpringHandle; y: SpringHandle };

export function MagnetChips({ suggestions, value: valueProp, defaultValue = "", onValueChange, onPick, onSubmit, placeholder = "Ask anything", label = "Message", magnet = true, className }: MagnetChipsProps) {
  const ids = useId();
  const [own, setOwn] = useState(defaultValue);
  const value = valueProp ?? own;
  const setValue = (v: string) => {
    if (valueProp === undefined) setOwn(v);
    onValueChange?.(v);
  };
  const root = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const flyer = useRef<HTMLSpanElement>(null);
  const chips = useRef(new Map<string, HTMLButtonElement>());
  const inner = useRef(new Map<string, HTMLSpanElement>());
  const springs = useRef(new Map<string, Springs>());
  const typing = useRef<{ text: string; raf: number; timers: number[] } | null>(null);
  const [flight, setFlight] = useState<{ s: MagnetSuggestion; n: number } | null>(null);
  const [said, setSaid] = useState("");

  // One pair of springs per chip, writing its inner span's transform.
  useLayoutEffect(() => {
    const map = springs.current;
    for (const s of suggestions) {
      if (map.has(s.id)) continue;
      const paint = () => {
        const sp = map.get(s.id);
        const el = inner.current.get(s.id);
        if (sp && el) el.style.transform = `translate(${sp.x.value.toFixed(2)}px, ${sp.y.value.toFixed(2)}px)`;
      };
      map.set(s.id, { x: createSpring(0, { config: SPRING.glide, onUpdate: paint }), y: createSpring(0, { config: SPRING.glide, onUpdate: paint }) });
    }
    for (const [id, sp] of map) {
      if (suggestions.some((s) => s.id === id)) continue;
      sp.x.stop();
      sp.y.stop();
      map.delete(id);
    }
  }, [suggestions]);

  useEffect(
    () => () => {
      for (const sp of springs.current.values()) {
        sp.x.stop();
        sp.y.stop();
      }
      if (typing.current) {
        cancelAnimationFrame(typing.current.raf);
        typing.current.timers.forEach(clearTimeout);
      }
    },
    [],
  );

  const centre = (el: Element | undefined | null): Point | undefined => {
    const r = el?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : undefined;
  };

  const onMove = (e: PointerEvent) => {
    if (!magnet || e.pointerType === "touch" || prefersReducedMotion()) return;
    const p = { x: e.clientX, y: e.clientY };
    for (const s of suggestions) {
      const c = centre(chips.current.get(s.id));
      const sp = springs.current.get(s.id);
      if (!c || !sp) continue;
      const l = lean(c, p);
      sp.x.set(l.x);
      sp.y.set(l.y);
    }
  };
  const onLeave = () => {
    for (const sp of springs.current.values()) {
      sp.x.set(0);
      sp.y.set(0);
    }
  };

  /** Ends the typing now with the whole prompt in the input. */
  const finish = () => {
    const t = typing.current;
    if (!t) return;
    cancelAnimationFrame(t.raf);
    t.timers.forEach(clearTimeout);
    typing.current = null;
    setFlight(null);
    setValue(t.text);
  };

  const pick = (s: MagnetSuggestion) => {
    finish();
    const text = s.prompt ?? s.label;
    onPick?.(s);
    setSaid(`${s.label}: added to the message`);
    field.current?.focus({ preventScroll: true });
    if (prefersReducedMotion()) return setValue(text);
    // Neighbours: a kick away from the pick, nearest first, into their own springs.
    const centres = suggestions.map((x) => centre(chips.current.get(x.id)) ?? { x: 0, y: 0 });
    const at = suggestions.findIndex((x) => x.id === s.id);
    const timers: number[] = [];
    for (const p of pushes(at, centres)) {
      const sp = springs.current.get(suggestions[p.index]!.id);
      if (!sp) continue;
      timers.push(window.setTimeout(() => (sp.x.set(0, { velocity: p.vx }), sp.y.set(0, { velocity: p.vy })), p.delay));
    }
    typing.current = { text, raf: 0, timers };
    setValue("");
    setFlight({ s, n: (flight?.n ?? 0) + 1 });
  };

  // The flight into the input, then the typing.
  useLayoutEffect(() => {
    const el = flyer.current;
    const box = root.current?.getBoundingClientRect();
    if (!flight || !el || !box) return;
    const from = chips.current.get(flight.s.id)?.getBoundingClientRect();
    const to = field.current?.getBoundingClientRect();
    if (!from || !to) return finish();
    const a = { x: from.left - box.left, y: from.top - box.top };
    const b = { x: to.left - box.left + 12, y: to.top - box.top + 8 };
    const lift = Math.min(40, Math.abs(b.y - a.y) / 3);
    const mid = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - lift };
    const anim = el.animate(
      [
        { transform: `translate(${a.x}px, ${a.y}px) scale(1)`, opacity: 1 },
        { transform: `translate(${mid.x}px, ${mid.y}px) scale(0.98)`, opacity: 1, offset: 0.5 },
        { transform: `translate(${b.x}px, ${b.y}px) scale(0.92)`, opacity: 0 },
      ],
      { duration: MOTION.travel, easing: EASE.inOut, fill: "both" },
    );
    anim.finished.catch(() => {});
    anim.onfinish = () => {
      setFlight(null);
      const t = typing.current;
      if (!t) return;
      const start = performance.now();
      const tick = () => {
        const cur = typing.current;
        if (!cur) return;
        const n = typedAt(cur.text, performance.now() - start);
        setValue(cur.text.slice(0, n));
        if (n >= cur.text.length) typing.current = null;
        else cur.raf = requestAnimationFrame(tick);
      };
      t.raf = requestAnimationFrame(tick);
    };
    return () => {
      anim.onfinish = null;
      anim.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flight]);

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    const pending = typing.current?.text;
    if (pending !== undefined) finish();
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      const v = pending ?? field.current?.value ?? value;
      if (v.trim()) onSubmit?.(v.trim());
    }
  };

  return (
    <div ref={root} className={cn("relative flex w-full flex-col gap-3", className)}>
      <ul aria-label="Suggestions" onPointerMove={onMove} onPointerLeave={onLeave} className="-m-3 flex flex-wrap gap-2 p-3">
        {suggestions.map((s) => (
          <li key={s.id}>
            <button
              ref={(el) => {
                if (el) chips.current.set(s.id, el);
                else chips.current.delete(s.id);
              }}
              type="button"
              onClick={() => pick(s)}
              className={cn(
                "group inline-flex h-8 items-center rounded-full transition-transform duration-(--kn-dur-fast) ease-(--kn-ease-out) active:scale-[.94]",
                flight?.s.id === s.id && "opacity-60",
                focusRing,
              )}
            >
              <span
                ref={(el) => {
                  if (el) inner.current.set(s.id, el);
                  else inner.current.delete(s.id);
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border bg-card px-3 text-[13px] font-medium text-foreground shadow-xs transition-colors duration-(--kn-dur-fast) ease-(--kn-ease-out) group-hover:bg-muted"
              >
                {s.icon ? <span aria-hidden="true" className="text-muted-foreground [&_svg]:size-3.5">{s.icon}</span> : null}
                {s.label}
              </span>
            </button>
          </li>
        ))}
      </ul>

      <div className="flex items-end gap-2 rounded-2xl border bg-card p-2 shadow-xs focus-within:border-foreground/30">
        <label htmlFor={`${ids}-in`} className="sr-only">
          {label}
        </label>
        <textarea
          ref={field}
          id={`${ids}-in`}
          rows={2}
          value={value}
          placeholder={placeholder}
          onChange={(e) => {
            if (typing.current) finish();
            setValue(e.target.value);
          }}
          onKeyDown={onKeyDown}
          onPointerDown={() => typing.current && finish()}
          className="min-h-12 flex-1 resize-none bg-transparent px-2.5 py-1.5 text-[13.5px] leading-[1.5] outline-none placeholder:text-muted-foreground"
        />
        <button
          type="button"
          aria-label="Send"
          disabled={!value.trim()}
          onClick={() => {
            const v = typing.current?.text ?? value;
            finish();
            if (v.trim()) onSubmit?.(v.trim());
          }}
          className={cn("grid size-8 shrink-0 place-items-center rounded-full bg-foreground text-background transition-[opacity,transform] duration-(--kn-dur-fast) ease-(--kn-ease-out) active:scale-[.97] disabled:opacity-30", focusRing)}
        >
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-4">
            <path d="M8 13V3M3.5 7.5L8 3l4.5 4.5" />
          </svg>
        </button>
      </div>

      {flight ? (
        <span ref={flyer} aria-hidden="true" className="pointer-events-none absolute top-0 left-0 z-10 inline-flex h-8 items-center rounded-full border border-border bg-card px-3 text-[13px] font-medium whitespace-nowrap shadow-md" style={{ transform: "translate(-9999px, 0)" }}>
          {flight.s.label}
        </span>
      ) : null}
      <span role="status" className="sr-only">
        {said}
      </span>
    </div>
  );
}

export default MagnetChips;
