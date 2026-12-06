var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _phoneCountryCode = require("~core/phone-country-code");
function formatPhoneNumber(phone, countryCode) {
  let resolvedPhone = (0, _phoneCountryCode.resolvePhoneFieldValue)(phone, countryCode),
    digits = resolvedPhone.replace(/\D/g, "");
  if (resolvedPhone.startsWith("+") && !resolvedPhone.startsWith("+1")) return resolvedPhone;
  if (10 === digits.length) {
    let areaCode = digits.substring(0, 3),
      prefix = digits.substring(3, 6),
      lineNumber = digits.substring(6, 10);
    return`(${areaCode}) ${prefix}-${lineNumber}`
  }
  return resolvedPhone || phone
}
function formatAnswer(answer) {
  if (answer.regular) {
    let phoneKeys = ["Phone"];
    for (let key of phoneKeys)
      if (answer.regular[key]) {
        let phoneValue = Array.isArray(answer.regular[key]) ? answer.regular[key][0] : answer.regular[key];
        phoneValue
          && "string" == typeof phoneValue
          && (answer.regular[key] = formatPhoneNumber(phoneValue, (0, _phoneCountryCode.resolvePhoneCountryCodeAnswer)(answer)))
      }
  }
  return answer
}
