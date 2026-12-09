import { PINPOINT_PHONE_COUNTRY_CODE_LABEL } from "./phone-country-code";
import { PHONE_FIELD_LABELS } from "../../constants/sites/shared";
function pickStringValue(value) {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) {
    const firstString = value.find(item => typeof item === "string" && item.trim());
    return firstString || null;
  }
  if (value && typeof value === "object") {
    const record = value;
    const candidate = record.value ?? record.label ?? record.name;
    return typeof candidate === "string" ? candidate : null;
  }
  return null;
}
export function getPinpointCountryFillValue(value) {
  const countryText = pickStringValue(value)?.trim();
  if (!countryText) return null;
  const normalizedCountry = countryText.toLowerCase();
  return ["us", "usa", "united states of america"].includes(normalizedCountry) ? "United States" : ["uk", "gb", "great britain"].includes(normalizedCountry) ? "United Kingdom" : countryText;
}
function findCountryFillValue(candidates) {
  for (const candidate of candidates) {
    const fillValue = getPinpointCountryFillValue(candidate);
    if (fillValue) return fillValue;
  }
  return null;
}
function formatUsPhoneNumber(phone) {
  const digits = phone.replace(/\D/g, "");
  if (phone.trim().startsWith("+1") && digits.length === 11) {
    const areaCode = digits.substring(1, 4);
    const exchangeCode = digits.substring(4, 7);
    const subscriberNumber = digits.substring(7, 11);
    return `(${areaCode}) ${exchangeCode}-${subscriberNumber}`;
  }
  if (digits.length === 10) {
    const localAreaCode = digits.substring(0, 3);
    const localExchangeCode = digits.substring(3, 6);
    const localSubscriberNumber = digits.substring(6, 10);
    return `(${localAreaCode}) ${localExchangeCode}-${localSubscriberNumber}`;
  }
  return phone;
}
function isUsPhoneCountryCode(phoneCountryCode) {
  const countryCodeText = Array.isArray(phoneCountryCode) ? phoneCountryCode.find(item => typeof item === "string" && item.trim()) : phoneCountryCode;
  if (typeof countryCodeText !== "string") return true;
  const dialCode = countryCodeText.match(/\+\s*(\d{1,4})/)?.[1];
  return dialCode ? dialCode === "1" : !countryCodeText.trim();
}
export function formatAnswer(answer) {
  if (answer.regular) {
    const countryFillValue = findCountryFillValue([answer.profileData?.country, answer.profile_data?.country, answer.country, answer.regular.Country]);
    if (countryFillValue) answer.regular.Country = countryFillValue;
    const isUsPhone = isUsPhoneCountryCode(answer.regular[PINPOINT_PHONE_COUNTRY_CODE_LABEL]);
    for (const label of PHONE_FIELD_LABELS) if (answer.regular[label]) {
      const phoneValue = Array.isArray(answer.regular[label]) ? answer.regular[label][0] : answer.regular[label];
      if (phoneValue && typeof phoneValue === "string") answer.regular[label] = isUsPhone ? formatUsPhoneNumber(phoneValue) : phoneValue;
    }
  }
  return answer;
}
