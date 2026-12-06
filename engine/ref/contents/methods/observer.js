var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "waitForCondition", () => waitForCondition);
var _cancellation = require("~contents/methods/cancellation");
let waitForCondition = (condition, options = {}) => {
  let{
    timeout: timeout = 2e3,
    interval: interval = 50,
    observeTarget: observeTarget,
    observerInit: observerInit = { childList: true, subtree: true, attributes: true, characterData: true },
    pollFallback: pollFallback = true,
    onDiagnostic: onDiagnostic
  } = options;
  return new Promise((resolve, reject) => {
    let startTime;
    if (onDiagnostic) try {
      startTime = Date.now()
    } catch {}
    let reportDiagnostic = (isSuccess, trigger) => {
        if (onDiagnostic)
          try {
            let elapsedMs = undefined === startTime ? 0 : Math.max(0, Date.now() - startTime),
              visibilityState = "undefined" != typeof document && document?.visibilityState || "unavailable",
              diagnosticResult = onDiagnostic({
                outcome: isSuccess ? "success" : "timeout",
                trigger: trigger,
                requestedTimeoutMs: timeout,
                elapsedMs: elapsedMs,
                visibilityState: visibilityState,
                timerDriftMs: Math.max(0, elapsedMs - timeout)
              });
            diagnosticResult && Promise.resolve(diagnosticResult).catch(() => undefined)
          } catch {}
      },
      isSettled = false,
      cleanups = [],
      settle = (result, trigger, isRejected = false, error) => {
        isSettled
          || (isSettled = true,
            cleanups.forEach(cleanup => cleanup()),
            isRejected ? reject(error) : (trigger && reportDiagnostic(result, trigger), resolve(result)))
      },
      check = trigger => {
        if (!isSettled) try {
          condition() && settle(true, trigger)
        } catch (error) {
          settle(false, undefined, true, error)
        }
      },
      cancelSignal = (0, _cancellation.getCurrentCancelSignal)(),
      skipSignal = (0, _cancellation.getCurrentSkipSignal)(),
      onCancel = () => settle(false, undefined, true, new _cancellation.CancelledError),
      onSkip = () => settle(false, undefined, true, new _cancellation.SkippedError);
    cancelSignal?.addEventListener("abort", onCancel, { once: true }),
      skipSignal?.addEventListener("abort", onSkip, { once: true }),
      cleanups.push(() => cancelSignal?.removeEventListener("abort", onCancel)),
      cleanups.push(() => skipSignal?.removeEventListener("abort", onSkip));
    try {
      (0, _cancellation.checkpoint)()
    } catch (error) {
      settle(false, undefined, true, error);
      return
    }
    if (check("initial"), isSettled) return;
    let timeoutId = setTimeout(() => settle(false, "timeout"), timeout);
    if (cleanups.push(() => clearTimeout(timeoutId)),
      observeTarget && "function" == typeof MutationObserver)
      try {
        let observer = new MutationObserver(() => check("mutation"));
        cleanups.push(() => observer.disconnect()),
          observer.observe(observeTarget, observerInit)
      } catch (error) {
        settle(false, undefined, true, error);
        return
      }
    if (pollFallback) {
      let intervalId = setInterval(() => check("poll"), interval);
      cleanups.push(() => clearInterval(intervalId))
    }
  })
}
