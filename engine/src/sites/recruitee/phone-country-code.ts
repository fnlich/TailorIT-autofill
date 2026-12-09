import { PHONE_COUNTRY_CODE_LABEL } from "../../constants/core";
import { PHONE_NUMBER_DESCRIPTION } from "../../constants/sites/shared";
export { PHONE_COUNTRY_CODE_LABEL as RECRUITEE_PHONE_COUNTRY_CODE_LABEL };
export { PHONE_NUMBER_DESCRIPTION as RECRUITEE_LOCAL_PHONE_DESCRIPTION };
export function normalizeRecruiteePhoneText(text) {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
}
export function getRecruiteeDialCode(value) {
  const trimmed = value.trim();
  return /^\d{1,4}$/.test(trimmed) ? trimmed : trimmed.match(/\+\s*(\d{1,4})(?!\d)/)?.[1] || "";
}
export function formatRecruiteePhoneCountryOption(option) {
  const dialCode = getRecruiteeDialCode(option.dialCode);
  return [option.countryName.trim(), dialCode ? `+${dialCode}` : ""].filter(Boolean).join(" ");
}
export function findRecruiteePhoneCountryOption(answer, options) {
  const dialCode = getRecruiteeDialCode(answer);
  const normalizedCountry = /^\s*\d{1,4}\s*$/.test(answer) ? "" : normalizeRecruiteePhoneText(answer.replace(/\+\s*\d{1,4}(?!\d)/, ""));
  if (!dialCode && !normalizedCountry) return null;
  if (normalizedCountry) return options.find(option => {
    const isNameMatch = normalizeRecruiteePhoneText(option.countryName) === normalizedCountry;
    const optionDialCode = getRecruiteeDialCode(option.dialCode);
    return isNameMatch && (!dialCode || optionDialCode === dialCode);
  }) || null;
  const dialCodeMatches = options.filter(option => getRecruiteeDialCode(option.dialCode) === dialCode);
  return dialCodeMatches.length === 1 ? dialCodeMatches[0] : null;
}
export function resolveRecruiteePhoneCountryCode(answer) {
  const rawValue = answer?.regular?.[PHONE_COUNTRY_CODE_LABEL];
  const values = Array.isArray(rawValue) ? rawValue : [rawValue];
  const countryCode = values.find(value => String(value ?? "").trim());
  return countryCode === undefined ? undefined : String(countryCode).trim();
}
export function readRecruiteeNationalNumber(phoneNumber, countryCode) {
  const digits = phoneNumber.replace(/\D/g, "");
  const dialCode = countryCode ? getRecruiteeDialCode(countryCode) : "";
  if (!dialCode) return digits;
  const dialCodePrefix = RegExp(`^\\s*\\+\\s*${dialCode}`);
  return dialCodePrefix.test(phoneNumber) ? digits.slice(dialCode.length) : digits;
}
export function formatRecruiteePhoneValue(phoneNumber, countryCode) {
  const dialCode = countryCode ? getRecruiteeDialCode(countryCode) : "";
  return dialCode ? `+${dialCode}${readRecruiteeNationalNumber(phoneNumber, countryCode)}` : phoneNumber;
}
