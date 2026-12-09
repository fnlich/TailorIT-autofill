import { AutofillStreamAnswerAccumulator } from "./autofill-stream-answer";
import { CancelledError } from "./cancellation";
export class AutofillStreamRequestError extends Error {
  declare errorCode: any;
  declare errorMsg: any;
  declare status: any;
  constructor(message, status, errorCode?, errorMsg?) {
    super(message);
    this.status = status;
    this.errorCode = errorCode;
    this.errorMsg = errorMsg;
  }
}
export function requestStreamedGptResults(params, options: Record<string, any> = {}) {
  return options.signal?.aborted ? Promise.reject(new CancelledError()) : new Promise((resolve, reject) => {
    const accumulator = new AutofillStreamAnswerAccumulator(params.elements);
    const port = chrome.runtime.connect({
      name: "getGptResultsStream"
    });
    let isSettled = false;
    let hasReceivedEvent = false;
    const cleanup = () => {
      options.signal?.removeEventListener("abort", handleAbort);
      port.onMessage.removeListener(handleMessage);
      port.onDisconnect.removeListener(handleDisconnect);
      try {
        port.disconnect();
      } catch {}
    };
    const settle = (error?, result?) => {
      if (!isSettled) {
        isSettled = true;
        cleanup();
        if (error) reject(error);else resolve(result ?? {
          data: accumulator.snapshot(),
          streamCompletion: accumulator.finish()
        });
      }
    };
    const handleAbort = () => settle(new CancelledError());
    const handleDisconnect = () => {
      const lastError = chrome.runtime.lastError;
      if (hasReceivedEvent) settle();else settle(new AutofillStreamRequestError(lastError?.message ?? "Autofill stream disconnected", 500));
    };
    const handleMessage = message => {
      if (!isSettled) try {
        if (message.kind === "event") {
          hasReceivedEvent = true;
          const isApplied = accumulator.apply(message.event);
          if (isApplied && message.event.type === "answer") options.onAnswer?.(message.event, {
            data: accumulator.snapshot()
          });
          if (message.event.type === "done") settle();
        } else if (message.kind === "result") {
          const response = message.response;
          if (response?.success === false || response?.errorCode && response.errorCode !== 10000) settle(new AutofillStreamRequestError(response.errorMsg ?? "Autofill failed", undefined, response.errorCode, response.errorMsg));else settle(undefined, {
            data: response?.result
          });
        } else if (message.kind === "error") {
          if (message.status === "cancelled") settle(new CancelledError());else if (hasReceivedEvent) {
            accumulator.apply({
              type: "error",
              code: "AUTOFILL_STREAM_FAILED"
            });
            settle();
          } else settle(new AutofillStreamRequestError(message.message, message.status, message.errorCode, message.errorMsg));
        } else if (message.kind === "end") settle();
      } catch (handlerError) {
        settle(handlerError);
      }
    };
    port.onMessage.addListener(handleMessage);
    port.onDisconnect.addListener(handleDisconnect);
    options.signal?.addEventListener("abort", handleAbort, {
      once: true
    });
    if (options.signal?.aborted) handleAbort();else try {
      port.postMessage({
        body: {
          params,
          sceneToken: options.sceneToken
        }
      });
    } catch (postError) {
      settle(postError);
    }
  });
}
