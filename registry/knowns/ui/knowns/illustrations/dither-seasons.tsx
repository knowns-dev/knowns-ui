"use client";
/** @registry name="dither-seasons" type="ui" title="Dither seasons" description="A mill pond drawn in ordered dither that you turn through spring, summer, autumn and winter by hand, with the lever of its sluice gate." */

/**
 * One place, four seasons, one lever. The lever is the hand lever of the sluice gate and stands on the dam: pull it and
 * the year turns outward from its foot, cell by cell in Bayer order, so half a pull is half a season. Let go and it drops
 * into the nearest of four notches. Past winter the arc runs on to a stop: that pull is the thaw, and from there the
 * lever swings home to spring by its own weight. In the dark theme it is the same place by night.
 *
 * Given another `place`, ready drawn, there is no machine to pull, so it carries a small dial in the corner, quartered by
 * season. It goes round and round, and the year turns outward from it in the same way.
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "@/registry/knowns/lib/knowns/utils";
import { fitCanvas, watchTheme } from "../blocks/backgrounds/bg-canvas";
import { mulberry32 } from "../blocks/backgrounds/bg-utils";
import { createCellLayer } from "../blocks/backgrounds/dither-cells";
import { PICTURE, PLACE, SEASONS, bakeSeason, seasonInks, turningPoints, type Place, type Plate, type Season, type View } from "./dither-seasons-scene";
import { DIAL, DIAL_TOUCH, STOP, changeOf, createDial, createLever, dialRadius, dialSpot, dragLever, grabLever, leverAngle, leverAt, leverMoving, makeFall, makePaints, nearestSeason, paintFrame, releaseLever, seasonOf, stepFall, stepLever, throwLever, type Flake, type Frame, type Kit, type Lever } from "./dither-seasons-utils";
import { useLive } from "./use-in-view";

export type { Season };
/** A place other than the mill pond, and what moves in it. */
export type DitherSeasonsPlace = Place & { live?: (k: Kit) => void };

const NAMES: Record<Season, string> = { spring: "Spring", summer: "Summer", autumn: "Autumn", winter: "Winter" };
/** The hand's speed counts only if it was still moving when it let go. */
const RELEASE_MS = 80;
/** A press that moves less than this is a tap, and a tap turns one season on. */
const TAP_PX = 6;

export interface DitherSeasonsProps {
  /** Another place, ready drawn and turned by a dial in the corner. Keep the object outside the render. Without it: the mill pond and its lever. */
  place?: DitherSeasonsPlace;
  /** The season, when you control it. */
  season?: Season;
  /** The season it starts in. Default "spring". */
  defaultSeason?: Season;
  /** Called when the lever or dial is let go, tapped or moved by a key, with the season it falls into. */
  onSeasonChange?: (season: Season) => void;
  /** Hold everything that moves by itself. The lever or dial still works. */
  paused?: boolean;
  /** What the picture is, for screen readers. Each place has its own. */
  label?: string;
  className?: string;
}

interface Stage {
  fr: Frame;
  plates: (Plate | undefined)[];
  layer: ReturnType<typeof createCellLayer>;
  ctx: CanvasRenderingContext2D;
  fall: Flake[];
  rnd: () => number;
}

/** The same size as `dialRadius`, in CSS. */
const DIAL_SIZE = `clamp(${DIAL * 200}cqh, ${DIAL_TOUCH.px * 2}px, ${DIAL_TOUCH.most * 200}cqh)`;
const DIAL_AT = `calc(${DIAL_SIZE} / 2 + 3.5cqh)`;
const DIAL_BOX = { width: DIAL_SIZE, height: DIAL_SIZE, right: DIAL_AT, bottom: DIAL_AT };
const bake = (s: number, { view, night, inks }: Pick<Frame, "view" | "night" | "inks">): Plate => bakeSeason(SEASONS[s]!, view, night, inks[s]!);

export function DitherSeasons(props: DitherSeasonsProps) {
  // Another place is another picture with another control, so it starts afresh.
  return <Scene key={props.place?.label ?? "mill-pond"} {...props} />;
}

