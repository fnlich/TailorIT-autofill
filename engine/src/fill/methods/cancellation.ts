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
    const timer = setTimeout(() => {
      cleanup();
      if (shouldContinue?.() === false) reject(new CancelledError());else resolve();
    }, ms);
    cancelSignal?.addEventListener("abort", onCancel, {
      once: true
    });
    skipSignal?.addEventListener("abort", onSkip, {
      once: true
    });
  } : resolve => setTimeout(resolve, ms));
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
