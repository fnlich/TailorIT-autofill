var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "formatPhoneNumber", () => formatPhoneNumber);
var _phoneCountryCode = require("~core/phone-country-code");
function formatPhoneNumber(phoneNumber, countryCodeAnswer) {
  let resolvedPhone = (0, _phoneCountryCode.resolvePhoneFieldValue)(phoneNumber, countryCodeAnswer);
  if (resolvedPhone.startsWith("+") && !resolvedPhone.startsWith("+1")) return resolvedPhone;
  let digits = resolvedPhone.replace(/\D/g, "");
  if (10 === digits.length) {
    let areaCode = digits.substring(0, 3),
      exchangeCode = digits.substring(3, 6),
      lineNumber = digits.substring(6, 10);
    return`+1 ${areaCode} ${exchangeCode} ${lineNumber}`
  }
  return resolvedPhone || phoneNumber
}
