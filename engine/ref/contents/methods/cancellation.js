let currentShouldContinue;
var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "setCurrentFieldTracker", () => setCurrentFieldTracker),
  parcelHelpers.export(exports, "updateCurrentField", () => updateCurrentField),
  parcelHelpers.export(exports, "CancelledError", () => CancelledError),
  parcelHelpers.export(exports, "SkippedError", () => SkippedError),
  parcelHelpers.export(exports, "getCurrentCancelSignal", () => getCurrentCancelSignal),
  parcelHelpers.export(exports, "getCurrentSkipSignal", () => getCurrentSkipSignal),
  parcelHelpers.export(exports, "skipCurrentField", () => skipCurrentField),
  parcelHelpers.export(exports, "checkpoint", () => checkpoint),
  parcelHelpers.export(exports, "cancellableDelay", () => cancellableDelay),
  parcelHelpers.export(exports, "withCancellation", () => withCancellation),
  parcelHelpers.export(exports, "withSkip", () => withSkip),
  parcelHelpers.export(exports, "createCancellation", () => createCancellation);
let currentCancelSignal = null,
  currentSkipSignal = null,
  currentSkipController = null,
  isSkipPending = false,
  currentFieldTracker = null;
function setCurrentFieldTracker(tracker) {
  currentFieldTracker = tracker
}
function updateCurrentField(field) {
  currentFieldTracker?.(field)
}
class CancelledError extends Error {
  constructor() {
    super("Autofill cancelled"), this.name = "CancelledError"
  }
}
class SkippedError extends Error {
  constructor() {
    super("Field skipped"), this.name = "SkippedError"
  }
}
function getCurrentCancelSignal() {
  return currentCancelSignal
}
function getCurrentSkipSignal() {
  return currentSkipSignal
}
function skipCurrentField() {
  currentSkipController ? currentSkipController.abort() : isSkipPending = true
}
function isCancelled() {
  return currentCancelSignal?.aborted === true || currentShouldContinue?.() === false
}
function checkpoint() {
  if (isCancelled()) throw new CancelledError;
  if (currentSkipSignal?.aborted || isSkipPending) throw isSkipPending = false, new SkippedError
}
function cancellableDelay(ms) {
  if (isCancelled()) return Promise.reject(new CancelledError);
  if (currentSkipSignal?.aborted || isSkipPending) return isSkipPending = false, Promise.reject(new SkippedError);
  if (ms <= 0) return Promise.resolve();
  let cancelSignal = currentCancelSignal,
    shouldContinue = currentShouldContinue,
    skipSignal = currentSkipSignal;
  return new Promise(cancelSignal || skipSignal
    ? (resolve, reject) => {
      let cleanup = () => {
          clearTimeout(timer),
            cancelSignal?.removeEventListener("abort", onCancel),
            skipSignal?.removeEventListener("abort", onSkip)
        },
        onCancel = () => {
          cleanup(), reject(new CancelledError)
        },
        onSkip = () => {
          cleanup(), reject(new SkippedError)
        },
        timer = setTimeout(
          () => {
            cleanup(),
              shouldContinue?.() === false ? reject(new CancelledError) : resolve()
          },
          ms
        );
      cancelSignal?.addEventListener("abort", onCancel, { once: true }),
        skipSignal?.addEventListener("abort", onSkip, { once: true })
    }
    : resolve => setTimeout(resolve, ms))
}
async function withCancellation(signal, task, shouldContinue) {
  let previousCancelSignal = currentCancelSignal,
    previousShouldContinue = currentShouldContinue;
  currentCancelSignal = signal,
    currentShouldContinue = shouldContinue;
  try {
    if (isCancelled()) throw new CancelledError;
    let result = await task();
    if (isCancelled()) throw new CancelledError;
    return result
  } finally {
    currentCancelSignal = previousCancelSignal,
      currentShouldContinue = previousShouldContinue
  }
}
async function withSkip(task) {
  let previousSkipSignal = currentSkipSignal,
    previousSkipController = currentSkipController,
    skipController = new AbortController;
  currentSkipController = skipController,
    currentSkipSignal = skipController.signal,
    isSkipPending && (isSkipPending = false, skipController.abort());
  try {
    checkpoint();
    let result = await task();
    if (isCancelled()) throw new CancelledError;
    if (skipController.signal.aborted) throw new SkippedError;
    return result
  } catch (error) {
    if (skipController.signal.aborted && !(error instanceof CancelledError) && !(error instanceof SkippedError)) throw new SkippedError;
    throw error
  } finally {
    currentSkipSignal = previousSkipSignal,
      currentSkipController = previousSkipController
  }
}
function createCancellation(onCancel, fieldTracker) {
  let controller = new AbortController;
  return {
    cancel: async() => {
      controller.abort(), onCancel?.()
    },
    skip: async() => {
      skipCurrentField()
    },
    get signal() {
      return controller.signal
    },
    async wrap(task, externalSignal, shouldContinue) {
      if (externalSignal?.aborted) throw new CancelledError;
      let runController = new AbortController;
      controller = runController;
      let handleExternalAbort = () => {
        runController.signal.aborted || (runController.abort(), onCancel?.())
      };
      externalSignal?.addEventListener("abort", handleExternalAbort, { once: true }),
        isSkipPending = false;
      let previousFieldTracker = currentFieldTracker;
      fieldTracker && (currentFieldTracker = fieldTracker);
      try {
        return await withCancellation(runController.signal, task, shouldContinue)
      } finally {
        externalSignal?.removeEventListener("abort", handleExternalAbort),
          currentFieldTracker = previousFieldTracker,
          isSkipPending = false
      }
    }
  }
}
