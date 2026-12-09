import { checkpoint, cancellableDelay } from "../fill/methods/cancellation";
export function executionRequest(resolveSessionId, roundId, captureResult, executionAttempt = 0) {
  if (captureResult.status === "failed") throw Error("Unclassified capture failure");
  const executionStatus = captureResult.status === "ready" || captureResult.status === "no-results" ? "COMPLETED" : captureResult.status === "pending" ? "PENDING" : captureResult.status === "transient-error" ? "TRANSIENT_ERROR" : "PERMANENT_ERROR";
  return {
    resolve_session_id: resolveSessionId,
    round_id: roundId,
    options: executionStatus === "COMPLETED" ? captureResult.candidates.slice(0, 25) : [],
    execution_status: executionStatus,
    ...(executionStatus === "COMPLETED" ? {} : {
      execution_attempt: executionAttempt
    })
  };
}
export async function requestClientSearchWithExecution(initialRequest, deps) {
  let request = initialRequest;
  let executionAttempt = "options" in initialRequest ? initialRequest.execution_attempt ?? 0 : 0;
  const startedAt = Date.now();
  for (let attempt = 0; attempt <= 2; attempt++) {
    checkpoint();
    const response = await deps.requestStep(request);
    checkpoint();
    if (response.action !== "RETRYABLE_FAILURE" || response.retryable === false || attempt === 2 || Date.now() - startedAt >= 15000 || !("options" in request)) return {
      response,
      request
    };
    const isExecutionUnsettled = request.execution_status === "PENDING" || request.execution_status === "TRANSIENT_ERROR";
    const isClientSearchRetry = response.failure_code === "CLIENT_SEARCH_PENDING" || response.failure_code === "CLIENT_SEARCH_TRANSIENT_ERROR" || !response.failure_code && isExecutionUnsettled;
    const isBackendRetry = (!request.execution_status || request.execution_status === "COMPLETED") && response.retryable === true && (response.failure_code === "MODEL_CALL_FAILED" || response.failure_code === "SESSION_STORE_FAILED");
    if ((!isClientSearchRetry || !isExecutionUnsettled || !deps.readCurrentCandidates || executionAttempt >= 2) && !isBackendRetry) return {
      response,
      request
    };
    await (deps.wait ?? cancellableDelay)(Math.min(response.retry_after_ms ?? 500, 1500));
    checkpoint();
    if (isClientSearchRetry && isExecutionUnsettled) {
      const captureResult = await deps.readCurrentCandidates();
      checkpoint();
      if (captureResult.status === "failed") return {
        response,
        request
      };
      executionAttempt++;
      request = executionRequest(request.resolve_session_id, request.round_id, captureResult, executionAttempt);
    }
  }
  throw Error("Unreachable execution retry state");
}
