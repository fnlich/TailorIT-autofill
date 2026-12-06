var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "resolveAmazonPhoneCountrySource",
    () => resolveAmazonPhoneCountrySource
  ),
  parcelHelpers.export(exports, "resolveAmazonPhoneValue", () => resolveAmazonPhoneValue);
var _phoneCountryCode = require("~core/phone-country-code");
function resolveAmazonPhoneCountrySource(phoneValue, countryCodeSource) {
  return (0, _phoneCountryCode.resolvePhoneCountrySource)(phoneValue, countryCodeSource)
}
function resolveAmazonPhoneValue(phoneValue, countrySource) {
  return (0, _phoneCountryCode.resolveDualControlPhoneValue)(phoneValue, countrySource)
}
