var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function isSuccessfulAutofillCompletion(value) {
  if (!value || "object" != typeof value || Array.isArray(value)) return false;
  let completion = value;
  return Array.isArray(completion.fieldRequiredStatus)
    && Array.isArray(completion.filledFields)
    && Array.isArray(completion.missingFields)
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isSuccessfulAutofillCompletion",
    () => isSuccessfulAutofillCompletion
  )
