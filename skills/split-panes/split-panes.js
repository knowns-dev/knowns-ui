/**
 * split-panes.js
 * Zero-dependency ESM runtime for resizable split panes:
 * - one-frame drag updates with a min/max constraint solver
 * - snap points, rubber-band overscroll, and collapsible icon rails
 * - separator ARIA, keyboard resizing, double-click reset, Escape cancel
 * - remembered sizes in localStorage
 */

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function parseSize(value, total = 0) {
  if (typeof value === "number") return value;
  const text = String(value ?? "").trim();
  if (!text) return NaN;
  if (text.endsWith("%")) return (parseFloat(text) / 100) * total;
  return parseFloat(text);
}

/** Resize two adjacent fixed panels, clamping both sides. Returns [left, right, actualDelta]. */
export function resizePair(left, right, delta, leftLimits = {}, rightLimits = {}) {
  const loL = leftLimits.min ?? 0;
  const hiL = leftLimits.max ?? Infinity;
  const loR = rightLimits.min ?? 0;
  const hiR = rightLimits.max ?? Infinity;
  const actual = clamp(delta, Math.max(loL - left, right - hiR), Math.min(hiL - left, right - loR));
  return [left + actual, right - actual, actual];
}

/** Snap a value onto the nearest point inside the threshold. */
export function snapValue(value, points, threshold = 8) {
  let best = null;
  for (const point of points) {
    if (!Number.isFinite(point)) continue;
    const distance = Math.abs(value - point);
    if (distance <= threshold && (!best || distance < best.distance)) best = { value: point, distance };
  }
  return best ? { value: best.value, snapped: true } : { value, snapped: false };
}

/** Rubber-band displacement past a limit, approaching max without reaching it. */
export function rubberBand(over, max = 16) {
  if (!(over > 0) || !(max > 0)) return 0;
  return max * (over / (over + max));
}

