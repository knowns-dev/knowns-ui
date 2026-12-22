/**
 * pointer-intent.js
 * Zero-dependency ESM runtime for pointer intent:
 * - menuAim(): open submenus when the pointer slows down, hold through the safe triangle, grace on leave
 * - tooltips(): one sliding tooltip per group with a wait-once delay
 * - hoverCard(): intent open, safe travel into the card, grace on leave
 * - prefetchOnIntent(): prefetch links when the pointer settles
 */

export const DEFAULTS = {
  window: 100,
  speed: 0.1,
  hold: 300,
  grace: 300,
  slack: 8,
  tooltipDelay: 500,
  tooltipSkip: 300,
  tooltipGrace: 100,
  gap: 8,
  cardDelay: 400,
  focusDelay: 500,
  prefetchDelay: 65,
};

const sharedTrail = [];
let trailUsers = 0;
function onGlobalPointerMove(event) {
  const t = performance.now();
  sharedTrail.push({ x: event.clientX, y: event.clientY, t });
  while (sharedTrail.length > 2 && t - sharedTrail[0].t > 240) sharedTrail.shift();
}
function attachTrail() {
  if (trailUsers++ === 0 && typeof window !== "undefined") window.addEventListener("pointermove", onGlobalPointerMove, { passive: true });
}
function detachTrail() {
  if (trailUsers > 0 && --trailUsers === 0 && typeof window !== "undefined") window.removeEventListener("pointermove", onGlobalPointerMove);
}

/** Pointer speed in px/ms over the last `windowMs`, using the newest sample. */
export function pointerSpeed(samples, now = samples.at(-1)?.t ?? 0, windowMs = 100) {
  if (!samples || samples.length < 2) return 0;
  const last = samples[samples.length - 1];
  let ref = samples[0];
  for (let i = samples.length - 1; i >= 0; i--) {
    if (samples[i].t <= now - windowMs) {
      ref = samples[i];
      break;
    }
  }
  const dt = Math.max(1, now - ref.t);
  return Math.hypot(last.x - ref.x, last.y - ref.y) / dt;
}

export function inTriangle(px, py, a, b, c) {
  const d1 = (px - b.x) * (a.y - b.y) - (a.x - b.x) * (py - b.y);
  const d2 = (px - c.x) * (b.y - c.y) - (b.x - c.x) * (py - c.y);
  const d3 = (px - a.x) * (c.y - a.y) - (c.x - a.x) * (py - a.y);
  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(hasNeg && hasPos);
}

/** Safe triangle from the pointer's exit point to the panel's near edge. */
export function aimTriangle(apex, rect, slack = DEFAULTS.slack) {
  if (!apex || !rect) return null;
  const { left, right, top, bottom } = rect;
  if (left >= apex.x) {
    return {
      side: "right",
      points: [
        { x: apex.x, y: apex.y },
        { x: left - slack, y: top - slack },
        { x: left - slack, y: bottom + slack },
      ],
    };
  }
  if (right <= apex.x) {
    return {
      side: "left",
      points: [
        { x: apex.x, y: apex.y },
        { x: right + slack, y: top - slack },
        { x: right + slack, y: bottom + slack },
      ],
    };
  }
  if (top >= apex.y) {
    return {
      side: "bottom",
      points: [
        { x: apex.x, y: apex.y },
        { x: left - slack, y: top - slack },
        { x: right + slack, y: top - slack },
      ],
    };
  }
  if (bottom <= apex.y) {
    return {
      side: "top",
      points: [
        { x: apex.x, y: apex.y },
        { x: left - slack, y: bottom + slack },
        { x: right + slack, y: bottom + slack },
      ],
    };
  }
  return null;
}

