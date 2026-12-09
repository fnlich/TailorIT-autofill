import { FIELD_TYPE } from "../../constants/core-enums";
export function isSuccessFactorsRegistrationJobAlertsRule(rule) {
  if (rule.type !== FIELD_TYPE.CHECKBOX) return false;
  const checkbox = rule.$input;
  if (checkbox?.tagName !== "INPUT" || checkbox.type !== "checkbox" || checkbox.id !== "fbclc_emailEnabled" || checkbox.name !== "fbclc_emailEnabled" || checkbox.form?.id !== "careerform") return false;
  const fieldsContainer = checkbox.closest("table#fieldsContainer");
  return fieldsContainer?.closest("form#careerform") === checkbox.form;
}
function normalizeCheckboxText(text) {
  return text.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim().replace(/^\*+\s*/, "").replace(/(?:\s*\*|\s*:)+$/, "").trim().toLowerCase();
}
export function resolveSuccessFactorsCheckboxAnswer(rule, answer) {
  if (isSuccessFactorsRegistrationJobAlertsRule(rule) || Array.isArray(answer) && answer.length !== 1) return null;
  const answerValue = Array.isArray(answer) ? answer[0] : answer;
  if (typeof answerValue === "boolean") return answerValue;
  if (typeof answerValue !== "string") return null;
  const normalizedAnswer = normalizeCheckboxText(answerValue);
  if (!normalizedAnswer) return null;
  if (normalizedAnswer === "yes" || normalizedAnswer === "true") return true;
  if (normalizedAnswer === "no" || normalizedAnswer === "false") return false;
  const normalizedOptions = (rule.options || []).map(normalizeCheckboxText).filter(Boolean);
  return normalizedOptions.filter(option => option === normalizedAnswer).length > 1 ? null : normalizedAnswer === normalizeCheckboxText(rule.label) || normalizedOptions.length === 1 && normalizedOptions[0] === normalizedAnswer || null;
}
