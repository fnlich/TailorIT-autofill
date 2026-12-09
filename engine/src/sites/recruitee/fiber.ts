import { sendToBackground } from "../../platform/messaging";
import { REQUEST_EVENT, RESPONSE_EVENT, FIBER_ID_ATTRIBUTE, DEFAULT_TIMEOUT_MS } from "../../constants/sites/recruitee";
import { SETTLE_DELAY_MS } from "../../constants/sites/shared";
async function injectRecruiteeFiber() {
  return sendToBackground({
    name: "injectRecruiteeFiber"
  });
}
function createRequestId() {
  return `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}
function parseFiberResponse(detail) {
  if (!detail || typeof detail !== "object" || Array.isArray(detail)) return null;
  const rawResponse = detail;
  if (typeof rawResponse.success !== "boolean") return null;
  const response: Record<string, any> = {
    success: rawResponse.success
  };
  for (const key of ["requestId", "currentIso2", "targetIso2", "error"]) {
    const fieldValue = rawResponse[key];
    if (fieldValue !== undefined) {
      if (typeof fieldValue !== "string") return null;
      if (key === "requestId") response.requestId = fieldValue;
      if (key === "currentIso2") response.currentIso2 = fieldValue.trim().toUpperCase();
      if (key === "targetIso2") response.targetIso2 = fieldValue.trim().toUpperCase();
      if (key === "error") response.error = fieldValue.trim();
    }
  }
  if (rawResponse.changed !== undefined) {
    if (typeof rawResponse.changed !== "boolean") return null;
    response.changed = rawResponse.changed;
  }
  if (rawResponse.options !== undefined) {
    if (!Array.isArray(rawResponse.options)) return null;
    const options = [];
    for (const option of rawResponse.options) {
      if (!option || typeof option !== "object" || Array.isArray(option)) return null;
      const rawOption = option;
      if (typeof rawOption.iso2 !== "string" || typeof rawOption.countryName !== "string" || typeof rawOption.dialCode !== "string") return null;
      const normalizedOption = {
        iso2: rawOption.iso2.trim().toUpperCase(),
        countryName: rawOption.countryName.trim(),
        dialCode: rawOption.dialCode.trim()
      };
      if (!normalizedOption.iso2 || !normalizedOption.countryName || !normalizedOption.dialCode) return null;
      options.push(normalizedOption);
    }
    response.options = options;
  }
  return response;
}
export async function requestRecruiteePhoneFiber(button, payload, injectFiber = injectRecruiteeFiber, timeoutMs = DEFAULT_TIMEOUT_MS) {
  if (typeof document === "undefined" || typeof document.addEventListener !== "function" || typeof document.dispatchEvent !== "function" || typeof CustomEvent !== "function") return {
    success: false,
    error: "Recruitee Fiber DOM bridge unavailable"
  };
  try {
    const injectResult = await injectFiber();
    if (injectResult?.success === false) return {
      success: false,
      error: "Recruitee Fiber injection failed"
    };
  } catch (error) {
    return {
      success: false,
      error: `Recruitee Fiber injection failed: ${error}`
    };
  }
  const requestId = createRequestId();
  const fiberId = `__ti_recruitee_phone_${requestId}`;
  button.setAttribute(FIBER_ID_ATTRIBUTE, fiberId);
  const selector = `[${FIBER_ID_ATTRIBUTE}="${fiberId}"]`;
  return new Promise(resolve => {
    const cleanup = () => {
      document.removeEventListener(RESPONSE_EVENT, handleResponse);
      button.removeAttribute(FIBER_ID_ATTRIBUTE);
    };
    const timeoutId = setTimeout(() => {
      cleanup();
      resolve({
        success: false,
        requestId,
        error: "Recruitee phone country Fiber request timeout"
      });
    }, Math.max(0, timeoutMs));
    function handleResponse(event) {
      const response: Record<string, any> = parseFiberResponse(event.detail);
      if (response?.requestId === requestId) {
        clearTimeout(timeoutId);
        cleanup();
        resolve(response);
      }
    }
    document.addEventListener(RESPONSE_EVENT, handleResponse);
    document.dispatchEvent(new CustomEvent(REQUEST_EVENT, {
      detail: {
        ...payload,
        selector,
        requestId
      }
    }));
  });
}
export function getRecruiteePhoneCountriesViaFiber(button, injectFiber?, timeoutMs = DEFAULT_TIMEOUT_MS) {
  return requestRecruiteePhoneFiber(button, {
    action: "read"
  }, injectFiber, timeoutMs);
}
function escapeCssIdentifier(value) {
  return typeof CSS !== "undefined" && typeof CSS.escape === "function" ? CSS.escape(value) : value.replace(/([ #;?%&,.+*~':"!^$[\]()=>|/@])/g, "\\$1");
}
export async function selectRecruiteePhoneCountryViaFiber(button, iso2, injectFiber?, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const targetIso2 = iso2.trim().toUpperCase();
  const selectResult = await requestRecruiteePhoneFiber(button, {
    action: "select",
    targetIso2
  }, injectFiber, timeoutMs);
  if (!selectResult.success) return selectResult;
  await new Promise(resolve => setTimeout(resolve, SETTLE_DELAY_MS));
  const liveButton = button.id ? document.querySelector(`#${escapeCssIdentifier(button.id)}`) : null;
  if (!liveButton) return {
    ...selectResult,
    success: false,
    error: "live Recruitee phone country button not found"
  };
  const verifyResult = await getRecruiteePhoneCountriesViaFiber(liveButton, injectFiber, timeoutMs);
  return verifyResult.success && verifyResult.currentIso2?.toUpperCase() === targetIso2 ? {
    ...selectResult,
    currentIso2: verifyResult.currentIso2,
    options: verifyResult.options
  } : {
    ...selectResult,
    success: false,
    currentIso2: verifyResult.currentIso2,
    options: verifyResult.options,
    error: verifyResult.error || `Recruitee phone country verification failed for ${targetIso2}`
  };
}
