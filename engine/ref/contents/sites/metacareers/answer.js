var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _enums = require("~core/enums");
let isLocationCheckboxRule = rule => rule.type === _enums.FIELD_TYPE.CHECKBOX && /select one or more locations/i.test(rule.label),
  hasAnswerValue = value => Array.isArray(value) ? value.some(item => "" !== String(item ?? "").trim()) : "" !== String(value ?? "").trim(),
  getFirstOptionValue = rule => {
    let options = "options" in rule ? rule.options : undefined;
    if (!Array.isArray(options)) return null;
    for (let option of options) {
      let optionText = String(option ?? "").trim();
      if (optionText) return optionText
    }
    return null
  },
  ensureLocationCheckboxAnswer = (answer, rules) => {
    answer.regular = answer.regular || {};
    let locationRule = rules.find(isLocationCheckboxRule);
    if (!locationRule || hasAnswerValue(answer.regular[locationRule.label])) return;
    let firstOption = getFirstOptionValue(locationRule);
    firstOption && (answer.regular[locationRule.label] = [firstOption])
  };
function formatAnswer(answer, rules = []) {
  return ensureLocationCheckboxAnswer(answer, rules),
    answer.workExperience.length > 0
      && "Yes" === answer.regular["Are you applying for your first job?"]
      && (answer.regular["Are you applying for your first job?"] = "No"),
    answer
}
