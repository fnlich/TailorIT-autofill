import { trackEvent } from "../../utils/trace";
import { SAVE_FAILURE_REASONS, SAVE_ACTIONS, SAVE_STAGES, REQUEST_ERROR_KINDS } from "../../constants/sites/ashby";
function normalizeEnum(value, allowedValues) {
  return typeof value === "string" && allowedValues.has(value) ? value : "unknown";
}
export function normalizeAshbySaveDiagnostics(diagnostics) {
  const elapsedMs = diagnostics?.elapsedMs;
  const httpStatus = diagnostics?.httpStatus;
  return {
    action: normalizeEnum(diagnostics?.action, SAVE_ACTIONS),
    elapsedMs: typeof elapsedMs === "number" && Number.isFinite(elapsedMs) ? Math.min(60000, Math.max(0, Math.round(elapsedMs))) : 0,
    requestErrorKind: normalizeEnum(diagnostics?.requestErrorKind, REQUEST_ERROR_KINDS),
    httpStatus: typeof httpStatus === "number" && Number.isInteger(httpStatus) && httpStatus >= 100 && httpStatus <= 599 ? httpStatus : 0
  };
}
let hasReported = false;
export function resetAshbySaveFailureReporting() {
  hasReported = false;
}
export function reportAshbySaveFailure(failure, context: Record<string, any> = {}) {
  if (!hasReported) {
    hasReported = true;
    try {
      const diagnostics = normalizeAshbySaveDiagnostics(failure?.diagnostics);
      const clampCount = count => typeof count === "number" && Number.isFinite(count) ? Math.min(10000, Math.max(0, Math.floor(count))) : 0;
      const retainedCount = clampCount(context.retainedCount);
      let stage = normalizeEnum(context.stage, SAVE_STAGES);
      if (stage === "run") {
        if (diagnostics.action === "verify") stage = "final_verify";
        if (diagnostics.action === "check") stage = "field";
        if (["inject", "reset"].includes(diagnostics.action)) stage = "session";
      }
      const reason = normalizeEnum(failure?.reason, SAVE_FAILURE_REASONS);
      trackEvent(reason === "verification-route-left" ? "autofill_ashby_save_verification_unavailable" : "autofill_ashby_save_failure", {
        schema_version: context.progressBasis === "dom" ? 3 : 2,
        ...(context.progressBasis === "dom" ? {
          progress_basis: "dom"
        } : {}),
        source: "ashby",
        reason,
        ...(failure.verificationRouteLeft === true ? {
          verification_route_left: true
        } : {}),
        action: diagnostics.action,
        stage,
        elapsed_ms: diagnostics.elapsedMs,
        mismatch_count: Math.min(100, Math.max(Array.isArray(failure?.mismatchKeys) ? failure.mismatchKeys.length : 0, Array.isArray(failure?.mismatches) ? failure.mismatches.length : 0)),
        retry_attempted: context.retryAttempted === true,
        request_error_kind: diagnostics.requestErrorKind,
        http_status: diagnostics.httpStatus,
        retained_count: retainedCount,
        revoked_count: clampCount(context.revokedCount),
        reconciliation: normalizeEnum(context.reconciliation, new Set(["completed", "unavailable"])),
        progress_outcome: retainedCount > 0 ? "partial" : "unconfirmed"
      });
    } catch {}
  }
}
