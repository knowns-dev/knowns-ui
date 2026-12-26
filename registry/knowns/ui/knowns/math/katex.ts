/** @registry part-of="math" */
/**
 * Lazy KaTeX loader and renderer. KaTeX and its stylesheet stay in chunks of their own, fetched
 * only when a page first renders a formula.
 *
 * `trust` stays off, so no command can add a link, an image or a class, and the size and macro
 * limits stop one formula from taking over the page.
 */

export interface RenderMathOptions {
  /** Block (display) mode or inline mode. Default false. */
  display?: boolean;
  /** Return null when LaTeX fails to parse instead of KaTeX's inline error markup. Default false. */
  throwOnError?: boolean;
}

type KatexModule = {
  renderToString(
    latex: string,
    options?: {
      displayMode?: boolean;
      output?: "html" | "mathml" | "htmlAndMathml";
      throwOnError?: boolean;
      trust?: boolean;
      maxExpand?: number;
      maxSize?: number;
      strict?: boolean | "ignore" | "warn" | "error";
    },
  ): string;
};

let loaded: KatexModule | null = null;
let loadingJs: Promise<KatexModule | null> | null = null;
let cssLoaded = false;
let cssSettled = false;
let loadingCss: Promise<void> | null = null;
const listeners = new Set<() => void>();

function notify() {
  for (const fn of listeners) fn();
}

function ensureCss(): Promise<void> {
  if (cssLoaded) return Promise.resolve();
  loadingCss ??= import("./katex-css")
    .then(() => {
      cssLoaded = true;
      cssSettled = true;
      loadingCss = null;
      notify();
    })
    .catch(() => {
      // Mark settled so non-CSS environments still render, while allowing a retry on later loads.
      cssSettled = true;
      loadingCss = null;
      notify();
    });
  return loadingCss;
}

function ensureJs(): Promise<KatexModule | null> {
  if (loaded) return Promise.resolve(loaded);
  loadingJs ??= import("katex")
    .then((m) => {
      const mod = ((m as { default?: KatexModule }).default ?? m) as KatexModule;
      loaded = mod;
      loadingJs = null;
      notify();
      return mod;
    })
    .catch(() => {
      loadingJs = null;
      return null;
    });
  return loadingJs;
}

/** Loads KaTeX JS and its stylesheet lazily. Safe to call repeatedly; retries failed chunks. */
export function loadKatex(): Promise<KatexModule | null> {
  return Promise.all([ensureJs(), ensureCss()]).then(([mod]) => mod);
}

/** Whether KaTeX JS and its stylesheet have finished loading on the client (prevents unstyled flash). */
export function isKatexLoaded(): boolean {
  return loaded !== null && cssSettled;
}

/** Subscribe to KaTeX readiness updates (for `useSyncExternalStore`). */
export function subscribeKatex(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const MAX_CACHE = 500;
const cache = new Map<string, string | null>();

function normalize(opt?: boolean | RenderMathOptions): { display: boolean; throwOnError: boolean } {
  if (typeof opt === "boolean") return { display: opt, throwOnError: false };
  return { display: opt?.display ?? false, throwOnError: opt?.throwOnError ?? false };
}

function renderWith(katex: KatexModule, latex: string, display: boolean, throwOnError: boolean): string | null {
  const key = `${display ? "d" : "i"}:${throwOnError ? "t" : "f"}:${latex}`;
  if (cache.has(key)) return cache.get(key) ?? null;
  let html: string | null = null;
  try {
    html = katex.renderToString(latex, {
      displayMode: display,
      output: "htmlAndMathml",
      throwOnError,
      trust: false,
      maxExpand: 200,
      maxSize: 20,
      strict: "ignore",
    });
  } catch {
    html = null;
  }
  if (cache.size >= MAX_CACHE) {
    const first = cache.keys().next().value;
    if (first !== undefined) cache.delete(first);
  }
  cache.set(key, html);
  return html;
}

/**
 * Synchronous render when KaTeX is already loaded, or `undefined` while it has not loaded yet.
 * Returns `null` when `throwOnError` is true and KaTeX cannot parse the source.
 */
export function renderMathSync(latex: string, options?: boolean | RenderMathOptions): string | null | undefined {
  if (!loaded) return undefined;
  const { display, throwOnError } = normalize(options);
  return renderWith(loaded, latex, display, throwOnError);
}

/**
 * Renders LaTeX to HTML + MathML using lazily loaded KaTeX (with `trust: false`, `maxExpand: 200`,
 * `maxSize: 20`). Returns `null` if KaTeX fails to load or if `throwOnError` is true and the
 * source is invalid.
 */
export async function renderMath(latex: string, options?: boolean | RenderMathOptions): Promise<string | null> {
  const katex = await loadKatex();
  if (!katex) return null;
  const { display, throwOnError } = normalize(options);
  return renderWith(katex, latex, display, throwOnError);
}
