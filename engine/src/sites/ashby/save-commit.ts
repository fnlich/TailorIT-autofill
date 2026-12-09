import { sendToBackground } from "../../platform/messaging";
import { checkpoint, getCurrentCancelSignal, getCurrentSkipSignal, cancellableDelay } from "../../fill/methods/cancellation";
import { FillError } from "../../fill/shared/filler";
import { normalizeAshbySaveDiagnostics, resetAshbySaveFailureReporting, reportAshbySaveFailure } from "./failure-telemetry";
import { SAVE_REQUEST_EVENT, SAVE_RESPONSE_EVENT, SAVE_ID_ATTRIBUTE, DEFAULT_SAVE_TIMEOUT_MS } from "../../constants/sites/ashby";
export class AshbySaveError extends FillError {
  declare diagnostics: any;
  declare mismatches: any;
  declare mismatchKeys: any;
  declare reason: any;
  declare verificationRouteLeft: any;
  constructor(reason, mismatches = [], mismatchKeys = [], diagnostics?, verificationRouteLeft = false) {
    super(`Ashby save confirmation failed: ${reason}`);
    this.reason = reason;
    this.mismatches = mismatches;
    this.mismatchKeys = mismatchKeys;
    this.verificationRouteLeft = verificationRouteLeft;
    this.diagnostics = normalizeAshbySaveDiagnostics(diagnostics);
  }
}
async function sendSaveBridgeRequest(action, selector?, timeoutMs = DEFAULT_SAVE_TIMEOUT_MS) {
  checkpoint();
  const startedAt = Date.now();
  const requestId = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const response = await new Promise(resolve => {
    const abortSignals = [getCurrentCancelSignal(), getCurrentSkipSignal()].filter(Boolean);
    const cleanup = () => {
      clearTimeout(timeoutId);
      document.removeEventListener(SAVE_RESPONSE_EVENT, handleResponse);
      abortSignals.forEach(signal => signal.removeEventListener("abort", handleAbort));
    };
    const timeoutId = setTimeout(() => {
      cleanup();
      resolve({
        success: false,
        error: "bridge-timeout"
      });
    }, timeoutMs + 1000);
    const handleResponse = event => {
      const detail = event.detail;
      if (detail?.requestId === requestId && typeof detail.success === "boolean") {
        cleanup();
        resolve({
          success: detail.success,
          error: typeof detail.error === "string" ? detail.error : undefined,
          requestErrorKind: detail.requestErrorKind,
          httpStatus: detail.httpStatus,
          verificationRouteLeft: detail.verificationRouteLeft === true,
          path: typeof detail.path === "string" ? detail.path : undefined,
          formId: typeof detail.formId === "string" ? detail.formId : undefined,
          fieldKey: typeof detail.fieldKey === "string" ? detail.fieldKey : undefined,
          confirmedKeys: Array.isArray(detail.confirmedKeys) ? detail.confirmedKeys.filter(confirmedKey => typeof confirmedKey === "string") : [],
          mismatchKeys: Array.isArray(detail.mismatchKeys) ? detail.mismatchKeys.filter(mismatchKey => typeof mismatchKey === "string") : [],
          mismatches: Array.isArray(detail.mismatches) ? detail.mismatches.filter(mismatch => typeof mismatch === "string") : []
        });
      }
    };
    const handleAbort = () => {
      cleanup();
      resolve({
        success: false,
        error: "aborted"
      });
    };
    abortSignals.forEach(abortSignal => abortSignal.addEventListener("abort", handleAbort, {
      once: true
    }));
    document.addEventListener(SAVE_RESPONSE_EVENT, handleResponse);
    document.dispatchEvent(new CustomEvent(SAVE_REQUEST_EVENT, {
      detail: {
        requestId,
        action,
        selector,
        timeoutMs
      }
    }));
  });
  checkpoint();
  if (!response.success) throw new AshbySaveError(response.error ?? "unknown", response.mismatches, response.mismatchKeys, {
    action,
    elapsedMs: Date.now() - startedAt,
    requestErrorKind: response.requestErrorKind,
    httpStatus: response.httpStatus
  }, response.verificationRouteLeft === true);
  return response;
}
export async function beginAshbySaveSession() {
  let injectResult;
  resetAshbySaveFailureReporting();
  const startedAt = Date.now();
  try {
    injectResult = await sendToBackground({
      name: "injectAshbySaveCommit"
    });
  } catch {
    reportAshbySaveFailure({
      reason: "bridge-unavailable",
      diagnostics: {
        action: "inject",
        elapsedMs: Date.now() - startedAt
      }
    }, {
      stage: "session"
    });
    throw new AshbySaveError("bridge-unavailable", [], [], {
      action: "inject",
      elapsedMs: Date.now() - startedAt
    });
  }
  if (!injectResult?.success) throw new AshbySaveError("bridge-unavailable", [], [], {
    action: "inject",
    elapsedMs: Date.now() - startedAt
  });
  await sendSaveBridgeRequest("reset");
}
export async function endAshbySaveSession() {
  document.dispatchEvent(new CustomEvent(SAVE_REQUEST_EVENT, {
    detail: {
      action: "end"
    }
  }));
}
export function waitForAshbySaveIdle() {
  return sendSaveBridgeRequest("idle");
}
export function continueAshbySaveSession() {
  return sendSaveBridgeRequest("continue");
}
export function verifyAshbySavedFields() {
  return sendSaveBridgeRequest("verify");
}
export function reconcileAshbySavedFields() {
  return sendSaveBridgeRequest("reconcile", undefined, 1000);
}
export async function confirmAshbyFieldSaved(field) {
  if (!field?.isConnected) throw new AshbySaveError("field-detached", [], [], {
    action: "check",
    elapsedMs: 0
  });
  const saveId = field.getAttribute(SAVE_ID_ATTRIBUTE) ?? `${Date.now()}_${Math.random().toString(36).slice(2)}`;
  field.setAttribute(SAVE_ID_ATTRIBUTE, saveId);
  const fieldId = field.id;
  const selector = fieldId ? `[id="${CSS.escape(fieldId)}"]` : `[${SAVE_ID_ATTRIBUTE}="${saveId}"]`;
  return sendSaveBridgeRequest("check", selector);
}
export async function retryAshbyFieldSave(field) {
  await waitForAshbySaveIdle();
  const fieldEntry = field.closest(".ashby-application-form-field-entry");
  const pressedOption = fieldEntry?.querySelector('[aria-pressed="true"][data-option]');
  const optionValue = pressedOption?.getAttribute("data-option");
  if (pressedOption && (optionValue === "yes" || optionValue === "no")) {
    pressedOption.click();
    await cancellableDelay(100);
    await waitForAshbySaveIdle();
    const optionButton = fieldEntry?.querySelector(`[data-option="${optionValue}"]`);
    return !!optionButton && optionButton.getAttribute("aria-pressed") !== "true" && (optionButton.click(), await cancellableDelay(100), true);
  }
  return !!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) && !["hidden", "file", "radio", "checkbox"].includes(field.type) && !field.getAttribute("role")?.includes("combobox") && !field.getAttribute("aria-autocomplete") && (field.dispatchEvent(new FocusEvent("focusout", {
    bubbles: true
  })), await cancellableDelay(100), true);
}
