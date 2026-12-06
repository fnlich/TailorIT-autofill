var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getWorkdaySelectOptionsViaFiber",
    () => getWorkdaySelectOptionsViaFiber
  );
var _messaging = require("@plasmohq/messaging"),
  _rulesContract = require("./rules-contract");
let OPTIONS_REQUEST_EVENT = "__ti_workday_select_options_request",
  OPTIONS_RESPONSE_EVENT = "__ti_workday_select_options_response",
  isFiberScriptInjected = false;
async function ensureFiberScriptInjected() {
  if (isFiberScriptInjected) return true;
  if ("undefined" != typeof window && window.__ti_workday_fiber_injected) return isFiberScriptInjected = true, true;
  try {
    return await (0, _messaging.sendToBackground)({ name: "injectWorkdayFiber" }),
      isFiberScriptInjected = true,
      true
  } catch (error) {
    return console.warn("[WorkdayFiber] failed to inject main world script:", error),
      false
  }
}
async function getWorkdaySelectOptionsViaFiber(selectElement) {
  if ("undefined" == typeof document
    || "function" != typeof document.addEventListener
    || "function" != typeof document.dispatchEvent
    || "function" != typeof CustomEvent)
    return [];
  let isInjected = await ensureFiberScriptInjected();
  if (!isInjected) return [];
  let fiberId = `__ti_wd_options_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  selectElement.setAttribute("data-ti-wd-fiber-id", fiberId);
  let selector = `[data-ti-wd-fiber-id="${fiberId}"]`,
    requestId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  return new Promise(resolve => {
    let cleanup = () => {
        document.removeEventListener(OPTIONS_RESPONSE_EVENT, handleOptionsResponse),
          selectElement.removeAttribute("data-ti-wd-fiber-id")
      },
      timeoutId = setTimeout(
        () => {
          cleanup(), resolve([])
        },
        (0, _rulesContract.fiberBridge).optionsResponseTimeoutMs()
      );
    function handleOptionsResponse(event) {
      let detail = event.detail;
      detail?.requestId === requestId
        && (clearTimeout(timeoutId),
          cleanup(),
          resolve(Array.isArray(detail?.options)
            ? detail.options.filter(option => "string" == typeof option && option.trim().length > 0)
            : []))
    }
    document.addEventListener(OPTIONS_RESPONSE_EVENT, handleOptionsResponse),
      document.dispatchEvent(new CustomEvent(OPTIONS_REQUEST_EVENT, { detail: { selector: selector, requestId: requestId } }))
  })
}
