/**
 * loading-states.js
 * Zero-dependency ESM runtime for perceived speed:
 * - delayed spinners with a minimum visible time
 * - optimistic updates with latest-wins rollback
 * - skeleton handoff timing
 * - monotonic, critically damped progress
 */

export const TIMING = {
  spinnerDelay: 300,
  spinnerMin: 500,
  skeletonResolve: 420,
  skeletonStagger: 40,
  skeletonStaggerCap: 240,
  progressOmega: 14,
  progressHold: 200,
  progressCollapse: 320,
};

export const EASE = {
  out: "cubic-bezier(.2,0,0,1)",
  settle: "cubic-bezier(.45,0,.55,1)",
  in: "cubic-bezier(.4,0,1,1)",
};

/** One exact step of a critically damped spring. */
export function damp(x, v, target, dt, omega = TIMING.progressOmega) {
  const f = 1 + 2 * dt * omega;
  const oo = omega * omega;
  const hoo = dt * oo;
  const hhoo = dt * hoo;
  const detInv = 1 / (f + hhoo);
  const detX = f * x + dt * v + hhoo * target;
  const detV = v + hoo * (target - x);
  return [detX * detInv, detV * detInv];
}

/** Per-line delays for a skeleton handoff, capped so a long list never feels slow. */
export function handoffPlan(count, { stagger = TIMING.skeletonStagger, cap = TIMING.skeletonStaggerCap } = {}) {
  const total = Math.max(0, Math.floor(count));
  const delays = [];
  for (let i = 0; i < total; i++) delays.push(Math.min(i * stagger, cap));
  return delays;
}

/**
 * Run work and reveal a pending indicator only if it outlasts `delay`.
 * Once shown, the indicator stays visible for at least `min` ms.
 * `work` may be a promise or a function returning one.
 */
export function delayedSpinner(work, options = {}) {
  const {
    delay = TIMING.spinnerDelay,
    min = TIMING.spinnerMin,
    onShow,
    onHide,
    now = () => Date.now(),
    schedule = (fn, ms) => setTimeout(fn, ms),
    cancel = (id) => clearTimeout(id),
  } = options;
  const start = now();
  let shownAt = 0;
  let shown = false;
  let showTimer = null;
  const show = () => {
    if (shown) return;
    shown = true;
    shownAt = now();
    if (typeof onShow === "function") onShow();
  };
  const hide = () => {
    if (!shown) return;
    shown = false;
    if (typeof onHide === "function") onHide();
  };
  showTimer = schedule(show, delay);
  const settle = async () => {
    cancel(showTimer);
    if (shown) {
      const remaining = Math.max(0, min - (now() - shownAt));
      if (remaining > 0) await new Promise((resolve) => schedule(resolve, remaining));
    }
    hide();
  };
  return Promise.resolve()
    .then(() => (typeof work === "function" ? work() : work))
    .then(
      async (value) => {
        await settle();
        return value;
      },
      async (error) => {
        await settle();
        throw error;
      },
    );
}

/**
 * Optimistic mutation coordinator. Only the latest change for a key may roll back.
 * apply() can return its own undo function; rollback overrides it when given.
 */
export function createOptimistic(options = {}) {
  const latest = new Map();
  const pending = new Map();
  const announce = (text, runOptions) => {
    if (!text) return;
    if (typeof runOptions.onAnnounce === "function") runOptions.onAnnounce(text);
    else if (runOptions.live && "textContent" in runOptions.live) runOptions.live.textContent = text;
    else if (typeof options.announce === "function") options.announce(text);
  };
  return {
    pending(key) {
      return pending.has(key);
    },
    run(runOptions = {}) {
      const key = runOptions.key ?? "default";
      const token = (latest.get(key) ?? 0) + 1;
      latest.set(key, token);
      pending.set(key, token);
      let undo;
      try {
        undo = typeof runOptions.apply === "function" ? runOptions.apply() : undefined;
      } catch (error) {
        pending.delete(key);
        return Promise.resolve({ ok: false, error, stale: false });
      }
      return Promise.resolve()
        .then(() => (typeof runOptions.commit === "function" ? runOptions.commit() : runOptions.commit))
        .then(
          (value) => {
            if (pending.get(key) === token) pending.delete(key);
            return { ok: true, value, stale: latest.get(key) !== token };
          },
          (error) => {
            if (latest.get(key) !== token) return { ok: false, error, stale: true };
            pending.delete(key);
            const rollback = runOptions.rollback ?? (typeof undo === "function" ? undo : undefined);
            if (typeof rollback === "function") {
              try {
                rollback();
              } catch {
                /* rollback must never mask the original error */
              }
            }
            const message = typeof runOptions.message === "function" ? runOptions.message(error) : runOptions.message;
            announce(message, runOptions);
            return { ok: false, error, stale: false };
          },
        );
    },
  };
}

/**
 * Progress controller. Targets only move forward; the visible value follows on a
 * critically damped spring and never passes its target.
 */
export function createProgress(options = {}) {
  const {
    onUpdate,
    omega = TIMING.progressOmega,
    trickle = false,
    idleMs = 800,
    cap = 0.9,
    now = () => Date.now(),
    schedule = (fn) => setTimeout(() => fn(now()), 16),
    cancel = (id) => clearTimeout(id),
  } = options;
  let target = 0;
  let x = 0;
  let v = 0;
  let last = null;
  let timer = null;
  let idleTimer = null;
  let state = "idle";
  const emit = () => {
    if (typeof onUpdate === "function") onUpdate(Math.max(0, Math.min(1, x)), { target, state });
  };
  const stop = () => {
    if (timer !== null) {
      cancel(timer);
      timer = null;
    }
    if (idleTimer !== null) {
      cancel(idleTimer);
      idleTimer = null;
    }
  };
  const tick = () => {
    timer = null;
    const t = now();
    const dt = Math.min(0.05, last === null ? 1 / 60 : Math.max(0, (t - last) / 1000));
    last = t;
    [x, v] = damp(x, v, target, dt, omega);
    if (x > target) x = target;
    if (x < 0) x = 0;
    emit();
    if (Math.abs(target - x) > 0.001 || Math.abs(v) > 0.001) timer = schedule(tick);
    else {
      x = target;
      v = 0;
      emit();
    }
  };
  const kick = () => {
    if (timer === null) {
      last = null;
      timer = schedule(tick);
    }
  };
  const scheduleIdle = () => {
    if (idleTimer !== null) cancel(idleTimer);
    if (!trickle || state !== "running") return;
    idleTimer = schedule(() => {
      idleTimer = null;
      if (state !== "running" || target >= cap) return;
      target = Math.min(cap, target + (cap - target) * 0.03);
      kick();
      scheduleIdle();
    }, idleMs);
  };
  return {
    get value() {
      return x;
    },
    get target() {
      return target;
    },
    get state() {
      return state;
    },
    set(fraction) {
      if (state === "done" || state === "failed") return x;
      if (!Number.isFinite(fraction)) return x;
      const next = Math.max(0, Math.min(1, fraction));
      if (next > target) {
        target = next;
        state = "running";
        kick();
        scheduleIdle();
      }
      return x;
    },
    done() {
      if (state === "done") return Promise.resolve();
      state = "done";
      stop();
      target = 1;
      kick();
      return new Promise((resolve) => {
        const check = () => {
          if (x >= 0.999) resolve();
          else schedule(check);
        };
        check();
      });
    },
    fail() {
      state = "failed";
      stop();
    },
    destroy() {
      stop();
    },
  };
}
