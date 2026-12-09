import { getCurrentCancelSignal, getCurrentSkipSignal, CancelledError, SkippedError, checkpoint } from "./cancellation";
export const waitForCondition = (condition, options = {}) => {
  const {
    timeout = 2000,
    interval = 50,
    observeTarget,
    observerInit = {
      childList: true,
      subtree: true,
      attributes: true,
      characterData: true
    },
    pollFallback = true,
    onDiagnostic
  } = (options as any);
  return new Promise((resolve, reject) => {
    let startTime;
    if (onDiagnostic) try {
      startTime = Date.now();
    } catch {}
    const reportDiagnostic = (isSuccess, trigger) => {
      if (onDiagnostic) try {
        const elapsedMs = startTime === undefined ? 0 : Math.max(0, Date.now() - startTime);
        const visibilityState = typeof document !== "undefined" && document?.visibilityState || "unavailable";
        const diagnosticResult = onDiagnostic({
          outcome: isSuccess ? "success" : "timeout",
          trigger,
          requestedTimeoutMs: timeout,
          elapsedMs,
          visibilityState,
          timerDriftMs: Math.max(0, elapsedMs - timeout)
        });
        if (diagnosticResult) Promise.resolve(diagnosticResult).catch(() => undefined);
      } catch {}
    };
    let isSettled = false;
    const cleanups = [];
    const settle = (result, trigger, isRejected = false, error?) => {
      if (!isSettled) {
        isSettled = true;
        cleanups.forEach(cleanup => cleanup());
        if (isRejected) reject(error);else {
          if (trigger) reportDiagnostic(result, trigger);
          resolve(result);
        }
      }
    };
    const check = trigger => {
      if (!isSettled) try {
        if (condition()) settle(true, trigger);
      } catch (error) {
        settle(false, undefined, true, error);
      }
    };
    const cancelSignal = getCurrentCancelSignal();
    const skipSignal = getCurrentSkipSignal();
    const onCancel = () => settle(false, undefined, true, new CancelledError());
    const onSkip = () => settle(false, undefined, true, new SkippedError());
    cancelSignal?.addEventListener("abort", onCancel, {
      once: true
    });
    skipSignal?.addEventListener("abort", onSkip, {
      once: true
    });
    cleanups.push(() => cancelSignal?.removeEventListener("abort", onCancel));
    cleanups.push(() => skipSignal?.removeEventListener("abort", onSkip));
    try {
      checkpoint();
    } catch (error) {
      settle(false, undefined, true, error);
      return;
    }
    check("initial");
    if (isSettled) return;
    const timeoutId = setTimeout(() => settle(false, "timeout"), timeout);
    cleanups.push(() => clearTimeout(timeoutId));
    if (observeTarget && typeof MutationObserver === "function") try {
      const observer = new MutationObserver(() => check("mutation"));
      cleanups.push(() => observer.disconnect());
      observer.observe(observeTarget, observerInit);
    } catch (error) {
      settle(false, undefined, true, error);
      return;
    }
    if (pollFallback) {
      const intervalId = setInterval(() => check("poll"), interval);
      cleanups.push(() => clearInterval(intervalId));
    }
  });
};
