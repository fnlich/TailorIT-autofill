import { resolvePhoneAnswerText, resolveDualControlPhoneValue } from "../../core/phone-country-code/index";
import { addAdpHistoryAnswerAliases } from "../adp-shared/answer-aliases";
import { ADP_WORKFORCENOW_PHONE_COUNTRY_CODE_LABEL_BY_PHONE_LABEL, ADP_WORKFORCENOW_PHONE_NUMBER_LABELS, FALLBACK_PHONE_NUMBER_LABELS, FALLBACK_PHONE_COUNTRY_CODE_LABELS } from "../../constants/sites/adp-workforcenow";
export { ADP_WORKFORCENOW_PHONE_COUNTRY_CODE_LABEL_BY_PHONE_LABEL };
export { ADP_WORKFORCENOW_PHONE_NUMBER_LABELS };
export function normalizeAdpWorkforceNowPhoneLabel(label) {
  return String(label ?? "").replace(/\*+/g, "").replace(/\s+is invalid\s*$/i, "").replace(/\s+/g, " ").trim();
}
export function getAdpWorkforceNowPhoneCountryCodeLabel(phoneLabel) {
  return ADP_WORKFORCENOW_PHONE_COUNTRY_CODE_LABEL_BY_PHONE_LABEL[normalizeAdpWorkforceNowPhoneLabel(phoneLabel)] ?? null;
}
export function isAdpWorkforceNowPhoneNumberLabel(label) {
  return ADP_WORKFORCENOW_PHONE_NUMBER_LABELS.includes(normalizeAdpWorkforceNowPhoneLabel(label));
}
export function isAdpWorkforceNowPhoneCountryCodeLabel(label) {
  return Object.values(ADP_WORKFORCENOW_PHONE_COUNTRY_CODE_LABEL_BY_PHONE_LABEL).includes(String(label ?? "").trim());
}
export function isAdpWorkforceNowPhoneValueCommitted(currentValue, expectedValue) {
  const expectedDigits = String(expectedValue ?? "").replace(/\D/g, "");
  const currentDigits = String(currentValue ?? "").replace(/\D/g, "");
  return expectedDigits.length >= 7 && currentDigits.endsWith(expectedDigits);
}
function resolveFirstPhoneAnswer(answers, labels) {
  for (const label of labels) {
    const phoneText = resolvePhoneAnswerText(answers[label]);
    if (phoneText) return phoneText;
  }
  return "";
}
function normalizePhoneAnswers(answers) {
  const fallbackPhoneNumber = resolveFirstPhoneAnswer(answers, FALLBACK_PHONE_NUMBER_LABELS);
  const fallbackCountryCode = resolveFirstPhoneAnswer(answers, FALLBACK_PHONE_COUNTRY_CODE_LABELS);
  for (const phoneLabel of ADP_WORKFORCENOW_PHONE_NUMBER_LABELS) {
    const countryCodeLabel = getAdpWorkforceNowPhoneCountryCodeLabel(phoneLabel);
    const hasExplicitHomePhone = phoneLabel === "Home Phone Number" && Object.hasOwn(answers, phoneLabel);
    const phoneNumber = hasExplicitHomePhone ? resolvePhoneAnswerText(answers[phoneLabel]) : resolvePhoneAnswerText(answers[phoneLabel]) || fallbackPhoneNumber;
    const countryCode = countryCodeLabel && resolvePhoneAnswerText(answers[countryCodeLabel]) || fallbackCountryCode;
    if (phoneNumber) answers[phoneLabel] = resolveDualControlPhoneValue(phoneNumber, countryCode);
    if (countryCodeLabel && countryCode) answers[countryCodeLabel] = countryCode;
  }
}
export function formatAnswer(answer) {
  if (answer.regular) normalizePhoneAnswers(answer.regular);
  addAdpHistoryAnswerAliases(answer);
  return answer;
}