function Scene({ place, season, defaultSeason = "spring", onSeasonChange, paused, label, className }: DitherSeasonsProps) {
  const [own, setOwn] = useState<Season>(defaultSeason);
  const value = season ?? own;
  const index = SEASONS.indexOf(value);
  // What the arm is nearest to while the hand is on it; null when it is let go.
  const [over, setOver] = useState<number | null>(null);
  // Counts let-go moments, so a season the owner of the value refuses sends the lever back.
  const [moves, setMoves] = useState(0);

  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const handle = useRef<HTMLDivElement>(null);
  const { live, reduced } = useLive(root, paused);

  const [lever] = useState<Lever>(() => (place ? createDial(index) : createLever(index)));
  // Only the first paint uses this; from then on `paint` writes the angle.
  const [rest] = useState(() => leverAngle(index));
  const stage = useRef<Stage | null>(null);
  const loop = useRef({ raf: 0, last: 0, t: 8, gust: 0, cap: index === 3 ? 1 : 0, live: false, reduced: false, hot: false });
  const drag = useRef<{ id: number; off: number; last: number; x: number; y: number; moved: boolean; trail: { at: number; t: number }[] } | null>(null);

  const paint = useCallback(() => {
    const st = stage.current;
    if (handle.current && !place) handle.current.style.transform = `translateX(-50%) rotate(${leverAngle(lever.at).toFixed(2)}deg)`;
    if (!st) return;
    const { fr, plates, layer } = st;
    const l = loop.current;
    fr.change = changeOf(lever);
    for (const s of [fr.change.from, fr.change.to]) {
      if (place && !plates[s]) return;
      plates[s] ??= bake(s, fr);
    }
    fr.lever = lever;
    fr.t = l.t;
    fr.cap = l.cap;
    fr.hot = l.hot;
    fr.fall = l.reduced ? null : st.fall;
    paintFrame(layer.px, fr);
    layer.blit(st.ctx);
  }, [lever, place]);

  const wake = useCallback(() => {
    const l = loop.current;
    if (l.raf) return;
    l.last = 0;
    const tick = (now: number) => {
      const dt = l.last ? Math.min(48, now - l.last) : 16;
      l.last = now;
      const was = lever.at;
      stepLever(lever, dt, l.reduced);
      const s = dt / 1000;
      // A fast swing stirs the air and shakes the snow off; it gathers again while the lever stands in winter.
      const speed = lever.held ? 0 : lever.v;
      l.gust += (Math.max(-0.5, Math.min(0.5, speed * 0.07)) - l.gust) * Math.min(1, s * 5);
      const cold = !lever.free && Math.abs(lever.at - 3) < 0.3;
      l.cap = l.reduced ? (cold ? 1 : 0) : Math.max(0, Math.min(1, l.cap + (cold && Math.abs(lever.at - was) < 0.002 ? s * 0.4 : cold ? -s : -s * 5)));
      if (l.live) {
        l.t += s;
        const st = stage.current;
        if (st) stepFall(st.fall, s, l.t, l.gust, st.fr.view.cols / st.fr.view.rows / 2, st.rnd, place?.crown);
      }
      paint();
      l.raf = l.live || (leverMoving(lever) && !lever.held) ? requestAnimationFrame(tick) : 0;
    };
    l.raf = requestAnimationFrame(tick);
  }, [lever, paint, place]);

  // The stage: sized to the box, drawn again when the size or the theme changes.
  useEffect(() => {
    const el = root.current;
    const cv = canvas.current;
    const ctx = cv?.getContext("2d");
    if (!el || !cv || !ctx) return;
    const layer = createCellLayer();
    let key = "";
    let idle = 0;
    const build = () => {
      const { w, W, H } = fitCanvas(cv, el, 2);
      // About 300 cells across, whole device pixels each, and never coarser than 4 CSS px.
      // A ready picture has its own grid: whole cells a little too large, which the browser scales down to the box.
      const cell = place ? Math.ceil(W / PICTURE.cols) : Math.max(2, Math.min(Math.round((4 * W) / w), Math.round(W / 300)));
      const night = getComputedStyle(el).getPropertyValue("--knds-night").trim() === "1";
      const next = `${W}x${H}/${cell}/${night}`;
      if (place) {
        cv.width = PICTURE.cols * cell;
        cv.height = PICTURE.rows * cell;
      }
      if (next === key) return place && paint();
      key = next;
      layer.resize(ctx, cv.width, cv.height, cell, 0);
      const view: View = { cols: layer.cols, rows: layer.rows, centre: place && 0, dial: place && dialRadius(el.clientHeight) };
      const inks = SEASONS.map((s) => seasonInks(s, night));
      const plates: (Plate | undefined)[] = [undefined, undefined, undefined, undefined];
      stage.current = {
        plates,
        layer,
        ctx,
        fall: makeFall(view, place?.falls, place?.crown),
        rnd: mulberry32(5),
        fr: { view, plates, inks, paints: makePaints(night), turn: turningPoints(view, place && dialSpot(view)), change: changeOf(lever), lever, t: 0, night, fall: null, cap: 0, hot: false, place },
      };
      if (place) {
        void place.picture(night).then((four) => {
          if (stage.current?.plates !== plates) return;
          four.forEach((p, s) => (plates[s] = p));
          paint();
        });
        return;
      }
      paint();
      // The other seasons are drawn one at a time in quiet moments, before a hand can ask for them.
      window.clearTimeout(idle);
      const bakeNext = () => {
        const s = plates.findIndex((p) => !p);
        if (s < 0) return;
        plates[s] = bake(s, { view, night, inks });
        idle = window.setTimeout(bakeNext, 60);
      };
      idle = window.setTimeout(bakeNext, 120);
    };
    build();
    const ro = new ResizeObserver(build);
    ro.observe(el);
    const unwatch = watchTheme(build);
    const l = loop.current;
    return () => {
      ro.disconnect();
      unwatch();
      window.clearTimeout(idle);
      cancelAnimationFrame(l.raf);
      l.raf = 0;
      stage.current = null;
    };
  }, [lever, paint, place]);

  useEffect(() => {
    const l = loop.current;
    l.live = live;
    l.reduced = reduced;
    wake();
  }, [live, reduced, wake]);

  // `touch-action` keeps the page still under a drag; where a browser lets it slip, this does. React's own is passive.
  useEffect(() => {
    const el = handle.current;
    const hold = (e: TouchEvent) => {
      if (drag.current && e.cancelable) e.preventDefault();
    };
    el?.addEventListener("touchmove", hold, { passive: false });
    return () => el?.removeEventListener("touchmove", hold);
  }, []);

  // The value leads and the arm follows, whoever changed it.
  useEffect(() => {
    if (seasonOf(lever) === index) return;
    throwLever(lever, index);
    wake();
  }, [index, moves, lever, wake]);

  const commit = (next: number) => {
    const name = SEASONS[next]!;
    if (season === undefined) setOwn(name);
    setMoves((n) => n + 1);
    if (name !== value) onSeasonChange?.(name);
  };

  const angleAt = (e: PointerEvent) => {
    if (place) {
      const box = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - box.left - box.width / 2;
      const y = e.clientY - box.top - box.height / 2;
      const at = (Math.atan2(x, -y) / (Math.PI * 2)) * STOP - 0.5;
      // The turn nearest to the last one, so the hand can go round and round. The very middle has no direction.
      const last = drag.current?.last ?? lever.at;
      return Math.hypot(x, y) < box.width * 0.08 ? last : at + Math.round((last - at) / STOP) * STOP;
    }
    const box = root.current!.getBoundingClientRect();
    const x = e.clientX - (box.left + box.width / 2 + (PLACE.pivot.x + PLACE.centre) * box.height);
    const y = box.top + PLACE.pivot.y * box.height - e.clientY;
    // Under the pivot the angle would flip over, so the hand is read as level with it.
    return leverAt((Math.atan2(x, Math.max(y, box.height * 0.02)) * 180) / Math.PI);
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || drag.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const from = angleAt(e);
    drag.current = { id: e.pointerId, off: lever.at - from, last: from, x: e.clientX, y: e.clientY, moved: false, trail: [] };
    grabLever(lever);
    loop.current.hot = true;
    wake();
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    // The arm is with the hand from the first pixel; the distance only decides whether this was a tap.
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) >= TAP_PX) d.moved = true;
    d.last = angleAt(e);
    dragLever(lever, d.last + d.off);
    d.trail.push({ at: lever.at, t: e.timeStamp });
    while (d.trail.length > 1 && e.timeStamp - d.trail[0]!.t > RELEASE_MS) d.trail.shift();
    setOver(nearestSeason(lever));
    wake();
  };
  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    loop.current.hot = e.type === "pointerup" && e.pointerType === "mouse";
    setOver(null);
    const first = d.trail.find((p) => e.timeStamp - p.t <= RELEASE_MS);
    const last = d.trail[d.trail.length - 1];
    const span = first && last ? last.t - first.t : 0;
    const v = first && last && span > 4 && e.type === "pointerup" ? Math.max(-9, Math.min(9, ((last.at - first.at) / span) * 1000)) : 0;
    const landed = releaseLever(lever, v);
    if (!d.moved && e.type === "pointerup" && !lever.free) {
      // A tap on a quarter of the dial asks for that season. On the lever, or the quarter it is in, it means "the next one".
      const quarter = place ? ((Math.round(d.last) % STOP) + STOP) % STOP : landed;
      const next = quarter === landed ? (landed + 1) % STOP : quarter;
      throwLever(lever, next);
      commit(next);
    } else commit(landed);
    wake();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey || drag.current) return;
    const at = seasonOf(lever);
    const back = place ? (at + STOP - 1) % STOP : Math.max(0, at - 1);
    const next = { ArrowRight: (at + 1) % STOP, ArrowUp: (at + 1) % STOP, ArrowLeft: back, ArrowDown: back, Home: 0, End: STOP - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    if (next === at) return;
    throwLever(lever, next);
    commit(next);
    wake();
  };

  const hover = (on: boolean) => {
    if (drag.current) return;
    loop.current.hot = on;
    wake();
  };

  const shown = over ?? index;
  return (
    <div data-kn-ill="" data-live={live} data-season={value} className={cn("@container w-full", className)}>
      <div
        ref={root}
        role="group"
        aria-label={label ?? place?.label ?? "A mill pond with a tree, a cottage and a stone dam"}
        className={cn(
          "relative w-full overflow-hidden rounded-xl [container-type:size] [--knds-night:0] select-none dark:[--knds-night:1]",
          place ? "aspect-[8/5] bg-(--knds-day) dark:bg-(--knds-dark)" : "aspect-square @lg:aspect-[8/5] @4xl:aspect-[2/1]",
        )}
        style={place && ({ "--knds-day": place.ground.day, "--knds-dark": place.ground.night } as CSSProperties)}
      >
        <canvas ref={canvas} aria-hidden="true" className="pointer-events-none absolute inset-0 block" />
        <div
          ref={handle}
          role="slider"
          tabIndex={0}
          aria-label={place ? "Season dial" : "Season lever"}
          aria-valuemin={0}
          aria-valuemax={STOP - 1}
          aria-valuenow={shown}
          aria-valuetext={NAMES[SEASONS[shown]!]}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          onLostPointerCapture={onPointerEnd}
          onPointerEnter={(e) => e.pointerType === "mouse" && hover(true)}
          onPointerLeave={() => hover(false)}
          onKeyDown={onKeyDown}
          className={cn(
            "absolute cursor-grab touch-none rounded-full outline-none focus-visible:shadow-[0_0_0_2px_#fff,0_0_0_4px_#15171c] active:cursor-grabbing",
            // A finger is wider than what it grabs, and a miss would scroll the page.
            "before:absolute before:touch-none before:rounded-full before:content-[''] pointer-coarse:before:-inset-3",
            place ? "min-h-11 min-w-11 translate-x-1/2 translate-y-1/2" : "h-[29cqh] w-[max(44px,11cqh)] origin-bottom",
          )}
          style={place ? DIAL_BOX : {
            left: `calc(50% + ${((PLACE.pivot.x + PLACE.centre) * 100).toFixed(2)}cqh)`,
            bottom: `${((1 - PLACE.pivot.y) * 100).toFixed(2)}cqh`,
            transform: `translateX(-50%) rotate(${rest}deg)`,
          }}
        />
      </div>
    </div>
  );
}
