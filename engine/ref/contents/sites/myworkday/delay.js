var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "delay", () => delay);
var _messaging = require("@plasmohq/messaging"),
  _cancellation = require("~contents/methods/cancellation");
function delay(ms) {
  if ("undefined" == typeof document || "hidden" !== document.visibilityState || !Number.isFinite(ms) || ms <= 0 || ms > 2e3)
    return (0, _cancellation.cancellableDelay)(ms);
  try {
    (0, _cancellation.checkpoint)()
  } catch (error) {
    return Promise.reject(error)
  }
  let cancelSignal = (0, _cancellation.getCurrentCancelSignal)(),
    skipSignal = (0, _cancellation.getCurrentSkipSignal)(),
    startTime = performance.now();
  return new Promise((resolve, reject) => {
    let isSettled = false,
      cleanup = () => {
        clearTimeout(timeoutId),
          cancelSignal?.removeEventListener("abort", onCancel),
          skipSignal?.removeEventListener("abort", onSkip)
      },
      settle = error => {
        isSettled || (isSettled = true, cleanup(), error ? reject(error) : resolve())
      },
      onCancel = () => settle(new _cancellation.CancelledError),
      onSkip = () => settle(new _cancellation.SkippedError),
      timeoutId = setTimeout(() => settle(), ms);
    cancelSignal?.addEventListener("abort", onCancel, { once: true }),
      skipSignal?.addEventListener("abort", onSkip, { once: true });
    try {
      (0, _messaging.sendToBackground)({ name: "workdayDelay", body: { ms: ms } })
        .then(response => {
          response?.elapsed === true && performance.now() - startTime >= ms && settle()
        })
        .catch(() => {})
    } catch {}
  })
}
