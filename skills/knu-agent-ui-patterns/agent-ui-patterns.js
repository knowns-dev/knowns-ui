/**
 * agent-ui-patterns.js
 * Zero-dependency ESM runtime for production AI agent interfaces:
 * - Smooth token stream buffer (frame-paced chunk draining)
 * - Non-hijacking stick-to-bottom scroll controller
 * - Deterministic human-in-the-loop approval state machine
 * - Tabular-friendly tool duration formatter
 */

/**
 * Buffers bursty token chunks and drains them smoothly to `onUpdate(displayedText, fullText)`.
 * Works in browsers (requestAnimationFrame / setTimeout) and Node tests (flush() for deterministic sync).
 */
export function createSmoothStream({
  charsPerTick = 4,
  tickMs = 16,
  onUpdate,
  onComplete,
} = {}) {
  let target = "";
  let rendered = "";
  let ended = false;
  let timer = null;

  const stopTimer = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const emit = () => {
    if (typeof onUpdate === "function") onUpdate(rendered, target);
  };

  const step = () => {
    timer = null;
    if (rendered.length < target.length) {
      const remaining = target.length - rendered.length;
      const stepSize = remaining > charsPerTick * 12 ? Math.ceil(remaining / 6) : charsPerTick;
      rendered = target.slice(0, Math.min(target.length, rendered.length + Math.max(1, stepSize)));
      emit();
    }
    if (rendered.length < target.length) {
      timer = setTimeout(step, tickMs);
    } else if (ended && typeof onComplete === "function") {
      onComplete(rendered);
    }
  };

  const schedule = () => {
    if (timer === null && rendered.length < target.length) {
      timer = setTimeout(step, tickMs);
    }
  };

  return {
    push(chunk) {
      if (!chunk || ended) return rendered;
      target += String(chunk);
      schedule();
      return rendered;
    },
    end() {
      ended = true;
      if (rendered.length === target.length) {
        stopTimer();
        if (typeof onComplete === "function") onComplete(rendered);
      } else {
        schedule();
      }
    },
    flush() {
      stopTimer();
      rendered = target;
      emit();
      if (ended && typeof onComplete === "function") onComplete(rendered);
      return rendered;
    },
    reset() {
      stopTimer();
      target = "";
      rendered = "";
      ended = false;
      emit();
    },
    getText: () => rendered,
    getBuffered: () => target,
    isDraining: () => rendered.length < target.length,
  };
}

/**
 * Manages stick-to-bottom scrolling without hijacking the viewport when a user scrolls up.
 */
export function createStickToBottom(container, { thresholdPx = 48, onStickChange } = {}) {
  let sticking = true;

  const distanceFromBottom = () => {
    if (!container) return 0;
    const scrollHeight = container.scrollHeight ?? 0;
    const scrollTop = container.scrollTop ?? 0;
    const clientHeight = container.clientHeight ?? 0;
    return Math.max(0, scrollHeight - scrollTop - clientHeight);
  };

  const setSticking = (next) => {
    if (sticking !== next) {
      sticking = next;
      if (typeof onStickChange === "function") onStickChange(sticking);
    }
  };

  const onScroll = () => {
    setSticking(distanceFromBottom() <= thresholdPx);
  };

  if (container && typeof container.addEventListener === "function") {
    container.addEventListener("scroll", onScroll, { passive: true });
  }

  return {
    /** Call when new streamed content arrives: scrolls only if currently sticking to bottom. */
    onContentAppend() {
      if (!container || !sticking) return false;
      const targetTop = Math.max(0, (container.scrollHeight ?? 0) - (container.clientHeight ?? 0));
      container.scrollTop = targetTop;
      return true;
    },
    /** Explicit user action (e.g. "Jump to latest" button) re-engages stick-to-bottom. */
    scrollToBottom() {
      if (!container) return;
      setSticking(true);
      container.scrollTop = Math.max(0, (container.scrollHeight ?? 0) - (container.clientHeight ?? 0));
    },
    isSticking: () => sticking,
    destroy() {
      if (container && typeof container.removeEventListener === "function") {
        container.removeEventListener("scroll", onScroll);
      }
    },
  };
}

/**
 * Deterministic human-in-the-loop approval gate state machine.
 * Transitions once from "pending" to "approved", "rejected", or "expired".
 */
export function createApprovalGate({ action, reason = "", onTransition } = {}) {
  let status = "pending";
  let decidedAt = null;
  let note = "";

  const transition = (nextStatus, nextNote = "") => {
    if (status !== "pending") return getState();
    status = nextStatus;
    decidedAt = Date.now();
    note = nextNote;
    const snapshot = getState();
    if (typeof onTransition === "function") onTransition(snapshot);
    return snapshot;
  };

  const getState = () => ({
    action,
    reason,
    status,
    decidedAt,
    note,
    isPending: status === "pending",
  });

  return {
    approve: (nextNote = "") => transition("approved", nextNote),
    reject: (nextNote = "") => transition("rejected", nextNote),
    expire: (nextNote = "Approval timed out") => transition("expired", nextNote),
    getState,
  };
}

/**
 * Formats tool execution duration into compact, tabular-num-friendly labels:
 * < 1000ms -> "140ms", < 60s -> "1.4s", >= 60s -> "1m 12s".
 */
export function formatToolDuration(ms) {
  const n = Number(ms);
  if (!Number.isFinite(n) || n < 0) return "0ms";
  if (n < 1000) return `${Math.round(n)}ms`;
  if (n < 60_000) return `${(n / 1000).toFixed(1)}s`;
  const totalSec = Math.floor(n / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return secs === 0 ? `${mins}m` : `${mins}m ${secs}s`;
}