/** Size at which a collapsible panel commits to closing or opening. */
export function collapseThreshold(min, collapsedSize) {
  return (min + collapsedSize) / 2;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

export function createPanels(root, options = {}) {
  if (!root) return { destroy() {}, toggle() {}, reset() {}, set() {}, sizes: () => [] };
  const orientation = root.dataset.orientation || options.orientation || "horizontal";
  const horizontal = orientation !== "vertical";
  const id = options.id || root.dataset.knuPanesId || root.id || "knu-panes";
  const reduced = options.reduced ?? (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const storageKey = `knu-panes:${id}`;
  const panels = Array.from(root.children).filter((el) => el.matches(".knu-panel"));
  const handles = Array.from(root.children).filter((el) => el.matches(".knu-handle"));
  if (!panels.length) return { destroy() {}, toggle() {}, reset() {}, set() {}, sizes: () => [] };

  const readRaw = (panel, name, fallback = "") => panel.getAttribute(`data-${name}`) ?? fallback;
  const fillIndex = panels.findIndex((panel) => panel.hasAttribute("data-fill"));
  const configs = panels.map((panel, index) => ({
    panel,
    index,
    fill: index === fillIndex,
    collapsible: panel.hasAttribute("data-collapsible"),
    collapsedSize: parseSize(readRaw(panel, "collapsed-size", "0")),
    defaultRaw: readRaw(panel, "size"),
    minRaw: readRaw(panel, "min"),
    maxRaw: readRaw(panel, "max"),
    snapsRaw: readRaw(panel, "snaps"),
    label: readRaw(panel, "label") || panel.dataset.id || panel.id || `panel ${index + 1}`,
  }));

  const measureTotal = () => {
    const size = horizontal ? root.clientWidth : root.clientHeight;
    const handlesTotal = handles.reduce((sum, handle) => sum + (horizontal ? handle.offsetWidth : handle.offsetHeight), 0);
    return Math.max(0, size - handlesTotal);
  };

  let total = measureTotal();
  const limits = (index) => {
    const cfg = configs[index];
    const min = parseSize(cfg.minRaw, total);
    const max = parseSize(cfg.maxRaw, total);
    return {
      min: Number.isFinite(min) ? min : 0,
      max: Number.isFinite(max) ? max : Infinity,
    };
  };
  const collapsedPx = (index) => {
    const value = configs[index].collapsedSize;
    return Number.isFinite(value) ? value : 0;
  };
  const defaultPx = (index) => {
    const value = parseSize(configs[index].defaultRaw, total);
    if (Number.isFinite(value)) return value;
    const lim = limits(index);
    return Number.isFinite(lim.min) && lim.min > 0 ? lim.min : 160;
  };
  const snapPoints = (index) => {
    const points = [];
    const raw = configs[index].snapsRaw;
    if (raw) {
      for (const part of raw.split(",")) {
        const value = parseSize(part, total);
        if (Number.isFinite(value)) points.push(value);
      }
    }
    const def = parseSize(configs[index].defaultRaw, total);
    if (Number.isFinite(def)) points.push(def);
    return points;
  };

  let sizes = new Array(panels.length).fill(0);
  let expanded = new Array(panels.length).fill(0);
  const collapsed = new Set();

  const setInitial = () => {
    total = measureTotal();
    const saved = options.storage === false ? null : readSaved();
    for (let i = 0; i < panels.length; i++) {
      const cfg = configs[i];
      if (saved && saved.sizes && Number.isFinite(saved.sizes[i])) {
        expanded[i] = saved.sizes[i];
      } else if (!cfg.fill) {
        expanded[i] = Math.max(limits(i).min, defaultPx(i));
      }
      if (cfg.collapsible && saved?.collapsed?.includes(i)) collapsed.add(i);
    }
    if (saved) {
      // Fill panels are recomputed from the remaining space.
      for (let i = 0; i < panels.length; i++) {
        if (!configs[i].fill && Number.isFinite(saved.sizes?.[i])) sizes[i] = saved.sizes[i];
      }
    } else {
      for (let i = 0; i < panels.length; i++) if (!configs[i].fill) sizes[i] = expanded[i];
    }
    for (let i = 0; i < panels.length; i++) {
      if (configs[i].fill) expanded[i] = Math.max(limits(i).min, total - sumNonFill(i));
      if (collapsed.has(i)) sizes[i] = collapsedPx(i);
    }
    syncFill();
  };

  function readSaved() {
    try {
      if (typeof localStorage === "undefined") return null;
      const raw = localStorage.getItem(storageKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && Array.isArray(parsed.sizes) ? parsed : null;
    } catch {
      return null;
    }
  }
  function writeSaved() {
    try {
      if (options.storage === false || typeof localStorage === "undefined") return;
      const payload = {
        sizes: panels.map((_, i) => (collapsed.has(i) ? expanded[i] : sizes[i])),
        collapsed: [...collapsed],
      };
      localStorage.setItem(storageKey, JSON.stringify(payload));
    } catch {
      /* storage may be unavailable */
    }
  }
  const sumNonFill = (skipFill) => panels.reduce((sum, _, i) => (i === skipFill || configs[i].fill || collapsed.has(i) ? sum : sum + sizes[i]), 0) + (collapsed.has(fillIndex) ? 0 : 0);

  const panelWidth = (i) => (drag && drag.controlled === i ? sizes[i] : collapsed.has(i) ? collapsedPx(i) : sizes[i]);

  function syncFill() {
    if (fillIndex < 0 || collapsed.has(fillIndex)) return;
    const other = panels.reduce((sum, _, i) => (i === fillIndex ? sum : sum + panelWidth(i)), 0);
    const lim = limits(fillIndex);
    sizes[fillIndex] = Math.max(lim.min, total - other);
  }

  function render() {
    syncFill();
    for (let i = 0; i < panels.length; i++) {
      const { panel, fill, collapsible } = configs[i];
      const lim = limits(i);
      const isDragControlled = Boolean(drag && drag.controlled === i);
      const isVisuallyCollapsed = isDragControlled
        ? drag.candidate === "collapse" || (drag.startCollapsed.has(i) && drag.candidate !== "expand")
        : collapsed.has(i);
      const width = panelWidth(i);
      const collapsedSize = collapsedPx(i);
      let open;
      if (isVisuallyCollapsed) {
        open = 0;
      } else if (fill) {
        open = 1;
      } else if (collapsible && collapsedSize < lim.min) {
        if (isDragControlled && drag.rubberActive && !drag.startCollapsed.has(i)) {
          const threshold = collapseThreshold(lim.min, collapsedSize);
          open = clamp((drag.raw - threshold) / Math.max(1, lim.min - threshold), 0, 1);
        } else {
          open = clamp((width - collapsedSize) / Math.max(1, lim.min - collapsedSize), 0, 1);
        }
      } else {
        open = width >= lim.min ? 1 : clamp(width / Math.max(1, lim.min), 0, 1);
      }
      panel.style.setProperty("--knu-open", open.toFixed(3));
      panel.style.setProperty("--knu-panel-w", `${Math.max(0, width).toFixed(1)}px`);
      panel.style.setProperty("--knu-panel-min", `${lim.min}px`);
      if (fill && !isVisuallyCollapsed) {
        panel.style.flex = "1 1 0";
        panel.style.flexBasis = "0px";
        panel.style.minWidth = horizontal ? `${lim.min}px` : "";
        panel.style.minHeight = horizontal ? "" : `${lim.min}px`;
      } else {
        panel.style.flex = `0 0 ${Math.max(0, width)}px`;
        panel.style.minWidth = "0px";
        panel.style.minHeight = "0px";
      }
      if (isVisuallyCollapsed) panel.dataset.collapsed = "true";
      else delete panel.dataset.collapsed;
      if (fill) {
        if (horizontal) panel.style.minWidth = `${lim.min}px`;
        else panel.style.minHeight = `${lim.min}px`;
      }
    }
    handles.forEach((handle, h) => {
      const controlled = controlledIndex(h);
      if (controlled < 0) return;
      const cfg = configs[controlled];
      const lim = limits(controlled);
      const isCollapsed = collapsed.has(controlled);
      const size = isCollapsed ? collapsedPx(controlled) : sizes[controlled];
      if (!cfg.panel.id) cfg.panel.id = `${id}-${cfg.panel.dataset.id || controlled}`;
      handle.setAttribute("role", "separator");
      handle.setAttribute("tabindex", "0");
      handle.setAttribute("aria-orientation", horizontal ? "vertical" : "horizontal");
      handle.setAttribute("aria-controls", cfg.panel.id);
      handle.setAttribute("aria-label", `Resize ${cfg.label}`);
      handle.setAttribute("aria-valuemin", String(Math.round((lim.min / Math.max(1, total)) * 100)));
      handle.setAttribute("aria-valuemax", String(Number.isFinite(lim.max) ? Math.round((lim.max / Math.max(1, total)) * 100) : 100));
      handle.setAttribute("aria-valuenow", String(Math.round((size / Math.max(1, total)) * 100)));
      handle.setAttribute("aria-valuetext", isCollapsed ? `${cfg.label} collapsed` : `${cfg.label} ${Math.round(size)} pixels`);
    });
  }

  const controlledIndex = (h) => {
    const left = h;
    const right = h + 1;
    if (right >= panels.length) return left;
    if (configs[right].fill) return left;
    if (configs[left].fill) return right;
    return left;
  };

  let drag = null;
  let animations = new Map();

  const cancelAnimations = (index) => {
    const anim = animations.get(index);
    if (anim) {
      cancelAnimationFrame(anim.raf);
      animations.delete(index);
    }
  };

  function animateSize(index, target, duration = 220, done) {
    cancelAnimations(index);
    const from = sizes[index];
    const to = Math.max(limits(index).min, Math.min(limits(index).max, target));
    if (reduced || duration <= 0 || Math.abs(to - from) < 0.5) {
      sizes[index] = to;
      if (collapsed.has(index) && to > collapsedPx(index)) collapsed.delete(index);
      render();
      if (done) done();
      return;
    }
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = easeOutCubic(t);
      sizes[index] = from + (to - from) * eased;
      if (collapsed.has(index) && t >= 0.5) collapsed.delete(index);
      render();
      if (t < 1) {
        const raf = requestAnimationFrame(step);
        animations.set(index, { raf });
      } else {
        sizes[index] = to;
        animations.delete(index);
        render();
        if (done) done();
      }
    };
    const raf = requestAnimationFrame(step);
    animations.set(index, { raf });
  }

  function commit(changedCollapse) {
    render();
    writeSaved();
    if (typeof options.onChange === "function") options.onChange(sizes.slice(), { final: true });
    if (changedCollapse && typeof options.onCollapse === "function") {
      for (const index of changedCollapse) options.onCollapse(configs[index].panel.dataset.id || index, collapsed.has(index));
    }
  }

  function applyDrag() {
    if (!drag) return;
    drag.raf = null;
    const h = drag.h;
    const left = h;
    const right = h + 1;
    const delta = (drag.current - drag.startCoord) / (drag.scale || 1);
    drag.snapped = false;
    drag.candidate = null;
    drag.rubberActive = false;
    if (right < panels.length && configs[right].fill) {
      drag.controlled = left;
      drag.raw = drag.startSizes[left] + delta;
      applyControlled(left, drag.raw);
    } else if (right < panels.length && configs[left].fill) {
      drag.controlled = right;
      drag.raw = drag.startSizes[right] - delta;
      applyControlled(right, drag.raw);
    } else if (right < panels.length) {
      drag.controlled = left;
      drag.raw = drag.startSizes[left] + delta;
      const [a, b] = resizePair(drag.startSizes[left], drag.startSizes[right], delta, limits(left), limits(right));
      sizes[left] = a;
      sizes[right] = b;
    }
    render();
  }

  function applyControlled(index, raw) {
    const cfg = configs[index];
    const lim = limits(index);
    const collapsedSize = collapsedPx(index);
    const wasCollapsed = drag.startCollapsed.has(index);
    let visual;
    if (cfg.collapsible) {
      const threshold = collapseThreshold(lim.min, collapsedSize);
      if (wasCollapsed) {
        if (raw <= collapsedSize) {
          visual = collapsedSize;
        } else if (raw < lim.min) {
          if (raw >= threshold) {
            drag.candidate = "expand";
            visual = lim.min;
          } else {
            visual = collapsedSize + rubberBand(raw - collapsedSize, 10);
            drag.rubberActive = true;
          }
        } else {
          drag.candidate = "expand";
          visual = clamp(raw, lim.min, lim.max);
        }
      } else if (raw < lim.min) {
        const over = lim.min - raw;
        if (raw <= threshold) {
          drag.candidate = "collapse";
          visual = collapsedSize;
        } else {
          visual = lim.min - rubberBand(over, 16);
          drag.rubberActive = true;
        }
      } else {
        visual = clamp(raw, lim.min, lim.max);
      }
    } else {
      visual = clamp(raw, lim.min, lim.max);
    }
    if (!drag.candidate && !drag.rubberActive) {
      const snap = snapValue(visual, snapPoints(index), 8);
      if (snap.snapped) {
        visual = snap.value;
        drag.snapped = true;
      }
    }
    drag.visual = visual;
    sizes[index] = visual;
    const handle = handles[drag.h];
    if (handle) {
      if (drag.snapped) handle.dataset.snapped = "true";
      else delete handle.dataset.snapped;
    }
  }

  function onDragMove(event) {
    if (!drag) return;
    drag.current = horizontal ? event.clientX : event.clientY;
    drag.moved = true;
    if (drag.raf == null) drag.raf = requestAnimationFrame(applyDrag);
  }

  function finishDrag(cancelled = false) {
    if (!drag) return;
    const current = drag;
    drag = null;
    const handle = current.handle;
    handle.removeEventListener("pointermove", onDragMove);
    handle.removeEventListener("pointerup", onPointerUp);
    handle.removeEventListener("pointercancel", onPointerCancel);
    window.removeEventListener("keydown", onDragKey);
    if (current.raf != null) cancelAnimationFrame(current.raf);
    delete root.dataset.knuDragging;
    delete handle.dataset.active;
    delete handle.dataset.snapped;
    try {
      if (handle.hasPointerCapture?.(current.pointerId)) handle.releasePointerCapture(current.pointerId);
    } catch {
      /* ignore */
    }
    if (cancelled) {
      sizes = current.startSizes.slice();
      collapsed.clear();
      for (const index of current.startCollapsed) collapsed.add(index);
      render();
      return;
    }
    if (!current.moved) return;
    const changed = new Set();
    const controlled = current.controlled;
    if (controlled != null && current.candidate === "collapse") {
      if (!collapsed.has(controlled)) {
        collapsed.add(controlled);
        expanded[controlled] = Math.max(limits(controlled).min, current.startSizes[controlled]);
        changed.add(controlled);
      }
      sizes[controlled] = collapsedPx(controlled);
      commit(changed);
    } else if (controlled != null && current.candidate === "expand") {
      if (collapsed.has(controlled)) {
        collapsed.delete(controlled);
        changed.add(controlled);
      }
      const target = clamp(current.raw ?? limits(controlled).min, limits(controlled).min, limits(controlled).max);
      expanded[controlled] = target;
      animateSize(controlled, target, 160, () => commit(changed));
    } else if (controlled != null && current.rubberActive) {
      const target = collapsed.has(controlled) ? collapsedPx(controlled) : limits(controlled).min;
      animateSize(controlled, target, 220, () => commit());
    } else {
      if (controlled != null) expanded[controlled] = sizes[controlled];
      commit();
    }
  }

  const onPointerUp = () => finishDrag(false);
  const onPointerCancel = () => finishDrag(true);
  const onDragKey = (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      finishDrag(true);
    }
  };

  function onPointerDown(event) {
    if (event.button !== undefined && event.button !== 0) return;
    if (drag) return;
    const handle = event.currentTarget;
    const h = handles.indexOf(handle);
    if (h < 0) return;
    event.preventDefault();
    const startSizes = sizes.slice();
    const rootRect = root.getBoundingClientRect();
    const scale = horizontal
      ? rootRect.width / Math.max(1, root.offsetWidth)
      : rootRect.height / Math.max(1, root.offsetHeight);
    // Fill sizes are kept up to date by render/syncFill.
    drag = {
      handle,
      h,
      pointerId: event.pointerId,
      startCoord: horizontal ? event.clientX : event.clientY,
      current: horizontal ? event.clientX : event.clientY,
      scale,
      startSizes,
      startCollapsed: new Set(collapsed),
      moved: false,
      raf: null,
      candidate: null,
      controlled: null,
      raw: 0,
      visual: 0,
      snapped: false,
      rubberActive: false,
    };
    try {
      handle.setPointerCapture?.(event.pointerId);
    } catch {
      /* ignore */
    }
    root.dataset.knuDragging = "true";
    handle.dataset.active = "true";
    handle.addEventListener("pointermove", onDragMove);
    handle.addEventListener("pointerup", onPointerUp);
    handle.addEventListener("pointercancel", onPointerCancel);
    window.addEventListener("keydown", onDragKey);
  }

  function onDoubleClick(event) {
    const handle = event.currentTarget;
    const h = handles.indexOf(handle);
    if (h < 0) return;
    resetPanel(controlledIndex(h));
  }

  function onHandleKeyDown(event) {
    const handle = event.currentTarget;
    const h = handles.indexOf(handle);
    if (h < 0) return;
    const controlled = controlledIndex(h);
    const lim = limits(controlled);
    const collapsedSize = collapsedPx(controlled);
    const wasCollapsed = collapsed.has(controlled);
    const currentSize = wasCollapsed ? collapsedSize : sizes[controlled];
    const dir = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    if (dir) {
      event.preventDefault();
      const step = event.shiftKey ? 40 : 8;
      const isLeftControlled = controlled === h;
      const raw = currentSize + (isLeftControlled ? dir * step : -dir * step);
      if (wasCollapsed) {
        if (raw > collapsedSize + 0.5) {
          const target = clamp(Math.max(lim.min, raw), lim.min, lim.max);
          collapsed.delete(controlled);
          expanded[controlled] = target;
          animateSize(controlled, target, 120, () => commit([controlled]));
        }
      } else {
        const target = clamp(raw, lim.min, lim.max);
        animateSize(controlled, target, 120, () => {
          expanded[controlled] = target;
          commit();
        });
      }
      return;
    }
    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      if (configs[controlled].collapsible && wasCollapsed) collapsed.delete(controlled);
      const target = event.key === "Home" ? lim.min : Number.isFinite(lim.max) ? lim.max : total;
      animateSize(controlled, target, 120, () => {
        expanded[controlled] = target;
        commit();
      });
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (configs[controlled].collapsible) toggle(configs[controlled].panel.dataset.id || controlled);
      else resetPanel(controlled);
    }
  }

  function toggle(idOrIndex) {
    const index = resolveIndex(idOrIndex);
    if (index < 0 || !configs[index].collapsible) return;
    const changed = new Set([index]);
    if (collapsed.has(index)) {
      const target = clamp(expanded[index] || defaultPx(index), limits(index).min, limits(index).max);
      collapsed.delete(index);
      expanded[index] = target;
      animateSize(index, target, 220, () => commit(changed));
    } else {
      expanded[index] = sizes[index];
      collapsed.add(index);
      sizes[index] = collapsedPx(index);
      render();
      commit(changed);
    }
  }

  function resetPanel(idOrIndex) {
    const index = resolveIndex(idOrIndex);
    if (index < 0) return;
    const lim = limits(index);
    const target = clamp(defaultPx(index), lim.min, lim.max);
    const changed = new Set();
    if (collapsed.has(index)) {
      collapsed.delete(index);
      changed.add(index);
    }
    expanded[index] = target;
    animateSize(index, target, reduced ? 0 : 260, () => commit(changed));
  }

  function resolveIndex(idOrIndex) {
    if (typeof idOrIndex === "number") return idOrIndex;
    return panels.findIndex((panel, index) => panel.dataset.id === idOrIndex || panel.id === idOrIndex || configs[index].label === idOrIndex);
  }

  function set(idOrIndex, px) {
    const index = resolveIndex(idOrIndex);
    if (index < 0 || configs[index].fill) return;
    const lim = limits(index);
    const target = clamp(Number(px), lim.min, lim.max);
    if (collapsed.has(index)) collapsed.delete(index);
    sizes[index] = target;
    expanded[index] = target;
    commit();
  }

  handles.forEach((handle) => {
    handle.addEventListener("pointerdown", onPointerDown);
    handle.addEventListener("dblclick", onDoubleClick);
    handle.addEventListener("keydown", onHandleKeyDown);
  });

  let resizeObserver = null;
  if (typeof ResizeObserver !== "undefined" && options.observe !== false) {
    resizeObserver = new ResizeObserver(() => {
      const next = measureTotal();
      if (Math.abs(next - total) < 1) return;
      total = next;
      for (let i = 0; i < panels.length; i++) {
        if (configs[i].fill) continue;
        const lim = limits(i);
        sizes[i] = clamp(sizes[i], lim.min, lim.max);
      }
      render();
    });
    resizeObserver.observe(root);
  }

  setInitial();
  render();

  return {
    panels,
    handles,
    toggle,
    reset: resetPanel,
    set,
    sizes: () => sizes.slice(),
    collapsed: () => [...collapsed],
    destroy() {
      finishDrag(true);
      handles.forEach((handle) => {
        handle.removeEventListener("pointerdown", onPointerDown);
        handle.removeEventListener("dblclick", onDoubleClick);
        handle.removeEventListener("keydown", onHandleKeyDown);
      });
      resizeObserver?.disconnect();
      for (const index of animations.keys()) cancelAnimations(index);
      delete root.dataset.knuDragging;
    },
  };
}
