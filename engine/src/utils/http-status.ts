import { HTTP_STATUS_CODES, CUSTOM_ERROR_CODES, AUTOFILL_TERMINAL_STATUSES, TIMEOUT_DURATION_MS } from "../constants/http";
export { HTTP_STATUS_CODES };
export { CUSTOM_ERROR_CODES };
function normalizeStatus(status) {
  if (typeof status !== "string") return status;
  const trimmedStatus = status.trim();
  return /^\d+$/.test(trimmedStatus) ? Number(trimmedStatus) : trimmedStatus;
}
export function isAutofillTerminalHttpStatus(status) {
  return AUTOFILL_TERMINAL_STATUSES.includes(normalizeStatus(status));
}
export { TIMEOUT_DURATION_MS };
