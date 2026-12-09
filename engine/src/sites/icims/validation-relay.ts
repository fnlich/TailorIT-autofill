import { ICIMS_VALIDATION_QUERY, ICIMS_VALIDATION_RESULT, ICIMS_VALIDATION_EVENT } from "../../constants/sites/icims";
export { ICIMS_VALIDATION_QUERY };
export { ICIMS_VALIDATION_EVENT };
const isElementVisible = element => {
  if (!element.isConnected || !element.getClientRects().length) return false;
  for (let current = element; current; current = current.parentElement) {
    const style = current.ownerDocument.defaultView.getComputedStyle(current);
    if (current.matches("[hidden], [inert], .iCIMS_NoDisplay") || style.display === "none" || style.visibility === "hidden" || style.opacity === "0") return false;
  }
  return true;
};
const getIcimsOrigin = url => {
  try {
    const parsedUrl = new URL(url);
    return parsedUrl.protocol === "https:" && /^[a-z0-9-]+\.icims\.com$/.test(parsedUrl.hostname) ? parsedUrl.origin : null;
  } catch {
    return null;
  }
};
export function bindIcimsValidationRelay(doc = document) {
  const view = doc.defaultView;
  const pendingQueries = new Map();
  const getIcimsFrames = () => Array.from(doc.querySelectorAll("iframe")).filter(iframe => isElementVisible(iframe) && getIcimsOrigin(iframe.src));
  const reportValidation = queryId => {
    const pendingQuery = pendingQueries.get(queryId);
    if (!(!pendingQuery || Date.now() - pendingQuery.at > 2000)) if (pendingQuery.source === view) view.dispatchEvent(new CustomEvent(ICIMS_VALIDATION_EVENT, {
      detail: {
        id: queryId
      }
    }));else pendingQuery.source.postMessage({
      type: ICIMS_VALIDATION_RESULT,
      id: queryId
    }, pendingQuery.origin);
  };
  const handleMessage = event => {
    const {
      type: messageType,
      id: queryId
    } = event.data || {};
    if (typeof queryId !== "string" || !/^[\w-]{8,128}$/.test(queryId)) return;
    if (messageType === ICIMS_VALIDATION_RESULT) {
      if (getIcimsFrames().some(iframe => iframe.contentWindow === event.source && getIcimsOrigin(iframe.src) === event.origin)) reportValidation(queryId);
      return;
    }
    if (messageType !== ICIMS_VALIDATION_QUERY || !getIcimsOrigin(event.origin) || event.source !== view && event.source !== view.parent) return;
    for (const [pendingId, pendingEntry] of pendingQueries) if (Date.now() - pendingEntry.at > 2000) pendingQueries.delete(pendingId);
    pendingQueries.set(queryId, {
      source: event.source,
      origin: event.origin,
      at: Date.now()
    });
    const hasValidationError = Array.from(doc.querySelectorAll('.iCIMS_ErrorMessage, #icims-form-error-container, [aria-invalid="true"], input:invalid, select:invalid, textarea:invalid')).some(errorElement => !errorElement.closest("#logoutErrorMessage, #iCIMS_NoCookiesMessage, .iCIMS_NoCookies") && isElementVisible(errorElement) && (!errorElement.matches(".iCIMS_ErrorMessage, #icims-form-error-container") || !!errorElement.textContent?.trim()));
    for (const frame of (hasValidationError && reportValidation(queryId), getIcimsFrames())) frame.contentWindow?.postMessage({
      type: messageType,
      id: queryId
    }, getIcimsOrigin(frame.src));
  };
  view.addEventListener("message", handleMessage);
  return () => {
    view.removeEventListener("message", handleMessage);
    pendingQueries.clear();
  };
}
