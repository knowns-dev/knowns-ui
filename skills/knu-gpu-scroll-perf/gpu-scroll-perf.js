/**
 * gpu-scroll-perf.js
 * Zero-dependency ESM runtime for 60-120fps scrolling:
 * - Offscreen [data-off] animation freeze
 * - 140ms scroll-settle debounce
 * - Two-tier center-band video playback (near +/-50%, band -20%)
 * - Static DOM CLS risk measurement
 */

/**
 * Observes elements and toggles `data-off=""` whenever they exit the viewport margin,
 * pausing all descendant CSS animations via `[data-off] * { animation-play-state: paused }`.
 */
export function observeOffscreenFreeze(
  elements,
  { rootMargin = "120px 0px", threshold = 0, onChange } = {},
) {
  const list = Array.from(elements || []).filter(Boolean);
  if (!list.length || typeof globalThis.IntersectionObserver !== "function") {
    return () => {};
  }

  const io = new globalThis.IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const el = entry.target;
        const off = !entry.isIntersecting;
        if (off) el.setAttribute("data-off", "");
        else el.removeAttribute("data-off");
        if (typeof onChange === "function") onChange(el, off);
      }
    },
    { rootMargin, threshold },
  );

  for (const el of list) io.observe(el);
  return () => io.disconnect();
}

/**
 * Tracks passive scroll activity and fires callbacks once scroll settles for `settleMs` (default 140ms).
 */
export function createScrollSettle({
  target = globalThis.window,
  settleMs = 140,
  onScrolling,
  onSettled,
} = {}) {
  let timer = null;
  let scrolling = false;
  let active = false;

  const trigger = () => {
    if (!scrolling) {
      scrolling = true;
      if (typeof onScrolling === "function") onScrolling();
    }
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      scrolling = false;
      if (typeof onSettled === "function") onSettled();
    }, settleMs);
  };

  const attach = () => {
    if (active || !target || typeof target.addEventListener !== "function") return;
    active = true;
    target.addEventListener("scroll", trigger, { passive: true });
  };

  const destroy = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (active && target && typeof target.removeEventListener === "function") {
      target.removeEventListener("scroll", trigger);
    }
    active = false;
    scrolling = false;
  };

  return {
    attach,
    destroy,
    notifyScroll: trigger,
    isScrolling: () => scrolling,
    settleMs,
  };
}

/**
 * Manages two-tier video playback for scrolling galleries:
 * - `near` (+/-50% viewport): warms metadata / calls `onWarm`
 * - `band` (-20% top & bottom): plays only videos inside the center 60% viewport band
 */
export function createCenterBandMedia({
  nearMargin = "50% 0px",
  bandMargin = "-20% 0px",
  onWarm,
  onPlay,
  onPause,
} = {}) {
  const videos = new Set();
  const canObserve = typeof globalThis.IntersectionObserver === "function";

  const nearObserver = canObserve
    ? new globalThis.IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const video = entry.target;
            if (video.dataset?.src && !video.getAttribute("src")) {
              video.setAttribute("src", video.dataset.src);
            }
            if (video.preload === "none") video.preload = "metadata";
            if (typeof onWarm === "function") onWarm(video);
          }
        },
        { rootMargin: nearMargin },
      )
    : null;

  const bandObserver = canObserve
    ? new globalThis.IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            const video = entry.target;
            if (entry.isIntersecting) {
              const playResult = typeof video.play === "function" ? video.play() : null;
              if (playResult && typeof playResult.catch === "function") playResult.catch(() => {});
              video.setAttribute("data-playing", "true");
              if (typeof onPlay === "function") onPlay(video);
            } else {
              if (typeof video.pause === "function") video.pause();
              video.removeAttribute("data-playing");
              if (typeof onPause === "function") onPause(video);
            }
          }
        },
        { rootMargin: bandMargin, threshold: 0.1 },
      )
    : null;

  return {
    observe(video) {
      if (!video || videos.has(video)) return;
      videos.add(video);
      nearObserver?.observe(video);
      bandObserver?.observe(video);
    },
    unobserve(video) {
      if (!video || !videos.has(video)) return;
      videos.delete(video);
      nearObserver?.unobserve(video);
      bandObserver?.unobserve(video);
    },
    destroy() {
      nearObserver?.disconnect();
      bandObserver?.disconnect();
      videos.clear();
    },
    size: () => videos.size,
  };
}

/**
 * Audits media elements inside a container for missing intrinsic dimensions (CLS risk).
 * Returns `{ totalMedia, unsizedCount, score, riskyElements }` where `score` is 0 (clean) to 1.
 */
export function measureClsRisk(root = globalThis.document) {
  if (!root || typeof root.querySelectorAll !== "function") {
    return { totalMedia: 0, unsizedCount: 0, score: 0, riskyElements: [] };
  }
  const nodes = Array.from(root.querySelectorAll("img, video, iframe"));
  const riskyElements = [];

  for (const el of nodes) {
    const hasAttrs = Boolean(el.getAttribute("width") && el.getAttribute("height"));
    const style = el.style || {};
    const hasStyleRatio = Boolean(style.aspectRatio || (style.width && style.height));
    const cls = typeof el.className === "string" ? el.className : "";
    const hasUtilityRatio = /\b(?:aspect-|size-|h-\d|h-\[)/.test(cls);
    if (!hasAttrs && !hasStyleRatio && !hasUtilityRatio) {
      riskyElements.push(el);
    }
  }

  const totalMedia = nodes.length;
  const unsizedCount = riskyElements.length;
  const score = totalMedia === 0 ? 0 : Math.round((unsizedCount / totalMedia) * 1000) / 1000;
  return { totalMedia, unsizedCount, score, riskyElements };
}
