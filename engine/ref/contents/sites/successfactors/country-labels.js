var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isSuccessFactorsAddressCountryLabel",
    () => isSuccessFactorsAddressCountryLabel
  ),
  parcelHelpers.export(
    exports,
    "isSuccessFactorsCountryCatalogLabel",
    () => isSuccessFactorsCountryCatalogLabel
  ),
  parcelHelpers.export(
    exports,
    "getSuccessFactorsAddressRole",
    () => getSuccessFactorsAddressRole
  );
var _usStateCandidates = require("../us-state-candidates");
let normalizeLabel = label => label.replace(/[*:]/g, "").replace(/\s+/g, " ").trim();
function isSuccessFactorsAddressCountryLabel(label) {
  let normalizedLabel = normalizeLabel(label);
  return (0, _usStateCandidates.isAddressCountryLabel)(normalizedLabel)
    || /^(?:present|current|permanent|home|mailing|residential)\s+(?:address\s+)?country(?:\s*\/\s*(?:region|territory))?(?:\s+of\s+residence)?$/i.test(normalizedLabel)
}
function isSuccessFactorsCountryCatalogLabel(label) {
  let normalizedLabel = normalizeLabel(label);
  return isSuccessFactorsAddressCountryLabel(normalizedLabel)
    || /^(?:(?:company|employer|school|education|institution|work|business)\s+)?(?:address\s+)?country(?:\s+code)?$/i.test(normalizedLabel)
}
function getSuccessFactorsAddressRole(label) {
  let role = normalizeLabel(label).match(/^(present|current|permanent|home|mailing|residential)\b/i)?.[1]?.toLowerCase();
  return "current" === role ? "present" : role || null
}
