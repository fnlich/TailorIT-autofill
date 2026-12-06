var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "resolveTeslaPhoneCountrySource",
    () => resolveTeslaPhoneCountrySource
  ),
  parcelHelpers.export(exports, "resolveTeslaPhoneValue", () => resolveTeslaPhoneValue),
  parcelHelpers.export(
    exports,
    "parseTeslaPhoneCountryOption",
    () => parseTeslaPhoneCountryOption
  );
var _phoneCountryCode = require("~core/phone-country-code");
function resolveTeslaPhoneCountrySource(phoneValue, phoneCountryCodeAnswer, country) {
  return (0, _phoneCountryCode.resolvePhoneCountrySource)(phoneValue, phoneCountryCodeAnswer, country)
}
function resolveTeslaPhoneValue(phoneValue, phoneCountrySource) {
  return (0, _phoneCountryCode.resolveDualControlPhoneValue)(phoneValue, phoneCountrySource)
}
function parseTeslaPhoneCountryOption(optionElement) {
  let iso2 = (optionElement.getAttribute("data-tds-value") || "").trim(),
    optionText = (optionElement.textContent || "").replace(/\s+/g, " ").trim(),
    countryLabel = iso2 && optionText.toUpperCase().startsWith(iso2.toUpperCase()) ? optionText.slice(iso2.length).trim() : optionText;
  return {
    ...(0, _phoneCountryCode.parsePhoneCountryOptionLabel)(
      countryLabel || optionElement.getAttribute("data-tds-label"),
      optionElement
    ),
    iso2: iso2.toLowerCase()
  }
}
