import { FIELD_TYPE } from "../../constants/core-enums";
import { normalizeFieldLabel } from "../../utils/field-label";
import { getIcimsIndependentFieldRules } from "./field-focus";
import { hasIcimsCommittedSelect, readIcimsCommittedValue } from "./committed-progress";
const suppressedProgressRules = new WeakSet();
export const icimsManualProgressOptions = {
  observeNativeValueChanges: true,
  shouldPublishFieldProgress: rule => !suppressedProgressRules.has(rule),
  hasCommittedNativeSelectValue: hasIcimsCommittedSelect,
  hasCommittedDateValue: element => readIcimsCommittedValue(element) === true,
  hasCommittedCheckboxValue: readIcimsCommittedValue
};
export function flattenIcimsManualProgressRules(rules) {
  const independentLabels = new Set(getIcimsIndependentFieldRules(rules).map(independentRule => normalizeFieldLabel(independentRule.label)));
  const flattenRules = (ruleList, isInsideRepeatableSection = false) => ruleList.flatMap(rule => {
    const isRepeatable = isInsideRepeatableSection || rule.type === FIELD_TYPE.EDUCATION || rule.type === FIELD_TYPE.EMPLOYMENT;
    if ([FIELD_TYPE.SECTION, FIELD_TYPE.EDUCATION, FIELD_TYPE.EMPLOYMENT].includes(rule.type) && "children" in rule && Array.isArray(rule.children)) return flattenRules(rule.children, isRepeatable);
    if (!isRepeatable || !independentLabels.has(normalizeFieldLabel(rule.label))) return [rule];
    const ruleCopy = {
      ...rule
    };
    suppressedProgressRules.add(ruleCopy);
    return [ruleCopy];
  });
  return flattenRules(rules);
}
