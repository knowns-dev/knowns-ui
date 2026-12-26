/**
 * Films a real component in your running app, used by a hand that follows a script, at an exact 60 fps.
 *
 *   node component-video.js film.mjs [--theme dark] [--stills 0,2.5,6] [--out videos] [--pages 4]
 *
 * Needs `playwright` (with its Chromium) in the project and `ffmpeg` on the path. Time in the page is virtual: timers,
 * requestAnimationFrame, performance.now and every CSS or Web Animations animation follow a clock this file moves 1/60 s at
 * a time, so a slow computer makes the same video as a fast one. The real mouse goes where the drawn pointer is, so hover,
 * press and focus are the component's own.
 */
const FPS = 60;
/** Seconds: the used component fades out, then the first frame fades in over the empty stage. */
export const RESET = 0.75;
/** How long a click is down when the script does not say. */
export const PRESS = 0.11;

const clamp = (v) => Math.min(1, Math.max(0, v));

/** A CSS cubic-bezier as a function. */
export function bezier(x1, y1, x2, y2) {
  const at = (a, b, s) => 3 * a * s * (1 - s) ** 2 + 3 * b * s ** 2 * (1 - s) + s ** 3;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let [lo, hi] = [0, 1];
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (at(x1, x2, mid) < x) lo = mid;
      else hi = mid;
    }
    return at(y1, y2, (lo + hi) / 2);
  };
}

/** Off quickly, and a long slow end as the hand takes aim. */
const HAND = bezier(0.32, 0.02, 0.18, 1);
const GLIDE = bezier(0.4, 0, 0.2, 1);

/**
 * Where a hand is at `u` (0 to 1) of its way: on a slight arc, and on a long way a little too far and back.
 * `bow` is 1 or -1, the side the arc bends to.
 */
export function handAt(from, to, u, bow = 1) {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const past = Math.hypot(dx, dy) > 260 ? 0.018 * Math.sin(Math.PI * clamp((u - 0.55) / 0.45)) ** 2 : 0;
  const p = HAND(clamp(u)) + past;
  const side = bow * 0.07 * Math.sin(Math.PI * HAND(clamp(u)));
  return { x: from.x + dx * p - dy * side, y: from.y + dy * p + dx * side };
}

/** Fills in what a film script leaves out. Sizes are video px; the page is laid out at size / scale CSS px. */
export function plan(film) {
  for (const key of ["name", "url", "target", "length", "beats"]) if (film?.[key] === undefined) throw new Error(`The film script needs "${key}".`);
  const size = film.size ?? 1080;
  const page = Math.round(size / (film.scale ?? 2));
  return { width: 460, warm: 1, top: undefined, watermark: "", block: [], darkClass: "dark", ...film, size, page, density: size / page, rest: film.rest ?? { x: size * 0.72, y: size * 0.86 }, beats: [...film.beats].sort((a, b) => a.at - b.at) };
}

/** Runs in the page before anything else. The clock takes over once the page has loaded. */
function installClock() {
  const real = { raf: requestAnimationFrame.bind(window), now: performance.now.bind(performance), date: Date.now, set: setTimeout.bind(window) };
  let vt = 0;
  let id = 1;
  let frames = [];
  let seed = 7;
  const timers = new Map();
  const born = new WeakMap();
  // Every page plays the whole film, so all of them must draw the same luck.
  Math.random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const hold = () => {
    for (const a of document.getAnimations()) {
      if (!(a.timeline instanceof DocumentTimeline)) continue; // one that follows a scroll has no clock
      if (!born.has(a)) born.set(a, vt);
      const at = vt - born.get(a);
      if (at >= (a.effect?.getComputedTiming().endTime ?? Infinity)) a.finish();
      else {
        a.pause();
        a.currentTime = at;
      }
    }
  };
  window.__cv = {
    painted: () => new Promise((done) => real.raf(() => real.raf(done))),
    settle: () => new Promise((done) => real.set(() => real.set(done, 0), 0)),
    hold,
    take() {
      vt = real.now();
      const day = real.date() - vt;
      window.requestAnimationFrame = (fn) => (frames.push({ id, fn }), id++);
      window.cancelAnimationFrame = (n) => void (frames = frames.filter((f) => f.id !== n));
      performance.now = () => vt;
      Date.now = () => day + vt;
      window.setTimeout = (fn, ms = 0, ...a) => (timers.set(id, { at: vt + Math.max(0, +ms || 0), fn, a }), id++);
      window.setInterval = (fn, ms = 0, ...a) => (timers.set(id, { at: vt + Math.max(1, +ms || 1), every: Math.max(1, +ms || 1), fn, a }), id++);
      window.clearTimeout = window.clearInterval = (n) => void timers.delete(n);
    },
    step(ms) {
      const until = vt + ms;
      for (;;) {
        const [n, t] = [...timers].filter(([, one]) => one.at <= until).sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0] ?? [];
        if (!t) break;
        vt = Math.max(vt, t.at);
        if (t.every) t.at += t.every;
        else timers.delete(n);
        t.fn(...t.a);
      }
      vt = until;
      for (const f of frames.splice(0)) f.fn(vt);
      hold();
    },
  };
}

