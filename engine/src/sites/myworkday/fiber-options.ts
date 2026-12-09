import { sendToBackground } from "../../platform/messaging";
import { fiberBridge } from "./rules-contract";
import { OPTIONS_REQUEST_EVENT, OPTIONS_RESPONSE_EVENT } from "../../constants/sites/myworkday";
let isFiberScriptInjected = false;
async function ensureFiberScriptInjected() {
  if (isFiberScriptInjected) return true;
  if (typeof window !== "undefined" && window.__ti_workday_fiber_injected) {
    isFiberScriptInjected = true;
    return true;
  }
  try {
    await sendToBackground({
      name: "injectWorkdayFiber"
    });
    isFiberScriptInjected = true;
    return true;
  } catch (error) {
    console.warn("[WorkdayFiber] failed to inject main world script:", error);
    return false;
  }
}
export async function getWorkdaySelectOptionsViaFiber(selectElement) {
  if (typeof document === "undefined" || typeof document.addEventListener !== "function" || typeof document.dispatchEvent !== "function" || typeof CustomEvent !== "function") return [];
  const isInjected = await ensureFiberScriptInjected();
  if (!isInjected) return [];
  const fiberId = `__ti_wd_options_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  selectElement.setAttribute("data-ti-wd-fiber-id", fiberId);
  const selector = `[data-ti-wd-fiber-id="${fiberId}"]`;
  const requestId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  return new Promise(resolve => {
    const cleanup = () => {
      document.removeEventListener(OPTIONS_RESPONSE_EVENT, handleOptionsResponse);
      selectElement.removeAttribute("data-ti-wd-fiber-id");
    };
    const timeoutId = setTimeout(() => {
      cleanup();
      resolve([]);
    }, fiberBridge.optionsResponseTimeoutMs());
    function handleOptionsResponse(event) {
      const detail = event.detail;
      if (detail?.requestId === requestId) {
        clearTimeout(timeoutId);
        cleanup();
        resolve(Array.isArray(detail?.options) ? detail.options.filter(option => typeof option === "string" && option.trim().length > 0) : []);
      }
    }
    document.addEventListener(OPTIONS_RESPONSE_EVENT, handleOptionsResponse);
    document.dispatchEvent(new CustomEvent(OPTIONS_REQUEST_EVENT, {
      detail: {
        selector,
        requestId
      }
    }));
  });
}
