var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "AshbySaveError", () => AshbySaveError),
  parcelHelpers.export(exports, "beginAshbySaveSession", () => beginAshbySaveSession),
  parcelHelpers.export(exports, "endAshbySaveSession", () => endAshbySaveSession),
  parcelHelpers.export(exports, "waitForAshbySaveIdle", () => waitForAshbySaveIdle),
  parcelHelpers.export(exports, "continueAshbySaveSession", () => continueAshbySaveSession),
  parcelHelpers.export(exports, "verifyAshbySavedFields", () => verifyAshbySavedFields),
  parcelHelpers.export(exports, "reconcileAshbySavedFields", () => reconcileAshbySavedFields),
  parcelHelpers.export(exports, "confirmAshbyFieldSaved", () => confirmAshbyFieldSaved),
  parcelHelpers.export(exports, "retryAshbyFieldSave", () => retryAshbyFieldSave);
var _messaging = require("@plasmohq/messaging"),
  _cancellation = require("~contents/methods/cancellation"),
  _filler = require("~contents/shared/filler"),
  _failureTelemetry = require("./failure-telemetry");
let SAVE_REQUEST_EVENT = "__ti_ashby_save_request_v4",
  SAVE_RESPONSE_EVENT = "__ti_ashby_save_response_v4",
  SAVE_ID_ATTRIBUTE = "data-ti-ashby-save-id",
  DEFAULT_SAVE_TIMEOUT_MS = 15e3;
