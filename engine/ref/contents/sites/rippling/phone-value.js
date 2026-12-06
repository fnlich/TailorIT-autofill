var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "resolveRipplingNationalPhoneValue",
    () => resolveRipplingNationalPhoneValue
  );
var _phoneCountryCode = require("~core/phone-country-code");
function resolveRipplingNationalPhoneValue(phoneValue, answer) {
  return (0, _phoneCountryCode.resolveNationalPhoneValue)(phoneValue, answer)
}