export function menuAim(root, options = {}) {
  if (!root || typeof document === "undefined") {
    return { destroy() {}, close() {}, open() {}, get active() { return null; } };
  }
  const opts = { ...DEFAULTS, ...options };
  const items = Array.from(root.querySelectorAll(opts.items ?? ".knu-menu-item"));
  const panelFor = (item) => {
    if (typeof opts.panel === "function") return opts.panel(item);
    const id = item.getAttribute("aria-controls");
    return id ? document.getElementById(id) : item.querySelector(".knu-intent-panel");
  };
  const panels = new Map();
  for (const item of items) {
    const panel = panelFor(item);
    if (panel) panels.set(item, panel);
  }

  let active = null;
  let activePanel = null;
  let apex = null;
  let hovered = null;
  let intentTimer = null;
  let graceTimer = null;

  const clearIntent = () => {
    if (intentTimer) {
      clearTimeout(intentTimer);
      intentTimer = null;
    }
  };
  const clearGrace = () => {
    if (graceTimer) {
      clearTimeout(graceTimer);
      graceTimer = null;
    }
  };
  const show = (item, panel) => {
    if (typeof opts.show === "function") opts.show(panel, item);
    else panel.dataset.open = "true";
  };
  const hide = (item, panel) => {
    if (typeof opts.hide === "function") opts.hide(panel, item);
    else delete panel.dataset.open;
  };
  const close = () => {
    clearIntent();
    clearGrace();
    if (active) {
      if (activePanel) hide(active, activePanel);
      active.removeAttribute("data-active");
      active.setAttribute("aria-expanded", "false");
      if (typeof opts.onClose === "function") opts.onClose(active, activePanel);
    }
    active = null;
    activePanel = null;
    apex = null;
  };
  const setActive = (item, panel) => {
    if (!item) return;
    if (active === item) return;
    if (active) {
      if (activePanel) hide(active, activePanel);
      active.removeAttribute("data-active");
      active.setAttribute("aria-expanded", "false");
    }
    active = item;
    activePanel = panel ?? panels.get(item) ?? null;
    active.dataset.active = "true";
    if (activePanel) {
      active.setAttribute("aria-expanded", "true");
      activePanel.style.setProperty("--knu-origin", "left top");
      show(active, activePanel);
      if (typeof opts.onOpen === "function") opts.onOpen(active, activePanel);
    } else {
      active.setAttribute("aria-expanded", "false");
    }
  };
  const insideTriangle = (x, y) => {
    if (!active || !activePanel || !apex) return false;
    const tri = aimTriangle(apex, activePanel.getBoundingClientRect(), opts.slack);
    if (!tri) return false;
    const [a, b, c] = tri.points;
    return inTriangle(x, y, a, b, c);
  };
  const schedule = (item, action) => {
    clearIntent();
    intentTimer = setTimeout(() => {
      intentTimer = null;
      if (hovered !== item) return;
      const speed = pointerSpeed(sharedTrail, performance.now(), opts.window);
      if (speed <= opts.speed) action();
      else schedule(item, action);
    }, opts.window);
  };

  const onItemEnter = (item) => (event) => {
    if (event.pointerType === "touch") return;
    clearGrace();
    hovered = item;
    apex = { x: event.clientX, y: event.clientY };
    if (item === active) return;
    if (active && activePanel && insideTriangle(event.clientX, event.clientY)) return;
    const panel = panels.get(item);
    if (panel) {
      schedule(item, () => setActive(item, panel));
    } else {
      schedule(item, () => {
        if (active) close();
      });
    }
  };
  const onItemMove = (item) => (event) => {
    if (item === active) apex = { x: event.clientX, y: event.clientY };
  };
  const onItemLeave = (item) => () => {
    if (hovered === item) hovered = null;
  };
  const onRootEnter = () => clearGrace();
  const onRootLeave = () => {
    clearGrace();
    if (!active) return;
    graceTimer = setTimeout(() => {
      graceTimer = null;
      close();
    }, opts.grace);
  };
  const onRootFocusIn = (event) => {
    const item = event.target.closest?.(opts.items ?? ".knu-menu-item");
    if (!item || !root.contains(item)) return;
    const panel = panels.get(item);
    if (panel) setActive(item, panel);
    else if (active) close();
  };
  const onRootKeyDown = (event) => {
    const list = items;
    const index = list.indexOf(document.activeElement);
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (index < 0) return;
      event.preventDefault();
      const next = (index + (event.key === "ArrowDown" ? 1 : -1) + list.length) % list.length;
      list[next].focus();
    } else if (event.key === "Escape") {
      if (active) {
        event.preventDefault();
        const previous = active;
        close();
        previous.focus?.();
      }
    } else if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      if (active && activePanel) {
        event.preventDefault();
        const target = activePanel.querySelector(".knu-menu-item, .knu-subitem, button, a");
        if (event.key === "ArrowRight" && target) target.focus();
        else if (event.key === "ArrowLeft") {
          active.focus();
          close();
        }
      }
    }
  };
  const onRootPointerDown = (event) => {
    const item = event.target.closest?.(opts.items ?? ".knu-menu-item");
    if (!item || !root.contains(item)) return;
    const panel = panels.get(item);
    if (!panel) return;
    if (event.pointerType === "touch") {
      if (active === item) close();
      else setActive(item, panel);
    }
  };

  attachTrail();
  items.forEach((item) => {
    item.addEventListener("pointerenter", onItemEnter(item));
    item.addEventListener("pointermove", onItemMove(item));
    item.addEventListener("pointerleave", onItemLeave(item));
  });
  root.addEventListener("pointerenter", onRootEnter);
  root.addEventListener("pointerleave", onRootLeave);
  root.addEventListener("focusin", onRootFocusIn);
  root.addEventListener("keydown", onRootKeyDown);
  root.addEventListener("pointerdown", onRootPointerDown);

  return {
    get active() {
      return active;
    },
    open(item) {
      const panel = panels.get(item) ?? (typeof item === "string" ? panels.get(items.find((el) => el.dataset.id === item)) : null);
      const target = typeof item === "string" ? items.find((el) => el.dataset.id === item) : item;
      if (target) setActive(target, panel ?? panels.get(target));
    },
    close,
    destroy() {
      clearIntent();
      clearGrace();
      items.forEach((item) => {
        item.removeEventListener("pointerenter", onItemEnter(item));
        item.removeEventListener("pointermove", onItemMove(item));
        item.removeEventListener("pointerleave", onItemLeave(item));
      });
      root.removeEventListener("pointerenter", onRootEnter);
      root.removeEventListener("pointerleave", onRootLeave);
      root.removeEventListener("focusin", onRootFocusIn);
      root.removeEventListener("keydown", onRootKeyDown);
      root.removeEventListener("pointerdown", onRootPointerDown);
      close();
      detachTrail();
    },
  };
}

