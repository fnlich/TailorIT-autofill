var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getEightfoldPhoneCountryCodeSource",
    () => getEightfoldPhoneCountryCodeSource
  ),
  parcelHelpers.export(exports, "resolveEightfoldPhoneValue", () => resolveEightfoldPhoneValue),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _phoneCountryCode = require("~core/phone-country-code");
function getFillDataValue(answer, fieldName) {
  let fillData = answer.fillDataList?.find(item => item?.name === fieldName),
    fillValue = fillData?.value;
  return "string" == typeof fillValue ? fillValue.trim() : ""
}
function getFirstNonEmptyString(answerValue) {
  return Array.isArray(answerValue)
    ? answerValue.find(item => "string" == typeof item && !!item.trim())?.trim() ?? ""
    : "string" == typeof answerValue ? answerValue.trim() : ""
}
function trimString(text) {
  return "string" == typeof text ? text.trim() : ""
}
function getEightfoldPhoneCountryCodeSource(rule, answer, profile = {}) {
  let answeredCountryCode = rule && answer ? getFirstNonEmptyString(answer.regular?.[rule.label]) || getFillDataValue(answer, rule.label) : "";
  return answeredCountryCode || trimString(profile.phoneCountryCode) || trimString(profile.country)
}
function resolveEightfoldPhoneValue(phoneValue, countrySource, options) {
  return (0, _phoneCountryCode.resolveDualControlPhoneValue)(phoneValue, countrySource, options)
}
function formatAnswer(answer) {
  let numberAnswer = getFirstNonEmptyString(answer.regular?.Number) || getFillDataValue(answer, "Number"),
    hasNumberField = Object.prototype.hasOwnProperty.call(answer.regular ?? {}, "Number")
      || answer.fillDataList?.some(item => "Number" === item.name);
  if (hasNumberField && !numberAnswer) {
    let phoneNumber = ["Phone Number", "Phone Number:", "Phone: Phone Number", "Phone-Phone Number"].map(phoneLabel => getFirstNonEmptyString(answer.regular?.[phoneLabel]) || getFillDataValue(answer, phoneLabel))
      .find(Boolean);
    phoneNumber && (answer.regular = { ...answer.regular, Number: phoneNumber })
  }
  for (let label of ["Phone: Phone Number", "Phone-Phone Number", "Number", "Phone Number", "Phone Number:"]) {
    if (getFirstNonEmptyString(answer.regular?.[label])) continue;
    let fillDataValue = getFillDataValue(answer, label);
    fillDataValue && (answer.regular = { ...answer.regular, [label]: fillDataValue })
  }
  return answer
}
