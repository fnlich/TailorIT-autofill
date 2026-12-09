import { stripPhoneCountryCodePrefix, decomposePhone, getDialCodeDigits, extractPhoneCountryName, parsePhoneCountryOptionLabel, normalizePhoneCountryText, findPhoneCountryOption, resolveIso2FromCountryName } from "../../core/phone-country-code/index";
import { formatPhoneNumber, formatPhoneCountryCodeValue } from "./answer";
import { COUNTRY_OPTION_ALIASES, DIAL_CODE_COUNTRY_NAMES } from "../../constants/sites/ycombinator";
export function resolveYCombinatorPhoneValue(phone, phoneCountryCode) {
  const trimmedPhone = String(phone ?? "").trim();
  if (!trimmedPhone) return "";
  const localNumber = stripPhoneCountryCodePrefix(trimmedPhone, phoneCountryCode);
  const {
    dialCode
  } = decomposePhone(trimmedPhone, phoneCountryCode);
  return dialCode && dialCode !== "1" ? localNumber : formatPhoneNumber(localNumber);
}
export function getYCombinatorPhoneCountrySearchTerms(countryCode) {
  const trimmedValue = String(countryCode ?? "").trim();
  if (!trimmedValue) return [];
  const dialDigits = getDialCodeDigits(trimmedValue);
  const countryName = extractPhoneCountryName(trimmedValue) || (dialDigits ? "" : trimmedValue);
  return [countryName.trim(), dialDigits ? `+${dialDigits}` : ""].filter(Boolean);
}
function findUniqueCountryOptionLabel(optionLabels, countryName, dialCode) {
  const matchingLabels = optionLabels.filter(optionLabel => {
    const parsedOption = parsePhoneCountryOptionLabel(optionLabel);
    return normalizePhoneCountryText(parsedOption.countryName) === countryName && (!dialCode || parsedOption.dialCode === dialCode);
  });
  return matchingLabels.length === 1 ? matchingLabels[0] : null;
}
export function findYCombinatorPhoneCountryOptionLabel(countryCode, optionLabels = []) {
  const trimmedValue = String(countryCode ?? "").trim();
  if (!trimmedValue || !optionLabels.length) return null;
  const matchedOption = findPhoneCountryOption(trimmedValue, optionLabels.map(label => parsePhoneCountryOptionLabel(label, label)), {
    bareDialPolicy: "reject-shared"
  });
  if (matchedOption?.element) return matchedOption.element;
  const dialDigits = getDialCodeDigits(trimmedValue);
  const normalizedCountryName = normalizePhoneCountryText(extractPhoneCountryName(trimmedValue) || (dialDigits ? "" : trimmedValue));
  const iso2 = normalizedCountryName ? resolveIso2FromCountryName(normalizedCountryName) : "";
  if (iso2) for (const alias of COUNTRY_OPTION_ALIASES) {
    if (dialDigits && alias.dialCode !== dialDigits || !alias.iso2.includes(iso2)) continue;
    const aliasLabel = findUniqueCountryOptionLabel(optionLabels, alias.countryName, alias.dialCode);
    if (aliasLabel) return aliasLabel;
  }
  if (!normalizedCountryName && dialDigits) {
    const fallbackCountryName = DIAL_CODE_COUNTRY_NAMES[dialDigits];
    if (fallbackCountryName) return findUniqueCountryOptionLabel(optionLabels, fallbackCountryName, dialDigits);
  }
  return null;
}
export function resolveYCombinatorPhoneCountryCodeValue(value, options) {
  const trimmedValue = String(value ?? "").trim();
  if (!trimmedValue) return "";
  if (options?.length) {
    const matchedOption = findPhoneCountryOption(trimmedValue, options.map(option => parsePhoneCountryOptionLabel(option, option)));
    if (matchedOption?.element) return matchedOption.element;
  }
  return formatPhoneCountryCodeValue(trimmedValue, options);
}
