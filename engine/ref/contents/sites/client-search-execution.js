var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "executionRequest", () => executionRequest),
  parcelHelpers.export(
    exports,
    "requestClientSearchWithExecution",
    () => requestClientSearchWithExecution
  );
var _cancellation = require("~contents/methods/cancellation");
function executionRequest(resolveSessionId, roundId, captureResult, executionAttempt = 0) {
  if ("failed" === captureResult.status) throw Error("Unclassified capture failure");
  let executionStatus = "ready" === captureResult.status || "no-results" === captureResult.status
    ? "COMPLETED"
    : "pending" === captureResult.status
      ? "PENDING"
      : "transient-error" === captureResult.status ? "TRANSIENT_ERROR" : "PERMANENT_ERROR";
  return {
    resolve_session_id: resolveSessionId,
    round_id: roundId,
    options: "COMPLETED" === executionStatus ? captureResult.candidates.slice(0, 25) : [],
    execution_status: executionStatus,
    ..."COMPLETED" === executionStatus ? {} : { execution_attempt: executionAttempt }
  }
}
async function requestClientSearchWithExecution(initialRequest, deps) {
  let request = initialRequest,
    executionAttempt = "options" in initialRequest ? initialRequest.execution_attempt ?? 0 : 0,
    startedAt = Date.now();
  for (let attempt = 0; attempt <= 2; attempt++) {
    (0, _cancellation.checkpoint)();
    let response = await deps.requestStep(request);
    if ((0, _cancellation.checkpoint)(),
      "RETRYABLE_FAILURE" !== response.action
        || false === response.retryable
        || 2 === attempt
        || Date.now() - startedAt >= 15e3
        || !("options" in request))
      return { response: response, request: request };
    let isExecutionUnsettled = "PENDING" === request.execution_status || "TRANSIENT_ERROR" === request.execution_status,
      isClientSearchRetry = "CLIENT_SEARCH_PENDING" === response.failure_code
        || "CLIENT_SEARCH_TRANSIENT_ERROR" === response.failure_code
        || !response.failure_code && isExecutionUnsettled,
      isBackendRetry = (!request.execution_status || "COMPLETED" === request.execution_status)
        && true === response.retryable
        && ("MODEL_CALL_FAILED" === response.failure_code || "SESSION_STORE_FAILED" === response.failure_code);
    if ((!isClientSearchRetry || !isExecutionUnsettled || !deps.readCurrentCandidates || executionAttempt >= 2)
      && !isBackendRetry) return { response: response, request: request };
    if (await (deps.wait ?? (0, _cancellation.cancellableDelay))(Math.min(response.retry_after_ms ?? 500, 1500)),
      (0, _cancellation.checkpoint)(),
      isClientSearchRetry && isExecutionUnsettled) {
      let captureResult = await deps.readCurrentCandidates();
      if ((0, _cancellation.checkpoint)(),
        "failed" === captureResult.status) return { response: response, request: request };
      executionAttempt++,
        request = executionRequest(
          request.resolve_session_id,
          request.round_id,
          captureResult,
          executionAttempt
        )
    }
  }
  throw Error("Unreachable execution retry state")
}
