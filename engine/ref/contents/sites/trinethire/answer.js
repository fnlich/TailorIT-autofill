var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _phoneCountryCode = require("~core/phone-country-code");
function formatPhoneNumber(phoneNumber, countryCode) {
  let resolvedPhone = (0, _phoneCountryCode.resolvePhoneFieldValue)(phoneNumber, countryCode),
    digits = resolvedPhone.replace(/\D/g, "");
  if (resolvedPhone.startsWith("+") && !resolvedPhone.startsWith("+1")) return resolvedPhone;
  if (10 === digits.length) {
    let areaCode = digits.substring(0, 3),
      exchangeCode = digits.substring(3, 6),
      lineNumber = digits.substring(6, 10);
    return`(${areaCode}) ${exchangeCode}-${lineNumber}`
  }
  return resolvedPhone || phoneNumber
}
function extractCityName(cityAnswer) {
  let cityText = Array.isArray(cityAnswer) ? String(cityAnswer[0] ?? "").trim() : String(cityAnswer ?? "").trim();
  return cityText ? cityText.split(",")[0]?.trim() || cityText : ""
}
function formatAnswer(answers) {
  if (answers.regular) {
    let phoneLabels = ["Phone number"];
    for (let label of phoneLabels)
      if (answers.regular[label]) {
        let phoneValue = Array.isArray(answers.regular[label]) ? answers.regular[label][0] : answers.regular[label];
        phoneValue
          && "string" == typeof phoneValue
          && (answers.regular[label] = formatPhoneNumber(phoneValue, (0, _phoneCountryCode.resolvePhoneCountryCodeAnswer)(answers)))
      }
    let city = extractCityName(answers.regular.City);
    city && (answers.regular.City = city)
  }
  return answers
}
