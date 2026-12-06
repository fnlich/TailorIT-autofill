var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function resolveAshbyPhoneValue(phone) {
  let trimmedPhone = String(phone ?? "").trim(),
    nationalPart = trimmedPhone.match(/^(?:\+1|\(\+1\))([\d ().-]+)$/)?.[1],
    nationalDigits = nationalPart?.replace(/\D/g, "");
  return nationalDigits?.length === 10 ? nationalDigits : trimmedPhone
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "resolveAshbyPhoneValue", () => resolveAshbyPhoneValue)
