var HTTP_STATUS_CODES,
  CUSTOM_ERROR_CODES,
  parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "HTTP_STATUS_CODES", () => HTTP_STATUS_CODES),
  parcelHelpers.export(exports, "CUSTOM_ERROR_CODES", () => CUSTOM_ERROR_CODES),
  parcelHelpers.export(
    exports,
    "isAutofillTerminalHttpStatus",
    () => isAutofillTerminalHttpStatus
  ),
  parcelHelpers.export(exports, "TIMEOUT_DURATION_MS", () => TIMEOUT_DURATION_MS),
  function (HTTP_STATUS_CODES) {
    HTTP_STATUS_CODES[HTTP_STATUS_CODES.BAD_REQUEST = 400] = "BAD_REQUEST",
      HTTP_STATUS_CODES[HTTP_STATUS_CODES.UNAUTHORIZED = 401] = "UNAUTHORIZED",
      HTTP_STATUS_CODES[HTTP_STATUS_CODES.PAYMENT_REQUIRED = 402] = "PAYMENT_REQUIRED",
      HTTP_STATUS_CODES[HTTP_STATUS_CODES.FORBIDDEN = 403] = "FORBIDDEN",
      HTTP_STATUS_CODES[HTTP_STATUS_CODES.INTERNAL_SERVER_ERROR = 500] = "INTERNAL_SERVER_ERROR",
      HTTP_STATUS_CODES.CLIENT_REQUEST_TIMEOUT = "client_408"
  }(HTTP_STATUS_CODES || (HTTP_STATUS_CODES = {})),
  function (CUSTOM_ERROR_CODES) {
    CUSTOM_ERROR_CODES.RESUME_MISSING_KEY = "errorCode: 40008",
      CUSTOM_ERROR_CODES.EXTENSION_CONTEXT_INVALIDATED = "extension_context_invalidated",
      CUSTOM_ERROR_CODES.NO_ELEMENTS = "NO_ELEMENTS",
      CUSTOM_ERROR_CODES.KILLSWITCH_BLOCKED = "killswitch_blocked"
  }(CUSTOM_ERROR_CODES || (CUSTOM_ERROR_CODES = {}));
let AUTOFILL_TERMINAL_STATUSES = [
  HTTP_STATUS_CODES.BAD_REQUEST,
  HTTP_STATUS_CODES.PAYMENT_REQUIRED,
  HTTP_STATUS_CODES.FORBIDDEN,
  HTTP_STATUS_CODES.INTERNAL_SERVER_ERROR,
  HTTP_STATUS_CODES.CLIENT_REQUEST_TIMEOUT,
  CUSTOM_ERROR_CODES.EXTENSION_CONTEXT_INVALIDATED,
  CUSTOM_ERROR_CODES.NO_ELEMENTS
];
function normalizeStatus(status) {
  if ("string" != typeof status) return status;
  let trimmedStatus = status.trim();
  return /^\d+$/.test(trimmedStatus) ? Number(trimmedStatus) : trimmedStatus
}
function isAutofillTerminalHttpStatus(status) {
  return AUTOFILL_TERMINAL_STATUSES.includes(normalizeStatus(status))
}
let TIMEOUT_DURATION_MS = 6e4
