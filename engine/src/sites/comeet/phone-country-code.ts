import { PHONE_COUNTRY_CODE_LABEL } from "../../constants/core";
function getFirstNonEmptyValue(answerValue) {
  const values = Array.isArray(answerValue) ? answerValue : [answerValue];
  const firstValue = values.find(value => String(value ?? "").trim());
  return firstValue === undefined ? "" : String(firstValue).trim();
}
export function resolveComeetPhoneCountryCode(answer) {
  return getFirstNonEmptyValue(answer?.regular?.[PHONE_COUNTRY_CODE_LABEL]) || undefined;
}
function isPhoneRule(rule) {
  const input = rule?.$input;
  const label = String(rule?.label || "").trim().toLowerCase();
  return input?.type === "tel" || input?.classList?.contains("iti__tel-input") || /phone|tel/i.test(input?.id || "") || label === "phone";
}
export function getComeetPhoneCountryCodeForRule(answer, rule) {
  return isPhoneRule(rule) ? resolveComeetPhoneCountryCode(answer) : undefined;
}
export function parseComeetPhoneCountryOption(countryItem) {
  return {
    countryCode: countryItem.getAttribute("data-country-code") || "",
    countryName: countryItem.querySelector(".iti__country-name")?.textContent?.trim() || "",
    dialCode: (countryItem.getAttribute("data-dial-code") || countryItem.querySelector(".iti__dial-code")?.textContent || "").replace(/\D/g, "")
  };
}
export function formatComeetPhoneCountryOption(option) {
  return [option.countryName, option.dialCode ? `+${option.dialCode}` : ""].filter(Boolean).join(" ");
}
function normalizeCountryName(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
function extractDialCode(text) {
  return text.match(/\+\s*(\d{1,4})/)?.[1] || (/^\s*\d{1,4}\s*$/.test(text) ? text.replace(/\D/g, "") : "");
}
export function formatComeetPhoneValue(phoneValue, countryCode) {
  const dialCode = countryCode ? extractDialCode(countryCode) : "";
  if (!dialCode) return phoneValue;
  const dialCodePattern = dialCode.split("").join("\\s*");
  const dialCodePrefixRegex = RegExp(`^\\s*(?:\\(\\s*)?\\+\\s*${dialCodePattern}\\s*(?:\\))?[\\s-]*`);
  return dialCodePrefixRegex.test(phoneValue) ? phoneValue.replace(dialCodePrefixRegex, "").trim() : phoneValue;
}
export function findComeetPhoneCountryOption(countryCode, options) {
  const dialCode = extractDialCode(countryCode);
  const countryName = normalizeCountryName(countryCode.replace(/\+\s*\d{1,4}/, "").replace(/[()]/g, " "));
  if (!dialCode && !countryName) return null;
  if (countryName) return options.find(option => {
    const isNameMatch = normalizeCountryName(option.countryName) === countryName;
    return isNameMatch && (!dialCode || option.dialCode === dialCode);
  }) || null;
  const dialCodeMatches = options.filter(option => option.dialCode === dialCode);
  return dialCodeMatches.length === 1 ? dialCodeMatches[0] : null;
}
