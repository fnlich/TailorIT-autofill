var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "buildRecruitingRuleAnswerRecords",
    () => buildRecruitingRuleAnswerRecords
  );
var _fieldLabel = require("~utils/fieldLabel");
function buildRecruitingRuleAnswerRecords(rules, answer) {
  let labelCounts = new Map;
  for (let rule of rules) {
    let displayLabel = (0, _fieldLabel.formatFieldLabelForDisplay)(rule.label);
    labelCounts.set(displayLabel, (labelCounts.get(displayLabel) || 0) + 1)
  }
  let ruleAnswerRecords = new Map;
  for (let[elementIndex, rule]of rules.entries()) {
    let displayLabel = (0, _fieldLabel.formatFieldLabelForDisplay)(rule.label);
    if (1 === labelCounts.get(displayLabel)) continue;
    let fillDataList = Array.isArray(answer.fillDataList) ? answer.fillDataList : [],
      matchedFillData = fillDataList.filter(fillData => fillData?.name === displayLabel && fillData.elementIndex === elementIndex);
    ruleAnswerRecords.set(rule, {
      ...answer.regular,
      [rule.label]: 1 === matchedFillData.length ? matchedFillData[0].value : null
    })
  }
  return ruleAnswerRecords
}
