import { FIELD_TYPE } from "../../constants/core-enums";
const isLocationCheckboxRule = rule => rule.type === FIELD_TYPE.CHECKBOX && /select one or more locations/i.test(rule.label);
const hasAnswerValue = value => Array.isArray(value) ? value.some(item => String(item ?? "").trim() !== "") : String(value ?? "").trim() !== "";
const getFirstOptionValue = rule => {
  const options = "options" in rule ? rule.options : undefined;
  if (!Array.isArray(options)) return null;
  for (const option of options) {
    const optionText = String(option ?? "").trim();
    if (optionText) return optionText;
  }
  return null;
};
const ensureLocationCheckboxAnswer = (answer, rules) => {
  answer.regular = answer.regular || {};
  const locationRule = rules.find(isLocationCheckboxRule);
  if (!locationRule || hasAnswerValue(answer.regular[locationRule.label])) return;
  const firstOption = getFirstOptionValue(locationRule);
  if (firstOption) answer.regular[locationRule.label] = [firstOption];
};
export function formatAnswer(answer, rules = []) {
  ensureLocationCheckboxAnswer(answer, rules);
  if (answer.workExperience.length > 0 && answer.regular["Are you applying for your first job?"] === "Yes") answer.regular["Are you applying for your first job?"] = "No";
  return answer;
}