/** @param {Document | Element} [root] */
export function tooltips(root = document, options = {}) {
  if (!root || typeof document === "undefined") return { destroy() {}, show() {}, hide() {} };
  const opts = { ...DEFAULTS, ...options };
  const selector = opts.selector ?? "[data-tooltip]";
  const tip = document.createElement("div");
  tip.className = "knu-tip";
  tip.setAttribute("role", "tooltip");
  const label = document.createElement("span");
  label.className = "knu-tip-label";
  const kbd = document.createElement("kbd");
  kbd.hidden = true;
  tip.append(label, kbd);
  (opts.container ?? document.body).appendChild(tip);

  let current = null;
  let pending = null;
  let showTimer = null;
  let hideTimer = null;
  let lastHiddenAt = -Infinity;

  const clearTimers = () => {
    if (showTimer) {
      clearTimeout(showTimer);
      showTimer = null;
    }
    if (hideTimer) {
      clearTimeout(hideTimer);
      hideTimer = null;
    }
  };
  const place = (trigger) => {
    const rect = trigger.getBoundingClientRect();
    const w = tip.offsetWidth;
    const h = tip.offsetHeight;
    const side = trigger.dataset.tooltipSide || opts.side || "top";
    let x = rect.left + rect.width / 2 - w / 2;
    let y = side === "bottom" ? rect.bottom + opts.gap : rect.top - h - opts.gap;
    if (side !== "bottom" && y < 4) y = rect.bottom + opts.gap;
    if (side === "bottom" && y + h > window.innerHeight - 4) y = rect.top - h - opts.gap;
    x = Math.min(Math.max(4, x), Math.max(4, window.innerWidth - w - 4));
    tip.dataset.side = y > rect.top ? "bottom" : "top";
    tip.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  };
  const show = (trigger) => {
    if (!trigger || !trigger.dataset.tooltip) return;
    clearTimers();
    pending = null;
    label.textContent = trigger.dataset.tooltip;
    const shortcut = trigger.dataset.shortcut;
    kbd.textContent = shortcut ?? "";
    kbd.hidden = !shortcut;
    tip.dataset.open = "true";
    place(trigger);
    current = trigger;
    if (typeof opts.onShow === "function") opts.onShow(trigger);
  };
  const hide = (cool = false) => {
    clearTimers();
    pending = null;
    if (tip.dataset.open === "true") lastHiddenAt = performance.now();
    if (cool) lastHiddenAt = -Infinity;
    tip.dataset.open = "false";
    if (current) {
      const previous = current;
      current = null;
      if (typeof opts.onHide === "function") opts.onHide(previous);
    }
  };
  const triggerFrom = (target) => target?.closest?.(selector) ?? null;
  const onPointerOver = (event) => {
    if (event.pointerType === "touch") return;
    const trigger = triggerFrom(event.target);
    if (!trigger || !root.contains(trigger)) return;
    if (trigger === current || trigger === pending) return;
    clearTimers();
    pending = trigger;
    const warm = tip.dataset.open === "true" || performance.now() - lastHiddenAt < opts.skip;
    const delay = warm ? 0 : opts.delay;
    showTimer = setTimeout(() => show(trigger), delay);
  };
  const onPointerOut = (event) => {
    const trigger = triggerFrom(event.target);
    if (!trigger) return;
    if (trigger !== current && trigger !== pending) return;
    clearTimers();
    const wasPending = trigger === pending;
    pending = null;
    if (wasPending) return;
    hideTimer = setTimeout(() => hide(), opts.grace);
  };
  const onFocusIn = (event) => {
    const trigger = triggerFrom(event.target);
    if (!trigger || !root.contains(trigger)) return;
    if (trigger.matches(":focus-visible")) show(trigger);
  };
  const onFocusOut = (event) => {
    const trigger = triggerFrom(event.target);
    if (trigger && trigger === current) hide();
  };
  const onScroll = () => hide(true);
  const onKeyDown = (event) => {
    if (event.key === "Escape") hide(true);
  };
  const onPointerDown = () => hide(true);

  root.addEventListener("pointerover", onPointerOver);
  root.addEventListener("pointerout", onPointerOut);
  root.addEventListener("focusin", onFocusIn);
  root.addEventListener("focusout", onFocusOut);
  window.addEventListener("scroll", onScroll, true);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("pointerdown", onPointerDown);

  return {
    get current() {
      return current;
    },
    show,
    hide,
    destroy() {
      hide();
      root.removeEventListener("pointerover", onPointerOver);
      root.removeEventListener("pointerout", onPointerOut);
      root.removeEventListener("focusin", onFocusIn);
      root.removeEventListener("focusout", onFocusOut);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
      tip.remove();
    },
  };
}

