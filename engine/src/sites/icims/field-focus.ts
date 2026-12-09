import { updateFieldFocusRuleTarget } from "../../core/dom";
import { FIELD_TYPE } from "../../constants/core-enums";
import { normalizeFieldLabel } from "../../utils/field-label";
export function getIcimsIndependentFieldRules(rules) {
  return rules.flatMap(rule => [FIELD_TYPE.EDUCATION, FIELD_TYPE.EMPLOYMENT].includes(rule.type) ? [] : rule.type === FIELD_TYPE.SECTION && Array.isArray(rule.children) ? getIcimsIndependentFieldRules(rule.children) : [rule]);
}
export function registerIcimsFieldFocusRules(rules) {
  const independentRules = getIcimsIndependentFieldRules(rules);
  const labelCounts = new Map();
  for (const rule of independentRules) {
    const normalizedLabel = normalizeFieldLabel(rule.label);
    labelCounts.set(normalizedLabel, (labelCounts.get(normalizedLabel) ?? 0) + 1);
  }
  for (const rule of independentRules) {
    if (labelCounts.get(normalizeFieldLabel(rule.label)) !== 1) continue;
    const input = rule.$input;
    if (input instanceof HTMLElement && input.isConnected) updateFieldFocusRuleTarget(rule.label, input);
  }
}
