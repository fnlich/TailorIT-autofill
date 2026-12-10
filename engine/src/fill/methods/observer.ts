import { getCurrentCancelSignal, getCurrentSkipSignal, CancelledError, SkippedError, checkpoint, hiddenWorkerTimer } from "./cancellation";
import { HIDDEN_POLL_MIN_MS } from "../../constants/fill/methods";
const isDocumentHidden = () => typeof document !== "undefined" && document.visibilityState === "hidden";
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
    // 2026-12-09 (the owner: "every element filled and the application completed end to end with no human, in every
    // case, including background tabs and unfocused windows"): while the document is hidden, the page's timers above wake
    // once a second (a chain of them once a minute after five minutes hidden), so the condition is also read at each
    // change of the whole document (where no observeTarget is watched already), at each poll the worker times
    // (hiddenWorkerTimer), and the timeout is the clock's, read at each such poll. Shown again, the page's timers alone.
    const startedAt = performance.now();
    let hiddenObserver = null;
    let stopHiddenPoll = null;
    const hiddenPollMs = () => Math.max(1, Math.min(Math.max(interval, HIDDEN_POLL_MIN_MS), timeout - (performance.now() - startedAt)));
    const pollWhileHidden = () => {
      stopHiddenPoll = null;
      if (isSettled || !isDocumentHidden()) return;
      if (pollFallback) check("poll");
      if (isSettled) return;
      if (performance.now() - startedAt >= timeout) {
        settle(false, "timeout");
        return;
      }
      stopHiddenPoll = hiddenWorkerTimer(hiddenPollMs(), pollWhileHidden);
    };
    const followVisibility = () => {
      if (isSettled) return;
      if (!isDocumentHidden()) {
        hiddenObserver?.disconnect();
        hiddenObserver = null;
        stopHiddenPoll?.();
        stopHiddenPoll = null;
        return;
      }
      if (!observeTarget && hiddenObserver === null && typeof MutationObserver === "function" && document.documentElement) try {
        hiddenObserver = new MutationObserver(() => check("mutation"));
        hiddenObserver.observe(document.documentElement, observerInit);
      } catch {
        // The polls alone, then.
        hiddenObserver?.disconnect();
      }
      if (stopHiddenPoll === null) stopHiddenPoll = hiddenWorkerTimer(hiddenPollMs(), pollWhileHidden);
    };
    cleanups.push(() => {
      hiddenObserver?.disconnect();
      stopHiddenPoll?.();
    });
    if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
      document.addEventListener("visibilitychange", followVisibility);
      cleanups.push(() => document.removeEventListener("visibilitychange", followVisibility));
    }
    followVisibility();
  });
};
