/**
 * drag-selection.js
 * Zero-dependency ESM runtime for marquee (drag-to-select) views:
 * - 4 px threshold, live intersect or contain selection, Shift add, Cmd/Ctrl toggle
 * - content-coordinate box pinned to the scrolled content
 * - frame-loop autoscroll near view edges
 * - count chip, bulk bar, clicks with an anchor, keyboard parity, Escape restore
 */

export const THRESHOLD = 4;

function norm(rect) {
  const x = Math.min(rect.x, rect.x + rect.w);
  const y = Math.min(rect.y, rect.y + rect.h);
  return { x, y, w: Math.abs(rect.w), h: Math.abs(rect.h) };
}

/** Strict edge test for intersect or contain. */
export function hit(rect, box, mode = "intersect") {
  const r = norm(rect);
  const b = norm(box);
  if (mode === "contain") return r.x >= b.x && r.y >= b.y && r.x + r.w <= b.x + b.w && r.y + r.h <= b.y + b.h;
  return r.x < b.x + b.w && r.x + r.w > b.x && r.y < b.y + b.h && r.y + r.h > b.y;
}

/** Sort rects once by top and binary-search candidates per frame. */
export function indexRects(rects) {
  const sorted = rects.map((rect, i) => ({ ...norm(rect), i })).sort((a, b) => a.y - b.y);
  return {
    query(box, mode = "intersect") {
      const b = norm(box);
      const out = [];
      let lo = 0;
      let hi = sorted.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (sorted[mid].y + sorted[mid].h <= b.y) lo = mid + 1;
        else hi = mid;
      }
      for (let k = lo; k < sorted.length; k++) {
        const r = sorted[k];
        if (r.y >= b.y + b.h) break;
        if (hit(r, b, mode)) out.push(r.i);
      }
      return out;
    },
  };
}

/** Rect generator for uniform grids in content coordinates. */
export function gridRects({ columns, width, height, gapX = 8, gapY = 8, x = 0, y = 0 }) {
  return (i) => ({
    x: x + (i % columns) * (width + gapX),
    y: y + Math.floor(i / columns) * (height + gapY),
    w: width,
    h: height,
  });
}

/** Width of the edge autoscroll band: 15% of the view, clamped to 24-56 px. */
export function edgeZone(size) {
  return Math.max(24, Math.min(56, size * 0.15));
}

/** Autoscroll speed in px/s by distance to the view edge (negative is outside). */
export function edgeSpeed(distanceToEdge, zone) {
  if (distanceToEdge >= zone) return 0;
  if (distanceToEdge >= 0) {
    const p = 1 - distanceToEdge / zone;
    return 40 + 560 * p * p;
  }
  const out = Math.min(200, -distanceToEdge);
  return 600 + 1800 * (out / 200);
}

/** Cmd on Apple platforms, Ctrl elsewhere. */
export function modKey(event, platform = typeof navigator !== "undefined" ? navigator.platform : "") {
  const mac = /Mac|iPhone|iPad/i.test(platform || "");
  return mac ? Boolean(event.metaKey) : Boolean(event.ctrlKey);
}

function findScroller(el) {
  let node = el.parentElement;
  while (node && node !== document.body) {
    const style = getComputedStyle(node);
    if (/(auto|scroll)/.test(style.overflowY) || /(auto|scroll)/.test(style.overflowX)) return node;
    node = node.parentElement;
  }
  return el;
}

