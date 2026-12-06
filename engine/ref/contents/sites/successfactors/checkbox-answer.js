var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isSuccessFactorsRegistrationJobAlertsRule",
    () => isSuccessFactorsRegistrationJobAlertsRule
  ),
  parcelHelpers.export(
    exports,
    "resolveSuccessFactorsCheckboxAnswer",
    () => resolveSuccessFactorsCheckboxAnswer
  );
var _enums = require("~core/enums");
function isSuccessFactorsRegistrationJobAlertsRule(rule) {
  if (rule.type !== _enums.FIELD_TYPE.CHECKBOX) return false;
  let checkbox = rule.$input;
  if (checkbox?.tagName !== "INPUT"
    || "checkbox" !== checkbox.type
    || "fbclc_emailEnabled" !== checkbox.id
    || "fbclc_emailEnabled" !== checkbox.name
    || checkbox.form?.id !== "careerform")
    return false;
  let fieldsContainer = checkbox.closest("table#fieldsContainer");
  return fieldsContainer?.closest("form#careerform") === checkbox.form
}
function normalizeCheckboxText(text) {
  return text
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\*+\s*/, "")
    .replace(
      /(?:\s*\*|\s*:)+$/,
      ""
    )
    .trim()
    .toLowerCase()
}
function resolveSuccessFactorsCheckboxAnswer(rule, answer) {
  if (isSuccessFactorsRegistrationJobAlertsRule(rule) || Array.isArray(answer) && 1 !== answer.length) return null;
  let answerValue = Array.isArray(answer) ? answer[0] : answer;
  if ("boolean" == typeof answerValue) return answerValue;
  if ("string" != typeof answerValue) return null;
  let normalizedAnswer = normalizeCheckboxText(answerValue);
  if (!normalizedAnswer) return null;
  if ("yes" === normalizedAnswer || "true" === normalizedAnswer) return true;
  if ("no" === normalizedAnswer || "false" === normalizedAnswer) return false;
  let normalizedOptions = (rule.options || []).map(normalizeCheckboxText).filter(Boolean);
  return normalizedOptions.filter(option => option === normalizedAnswer).length > 1
    ? null
    : normalizedAnswer === normalizeCheckboxText(rule.label)
      || 1 === normalizedOptions.length && normalizedOptions[0] === normalizedAnswer
      || null
}
