var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "capturePaycomSubmitBaseline",
    () => capturePaycomSubmitBaseline
  ),
  parcelHelpers.export(exports, "waitForPaycomSubmitOutcome", () => waitForPaycomSubmitOutcome);
var _delay = require("~utils/delay");
function capturePaycomSubmitBaseline() {
  return countVisibleSubmitErrors()
}
async function waitForPaycomSubmitOutcome(baselineErrorCount, submitButton, signal, options = {}) {
  let pollMs = options.pollMs ?? 250,
    maxPolls = options.maxPolls ?? 14,
    findSubmitButton = options.findSubmitButton;
  for (let i = 0; i < maxPolls; i++) {
    if (signal?.aborted) return "failure";
    if (await (0, _delay.delay)(pollMs),
      findSubmitButton && null === findSubmitButton()) return "success";
    let currentErrorCount = countVisibleSubmitErrors();
    if (0 === baselineErrorCount) {
      if (currentErrorCount > 0) {
        if (submitButton && !submitButton.closest(".uiLoadingButton-error")) continue;
        return "failure"
      }
    } else if (0 === currentErrorCount) return "success"
  }
  if (findSubmitButton && null === findSubmitButton()) return "success";
  let finalErrorCount = countVisibleSubmitErrors();
  return 0 === finalErrorCount ? "success" : "failure"
}
function countVisibleSubmitErrors() {
  let errorElements = document.querySelectorAll(".uiLoadingButton-error"),
    visibleCount = 0;
  for (let errorNode of Array.from(errorElements)) {
    let errorElement = errorNode;
    (null !== errorElement.offsetParent || errorElement.getClientRects().length > 0) && visibleCount++
  }
  return visibleCount
}
