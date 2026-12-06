var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function getAdpMyJobsAutofillLocation(autofillInfo) {
  return {
    country: (autofillInfo?.location?.country ?? "").trim(),
    state: (autofillInfo?.location?.state ?? "").trim()
  }
}
function getAdpMyJobsCurrentLocationSelectValue(rule, answerValue, currentLocation) {
  let fieldName = rule?.$input?.closest?.("adp-form-group[data-name]")?.getAttribute?.("data-name")?.toLowerCase?.() || "";
  return "country" === fieldName
    ? currentLocation.country ? [currentLocation.country] : undefined
    : "state" === fieldName ? currentLocation.state ? [currentLocation.state] : undefined : answerValue
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getAdpMyJobsAutofillLocation",
    () => getAdpMyJobsAutofillLocation
  ),
  parcelHelpers.export(
    exports,
    "getAdpMyJobsCurrentLocationSelectValue",
    () => getAdpMyJobsCurrentLocationSelectValue
  )