export function hoverCard(trigger, card, options = {}) {
  if (!trigger || !card || typeof document === "undefined") return { destroy() {}, show() {}, hide() {} };
  const opts = { ...DEFAULTS, ...options };
  let openTimer = null;
  let closeTimer = null;
  let apex = null;
  let open = false;
  const clearOpen = () => {
    if (openTimer) {
      clearTimeout(openTimer);
      openTimer = null;
    }
  };
  const clearClose = () => {
    if (closeTimer) {
      clearTimeout(closeTimer);
      closeTimer = null;
    }
  };
  const show = () => {
    clearOpen();
    clearClose();
    open = true;
    card.dataset.open = "true";
    trigger.setAttribute("aria-expanded", "true");
    if (typeof opts.onOpen === "function") opts.onOpen();
  };
  const hide = () => {
    clearOpen();
    clearClose();
    if (!open) return;
    open = false;
    delete card.dataset.open;
    trigger.setAttribute("aria-expanded", "false");
    if (typeof opts.onClose === "function") opts.onClose();
  };
  const scheduleClose = () => {
    clearClose();
    closeTimer = setTimeout(hide, opts.grace);
  };
  const inPath = (x, y) => {
    if (!apex) return false;
    const tri = aimTriangle(apex, card.getBoundingClientRect(), opts.slack);
    if (!tri) return false;
    const [a, b, c] = tri.points;
    return inTriangle(x, y, a, b, c);
  };
  const onTriggerEnter = (event) => {
    if (event.pointerType === "touch") return;
    clearClose();
    apex = { x: event.clientX, y: event.clientY };
    clearOpen();
    openTimer = setTimeout(show, opts.cardDelay);
  };
  const onTriggerMove = (event) => {
    apex = { x: event.clientX, y: event.clientY };
  };
  const onTriggerLeave = (event) => {
    clearOpen();
    if (inPath(event.clientX, event.clientY)) scheduleClose();
    else scheduleClose();
  };
  const onCardEnter = () => clearClose();
  const onCardLeave = () => scheduleClose();
  const onFocusIn = () => {
    clearClose();
    clearOpen();
    openTimer = setTimeout(show, opts.focusDelay);
  };
  const onFocusOut = (event) => {
    if (card.contains(event.relatedTarget) || event.relatedTarget === trigger) return;
    hide();
  };
  const onKeyDown = (event) => {
    if (event.key === "Escape") hide();
  };

  trigger.setAttribute("aria-expanded", "false");
  trigger.setAttribute("aria-controls", card.id || (card.id = `knu-card-${Math.random().toString(36).slice(2, 8)}`));
  trigger.addEventListener("pointerenter", onTriggerEnter);
  trigger.addEventListener("pointermove", onTriggerMove);
  trigger.addEventListener("pointerleave", onTriggerLeave);
  trigger.addEventListener("focusin", onFocusIn);
  trigger.addEventListener("focusout", onFocusOut);
  card.addEventListener("pointerenter", onCardEnter);
  card.addEventListener("pointerleave", onCardLeave);
  document.addEventListener("keydown", onKeyDown);

  return {
    get open() {
      return open;
    },
    show,
    hide,
    destroy() {
      hide();
      trigger.removeEventListener("pointerenter", onTriggerEnter);
      trigger.removeEventListener("pointermove", onTriggerMove);
      trigger.removeEventListener("pointerleave", onTriggerLeave);
      trigger.removeEventListener("focusin", onFocusIn);
      trigger.removeEventListener("focusout", onFocusOut);
      card.removeEventListener("pointerenter", onCardEnter);
      card.removeEventListener("pointerleave", onCardLeave);
      document.removeEventListener("keydown", onKeyDown);
    },
  };
}

