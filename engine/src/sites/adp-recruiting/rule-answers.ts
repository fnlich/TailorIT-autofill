import { formatFieldLabelForDisplay } from "../../utils/field-label";
export function buildRecruitingRuleAnswerRecords(rules, answer) {
  const labelCounts = new Map();
  for (const rule of rules) {
    const displayLabel = formatFieldLabelForDisplay(rule.label);
    labelCounts.set(displayLabel, (labelCounts.get(displayLabel) || 0) + 1);
  }
  const ruleAnswerRecords = new Map();
  for (const [elementIndex, rule] of rules.entries()) {
    const displayLabel = formatFieldLabelForDisplay(rule.label);
    if (labelCounts.get(displayLabel) === 1) continue;
    const fillDataList = Array.isArray(answer.fillDataList) ? answer.fillDataList : [];
    const matchedFillData = fillDataList.filter(fillData => fillData?.name === displayLabel && fillData.elementIndex === elementIndex);
    ruleAnswerRecords.set(rule, {
      ...answer.regular,
      [rule.label]: matchedFillData.length === 1 ? matchedFillData[0].value : null
    });
  }
  return ruleAnswerRecords;
}