export function marquee(el, options = {}) {
  if (!el || typeof document === "undefined") {
    return { selected: new Set(), size: 0, set() {}, add() {}, remove() {}, toggle() {}, all() {}, clear() {}, refresh() {}, destroy() {} };
  }
  const win = el.ownerDocument.defaultView;
  const scroller = options.scroller === null ? null : options.scroller ?? findScroller(el);
  const bar = options.bar ?? null;
  const itemsSelector = options.items ?? "[data-key]";
  const baseMode = options.mode ?? "intersect";
  const threshold = options.threshold ?? THRESHOLD;
  const auto = options.autoscroll === false ? null : { zone: 56, min: 24, share: 0.15, ramp: 200, ...(options.autoscroll || {}) };

  let items = [];
  let keys = [];
  let rects = [];
  let byKey = new Map();
  let index = null;
  let columns = options.columns ?? 0;

  const selected = new Set();
  let base = new Set();
  let anchorKey = null;
  let leadKey = null;

  let pending = false;
  let dragging = false;
  let pointerId = null;
  let startClient = null;
  let lastClient = null;
  let startContent = null;
  let mods = { shift: false, meta: false, alt: false };
  let boxEl = null;
  let chipEl = null;
  let liveEl = null;
  let rafId = null;
  let dragStartTime = 0;
  let lastFrameTime = 0;
  let announceTimer = null;
  const listeners = [];

  const on = (target, type, handler, capture = false) => {
    target.addEventListener(type, handler, capture);
    listeners.push(() => target.removeEventListener(type, handler, capture));
  };

  function ensureLive() {
    if (liveEl) return liveEl;
    liveEl = document.createElement("div");
    liveEl.className = "ds-sr";
    liveEl.setAttribute("role", "status");
    liveEl.setAttribute("aria-live", "polite");
    (el.parentElement ?? document.body).appendChild(liveEl);
    return liveEl;
  }

  function announce(text) {
    if (announceTimer) clearTimeout(announceTimer);
    announceTimer = setTimeout(() => {
      announceTimer = null;
      ensureLive().textContent = text;
    }, 40);
  }

  function measure() {
    items = Array.from(el.querySelectorAll(itemsSelector));
    keys = items.map((item, i) => item.dataset.key ?? item.getAttribute("data-key") ?? String(i));
    byKey = new Map(items.map((item, i) => [keys[i], item]));
    const elRect = el.getBoundingClientRect();
    const kx = elRect.width / Math.max(1, el.offsetWidth);
    const ky = elRect.height / Math.max(1, el.offsetHeight);
    rects = items.map((item) => {
      const r = item.getBoundingClientRect();
      return {
        x: (r.left - elRect.left) / kx - el.clientLeft,
        y: (r.top - elRect.top) / ky - el.clientTop,
        w: r.width / kx,
        h: r.height / ky,
      };
    });
    index = indexRects(rects);
    if (!columns && rects.length) {
      const firstY = Math.round(rects[0].y);
      columns = rects.filter((r) => Math.round(r.y) === firstY).length || 1;
    }
    items.forEach((item, i) => {
      item.setAttribute("role", "option");
      item.dataset.key = keys[i];
      item.setAttribute("aria-selected", selected.has(keys[i]) ? "true" : "false");
    });
    paintLead();
  }

  function paint(key, on) {
    const item = byKey.get(key);
    if (!item) return;
    item.setAttribute("aria-selected", on ? "true" : "false");
    if (on) item.dataset.selected = "true";
    else delete item.dataset.selected;
  }

  function paintLead() {
    for (const item of items) delete item.dataset.lead;
    const lead = byKey.get(leadKey);
    if (lead) lead.dataset.lead = "true";
  }

  function activeMode() {
    if (mods.alt) return baseMode === "contain" ? "intersect" : "contain";
    return baseMode;
  }

  function updateBar() {
    if (!bar) return;
    if (selected.size > 0) bar.dataset.open = "true";
    else delete bar.dataset.open;
    const count = bar.querySelector("[data-count]") ?? bar.querySelector(".ds-count");
    if (count) count.textContent = String(selected.size);
  }

  function updateChip() {
    if (!chipEl) return;
    if (!dragging || selected.size === 0 || !lastClient) {
      delete chipEl.dataset.open;
      return;
    }
    chipEl.dataset.open = "true";
    chipEl.textContent = String(selected.size);
    const w = chipEl.offsetWidth || 28;
    const h = chipEl.offsetHeight || 22;
    let x = lastClient.x + 14;
    let y = lastClient.y + 18;
    if (x + w > win.innerWidth - 8) x = lastClient.x - 14 - w;
    if (y + h > win.innerHeight - 8) y = lastClient.y - 18 - h;
    chipEl.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }

  function applySelection(next, phase, meta = {}) {
    const added = [];
    const removed = [];
    for (const key of next) {
      if (!selected.has(key)) {
        selected.add(key);
        added.push(key);
      }
    }
    for (const key of [...selected]) {
      if (!next.has(key)) {
        selected.delete(key);
        removed.push(key);
      }
    }
    for (const key of added) paint(key, true);
    for (const key of removed) paint(key, false);
    updateBar();
    updateChip();
    if (typeof options.onChange === "function") options.onChange(new Set(selected), { phase, added, removed, ...meta });
  }

  function toContent(clientX, clientY) {
    const r = el.getBoundingClientRect();
    const kx = r.width / Math.max(1, el.offsetWidth);
    const ky = r.height / Math.max(1, el.offsetHeight);
    return {
      x: (clientX - r.left) / kx - el.clientLeft,
      y: (clientY - r.top) / ky - el.clientTop,
    };
  }

  function contentBox() {
    const current = toContent(lastClient.x, lastClient.y);
    const maxW = Math.max(el.scrollWidth, el.offsetWidth);
    const maxH = Math.max(el.scrollHeight, el.offsetHeight);
    const x1 = Math.min(Math.max(0, startContent.x), maxW);
    const y1 = Math.min(Math.max(0, startContent.y), maxH);
    const x2 = Math.min(Math.max(0, current.x), maxW);
    const y2 = Math.min(Math.max(0, current.y), maxH);
    return { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1) };
  }

  function readMods(event) {
    return { shift: Boolean(event.shiftKey), meta: modKey(event), alt: Boolean(event.altKey) };
  }

  function smoothstep(t) {
    const x = Math.min(1, Math.max(0, t));
    return x * x * (3 - 2 * x);
  }

  function autoscroll(now, dt) {
    if (!auto || !scroller || !lastClient) return;
    const rect = scroller.getBoundingClientRect();
    const zoneY = Math.max(auto.min, Math.min(auto.zone, rect.height * auto.share));
    const zoneX = Math.max(auto.min, Math.min(auto.zone, rect.width * auto.share));
    const ramp = smoothstep((now - dragStartTime) / Math.max(1, auto.ramp));
    let dy = 0;
    let dx = 0;
    if (scroller.scrollHeight > scroller.clientHeight + 1) {
      const bottomDistance = rect.bottom - lastClient.y;
      const topDistance = lastClient.y - rect.top;
      if (bottomDistance < zoneY && scroller.scrollTop + scroller.clientHeight < scroller.scrollHeight - 1) {
        dy += edgeSpeed(bottomDistance, zoneY);
      } else if (topDistance < zoneY && scroller.scrollTop > 0) {
        dy -= edgeSpeed(topDistance, zoneY);
      }
    }
    if (scroller.scrollWidth > scroller.clientWidth + 1) {
      const rightDistance = rect.right - lastClient.x;
      const leftDistance = lastClient.x - rect.left;
      if (rightDistance < zoneX && scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 1) {
        dx += edgeSpeed(rightDistance, zoneX);
      } else if (leftDistance < zoneX && scroller.scrollLeft > 0) {
        dx -= edgeSpeed(leftDistance, zoneX);
      }
    }
    const sy = rect.height / Math.max(1, scroller.clientHeight || 1);
    const sx = rect.width / Math.max(1, scroller.clientWidth || 1);
    if (dy) scroller.scrollTop += (dy * ramp * dt) / 1000 / sy;
    if (dx) scroller.scrollLeft += (dx * ramp * dt) / 1000 / sx;
  }

  function frame(now) {
    rafId = null;
    if (!dragging) return;
    const dt = Math.min(34, lastFrameTime ? Math.max(0, now - lastFrameTime) : 16);
    lastFrameTime = now;
    autoscroll(now, dt);
    const box = contentBox();
    if (boxEl) {
      boxEl.style.left = `${Math.round(box.x)}px`;
      boxEl.style.top = `${Math.round(box.y)}px`;
      boxEl.style.width = `${Math.round(box.w)}px`;
      boxEl.style.height = `${Math.round(box.h)}px`;
    }
    const hits = index ? index.query(box, activeMode()) : [];
    const next = new Set();
    if (mods.shift) {
      for (const key of base) next.add(key);
      for (const i of hits) next.add(keys[i]);
    } else if (mods.meta) {
      for (const key of base) next.add(key);
      for (const i of hits) {
        const key = keys[i];
        if (next.has(key)) next.delete(key);
        else next.add(key);
      }
    } else {
      for (const i of hits) next.add(keys[i]);
    }
    applySelection(next, "drag");
    updateChip();
    rafId = win.requestAnimationFrame(frame);
  }

  function startDrag() {
    pending = false;
    dragging = true;
    dragStartTime = win.performance.now();
    lastFrameTime = 0;
    base = new Set(selected);
    boxEl = document.createElement("div");
    boxEl.className = "ds-box";
    boxEl.setAttribute("aria-hidden", "true");
    el.appendChild(boxEl);
    chipEl = document.createElement("div");
    chipEl.className = "ds-chip";
    chipEl.setAttribute("aria-hidden", "true");
    document.body.appendChild(chipEl);
    el.dataset.dragging = "true";
    rafId = win.requestAnimationFrame(frame);
  }

  function endDrag(cancelled) {
    if (!pending && !dragging) return;
    const wasDragging = dragging;
    dragging = false;
    pending = false;
    if (rafId !== null) {
      win.cancelAnimationFrame(rafId);
      rafId = null;
    }
    delete el.dataset.dragging;
    if (boxEl) {
      boxEl.remove();
      boxEl = null;
    }
    if (chipEl) {
      chipEl.remove();
      chipEl = null;
    }
    try {
      if (pointerId !== null && el.hasPointerCapture?.(pointerId)) el.releasePointerCapture(pointerId);
    } catch {
      /* ignore */
    }
    pointerId = null;
    win.removeEventListener("keydown", onWindowKey, true);
    win.removeEventListener("keyup", onWindowKey, true);
    if (!wasDragging) return;
    if (cancelled) {
      applySelection(new Set(base), "cancel");
      return;
    }
    applySelection(new Set(selected), "end");
    announce(selected.size ? `${selected.size} selected` : "Selection cleared");
  }

  function onWindowKey(event) {
    if (event.key === "Escape" && (dragging || pending)) {
      event.preventDefault();
      endDrag(true);
      return;
    }
    mods = readMods(event);
  }

  function onPointerDown(event) {
    if (event.button !== undefined && event.button !== 0) return;
    if (event.pointerType === "touch" && !options.touch) return;
    if (dragging || pending) return;
    const item = event.target.closest?.(itemsSelector);
    if (item && el.contains(item)) return;
    if (event.target.closest?.("a, button, input, label, select, textarea, [data-ds-stop]")) return;
    if (typeof options.canStart === "function" && !options.canStart(event)) return;
    event.preventDefault();
    pointerId = event.pointerId;
    try {
      el.setPointerCapture?.(event.pointerId);
    } catch {
      /* ignore */
    }
    pending = true;
    startClient = { x: event.clientX, y: event.clientY };
    lastClient = { ...startClient };
    startContent = toContent(event.clientX, event.clientY);
    mods = readMods(event);
    base = new Set(selected);
    win.addEventListener("keydown", onWindowKey, true);
    win.addEventListener("keyup", onWindowKey, true);
  }

  function onPointerMove(event) {
    if (!pending && !dragging) return;
    lastClient = { x: event.clientX, y: event.clientY };
    mods = readMods(event);
    if (pending && !dragging) {
      const distance = Math.hypot(event.clientX - startClient.x, event.clientY - startClient.y);
      if (distance < threshold) return;
      startDrag();
    }
  }

  function onPointerUp() {
    if (!pending && !dragging) return;
    const wasDragging = dragging;
    const hadModifier = mods.shift || mods.meta;
    endDrag(false);
    if (!wasDragging && !hadModifier && selected.size > 0) {
      applySelection(new Set(), "clear");
      announce("Selection cleared");
    }
  }

  function onPointerCancel() {
    if (pending || dragging) endDrag(true);
  }

  function onClick(event) {
    const item = event.target.closest?.(itemsSelector);
    if (!item || !el.contains(item)) return;
    if (event.target.closest?.("[data-ds-stop]")) return;
    const key = item.dataset.key;
    if (event.shiftKey && anchorKey != null) {
      const a = keys.indexOf(anchorKey);
      const b = keys.indexOf(key);
      if (a >= 0 && b >= 0) {
        const [lo, hi] = a < b ? [a, b] : [b, a];
        const next = new Set();
        for (let i = lo; i <= hi; i++) next.add(keys[i]);
        applySelection(next, "click");
      } else {
        applySelection(new Set([key]), "click");
      }
      leadKey = key;
    } else if (modKey(event)) {
      const next = new Set(selected);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      applySelection(next, "click");
      anchorKey = key;
      leadKey = key;
    } else {
      applySelection(new Set([key]), "click");
      anchorKey = key;
      leadKey = key;
    }
    paintLead();
    announce(selected.size ? `${selected.size} selected` : "Selection cleared");
    if (typeof options.onOpen === "function" && event.detail >= 2) options.onOpen(key, event);
  }

  function onElKeyDown(event) {
    if (!keys.length) return;
    const key = event.key;
    const moveKeys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"];
    if (key === "a" || key === "A") {
      if (modKey(event)) {
        event.preventDefault();
        applySelection(new Set(keys), "all");
        announce(`${keys.length} selected`);
      }
      return;
    }
    if (key === "Escape") {
      if (selected.size) {
        event.preventDefault();
        applySelection(new Set(), "clear");
        announce("Selection cleared");
      }
      return;
    }
    if (key === " " || key === "Spacebar") {
      const target = leadKey ?? keys[0];
      if (!target) return;
      event.preventDefault();
      const next = new Set(selected);
      if (next.has(target)) next.delete(target);
      else next.add(target);
      anchorKey = target;
      applySelection(next, "key");
      paintLead();
      announce(selected.size ? `${selected.size} selected` : "Selection cleared");
      return;
    }
    if (!moveKeys.includes(key)) return;
    event.preventDefault();
    const current = Math.max(0, keys.indexOf(leadKey ?? anchorKey ?? keys[0]));
    const cols = Math.max(1, columns || 1);
    let next = current;
    if (key === "ArrowLeft") next = Math.max(0, current - 1);
    else if (key === "ArrowRight") next = Math.min(keys.length - 1, current + 1);
    else if (key === "ArrowUp") next = Math.max(0, current - cols);
    else if (key === "ArrowDown") next = Math.min(keys.length - 1, current + cols);
    else if (key === "Home") next = 0;
    else if (key === "End") next = keys.length - 1;
    const nextKey = keys[next];
    const moveOnly = modKey(event);
    leadKey = nextKey;
    if (moveOnly) {
      paintLead();
      return;
    }
    if (event.shiftKey) {
      if (anchorKey == null) anchorKey = keys[current];
      const a = keys.indexOf(anchorKey);
      const b = next;
      const [lo, hi] = a < b ? [a, b] : [b, a];
      const range = new Set();
      for (let i = lo; i <= hi; i++) range.add(keys[i]);
      applySelection(range, "key");
    } else {
      anchorKey = nextKey;
      applySelection(new Set([nextKey]), "key");
    }
    paintLead();
    announce(selected.size ? `${selected.size} selected` : "Selection cleared");
  }

  el.setAttribute("role", "listbox");
  el.setAttribute("aria-multiselectable", "true");
  if (!el.hasAttribute("tabindex")) el.tabIndex = 0;

  on(el, "pointerdown", onPointerDown);
  on(el, "pointermove", onPointerMove);
  on(el, "pointerup", onPointerUp);
  on(el, "pointercancel", onPointerCancel);
  on(el, "click", onClick);
  on(el, "keydown", onElKeyDown);

  measure();
  updateBar();

  const controller = {
    get selected() {
      return new Set(selected);
    },
    get size() {
      return selected.size;
    },
    get dragging() {
      return dragging;
    },
    el,
    scroller,
    refresh() {
      measure();
      updateBar();
    },
    set(values) {
      applySelection(new Set(values), "api");
    },
    add(values) {
      const next = new Set(selected);
      for (const value of values) next.add(value);
      applySelection(next, "api");
    },
    remove(values) {
      const next = new Set(selected);
      for (const value of values) next.delete(value);
      applySelection(next, "api");
    },
    toggle(key) {
      const next = new Set(selected);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      applySelection(next, "api");
    },
    all() {
      applySelection(new Set(keys), "all");
      announce(`${keys.length} selected`);
    },
    clear() {
      applySelection(new Set(), "clear");
      announce("Selection cleared");
    },
    focus(key) {
      if (key && byKey.has(key)) {
        leadKey = key;
        paintLead();
      }
      el.focus();
    },
    destroy() {
      endDrag(true);
      if (announceTimer) clearTimeout(announceTimer);
      for (const off of listeners) off();
      listeners.length = 0;
      boxEl?.remove();
      chipEl?.remove();
      liveEl?.remove();
    },
  };
  return controller;
}
