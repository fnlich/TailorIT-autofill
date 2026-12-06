var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "requestRecruiteePhoneFiber", () => requestRecruiteePhoneFiber),
  parcelHelpers.export(
    exports,
    "getRecruiteePhoneCountriesViaFiber",
    () => getRecruiteePhoneCountriesViaFiber
  ),
  parcelHelpers.export(
    exports,
    "selectRecruiteePhoneCountryViaFiber",
    () => selectRecruiteePhoneCountryViaFiber
  );
var _messaging = require("@plasmohq/messaging");
let REQUEST_EVENT = "__ti_recruitee_phone_country_request",
  RESPONSE_EVENT = "__ti_recruitee_phone_country_response",
  FIBER_ID_ATTRIBUTE = "data-ti-recruitee-phone-fiber-id",
  DEFAULT_TIMEOUT_MS = 1500,
  SETTLE_DELAY_MS = 100;
async function injectRecruiteeFiber() {
  return (0, _messaging.sendToBackground)({ name: "injectRecruiteeFiber" })
}
function createRequestId() {
  return`${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
}
function parseFiberResponse(detail) {
  if (!detail || "object" != typeof detail || Array.isArray(detail)) return null;
  let rawResponse = detail;
  if ("boolean" != typeof rawResponse.success) return null;
  let response = { success: rawResponse.success };
  for (let key of ["requestId", "currentIso2", "targetIso2", "error"]) {
    let fieldValue = rawResponse[key];
    if (undefined !== fieldValue) {
      if ("string" != typeof fieldValue) return null;
      "requestId" === key && (response.requestId = fieldValue),
        "currentIso2" === key && (response.currentIso2 = fieldValue.trim().toUpperCase()),
        "targetIso2" === key && (response.targetIso2 = fieldValue.trim().toUpperCase()),
        "error" === key && (response.error = fieldValue.trim())
    }
  }
  if (undefined !== rawResponse.changed) {
    if ("boolean" != typeof rawResponse.changed) return null;
    response.changed = rawResponse.changed
  }
  if (undefined !== rawResponse.options) {
    if (!Array.isArray(rawResponse.options)) return null;
    let options = [];
    for (let option of rawResponse.options) {
      if (!option || "object" != typeof option || Array.isArray(option)) return null;
      let rawOption = option;
      if ("string" != typeof rawOption.iso2 || "string" != typeof rawOption.countryName || "string" != typeof rawOption.dialCode)
        return null;
      let normalizedOption = {
        iso2: rawOption.iso2.trim().toUpperCase(),
        countryName: rawOption.countryName.trim(),
        dialCode: rawOption.dialCode.trim()
      };
      if (!normalizedOption.iso2 || !normalizedOption.countryName || !normalizedOption.dialCode) return null;
      options.push(normalizedOption)
    }
    response.options = options
  }
  return response
}
async function requestRecruiteePhoneFiber(button, payload, injectFiber = injectRecruiteeFiber, timeoutMs = DEFAULT_TIMEOUT_MS) {
  if ("undefined" == typeof document
    || "function" != typeof document.addEventListener
    || "function" != typeof document.dispatchEvent
    || "function" != typeof CustomEvent)
    return { success: false, error: "Recruitee Fiber DOM bridge unavailable" };
  try {
    let injectResult = await injectFiber();
    if (injectResult?.success === false) return { success: false, error: "Recruitee Fiber injection failed" }
  } catch (error) {
    return { success: false, error: `Recruitee Fiber injection failed: ${error}` }
  }
  let requestId = createRequestId(),
    fiberId = `__ti_recruitee_phone_${requestId}`;
  button.setAttribute(FIBER_ID_ATTRIBUTE, fiberId);
  let selector = `[${FIBER_ID_ATTRIBUTE}="${fiberId}"]`;
  return new Promise(resolve => {
    let cleanup = () => {
        document.removeEventListener(RESPONSE_EVENT, handleResponse),
          button.removeAttribute(FIBER_ID_ATTRIBUTE)
      },
      timeoutId = setTimeout(
        () => {
          cleanup(),
            resolve({
              success: false,
              requestId: requestId,
              error: "Recruitee phone country Fiber request timeout"
            })
        },
        Math.max(0, timeoutMs)
      );
    function handleResponse(event) {
      let response = parseFiberResponse(event.detail);
      response?.requestId === requestId && (clearTimeout(timeoutId), cleanup(), resolve(response))
    }
    document.addEventListener(RESPONSE_EVENT, handleResponse),
      document.dispatchEvent(new CustomEvent(REQUEST_EVENT, { detail: { ...payload, selector: selector, requestId: requestId } }))
  })
}
function getRecruiteePhoneCountriesViaFiber(button, injectFiber, timeoutMs = DEFAULT_TIMEOUT_MS) {
  return requestRecruiteePhoneFiber(button, { action: "read" }, injectFiber, timeoutMs)
}
function escapeCssIdentifier(value) {
  return "undefined" != typeof CSS && "function" == typeof CSS.escape
    ? CSS.escape(value)
    : value.replace(/([ #;?%&,.+*~':"!^$[\]()=>|/@])/g, "\\$1")
}
async function selectRecruiteePhoneCountryViaFiber(button, iso2, injectFiber, timeoutMs = DEFAULT_TIMEOUT_MS) {
  let targetIso2 = iso2.trim().toUpperCase(),
    selectResult = await requestRecruiteePhoneFiber(
      button,
      { action: "select", targetIso2: targetIso2 },
      injectFiber,
      timeoutMs
    );
  if (!selectResult.success) return selectResult;
  await new Promise(resolve => setTimeout(resolve, SETTLE_DELAY_MS));
  let liveButton = button.id ? document.querySelector(`#${escapeCssIdentifier(button.id)}`) : null;
  if (!liveButton) return {
    ...selectResult,
    success: false,
    error: "live Recruitee phone country button not found"
  };
  let verifyResult = await getRecruiteePhoneCountriesViaFiber(liveButton, injectFiber, timeoutMs);
  return verifyResult.success && verifyResult.currentIso2?.toUpperCase() === targetIso2
    ? {
      ...selectResult,
      currentIso2: verifyResult.currentIso2,
      options: verifyResult.options
    }
    : {
      ...selectResult,
      success: false,
      currentIso2: verifyResult.currentIso2,
      options: verifyResult.options,
      error: verifyResult.error || `Recruitee phone country verification failed for ${targetIso2}`
    }
}
