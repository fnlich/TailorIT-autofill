import { sendToBackground } from "../../platform/messaging";
import { cancellableDelay, checkpoint, getCurrentCancelSignal, getCurrentSkipSignal, CancelledError, SkippedError } from "../../fill/methods/cancellation";
export function delay(ms) {
  if (typeof document === "undefined" || document.visibilityState !== "hidden" || !Number.isFinite(ms) || ms <= 0 || ms > 2000) return cancellableDelay(ms);
  try {
    checkpoint();
  } catch (error) {
    return Promise.reject(error);
  }
  const cancelSignal = getCurrentCancelSignal();
  const skipSignal = getCurrentSkipSignal();
  const startTime = performance.now();
  return new Promise((resolve, reject) => {
    let isSettled = false;
    const cleanup = () => {
      clearTimeout(timeoutId);
      cancelSignal?.removeEventListener("abort", onCancel);
      skipSignal?.removeEventListener("abort", onSkip);
    };
    const settle = (error?) => {
      if (!isSettled) {
        isSettled = true;
        cleanup();
        if (error) reject(error);else resolve();
      }
    };
    const onCancel = () => settle(new CancelledError());
    const onSkip = () => settle(new SkippedError());
    const timeoutId = setTimeout(() => settle(), ms);
    cancelSignal?.addEventListener("abort", onCancel, {
      once: true
    });
    skipSignal?.addEventListener("abort", onSkip, {
      once: true
    });
    try {
      sendToBackground({
        name: "workdayDelay",
        body: {
          ms
        }
      }).then(response => {
        if (response?.elapsed === true && performance.now() - startTime >= ms) settle();
      }).catch(() => {});
    } catch {}
  });
}
