var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "markAutofillListenerReady", () => markAutofillListenerReady),
  parcelHelpers.export(exports, "isAutofillListenerReady", () => isAutofillListenerReady);
let LISTENER_READY_ATTRIBUTE = "data-tailorit-autofill-listener-ready";
function markAutofillListenerReady(targetDocument = document) {
  let rootElement = targetDocument.documentElement,
    readReadyCount = () => Number(rootElement.getAttribute(LISTENER_READY_ATTRIBUTE) || 0);
  rootElement.setAttribute(LISTENER_READY_ATTRIBUTE, String(readReadyCount() + 1));
  let isReleased = false;
  return () => {
    if (isReleased) return;
    isReleased = true;
    let remainingCount = readReadyCount() - 1;
    remainingCount > 0
      ? rootElement.setAttribute(LISTENER_READY_ATTRIBUTE, String(remainingCount))
      : rootElement.removeAttribute(LISTENER_READY_ATTRIBUTE)
  }
}
function isAutofillListenerReady(targetDocument = document) {
  return Number(targetDocument.documentElement.getAttribute(LISTENER_READY_ATTRIBUTE)) > 0
}