/** Runs in the page: hides everything but the component, and draws the stage and the pointer. */
function installStage({ target, width, top, page, watermark, rest, dark, darkClass, css }) {
  const el = document.querySelector(target);
  if (!el) throw new Error(`Nothing matches ${target}.`);
  document.documentElement.classList.toggle(darkClass, dark);
  document.documentElement.spellcheck = false;
  document.documentElement.dataset.cv = dark ? "dark" : "light";
  document.head.append(Object.assign(document.createElement("style"), { textContent: css }));
  for (let at = el; at && at !== document.body; at = at.parentElement) for (const other of at.parentElement.children) if (other !== at && !other.matches("script, style, link")) other.classList.add("cv-out");
  el.classList.add("cv-target");
  el.style.setProperty("--cv-width", `${width}px`);
  const paper = Object.assign(document.createElement("div"), { className: "cv-paper" });
  document.body.prepend(paper);
  el.style.setProperty("--cv-top", `${top ?? Math.round((page - el.offsetHeight) / 2)}px`);

  // A popover, so the pointer stays above dialogs, which the browser draws on top of everything.
  const front = Object.assign(document.createElement("div"), { className: "cv-front", popover: "manual", ariaHidden: "true" });
  const shapes = {
    arrow: '<svg width="14" height="21" viewBox="0 0 14 21" style="left:-1px;top:-1px"><path d="M1 1v15.2l3.5-3.3 2.2 5.3 2.7-1.1-2.2-5.2h4.9z" fill="#000" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/></svg>',
    hand: '<svg width="20" height="22" viewBox="0 0 20 22" style="left:-7px;top:-1px"><path d="M5.6 12.4V2.9a1.6 1.6 0 0 1 3.2 0v5.3c0-.9.7-1.5 1.5-1.5s1.5.6 1.5 1.5v.7c0-.8.7-1.4 1.5-1.4s1.5.6 1.5 1.4v.9c0-.7.6-1.2 1.3-1.2s1.3.5 1.3 1.3v4.6c0 3.7-2.3 6.2-5.8 6.2-2.7 0-4.2-1-5.6-3.2l-3.3-5.1c-.5-.8-.3-1.7.4-2.1.7-.4 1.5-.3 2 .4z" fill="#fff" stroke="#000" stroke-width="1.1" stroke-linejoin="round"/><path d="M8.8 8.2v3.3M11.8 8.9v2.7M14.8 9.8v2" stroke="#000" stroke-width=".9" stroke-linecap="round" fill="none"/></svg>',
    text: '<svg width="10" height="20" viewBox="0 0 10 20" style="left:-5px;top:-10px" fill="none" stroke-linecap="round"><path d="M2 1.5h1.2c1 0 1.8.6 1.8 1.5v14c0 .9-.8 1.5-1.8 1.5H2M8 1.5H6.8C5.8 1.5 5 2.1 5 3M8 18.5H6.8c-1 0-1.8-.6-1.8-1.5" stroke="#fff" stroke-width="2.8"/><path d="M2 1.5h1.2c1 0 1.8.6 1.8 1.5v14c0 .9-.8 1.5-1.8 1.5H2M8 1.5H6.8C5.8 1.5 5 2.1 5 3M8 18.5H6.8c-1 0-1.8-.6-1.8-1.5" stroke="#000" stroke-width="1.1"/></svg>',
  };
  const pointer = Object.assign(document.createElement("div"), { className: "cv-pointer" });
  const first = Object.assign(document.createElement("img"), { className: "cv-first", alt: "" });
  front.append(Object.assign(document.createElement("div"), { className: "cv-mark", textContent: watermark }), pointer, first);
  document.body.append(front);
  let kind = "";
  let layers = -1;
  const look = ({ x, y }) => {
    const under = document.elementFromPoint(x, y);
    const cursor = under ? getComputedStyle(under).cursor : "default";
    const text = cursor === "text" || (cursor === "auto" && under?.matches("input:not([type=checkbox], [type=radio]), textarea"));
    const next = text ? "text" : cursor === "pointer" ? "hand" : "arrow";
    if (next !== kind) pointer.innerHTML = shapes[(kind = next)];
    pointer.style.transform = `translate(${x}px, ${y}px)`;
    const open = document.querySelectorAll(":modal, :popover-open:not(.cv-front)").length;
    if (open !== layers) {
      layers = open;
      if (front.matches(":popover-open")) front.hidePopover();
      front.showPopover();
    }
  };
  look(rest);
  Object.assign(window.__cv, {
    look,
    fade: (show) => el.style.setProperty("opacity", show < 1 ? String(show) : ""),
    first: (src) => ((first.src = src), first.decode()),
    again: (show) => (first.style.opacity = String(show)),
  });
}

