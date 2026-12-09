import { resolveDualControlPhoneValue } from "../core/phone-country-code/index";
function getFillDataValue(answer, fieldName) {
  const fillData = answer.fillDataList?.find(item => item?.name === fieldName);
  const fillValue = fillData?.value;
  return typeof fillValue === "string" ? fillValue.trim() : "";
}
function getFirstNonEmptyString(answerValue) {
  return Array.isArray(answerValue) ? answerValue.find(item => typeof item === "string" && !!item.trim())?.trim() ?? "" : typeof answerValue === "string" ? answerValue.trim() : "";
}
function trimString(text) {
  return typeof text === "string" ? text.trim() : "";
}
export function getEightfoldPhoneCountryCodeSource(rule, answer, profile: Record<string, any> = {}) {
  const answeredCountryCode = rule && answer ? getFirstNonEmptyString(answer.regular?.[rule.label]) || getFillDataValue(answer, rule.label) : "";
  return answeredCountryCode || trimString(profile.phoneCountryCode) || trimString(profile.country);
}
export function resolveEightfoldPhoneValue(phoneValue, countrySource, options) {
  return resolveDualControlPhoneValue(phoneValue, countrySource, options);
}
export function formatAnswer(answer) {
  const numberAnswer = getFirstNonEmptyString(answer.regular?.Number) || getFillDataValue(answer, "Number");
  const hasNumberField = Object.prototype.hasOwnProperty.call(answer.regular ?? {}, "Number") || answer.fillDataList?.some(item => item.name === "Number");
  if (hasNumberField && !numberAnswer) {
    const phoneNumber = ["Phone Number", "Phone Number:", "Phone: Phone Number", "Phone-Phone Number"].map(phoneLabel => getFirstNonEmptyString(answer.regular?.[phoneLabel]) || getFillDataValue(answer, phoneLabel)).find(Boolean);
    if (phoneNumber) answer.regular = {
      ...answer.regular,
      Number: phoneNumber
    };
  }
  for (const label of ["Phone: Phone Number", "Phone-Phone Number", "Number", "Phone Number", "Phone Number:"]) {
    if (getFirstNonEmptyString(answer.regular?.[label])) continue;
    const fillDataValue = getFillDataValue(answer, label);
    if (fillDataValue) answer.regular = {
      ...answer.regular,
      [label]: fillDataValue
    };
  }
  return answer;
}
