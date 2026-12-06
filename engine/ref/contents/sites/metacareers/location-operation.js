var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isMetaCurrentLocationRule", () => isMetaCurrentLocationRule),
  parcelHelpers.export(
    exports,
    "getMetaCurrentLocationOriginalAnswer",
    () => getMetaCurrentLocationOriginalAnswer
  ),
  parcelHelpers.export(
    exports,
    "getMetaResolvedLocationValue",
    () => getMetaResolvedLocationValue
  );
var _profileLocationOriginalAnswer = require("~contents/sites/profile-location-original-answer"),
  _enums = require("~core/enums");
function normalizeLabel(label) {
  return "string" == typeof label ? label.replace(/\s*\*+\s*$/, "").replace(/\s+/g, " ").trim().toLowerCase() : ""
}
function isMetaCurrentLocationRule(rule) {
  if (rule.type !== _enums.FIELD_TYPE.TEXT || "current location" !== normalizeLabel(rule.label)) return false;
  let comboboxButton = rule.$input;
  return "BUTTON" === comboboxButton.tagName.toUpperCase()
    && "combobox" === comboboxButton.getAttribute("role")
    && "current location" === normalizeLabel(comboboxButton.getAttribute("aria-label"))
}
function getMetaCurrentLocationOriginalAnswer(answer, regularValue) {
  let profileLocation = (0,
    _profileLocationOriginalAnswer.getProfileLocationOriginalAnswer)(answer).value;
  if (profileLocation) return profileLocation;
  let rawValue = Array.isArray(regularValue) ? regularValue[0] : regularValue;
  return "string" == typeof rawValue ? rawValue.trim() : ""
}
function getMetaResolvedLocationValue(resolveResponse) {
  if (resolveResponse?.action !== "SELECT_OPTIONS") return "";
  let selectedValue = resolveResponse.selected_values[0];
  return "string" == typeof selectedValue ? selectedValue.trim() : ""
}
