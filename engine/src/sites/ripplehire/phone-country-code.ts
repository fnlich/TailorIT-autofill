import { PHONE_COUNTRY_CODE_LABEL } from "../../constants/core";
import { PHONE_NUMBER_DESCRIPTION } from "../../constants/sites/shared";
export { PHONE_COUNTRY_CODE_LABEL as RIPPLEHIRE_PHONE_COUNTRY_CODE_LABEL };
export { PHONE_NUMBER_DESCRIPTION as RIPPLEHIRE_PHONE_WITH_COUNTRY_CODE_DESCRIPTION };
function normalizeCountryText(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}
function extractDialCode(text) {
  return text.match(/\+\s*(\d{1,4})/)?.[1] || (/^\s*\d{1,4}\s*$/.test(text) ? text.replace(/\D/g, "") : "");
}
function getCountryNameVariants(countryName) {
  const nameWithoutSuffix = countryName.replace(/\s*\([^)]*\)\s*$/, "");
  return Array.from(new Set([countryName, nameWithoutSuffix].map(normalizeCountryText).filter(Boolean)));
}
export function parseRipplehirePhoneCountryOption(countryItem) {
  return {
    countryCode: countryItem.getAttribute("data-country-code") || "",
    countryName: countryItem.querySelector(".country-name")?.textContent?.trim() || "",
    dialCode: (countryItem.getAttribute("data-dial-code") || countryItem.querySelector(".dial-code")?.textContent || "").replace(/\D/g, ""),
    element: countryItem
  };
}
export function formatRipplehirePhoneCountryOption(option) {
  return [option.countryName, option.dialCode ? `+${option.dialCode}` : ""].filter(Boolean).join(" ");
}
function parseUniqueCountryOptions(countryItems) {
  const seenKeys = new Set();
  return countryItems.map(parseRipplehirePhoneCountryOption).filter(option => {
    const key = [option.countryCode, option.countryName, option.dialCode].join("|");
    return !seenKeys.has(key) && (seenKeys.add(key), true);
  });
}
export function findRipplehirePhoneCountryOption(countryQuery, countryItems) {
  const dialCode = extractDialCode(countryQuery);
  const countryName = normalizeCountryText(countryQuery.replace(/\+\s*\d{1,4}/, ""));
  if (!dialCode && !countryName) return null;
  const options = parseUniqueCountryOptions(countryItems);
  if (countryName) return options.find(option => {
    const isNameMatch = getCountryNameVariants(option.countryName).includes(countryName);
    return isNameMatch && (!dialCode || option.dialCode === dialCode);
  })?.element || null;
  const dialCodeMatches = options.filter(option => option.dialCode === dialCode);
  return dialCodeMatches.length === 1 ? dialCodeMatches[0].element : null;
}
export function formatRipplehirePhoneValue(phoneValue, countryCode) {
  const dialCode = countryCode ? extractDialCode(countryCode) : "";
  if (!dialCode) return phoneValue;
  const dialCodePattern = dialCode.split("").join("\\s*");
  const dialCodePrefixRegex = RegExp(`^\\s*(?:\\(\\s*)?\\+\\s*${dialCodePattern}\\s*(?:\\))?[\\s-]*`);
  return dialCodePrefixRegex.test(phoneValue) ? phoneValue.replace(dialCodePrefixRegex, "").trim() : phoneValue;
}
export function resolveRipplehirePhoneCountryCode(answers) {
  const rawValue = answers?.regular?.[PHONE_COUNTRY_CODE_LABEL];
  const values = Array.isArray(rawValue) ? rawValue : [rawValue];
  const firstValue = values.find(value => String(value ?? "").trim());
  return firstValue === undefined ? undefined : String(firstValue).trim();
}
export function readRipplehirePhoneCountryCode(input) {
  const intlTelInput = input.closest(".intl-tel-input");
  if (!intlTelInput) return "";
  const selectedFlagTitle = intlTelInput.querySelector(".selected-flag")?.getAttribute("title");
  if (selectedFlagTitle) return selectedFlagTitle.replace(/\s*:\s*(?=\+)/, " ").replace(/\s+/g, " ").trim();
  const activeCountryItem = intlTelInput.querySelector("li.country.active");
  return activeCountryItem ? formatRipplehirePhoneCountryOption(parseRipplehirePhoneCountryOption(activeCountryItem)) : "";
}
