var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _phoneCountryCode = require("~core/phone-country-code"),
  _phoneCountryCode2 = require("./phone-country-code"),
  _salary = require("./salary");
function resolvePhoneValue(value) {
  return (0, _phoneCountryCode.resolvePhoneFieldValue)(value) || value
}
function formatAnswer(answer, rules) {
  if (answer.regular) {
    let phoneNumberLabels = new Set((rules || []).filter(rule => "number" === rule.__recruiteePhoneField).map(rule => rule.label));
    for (let label in answer.regular) {
      answer.regular[label] = (0, _salary.normalizeRecruiteeSalaryAnswer)(label, answer.regular[label]);
      let isPhoneLabel = /^(?:(?:emergency|secondary|alternate|alternative|contact|home|work|business|preferred|mobile|cell)(?: contact)?\s+)*(?:phone|telephone|mobile|cell)(?:\s+phone)?(?:\s+(?:number|no\.?))?(?:\s*\(optional\))?\s*\*?$/i.test(label.trim());
      if (label === _phoneCountryCode2.RECRUITEE_PHONE_COUNTRY_CODE_LABEL || !phoneNumberLabels.has(label) && !isPhoneLabel) continue;
      let answerValue = answer.regular[label],
        values = Array.isArray(answerValue) ? answerValue : [answerValue],
        phoneValue = values.find(item => "string" == typeof item && item.trim());
      "string" == typeof phoneValue
        && (answer.regular[label] = phoneNumberLabels.has(label) ? phoneValue : resolvePhoneValue(phoneValue))
    }
  }
  return answer
}
