var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "resolveNationalPhoneValue", () => resolveNationalPhoneValue);
var _answer = require("./answer"), _number = require("./number");
function resolveNationalPhoneValue(phoneValue, answers, countryCodeLabels) {
  return (0, _number.toNationalPhoneValue)(
    phoneValue,
    (0, _answer.resolvePhoneCountryCodeAnswer)(answers, countryCodeLabels)
  )
}
