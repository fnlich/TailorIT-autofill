var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "createAutofillInvocation", () => createAutofillInvocation);
let invocationCounter = 0;
function createAutofillInvocation(source) {
  let requestedAt = Date.now();
  return {
    source: source,
    requestedAt: requestedAt,
    requestId: `${requestedAt}:${++invocationCounter}`
  }
}
