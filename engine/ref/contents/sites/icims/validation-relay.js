var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "ICIMS_VALIDATION_QUERY", () => ICIMS_VALIDATION_QUERY),
  parcelHelpers.export(exports, "ICIMS_VALIDATION_EVENT", () => ICIMS_VALIDATION_EVENT),
  parcelHelpers.export(exports, "bindIcimsValidationRelay", () => bindIcimsValidationRelay);
let ICIMS_VALIDATION_QUERY = "tailorit:icims:validation-query",
  ICIMS_VALIDATION_RESULT = "tailorit:icims:validation-result",
  ICIMS_VALIDATION_EVENT = "tailorit:icims:validation-observed",
  isElementVisible = element => {
    if (!element.isConnected || !element.getClientRects().length) return false;
    for (let current = element; current; current = current.parentElement) {
      let style = current.ownerDocument.defaultView.getComputedStyle(current);
      if (current.matches("[hidden], [inert], .iCIMS_NoDisplay")
        || "none" === style.display
        || "hidden" === style.visibility
        || "0" === style.opacity)
        return false
    }
    return true
  },
  getIcimsOrigin = url => {
    try {
      let parsedUrl = new URL(url);
      return "https:" === parsedUrl.protocol && /^[a-z0-9-]+\.icims\.com$/.test(parsedUrl.hostname) ? parsedUrl.origin : null
    } catch {
      return null
    }
  };
function bindIcimsValidationRelay(doc = document) {
  let view = doc.defaultView,
    pendingQueries = new Map,
    getIcimsFrames = () => Array.from(doc.querySelectorAll("iframe"))
      .filter(iframe => isElementVisible(iframe) && getIcimsOrigin(iframe.src)),
    reportValidation = queryId => {
      let pendingQuery = pendingQueries.get(queryId);
      !pendingQuery
        || Date.now() - pendingQuery.at > 2e3
        || (pendingQuery.source === view
          ? view.dispatchEvent(new CustomEvent(ICIMS_VALIDATION_EVENT, { detail: { id: queryId } }))
          : pendingQuery.source.postMessage(
            { type: ICIMS_VALIDATION_RESULT, id: queryId },
            pendingQuery.origin
          ))
    },
    handleMessage = event => {
      let{ type: messageType, id: queryId } = event.data || {};
      if ("string" != typeof queryId || !/^[\w-]{8,128}$/.test(queryId)) return;
      if (messageType === ICIMS_VALIDATION_RESULT) {
        getIcimsFrames()
            .some(iframe => iframe.contentWindow === event.source && getIcimsOrigin(iframe.src) === event.origin)
          && reportValidation(queryId);
        return
      }
      if (messageType !== ICIMS_VALIDATION_QUERY
        || !getIcimsOrigin(event.origin)
        || event.source !== view && event.source !== view.parent) return;
      for (let[pendingId, pendingEntry]of pendingQueries)
        Date.now() - pendingEntry.at > 2e3 && pendingQueries.delete(pendingId);
      pendingQueries.set(queryId, { source: event.source, origin: event.origin, at: Date.now() });
      let hasValidationError = Array.from(doc.querySelectorAll('.iCIMS_ErrorMessage, #icims-form-error-container, [aria-invalid="true"], input:invalid, select:invalid, textarea:invalid'))
        .some(errorElement => !errorElement.closest("#logoutErrorMessage, #iCIMS_NoCookiesMessage, .iCIMS_NoCookies")
          && isElementVisible(errorElement)
          && (!errorElement.matches(".iCIMS_ErrorMessage, #icims-form-error-container") || !!errorElement.textContent?.trim()));
      for (let frame of (hasValidationError && reportValidation(queryId),
        getIcimsFrames()))
        frame.contentWindow?.postMessage({ type: messageType, id: queryId }, getIcimsOrigin(frame.src))
    };
  return view.addEventListener("message", handleMessage),
    () => {
      view.removeEventListener("message", handleMessage),
        pendingQueries.clear()
    }
}