async function record() {
  const [{ readFile, writeFile, mkdir, mkdtemp, rm }, { join, resolve, dirname }, { tmpdir }, { pathToFileURL, fileURLToPath }, { createRequire }, { spawn }, { once }] = await Promise.all([
    import("node:fs/promises"), import("node:path"), import("node:os"), import("node:url"), import("node:module"), import("node:child_process"), import("node:events"),
  ]);
  const argv = process.argv.slice(2);
  const option = (key, fallback) => (argv.includes(key) ? argv[argv.indexOf(key) + 1] : fallback);
  if (!argv[0] || argv[0].startsWith("-")) {
    console.log("Usage: node component-video.js film.mjs [--theme light|dark] [--stills 0,2.5] [--out videos] [--pages 4]");
    return;
  }
  const film = plan((await import(pathToFileURL(resolve(argv[0])).href)).default);
  const theme = option("--theme", "light");
  const out = resolve(option("--out", "videos"));
  const stills = option("--stills")?.split(",").map((s) => Math.round(Number(s) * FPS));
  const css = await readFile(join(dirname(fileURLToPath(import.meta.url)), "component-video.css"), "utf8");
  const total = Math.round(film.length * FPS);
  const rest = { x: film.rest.x / film.density, y: film.rest.y / film.density };
  const file = join(out, `${film.name}-${theme}`);

  let playwright;
  const load = createRequire(join(process.cwd(), "film.js"));
  try {
    playwright = load("playwright");
  } catch {
    try {
      playwright = load("playwright-core");
    } catch {
      throw new Error("Install Playwright first: npm i -D playwright && npx playwright install chromium");
    }
  }
  const ffmpeg = async (args) => {
    const [code] = await once(spawn("ffmpeg", ["-loglevel", "error", "-y", ...args], { stdio: "inherit" }), "exit");
    if (code !== 0) throw new Error("ffmpeg failed.");
  };

  const browser = await playwright.chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
  const frames = await mkdtemp(join(tmpdir(), "component-video-"));
  const errors = [];
  try {
    await mkdir(out, { recursive: true });

    const open = async () => {
      const context = await browser.newContext({ viewport: { width: film.page, height: film.page }, deviceScaleFactor: 2 * film.density, colorScheme: theme, reducedMotion: "no-preference", permissions: ["clipboard-read", "clipboard-write"] });
      for (const pattern of film.block) await context.route(pattern, (route) => route.abort());
      await context.addInitScript(installClock);
      const page = await context.newPage();
      page.on("pageerror", (e) => errors.push(e.message));
      await film.prepare?.(page, { theme });
      await page.goto(film.url, { waitUntil: "load" });
      await page.locator(film.target).first().waitFor();
      await page.evaluate(async (stage) => {
        await document.fonts.ready;
        await Promise.all([...document.images].map((img) => img.decode().catch(() => {})));
        await window.__cv.settle();
        window.__cv.take();
        return stage;
      });
      await page.evaluate(installStage, { target: film.target, width: film.width, top: film.top === undefined ? undefined : film.top / film.density, page: film.page, watermark: film.watermark, rest, dark: theme === "dark", darkClass: film.darkClass, css });
      return page;
    };

    /** The picture once it holds still: the browser sometimes leaves a layer out of the first one after a change. */
    const shoot = async (page, type) => {
      await page.evaluate(() => window.__cv.painted());
      let before;
      for (let n = 0; n < 8; n++) {
        const picture = await page.screenshot(type === "png" ? { type } : { type: "jpeg", quality: 95 });
        if (before?.equals(picture)) return picture;
        before = picture;
      }
      throw new Error("A frame never holds still. Look for a video, a canvas or an iframe that keeps its own time.");
    };

    /** Plays every frame up to `last` and keeps the wanted ones. */
    const play = async (page, wanted, last, path, type) => {
      let hand = { ...rest };
      let leg;
      let roll;
      let typing;
      let [down, until, clicked, next] = [false, 0, -1, 0];
      const box = async (selector) => {
        const one = page.locator(selector).first();
        return (await one.count()) ? one.boundingBox() : null;
      };
      const calm = () => page.evaluate(async () => (await window.__cv.settle(), window.__cv.hold()));
      // Entrances play before the first frame, so the film starts and loops on a component that is all there.
      for (let i = 0; i < film.warm * FPS; i++) await page.evaluate(async (ms) => (window.__cv.step(ms), await window.__cv.settle(), window.__cv.hold()), 1000 / FPS);
      for (let i = 0; i <= last; i++) {
        const t = i / FPS;
        if (i) await page.evaluate((ms) => window.__cv.step(ms), 1000 / FPS);
        await calm();
        for (; next < film.beats.length && film.beats[next].at <= t + 1e-6; next++) {
          const beat = film.beats[next];
          if (beat.move) leg = { ...beat, from: { ...hand }, bow: next % 2 ? 1 : -1 };
          else if (beat.rest) leg = { at: beat.at, for: beat.rest, from: { ...hand }, bow: next % 2 ? 1 : -1 };
          else if (beat.click) {
            until = t + (beat.hold ?? PRESS);
            clicked = t;
          } else if (beat.type) typing = { text: beat.type, at: t, for: beat.for ?? beat.type.length * 0.07, done: 0 };
          else if (beat.key) await page.keyboard.press(beat.key);
          else if (beat.scroll) roll = { ...beat, from: await page.locator(beat.scroll).first().evaluate((el) => el.scrollTop) };
          else throw new Error(`A beat at ${beat.at} s does nothing this recorder knows.`);
        }
        if (typing) {
          const due = Math.min(typing.text.length, Math.ceil(((t - typing.at) / typing.for) * typing.text.length));
          if (due > typing.done) await page.keyboard.insertText(typing.text.slice(typing.done, due));
          typing.done = Math.max(typing.done, due);
          if (due === typing.text.length) typing = undefined;
        }
        if (roll) {
          const u = clamp((t - roll.at) / roll.for);
          await page.locator(roll.scroll).first().evaluate((el, y) => (el.scrollTop = y), roll.from + roll.by * GLIDE(u));
          if (u === 1) roll = undefined;
        }
        // After a click the hand stays where it clicked, whatever the button does next. Until then its target is measured in
        // every frame, so it follows one that moves.
        if (leg && clicked < leg.at) {
          const b = leg.move && (await box(leg.move));
          const to = leg.move ? b && { x: b.x + b.width * (leg.dx ?? 0.5), y: b.y + b.height * (leg.dy ?? 0.6) } : rest;
          if (leg.move && !b && t >= leg.at + leg.for) throw new Error(`At ${t.toFixed(2)} s the hand looks for ${leg.move}, and it is not there.`);
          if (to) hand = handAt(leg.from, to, (t - leg.at) / leg.for, leg.bow);
        }
        await page.mouse.move(hand.x, hand.y);
        if (t < until !== down) {
          down = !down;
          await (down ? page.mouse.down() : page.mouse.up());
        }
        await calm();
        const left = film.length - t;
        const again = i > 0 ? clamp(1 - left / (RESET / 2)) : 0;
        await page.evaluate(([at, show, first]) => (window.__cv.look(at), window.__cv.fade(show), window.__cv.again(first)), [hand, i > 0 ? clamp((left - RESET / 2) / (RESET / 2)) : 1, again]);
        if (i === 0 && last > total - RESET * FPS) {
          const first = await shoot(page, "png");
          await page.evaluate((src) => window.__cv.first(src), `data:image/png;base64,${first.toString("base64")}`);
        }
        if (wanted(i)) await writeFile(path(i), await shoot(page, type));
      }
    };

    if (stills) {
      await play(await open(), (i) => stills.includes(i), Math.max(...stills), (i) => `${file}-${(i / FPS).toFixed(2).padStart(5, "0")}.png`, "png");
      console.log(`${stills.length} stills in ${out}`);
    } else {
      const count = Number(option("--pages", 4));
      const share = Math.ceil(total / count);
      const pages = await Promise.all(Array.from({ length: count }, open));
      await Promise.all(pages.map((page, n) => play(page, (i) => i >= n * share && i < (n + 1) * share, Math.min(total, (n + 1) * share) - 1, (i) => join(frames, `${String(i).padStart(5, "0")}.jpg`), "jpeg")));
      const scale = ["-vf", `scale=${film.size}:${film.size}:flags=lanczos`];
      await Promise.all([
        ffmpeg(["-framerate", String(FPS), "-i", join(frames, "%05d.jpg"), ...scale, "-c:v", "libx264", "-crf", "18", "-preset", "slow", "-pix_fmt", "yuv420p", "-movflags", "+faststart", `${file}.mp4`]),
        ffmpeg(["-i", join(frames, "00000.jpg"), ...scale, `${file}.png`]),
      ]);
      console.log(`${file}.mp4: ${total} frames`);
    }
    if (errors.length) console.log("Errors in the page:", [...new Set(errors)]);
  } finally {
    await browser.close();
    await rm(frames, { recursive: true, force: true });
  }
}

if (typeof process !== "undefined" && process.argv?.[1]?.endsWith("component-video.js")) {
  record().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
}