export function prefetchOnIntent(root = document, options = {}) {
  if (!root || typeof document === "undefined") return { prefetched: new Set(), destroy() {} };
  const opts = { ...DEFAULTS, selector: "a[href]", ...options };
  const prefetched = new Set();
  const timers = new Map();
  const load = (link) => {
    const href = link.href;
    if (!href || prefetched.has(href)) return;
    if (typeof navigator !== "undefined" && navigator.connection?.saveData) return;
    prefetched.add(href);
    if (typeof opts.load === "function") opts.load(href, link);
    else {
      const node = document.createElement("link");
      node.rel = "prefetch";
      node.href = href;
      document.head.appendChild(node);
    }
  };
  const linkFrom = (target) => target?.closest?.(opts.selector) ?? null;
  const onPointerOver = (event) => {
    if (event.pointerType === "touch") return;
    const link = linkFrom(event.target);
    if (!link || !root.contains(link)) return;
    if (timers.has(link)) return;
    timers.set(
      link,
      setTimeout(() => {
        timers.delete(link);
        load(link);
      }, opts.prefetchDelay),
    );
  };
  const onPointerOut = (event) => {
    const link = linkFrom(event.target);
    if (!link) return;
    const timer = timers.get(link);
    if (timer) {
      clearTimeout(timer);
      timers.delete(link);
    }
  };
  const onPointerDown = (event) => {
    const link = linkFrom(event.target);
    if (link && root.contains(link)) load(link);
  };
  root.addEventListener("pointerover", onPointerOver);
  root.addEventListener("pointerout", onPointerOut);
  root.addEventListener("pointerdown", onPointerDown);
  return {
    prefetched,
    destroy() {
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
      root.removeEventListener("pointerover", onPointerOver);
      root.removeEventListener("pointerout", onPointerOut);
      root.removeEventListener("pointerdown", onPointerDown);
    },
  };
}
