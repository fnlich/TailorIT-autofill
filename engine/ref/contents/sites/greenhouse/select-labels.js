var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "normalizeGreenhouseSelectRuleLabel",
    () => normalizeGreenhouseSelectRuleLabel
  );
var _rulesContract = require("./rules-contract");
function normalizeGreenhouseSelectRuleLabel(label, container) {
  return (0, _rulesContract.country).labelTexts().includes(label.toLowerCase())
    ? container.closest((0, _rulesContract.phone).countryContainer())
      || container.closest((0, _rulesContract.phone).inputFieldset())
      ? (0, _rulesContract.country).phoneCountryCodeCanonicalLabel()
      : null
    : label
}