class AshbySaveError extends _filler.FillError {
  constructor(reason, mismatches = [], mismatchKeys = [], diagnostics, verificationRouteLeft = false) {
    super(`Ashby save confirmation failed: ${reason}`),
      this.reason = reason,
      this.mismatches = mismatches,
      this.mismatchKeys = mismatchKeys,
      this.verificationRouteLeft = verificationRouteLeft,
      this.diagnostics = (0, _failureTelemetry.normalizeAshbySaveDiagnostics)(diagnostics)
  }
}
async function sendSaveBridgeRequest(action, selector, timeoutMs = DEFAULT_SAVE_TIMEOUT_MS) {
  (0, _cancellation.checkpoint)();
  let startedAt = Date.now(),
    requestId = `${Date.now()}_${Math.random().toString(36).slice(2)}`,
    response = await new Promise(resolve => {
      let abortSignals = [(0, _cancellation.getCurrentCancelSignal)(), (0, _cancellation.getCurrentSkipSignal)()].filter(Boolean),
        cleanup = () => {
          clearTimeout(timeoutId),
            document.removeEventListener(SAVE_RESPONSE_EVENT, handleResponse),
            abortSignals.forEach(signal => signal.removeEventListener("abort", handleAbort))
        },
        timeoutId = setTimeout(() => {
          cleanup(), resolve({ success: false, error: "bridge-timeout" })
        }, timeoutMs + 1e3),
        handleResponse = event => {
          let detail = event.detail;
          detail?.requestId === requestId
            && "boolean" == typeof detail.success
            && (cleanup(),
              resolve({
                success: detail.success,
                error: "string" == typeof detail.error ? detail.error : undefined,
                requestErrorKind: detail.requestErrorKind,
                httpStatus: detail.httpStatus,
                verificationRouteLeft: true === detail.verificationRouteLeft,
                path: "string" == typeof detail.path ? detail.path : undefined,
                formId: "string" == typeof detail.formId ? detail.formId : undefined,
                fieldKey: "string" == typeof detail.fieldKey ? detail.fieldKey : undefined,
                confirmedKeys: Array.isArray(detail.confirmedKeys)
                  ? detail.confirmedKeys.filter(confirmedKey => "string" == typeof confirmedKey)
                  : [],
                mismatchKeys: Array.isArray(detail.mismatchKeys) ? detail.mismatchKeys.filter(mismatchKey => "string" == typeof mismatchKey) : [],
                mismatches: Array.isArray(detail.mismatches) ? detail.mismatches.filter(mismatch => "string" == typeof mismatch) : []
              }))
        },
        handleAbort = () => {
          cleanup(), resolve({ success: false, error: "aborted" })
        };
      abortSignals.forEach(abortSignal => abortSignal.addEventListener("abort", handleAbort, { once: true })),
        document.addEventListener(SAVE_RESPONSE_EVENT, handleResponse),
        document.dispatchEvent(new CustomEvent(SAVE_REQUEST_EVENT, {
          detail: {
            requestId: requestId,
            action: action,
            selector: selector,
            timeoutMs: timeoutMs
          }
        }))
    });
  if ((0, _cancellation.checkpoint)(), !response.success)
    throw new AshbySaveError(
      response.error ?? "unknown",
      response.mismatches,
      response.mismatchKeys,
      {
        action: action,
        elapsedMs: Date.now() - startedAt,
        requestErrorKind: response.requestErrorKind,
        httpStatus: response.httpStatus
      },
      true === response.verificationRouteLeft
    );
  return response
}
async function beginAshbySaveSession() {
  let injectResult;
  (0, _failureTelemetry.resetAshbySaveFailureReporting)();
  let startedAt = Date.now();
  try {
    injectResult = await (0, _messaging.sendToBackground)({ name: "injectAshbySaveCommit" })
  } catch {
    throw (0, _failureTelemetry.reportAshbySaveFailure)(
      {
        reason: "bridge-unavailable",
        diagnostics: { action: "inject", elapsedMs: Date.now() - startedAt }
      },
      { stage: "session" }
    ),
      new AshbySaveError(
        "bridge-unavailable",
        [],
        [],
        { action: "inject", elapsedMs: Date.now() - startedAt }
      )
  }
  if (!injectResult?.success)
    throw new AshbySaveError(
      "bridge-unavailable",
      [],
      [],
      { action: "inject", elapsedMs: Date.now() - startedAt }
    );
  await sendSaveBridgeRequest("reset")
}
async function endAshbySaveSession() {
  document.dispatchEvent(new CustomEvent(SAVE_REQUEST_EVENT, { detail: { action: "end" } }))
}
function waitForAshbySaveIdle() {
  return sendSaveBridgeRequest("idle")
}
function continueAshbySaveSession() {
  return sendSaveBridgeRequest("continue")
}
function verifyAshbySavedFields() {
  return sendSaveBridgeRequest("verify")
}
function reconcileAshbySavedFields() {
  return sendSaveBridgeRequest("reconcile", undefined, 1e3)
}
async function confirmAshbyFieldSaved(field) {
  if (!field?.isConnected) throw new AshbySaveError("field-detached", [], [], { action: "check", elapsedMs: 0 });
  let saveId = field.getAttribute(SAVE_ID_ATTRIBUTE) ?? `${Date.now()}_${Math.random().toString(36).slice(2)}`;
  field.setAttribute(SAVE_ID_ATTRIBUTE, saveId);
  let fieldId = field.id,
    selector = fieldId ? `[id="${CSS.escape(fieldId)}"]` : `[${SAVE_ID_ATTRIBUTE}="${saveId}"]`;
  return sendSaveBridgeRequest("check", selector)
}
async function retryAshbyFieldSave(field) {
  await waitForAshbySaveIdle();
  let fieldEntry = field.closest(".ashby-application-form-field-entry"),
    pressedOption = fieldEntry?.querySelector('[aria-pressed="true"][data-option]'),
    optionValue = pressedOption?.getAttribute("data-option");
  if (pressedOption && ("yes" === optionValue || "no" === optionValue)) {
    pressedOption.click(),
      await (0, _cancellation.cancellableDelay)(100),
      await waitForAshbySaveIdle();
    let optionButton = fieldEntry?.querySelector(`[data-option="${optionValue}"]`);
    return !!optionButton
      && "true" !== optionButton.getAttribute("aria-pressed")
      && (optionButton.click(),
        await (0, _cancellation.cancellableDelay)(100),
        true)
  }
  return !!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)
    && !["hidden", "file", "radio", "checkbox"].includes(field.type)
    && !field.getAttribute("role")?.includes("combobox")
    && !field.getAttribute("aria-autocomplete")
    && (field.dispatchEvent(new FocusEvent("focusout", { bubbles: true })),
      await (0, _cancellation.cancellableDelay)(100),
      true)
}
