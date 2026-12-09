import { findPhoneCountryOption, parsePhoneCountryOptionLabel, toNationalPhoneValue } from "../../core/phone-country-code/index";
export function normalizePhoneCountry(value) {
  return String(value ?? "").toLowerCase().replace(/[()]/g, " ").replace(/\s*\+\s*(\d+)/g, "+$1").replace(/\s+/g, " ").trim();
}
export function findZohoPhoneCountryOption(options, country, addressCountry?) {
  if (!normalizePhoneCountry(country)) return null;
  const matchedOption = findPhoneCountryOption(country, options.map(option => parsePhoneCountryOptionLabel(option.textContent || "", option)), {
    addressCountry: addressCountry || "",
    allowPrimaryDialFallback: true
  });
  return matchedOption?.element ?? null;
}
export function extractDialCode(text) {
  return String(text ?? "").match(/\+(\d+)/)?.[1] || "";
}
export function formatZohoPhoneNumber(phoneNumber, dialCode) {
  const nationalValue = toNationalPhoneValue(phoneNumber, dialCode ? `+${dialCode}` : "");
  return nationalValue.replace(/\D/g, "") || String(phoneNumber ?? "").replace(/\D/g, "");
}
