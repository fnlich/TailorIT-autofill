var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _phoneCountryCode = require("~core/phone-country-code");
function formatAnswer(answer) {
  if (!answer?.regular) return answer;
  for (let fieldLabel of Object.keys(answer.regular)) {
    let normalizedLabel = fieldLabel.trim().toLowerCase(),
      isMobileField = ("mobile" === normalizedLabel || "mobile phone number" === normalizedLabel || "mobile number" === normalizedLabel)
        && !normalizedLabel.includes("prefix");
    if (!isMobileField) continue;
    let rawValue = answer.regular[fieldLabel],
      phoneValue = Array.isArray(rawValue) ? rawValue[0] : rawValue;
    "string" == typeof phoneValue
      && phoneValue.trim()
      && (answer.regular[fieldLabel] = (0, _phoneCountryCode.resolveNationalPhoneValue)(phoneValue, answer))
  }
  return answer
}
