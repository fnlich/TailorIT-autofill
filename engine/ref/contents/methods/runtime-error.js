var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isExtensionContextInvalidatedError",
    () => isExtensionContextInvalidatedError
  );
let CONTEXT_INVALIDATED_MESSAGES = [
  "extension context invalidated", "message channel closed before a response was received",
  "the message port closed before a response was received", "receiving end does not exist"
];
function getErrorMessage(error) {
  return error instanceof Error
    ? error.message
    : "string" == typeof error
      ? error
      : error && "object" == typeof error && "message" in error && "string" == typeof error.message ? error.message : ""
}
function isExtensionContextInvalidatedError(error) {
  let message = getErrorMessage(error).toLowerCase();
  return CONTEXT_INVALIDATED_MESSAGES.some(pattern => message.includes(pattern))
}
