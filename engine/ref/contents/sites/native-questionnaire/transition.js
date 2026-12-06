var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function watchFormTransition(targetDocument, initialSignature, readSignature, onTransition, timeoutMs = 3e4) {
  let debounceTimer,
    isStopped = false,
    stop = () => {
      isStopped = true,
        observer.disconnect(),
        clearTimeout(debounceTimer),
        clearTimeout(timeoutTimer)
    },
    checkTransition = () => {
      if (isStopped) return;
      let currentSignature = readSignature();
      currentSignature && currentSignature !== initialSignature && (stop(), onTransition())
    },
    observer = new MutationObserver(() => {
      clearTimeout(debounceTimer),
        debounceTimer = setTimeout(checkTransition, 100)
    }),
    timeoutTimer = setTimeout(stop, timeoutMs);
  return observer.observe(targetDocument.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["style", "class", "hidden", "aria-hidden", "disabled"]
  }),
    stop
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "watchFormTransition", () => watchFormTransition)
