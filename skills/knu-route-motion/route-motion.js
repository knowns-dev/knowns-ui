/**
 * route-motion.js
 * Zero-dependency ESM runtime for direction-aware page transitions:
 * - motionPlan(): slide, tab, push, fade, late, and reduced-motion plans
 * - directionFor() / tabDirection(): derive direction from the navigation
 * - navigate(): View Transitions API wrapper with shared parts, live chrome,
 *   focus and scroll handling, and a Web Animations fallback
 * - crossDocument(): multi-page direction and late-page hint
 */

export const TIMING = {
  slide: 280,
  tab: 240,
  push: 300,
  fade: 150,
  late: 160,
  reduced: 150,
  budget: 100,
};

export const EASE = {
  slide: "cubic-bezier(.2,0,0,1)",
  push: "cubic-bezier(.32,.72,0,1)",
};

export function depthOf(path) {
  return String(path ?? "")
    .split(/[?#]/)[0]
    .split("/")
    .filter(Boolean).length;
}

/** Fewer path segments is back; same or deeper is forward. */
export function directionFor(fromPath, toPath) {
  return depthOf(toPath) < depthOf(fromPath) ? "back" : "forward";
}

/** Tab direction follows the index, never history. */
export function tabDirection(fromIndex, toIndex) {
  return toIndex < fromIndex ? "back" : "forward";
}

/** Resolve the transition plan for a navigation. */
export function motionPlan({ kind = "slide", direction = "forward", late = false, reduced = false } = {}) {
  if (reduced) return { kind: "fade", direction, duration: TIMING.reduced, distance: 0, easing: EASE.slide, crossfade: true };
  if (late) return { kind: "fade", direction, duration: TIMING.late, distance: 0, easing: EASE.slide, crossfade: true };
  if (kind === "tab") return { kind, direction, duration: TIMING.tab, distance: 24, easing: EASE.slide, crossfade: false };
  if (kind === "push") return { kind, direction, duration: TIMING.push, distance: 0, easing: EASE.push, crossfade: false, parallax: 0.25 };
  if (kind === "fade") return { kind, direction, duration: TIMING.fade, distance: 0, easing: EASE.slide, crossfade: true };
  return { kind: "slide", direction, duration: TIMING.slide, distance: 40, easing: EASE.slide, crossfade: false };
}

/** Unique view-transition names for the parts of one opened item. */
export function sharedNames(key, parts = ["avatar", "title"], prefix = "knu-share") {
  const out = {};
  for (const part of parts) out[part] = `${prefix}-${key}-${part}`;
  return out;
}

export function prefersReducedMotion(win = typeof window !== "undefined" ? window : undefined) {
  return Boolean(win?.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
}

let navToken = 0;

function escapeKey(key) {
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") return CSS.escape(String(key));
  return String(key).replace(/"/g, '\\"');
}

export function prepareChrome(container = document) {
  container?.querySelectorAll?.("[data-knu-chrome]").forEach((el) => {
    const id = el.getAttribute("data-knu-chrome") || "chrome";
    el.style.viewTransitionName = `knu-chrome-${id}`;
    el.style.viewTransitionClass = "knu-chrome";
  });
}

function setShared(container, key, parts, prefix = "knu-share") {
  if (!container?.querySelectorAll || key == null) return [];
  const names = sharedNames(key, parts, prefix);
  const marked = [];
  const keySelector = escapeKey(key);
  for (const [part, name] of Object.entries(names)) {
    container.querySelectorAll(`[data-knu-key="${keySelector}"] [data-knu-share="${part}"]`).forEach((el) => {
      el.style.viewTransitionName = name;
      el.style.viewTransitionClass = "knu-share";
      marked.push(el);
    });
  }
  return marked;
}

function clearShared(container) {
  container?.querySelectorAll?.("[data-knu-share]").forEach((el) => {
    el.style.viewTransitionName = "";
    el.style.viewTransitionClass = "";
  });
}

/**
 * Run a navigation update with direction-aware motion.
 * update() must render the new page before it resolves (use flushSync in React).
 */
export async function navigate(update, options = {}) {
  const {
    direction = "forward",
    kind = "slide",
    key,
    parts = ["avatar", "title"],
    late = false,
    container = typeof document !== "undefined" ? document : null,
    root = typeof document !== "undefined" ? document.documentElement : null,
    focus = true,
    scroll = true,
    viewTransition = true,
    scroller,
    pageElement,
  } = options;
  const reduced = options.reduced ?? prefersReducedMotion();
  const plan = motionPlan({ kind, direction, late, reduced });
  const token = ++navToken;
  const useVT = viewTransition && typeof document !== "undefined" && typeof document.startViewTransition === "function";

  if (root) {
    root.dataset.knuDir = direction;
    root.dataset.knuKind = plan.kind;
    if (late) root.dataset.knuLate = "true";
    else delete root.dataset.knuLate;
  }
  prepareChrome(container ?? document);
  clearShared(container);
  const oldMarked = setShared(container, key, parts);
  let newMarked = [];
  let restoreNames = () => {};
  if (pageElement && container) {
    const basePage = container.querySelector("[data-knu-page]");
    const previousBase = basePage?.style.viewTransitionName ?? "";
    const previousTarget = pageElement.style.viewTransitionName ?? "";
    if (basePage) basePage.style.viewTransitionName = "none";
    pageElement.style.viewTransitionName = "knu-page";
    restoreNames = () => {
      if (basePage) basePage.style.viewTransitionName = previousBase;
      pageElement.style.viewTransitionName = previousTarget;
    };
  }
  const cleanup = () => {
    if (token !== navToken) return;
    for (const el of [...oldMarked, ...newMarked]) {
      el.style.viewTransitionName = "";
      el.style.viewTransitionClass = "";
    }
    restoreNames();
    if (root) {
      delete root.dataset.knuDir;
      delete root.dataset.knuKind;
      delete root.dataset.knuLate;
    }
  };

  try {
    if (useVT) {
      const transition = document.startViewTransition(async () => {
        await update();
        prepareChrome(container ?? document);
        newMarked = setShared(container, key, parts);
      });
      await transition.finished.catch(() => {});
    } else {
      await update();
      const target = options.page ?? container?.querySelector?.("[data-knu-page]") ?? null;
      if (target && typeof target.animate === "function" && !reduced) {
        let dx = 0;
        if (plan.kind === "slide" || plan.kind === "tab") dx = direction === "back" ? -plan.distance : plan.distance;
        else if (plan.kind === "push") dx = direction === "back" ? -40 : 40;
        target.animate(
          [
            { opacity: 0, transform: dx ? `translateX(${dx}px)` : "none" },
            { opacity: 1, transform: "none" },
          ],
          { duration: plan.duration, easing: plan.easing },
        );
      }
    }
  } finally {
    cleanup();
  }

  if (focus) {
    const heading = (container ?? document).querySelector?.("[data-knu-route-focus], h1");
    if (heading && typeof heading.focus === "function") {
      if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
      heading.focus({ preventScroll: true });
    }
  }
  if (scroll) {
    if (scroller) scroller.scrollTop = 0;
    else if (typeof window !== "undefined") window.scrollTo?.({ top: 0 });
  }
  return plan;
}

/** Multi-page sites: set direction and the late-page hint on pagereveal. */
export function crossDocument(doc = typeof document !== "undefined" ? document : null) {
  if (!doc || typeof window === "undefined") return () => {};
  const handler = () => {
    try {
      const navigation = window.navigation;
      const from = navigation?.activation?.from?.url;
      const to = navigation?.activation?.entry?.url ?? window.location.href;
      const dir = from ? directionFor(new URL(from).pathname, new URL(to).pathname) : "forward";
      doc.documentElement.dataset.knuDir = dir;
      if (performance.now() > 1000) doc.documentElement.dataset.knuLate = "true";
    } catch {
      /* navigation API may be unavailable */
    }
  };
  window.addEventListener("pagereveal", handler);
  return () => window.removeEventListener("pagereveal", handler);
}
