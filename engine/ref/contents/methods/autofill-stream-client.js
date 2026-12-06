var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "AutofillStreamRequestError", () => AutofillStreamRequestError),
  parcelHelpers.export(exports, "requestStreamedGptResults", () => requestStreamedGptResults);
var _autofillStreamAnswer = require("./autofill-stream-answer"),
  _cancellation = require("./cancellation");
class AutofillStreamRequestError extends Error {
  constructor(message, status, errorCode, errorMsg) {
    super(message),
      this.status = status,
      this.errorCode = errorCode,
      this.errorMsg = errorMsg
  }
}
function requestStreamedGptResults(params, options = {}) {
  return options.signal?.aborted
    ? Promise.reject(new _cancellation.CancelledError)
    : new Promise((resolve, reject) => {
      let accumulator = new _autofillStreamAnswer.AutofillStreamAnswerAccumulator(params.elements),
        port = chrome.runtime.connect({ name: "getGptResultsStream" }),
        isSettled = false,
        hasReceivedEvent = false,
        cleanup = () => {
          options.signal?.removeEventListener("abort", handleAbort),
            port.onMessage.removeListener(handleMessage),
            port.onDisconnect.removeListener(handleDisconnect);
          try {
            port.disconnect()
          } catch {}
        },
        settle = (error, result) => {
          isSettled
            || (isSettled = true,
              cleanup(),
              error ? reject(error) : resolve(result ?? { data: accumulator.snapshot(), streamCompletion: accumulator.finish() }))
        },
        handleAbort = () => settle(new _cancellation.CancelledError),
        handleDisconnect = () => {
          let lastError = chrome.runtime.lastError;
          hasReceivedEvent
            ? settle()
            : settle(new AutofillStreamRequestError(lastError?.message ?? "Autofill stream disconnected", 500))
        },
        handleMessage = message => {
          if (!isSettled)
            try {
              if ("event" === message.kind) {
                hasReceivedEvent = true;
                let isApplied = accumulator.apply(message.event);
                isApplied && "answer" === message.event.type && options.onAnswer?.(message.event, { data: accumulator.snapshot() }),
                  "done" === message.event.type && settle()
              } else if ("result" === message.kind) {
                let response = message.response;
                response?.success === false || response?.errorCode && 1e4 !== response.errorCode
                  ? settle(new AutofillStreamRequestError(
                    response.errorMsg ?? "Autofill failed",
                    undefined,
                    response.errorCode,
                    response.errorMsg
                  ))
                  : settle(undefined, { data: response?.result })
              } else
                "error" === message.kind
                  ? "cancelled" === message.status
                    ? settle(new _cancellation.CancelledError)
                    : hasReceivedEvent
                      ? (accumulator.apply({ type: "error", code: "AUTOFILL_STREAM_FAILED" }),
                        settle())
                      : settle(new AutofillStreamRequestError(
                        message.message,
                        message.status,
                        message.errorCode,
                        message.errorMsg
                      ))
                  : "end" === message.kind && settle()
            } catch (handlerError) {
              settle(handlerError)
            }
        };
      if (port.onMessage.addListener(handleMessage),
        port.onDisconnect.addListener(handleDisconnect),
        options.signal?.addEventListener("abort", handleAbort, { once: true }),
        options.signal?.aborted)
        handleAbort();
      else
        try {
          port.postMessage({ body: { params: params, sceneToken: options.sceneToken } })
        } catch (postError) {
          settle(postError)
        }
    })
}
