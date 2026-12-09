import { PLUS_DIAL_CODE_REGEX, BARE_DIAL_CODE_REGEX, TRAILING_DIAL_CODE_REGEX } from "../../constants/core";
export const normalizePhoneCountryCode = value => {
  const text = String(value ?? "").trim();
  if (!text) return "";
  const plusMatch = text.match(PLUS_DIAL_CODE_REGEX);
  if (plusMatch) return `+${plusMatch[1]}`;
  const compactText = text.replace(/[\s()-]/g, "");
  if (BARE_DIAL_CODE_REGEX.test(compactText)) return `+${compactText}`;
  const trailingMatch = text.match(TRAILING_DIAL_CODE_REGEX);
  return trailingMatch && /[A-Za-z]/.test(text) ? `+${trailingMatch[1]}` : text;
};
export const extractPhoneCountryName = value => {
  const text = String(value ?? "").trim();
  const countryCode = normalizePhoneCountryCode(text);
  if (!/^\+\d{1,4}$/.test(countryCode)) return "";
  const dialDigits = countryCode.slice(1);
  return text.replace(RegExp(`\\+?\\s*${dialDigits}(?!\\d)`), "").replace(/^[\s(),-]+|[\s(),-]+$/g, "").replace(/\s+/g, " ").trim();
};
export const formatPhoneCountryCode = (countryCode, countryName) => {
  const normalizedCode = normalizePhoneCountryCode(countryCode);
  const normalizedName = String(countryName ?? "").replace(/\s+/g, " ").trim();
  return normalizedCode && normalizedName ? `${normalizedCode} ${normalizedName}` : normalizedCode;
};
export const normalizePhoneCountryCodeWithName = value => formatPhoneCountryCode(normalizePhoneCountryCode(value), extractPhoneCountryName(value));
export const withPhoneCountryCodeOption = (options, value) => {
  const countryCode = normalizePhoneCountryCode(value);
  return !countryCode || options.some(option => option.value === countryCode) ? options : [{
    label: countryCode,
    value: countryCode
  }, ...options];
};
export const normalizePhoneCountryText = text => String(text ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export const getDialCodeDigits = value => {
  const countryCode = normalizePhoneCountryCode(value);
  return /^\+\d{1,4}$/.test(countryCode) ? countryCode.slice(1) : "";
};
