import { writeTextValue } from "./operations";
import { extractRules, isObfuscatedSsn, hasValue } from "./rules";
const filledSsnByFieldRow = new WeakMap();
export async function fillExplicitSsn(ssn, doc = document, isCancelled = () => false) {
  if (!ssn || !/^\d{9}$/.test(ssn) || isCancelled()) return false;
  const rules = extractRules(doc);
  const ssnRuleGroups = ["SSN", "ConfirmSSN"].map(questionId => rules.filter(rule => rule.questionId === questionId));
  if (ssnRuleGroups.some(group => group.length !== 1)) return false;
  const ssnRules = ssnRuleGroups.map(group => group[0]);
  if (ssnRules.every(isObfuscatedSsn)) return true;
  if (ssnRules.some(rule => {
    const input = rule.$input;
    return isObfuscatedSsn(rule) ? filledSsnByFieldRow.get(rule.$fieldRow) !== ssn : input.readOnly || input.disabled || !!input.value && input.value.replace(/[\s-]/g, "") !== ssn;
  })) return false;
  for (const rule of ssnRules) {
    if (isCancelled()) return false;
    if (!rule.$input.value) {
      if (!(await writeTextValue(rule, ssn))) return false;
      filledSsnByFieldRow.set(rule.$fieldRow, ssn);
    }
  }
  return ssnRules.every(hasValue);
}
