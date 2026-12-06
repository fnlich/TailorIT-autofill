var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "normalizeAshbySaveDiagnostics",
    () => normalizeAshbySaveDiagnostics
  ),
  parcelHelpers.export(
    exports,
    "resetAshbySaveFailureReporting",
    () => resetAshbySaveFailureReporting
  ),
  parcelHelpers.export(exports, "reportAshbySaveFailure", () => reportAshbySaveFailure);
var _trace = require("~utils/trace");
let SAVE_FAILURE_REASONS = new Set([
    "bridge-unavailable", "bridge-timeout", "field-detached", "field-control-unavailable",
    "run-stopped", "saved-state-unavailable", "saved-value-mismatch", "save-request-failed",
    "save-timeout", "save-form-changed", "save-form-unavailable", "save-still-pending",
    "verification-route-left", "save-session-unavailable", "save-session-ended", "aborted",
    "field-operation-failed"
  ]),
  SAVE_ACTIONS = new Set(["inject", "reset", "idle", "check", "verify", "reconcile", "continue"]),
  SAVE_STAGES = new Set(["session", "field", "final_verify", "run"]),
  REQUEST_ERROR_KINDS = new Set(["http", "graphql", "network", "response_parse", "session_stopped"]);
function normalizeEnum(value, allowedValues) {
  return "string" == typeof value && allowedValues.has(value) ? value : "unknown"
}
function normalizeAshbySaveDiagnostics(diagnostics) {
  let elapsedMs = diagnostics?.elapsedMs,
    httpStatus = diagnostics?.httpStatus;
  return {
    action: normalizeEnum(diagnostics?.action, SAVE_ACTIONS),
    elapsedMs: "number" == typeof elapsedMs && Number.isFinite(elapsedMs) ? Math.min(6e4, Math.max(0, Math.round(elapsedMs))) : 0,
    requestErrorKind: normalizeEnum(diagnostics?.requestErrorKind, REQUEST_ERROR_KINDS),
    httpStatus: "number" == typeof httpStatus && Number.isInteger(httpStatus) && httpStatus >= 100 && httpStatus <= 599 ? httpStatus : 0
  }
}
let hasReported = false;
function resetAshbySaveFailureReporting() {
  hasReported = false
}
function reportAshbySaveFailure(failure, context = {}) {
  if (!hasReported) {
    hasReported = true;
    try {
      let diagnostics = normalizeAshbySaveDiagnostics(failure?.diagnostics),
        clampCount = count => "number" == typeof count && Number.isFinite(count) ? Math.min(1e4, Math.max(0, Math.floor(count))) : 0,
        retainedCount = clampCount(context.retainedCount),
        stage = normalizeEnum(context.stage, SAVE_STAGES);
      "run" === stage
        && ("verify" === diagnostics.action && (stage = "final_verify"),
          "check" === diagnostics.action && (stage = "field"),
          ["inject", "reset"].includes(diagnostics.action) && (stage = "session"));
      let reason = normalizeEnum(failure?.reason, SAVE_FAILURE_REASONS);
      (0, _trace.trackEvent)(
        "verification-route-left" === reason
          ? "autofill_ashby_save_verification_unavailable"
          : "autofill_ashby_save_failure",
        {
          schema_version: "dom" === context.progressBasis ? 3 : 2,
          ..."dom" === context.progressBasis ? { progress_basis: "dom" } : {},
          source: "ashby",
          reason: reason,
          ...true === failure.verificationRouteLeft ? { verification_route_left: true } : {},
          action: diagnostics.action,
          stage: stage,
          elapsed_ms: diagnostics.elapsedMs,
          mismatch_count: Math.min(
            100,
            Math.max(
              Array.isArray(failure?.mismatchKeys) ? failure.mismatchKeys.length : 0,
              Array.isArray(failure?.mismatches) ? failure.mismatches.length : 0
            )
          ),
          retry_attempted: true === context.retryAttempted,
          request_error_kind: diagnostics.requestErrorKind,
          http_status: diagnostics.httpStatus,
          retained_count: retainedCount,
          revoked_count: clampCount(context.revokedCount),
          reconciliation: normalizeEnum(context.reconciliation, new Set(["completed", "unavailable"])),
          progress_outcome: retainedCount > 0 ? "partial" : "unconfirmed"
        }
      )
    } catch {}
  }
}
