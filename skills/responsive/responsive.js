/**
 * responsive.js (knu-responsive)
 * Zero-dependency ESM runtime for adaptive multi-pane AI workspaces,
 * keyboard-safe pinned composers, and pointer/touch capability detection.
 */

export const WORKSPACE_BREAKPOINTS = Object.freeze({
  tabletPx: 640,
  desktopPx: 1024,
});

/**
 * Resolves the multi-pane workspace mode from an available container width in pixels:
 * - "sheet" (< 640px): single column + bottom sheet
 * - "2-pane" (640px-1023px): primary column + slide-over drawer
 * - "3-pane" (>= 1024px): rail + primary column + docked artifact/inspector
 */
export function resolveWorkspaceMode(widthPx, breaks = WORKSPACE_BREAKPOINTS) {
  const w = Number(widthPx);
  if (!Number.isFinite(w) || w < breaks.tabletPx) return "sheet";
  if (w < breaks.desktopPx) return "2-pane";
  return "3-pane";
}

/**
 * Observes a workspace shell element with ResizeObserver and sets `data-pane-mode`
 * ("sheet" | "2-pane" | "3-pane") without remounting children. Returns a cleanup function.
 */
export function observeWorkspaceShell(el, { breaks = WORKSPACE_BREAKPOINTS, onChange } = {}) {
  if (!el || typeof el.getBoundingClientRect !== "function") {
    return () => {};
  }

  const apply = (width) => {
    const mode = resolveWorkspaceMode(width, breaks);
    if (el.getAttribute("data-pane-mode") !== mode) {
      el.setAttribute("data-pane-mode", mode);
      if (typeof onChange === "function") onChange(mode, width);
    }
    return mode;
  };

  apply(el.getBoundingClientRect().width || 0);

  if (typeof globalThis.ResizeObserver !== "function") {
    return () => {};
  }

  const ro = new globalThis.ResizeObserver((entries) => {
    const entry = entries[0];
    if (!entry) return;
    const width = entry.contentBoxSize?.[0]?.inlineSize ?? entry.contentRect?.width ?? 0;
    apply(width);
  });
  ro.observe(el);
  return () => ro.disconnect();
}

/**
 * Binds `window.visualViewport` resize/scroll events to write `--kn-kb` (virtual keyboard height)
 * and `--kn-dvh` onto `root.style` so pinned chat composers stay cleanly above mobile keyboards.
 */
export function bindKeyboardInset(root = globalThis.document?.documentElement) {
  const win = globalThis.window;
  if (!win || !root || !root.style) return () => {};

  const sync = () => {
    const vv = win.visualViewport;
    if (!vv) {
      root.style.setProperty("--kn-kb", "0px");
      root.style.setProperty("--kn-dvh", `${win.innerHeight}px`);
      return;
    }
    const kb = Math.max(0, Math.round(win.innerHeight - vv.height - vv.offsetTop));
    root.style.setProperty("--kn-kb", `${kb}px`);
    root.style.setProperty("--kn-dvh", `${Math.round(vv.height)}px`);
  };

  sync();
  const vv = win.visualViewport;
  if (vv && typeof vv.addEventListener === "function") {
    vv.addEventListener("resize", sync);
    vv.addEventListener("scroll", sync);
  }
  win.addEventListener("resize", sync);

  return () => {
    if (vv && typeof vv.removeEventListener === "function") {
      vv.removeEventListener("resize", sync);
      vv.removeEventListener("scroll", sync);
    }
    win.removeEventListener("resize", sync);
  };
}

/**
 * Detects real pointer, hover, and motion capabilities via matchMedia.
 */
export function getInputCapabilities(win = globalThis.window) {
  const match = (q) =>
    Boolean(win && typeof win.matchMedia === "function" && win.matchMedia(q).matches);

  return {
    canHover: match("(hover: hover)"),
    finePointer: match("(pointer: fine)"),
    coarsePointer: match("(pointer: coarse)"),
    hoverFine: match("(hover: hover) and (pointer: fine)"),
    reducedMotion: match("(prefers-reduced-motion: reduce)"),
  };
}
