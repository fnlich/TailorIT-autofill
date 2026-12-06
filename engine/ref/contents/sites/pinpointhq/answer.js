var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getPinpointCountryFillValue",
    () => getPinpointCountryFillValue
  ),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _phoneCountryCode = require("./phone-country-code");
function pickStringValue(value) {
  if ("string" == typeof value) return value;
  if (Array.isArray(value)) {
    let firstString = value.find(item => "string" == typeof item && item.trim());
    return firstString || null
  }
  if (value && "object" == typeof value) {
    let record = value,
      candidate = record.value ?? record.label ?? record.name;
    return "string" == typeof candidate ? candidate : null
  }
  return null
}
function getPinpointCountryFillValue(value) {
  let countryText = pickStringValue(value)?.trim();
  if (!countryText) return null;
  let normalizedCountry = countryText.toLowerCase();
  return ["us", "usa", "united states of america"].includes(normalizedCountry)
    ? "United States"
    : ["uk", "gb", "great britain"].includes(normalizedCountry) ? "United Kingdom" : countryText
}
function findCountryFillValue(candidates) {
  for (let candidate of candidates) {
    let fillValue = getPinpointCountryFillValue(candidate);
    if (fillValue) return fillValue
  }
  return null
}
function formatUsPhoneNumber(phone) {
  let digits = phone.replace(/\D/g, "");
  if (phone.trim().startsWith("+1") && 11 === digits.length) {
    let areaCode = digits.substring(1, 4),
      exchangeCode = digits.substring(4, 7),
      subscriberNumber = digits.substring(7, 11);
    return`(${areaCode}) ${exchangeCode}-${subscriberNumber}`
  }
  if (10 === digits.length) {
    let localAreaCode = digits.substring(0, 3),
      localExchangeCode = digits.substring(3, 6),
      localSubscriberNumber = digits.substring(6, 10);
    return`(${localAreaCode}) ${localExchangeCode}-${localSubscriberNumber}`
  }
  return phone
}
function isUsPhoneCountryCode(phoneCountryCode) {
  let countryCodeText = Array.isArray(phoneCountryCode)
    ? phoneCountryCode.find(item => "string" == typeof item && item.trim())
    : phoneCountryCode;
  if ("string" != typeof countryCodeText) return true;
  let dialCode = countryCodeText.match(/\+\s*(\d{1,4})/)?.[1];
  return dialCode ? "1" === dialCode : !countryCodeText.trim()
}
function formatAnswer(answer) {
  if (answer.regular) {
    let countryFillValue = findCountryFillValue([answer.profileData?.country, answer.profile_data?.country, answer.country, answer.regular.Country]);
    countryFillValue && (answer.regular.Country = countryFillValue);
    let isUsPhone = isUsPhoneCountryCode(answer.regular[_phoneCountryCode.PINPOINT_PHONE_COUNTRY_CODE_LABEL]),
      phoneLabels = ["Phone"];
    for (let label of phoneLabels)
      if (answer.regular[label]) {
        let phoneValue = Array.isArray(answer.regular[label]) ? answer.regular[label][0] : answer.regular[label];
        phoneValue
          && "string" == typeof phoneValue
          && (answer.regular[label] = isUsPhone ? formatUsPhoneNumber(phoneValue) : phoneValue)
      }
  }
  return answer
}
