import { sendToBackground } from "../../platform/messaging";
import { WORKER_DELAY_MESSAGE, WORKER_TIMED_WAIT_MAX_MS } from "../../constants/fill/methods";
let currentShouldContinue;
let currentCancelSignal = null;
let currentSkipSignal = null;
let currentSkipController = null;
let isSkipPending = false;
let currentFieldTracker = null;
export function setCurrentFieldTracker(tracker) {
  currentFieldTracker = tracker;
}
export function updateCurrentField(field) {
  currentFieldTracker?.(field);
}
export class CancelledError extends Error {
  constructor() {
    super("Autofill cancelled");
    this.name = "CancelledError";
  }
}
export class SkippedError extends Error {
  constructor() {
    super("Field skipped");
    this.name = "SkippedError";
  }
}
export function getCurrentCancelSignal() {
  return currentCancelSignal;
}
export function getCurrentSkipSignal() {
  return currentSkipSignal;
}
export function skipCurrentField() {
  if (currentSkipController) currentSkipController.abort();else isSkipPending = true;
}
function isCancelled() {
  return currentCancelSignal?.aborted === true || currentShouldContinue?.() === false;
}
export function checkpoint() {
  if (isCancelled()) throw new CancelledError();
  if (currentSkipSignal?.aborted || isSkipPending) {
    isSkipPending = false;
    throw new SkippedError();
  }
}
/**
 * 2026-12-09 (the owner: "every element filled and the application completed end to end with no human, in every case,
 * including background tabs and unfocused windows"): the worker's timer for a wait of `ms` while the document is hidden
 * (a background tab, a minimized or covered window, a locked screen). Chrome checks a hidden page's timers once a
 * second, and after five minutes hidden a chain of them once a minute, so a filler's counted waits (iCIMS's twenty of
 * 200 ms, getTargetOrTimeout's fifteen of 100 ms) took minutes and the run's step cap stopped the filler half done. The
 * reference timed Workday's delays of 2 s or less so (sites/myworkday/delay.ts, background/handlers/workdayDelay.ts);
 * every wait of every site is now: the worker answers WORKER_DELAY_MESSAGE after `ms` by its own timer, and its answer,
 * a message, calls `onElapsed` once `ms` has passed on the page's clock (a longer wait asks again for what is left; an
 * answer that is refused, or comes before its time, asks nothing more). The caller keeps its own page timer, which
 * still ends the wait where no answer comes. Answers how to stop listening; null while the document is shown (nothing
 * is asked then, as before).
 */
export function hiddenWorkerTimer(ms, onElapsed) {
  if (typeof document === "undefined" || document.visibilityState !== "hidden" || !Number.isFinite(ms) || ms <= 0) return null;
  const startTime = performance.now();
  let isStopped = false;
  const ask = () => {
    const chunk = Math.min(WORKER_TIMED_WAIT_MAX_MS, Math.max(1, Math.ceil(ms - (performance.now() - startTime))));
    const askedAt = performance.now();
    try {
      sendToBackground({
        name: WORKER_DELAY_MESSAGE,
        body: {
          ms: chunk
        }
      }).then(response => {
        if (isStopped || response?.elapsed !== true || performance.now() - askedAt < chunk) return;
        if (performance.now() - startTime >= ms) onElapsed();else ask();
      }).catch(() => {});
    } catch {}
  };
  ask();
  return () => {
    isStopped = true;
  };
}
export function cancellableDelay(ms) {
  if (isCancelled()) return Promise.reject(new CancelledError());
  if (currentSkipSignal?.aborted || isSkipPending) {
    isSkipPending = false;
    return Promise.reject(new SkippedError());
  }
  if (ms <= 0) return Promise.resolve();
  const cancelSignal = currentCancelSignal;
  const shouldContinue = currentShouldContinue;
  const skipSignal = currentSkipSignal;
  return new Promise(cancelSignal || skipSignal ? (resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timer);
      stopWorkerTimer?.();
      cancelSignal?.removeEventListener("abort", onCancel);
      skipSignal?.removeEventListener("abort", onSkip);
    };
    const onCancel = () => {
      cleanup();
      reject(new CancelledError());
    };
    const onSkip = () => {
      cleanup();
      reject(new SkippedError());
    };
    const onElapsed = () => {
      cleanup();
      if (shouldContinue?.() === false) reject(new CancelledError());else resolve();
    };
    const timer = setTimeout(onElapsed, ms);
    // 2026-12-09: while hidden, the worker's timer too (hiddenWorkerTimer), whichever ends first.
    const stopWorkerTimer = hiddenWorkerTimer(ms, onElapsed);
    cancelSignal?.addEventListener("abort", onCancel, {
      once: true
    });
    skipSignal?.addEventListener("abort", onSkip, {
      once: true
    });
  } : resolve => {
    const onElapsed = () => {
      clearTimeout(timer);
      stopWorkerTimer?.();
      resolve();
    };
    const timer = setTimeout(onElapsed, ms);
    // 2026-12-09: while hidden, the worker's timer too (hiddenWorkerTimer), whichever ends first.
    const stopWorkerTimer = hiddenWorkerTimer(ms, onElapsed);
  });
}
export async function withCancellation(signal, task, shouldContinue) {
  const previousCancelSignal = currentCancelSignal;
  const previousShouldContinue = currentShouldContinue;
  currentCancelSignal = signal;
  currentShouldContinue = shouldContinue;
  try {
    if (isCancelled()) throw new CancelledError();
    const result = await task();
    if (isCancelled()) throw new CancelledError();
    return result;
  } finally {
    currentCancelSignal = previousCancelSignal;
    currentShouldContinue = previousShouldContinue;
  }
}
export async function withSkip(task) {
  const previousSkipSignal = currentSkipSignal;
  const previousSkipController = currentSkipController;
  const skipController = new AbortController();
  currentSkipController = skipController;
  currentSkipSignal = skipController.signal;
  if (isSkipPending) {
    isSkipPending = false;
    skipController.abort();
  }
  try {
    checkpoint();
    const result = await task();
    if (isCancelled()) throw new CancelledError();
    if (skipController.signal.aborted) throw new SkippedError();
    return result;
  } catch (error) {
    if (skipController.signal.aborted && !(error instanceof CancelledError) && !(error instanceof SkippedError)) throw new SkippedError();
    throw error;
  } finally {
    currentSkipSignal = previousSkipSignal;
    currentSkipController = previousSkipController;
  }
}
export function createCancellation(onCancel, fieldTracker) {
  let controller = new AbortController();
  return {
    cancel: async () => {
      controller.abort();
      onCancel?.();
    },
    skip: async () => {
      skipCurrentField();
    },
    get signal() {
      return controller.signal;
    },
    async wrap(task, externalSignal, shouldContinue) {
      if (externalSignal?.aborted) throw new CancelledError();
      const runController = new AbortController();
      controller = runController;
      const handleExternalAbort = () => {
        if (!runController.signal.aborted) {
          runController.abort();
          onCancel?.();
        }
      };
      externalSignal?.addEventListener("abort", handleExternalAbort, {
        once: true
      });
      isSkipPending = false;
      const previousFieldTracker = currentFieldTracker;
      if (fieldTracker) currentFieldTracker = fieldTracker;
      try {
        return await withCancellation(runController.signal, task, shouldContinue);
      } finally {
        externalSignal?.removeEventListener("abort", handleExternalAbort);
        currentFieldTracker = previousFieldTracker;
        isSkipPending = false;
      }
    }
  };
}
