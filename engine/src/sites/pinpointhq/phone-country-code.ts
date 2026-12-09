import { PHONE_COUNTRY_CODE_LABEL } from "../../constants/core";
import { PHONE_NUMBER_DESCRIPTION } from "../../constants/sites/shared";
export { PHONE_COUNTRY_CODE_LABEL as PINPOINT_PHONE_COUNTRY_CODE_LABEL };
export { PHONE_NUMBER_DESCRIPTION as PINPOINT_PHONE_WITH_COUNTRY_CODE_DESCRIPTION };
function normalizeText(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}
function extractDialCode(text) {
  return text.match(/\+\s*(\d{1,4})/)?.[1] || (/^\s*\d{1,4}\s*$/.test(text) ? text.replace(/\D/g, "") : "");
}
function getCountryNameVariants(countryName) {
  const nameWithoutSuffix = countryName.replace(/\s*\([^)]*\)\s*$/, "");
  return Array.from(new Set([countryName, nameWithoutSuffix].map(normalizeText).filter(Boolean)));
}
export function getPinpointPhoneContainer(input) {
  return input.closest?.(".intl-tel-input");
}
export function getPinpointPhoneCountryOptionElements(input) {
  const container = getPinpointPhoneContainer(input);
  if (!container) return [];
  const phoneWrapper = input.closest?.('[id^="Shared::Form::Phonenumberinput"]');
  return Array.from((phoneWrapper || container).querySelectorAll("li.country"));
}
export function parsePinpointPhoneCountryOption(optionElement) {
  return {
    countryCode: optionElement.getAttribute("data-country-code") || "",
    countryName: optionElement.querySelector(".country-name")?.textContent?.trim() || "",
    dialCode: (optionElement.getAttribute("data-dial-code") || optionElement.querySelector(".dial-code")?.textContent || "").replace(/\D/g, ""),
    element: optionElement
  };
}
export function formatPinpointPhoneCountryOption(option) {
  return [option.countryName, option.dialCode ? `+${option.dialCode}` : ""].filter(Boolean).join(" ");
}
export function findPinpointPhoneCountryOption(answer, optionElements) {
  const dialCode = extractDialCode(answer);
  const countryText = normalizeText(answer.replace(/\+\s*\d{1,4}/, ""));
  if (!dialCode && !countryText) return null;
  const parsedOptions = optionElements.map(parsePinpointPhoneCountryOption);
  if (countryText) return parsedOptions.find(option => {
    const isCountryMatch = normalizeText(option.countryCode) === countryText || getCountryNameVariants(option.countryName).includes(countryText);
    return isCountryMatch && (!dialCode || option.dialCode === dialCode);
  })?.element || null;
  const dialCodeMatches = parsedOptions.filter(option => option.dialCode === dialCode);
  return dialCodeMatches.length === 1 ? dialCodeMatches[0].element : null;
}
export function formatPinpointPhoneValue(phone, countryCode) {
  const dialCode = countryCode ? extractDialCode(countryCode) : "";
  if (!dialCode) return phone;
  const dialCodePattern = dialCode.split("").join("\\s*");
  const dialCodePrefixRegex = RegExp(`^\\s*(?:\\(\\s*)?\\+\\s*${dialCodePattern}\\s*(?:\\))?[\\s-]*`);
  return dialCodePrefixRegex.test(phone) ? phone.replace(dialCodePrefixRegex, "").trim() : phone;
}
export function resolvePinpointPhoneCountryCode(answer) {
  const rawValue = answer?.regular?.[PHONE_COUNTRY_CODE_LABEL];
  const values = Array.isArray(rawValue) ? rawValue : [rawValue];
  const firstValue = values.find(value => String(value ?? "").trim());
  return firstValue === undefined ? undefined : String(firstValue).trim();
}
export function readPinpointPhoneCountryCode(input) {
  const container = getPinpointPhoneContainer(input);
  if (!container) return "";
  const flagTitle = container.querySelector(".selected-flag")?.getAttribute("title")?.replace(/\s*:\s*(?=\+)/, " ").replace(/\s+/g, " ").trim();
  if (flagTitle) return flagTitle;
  const activeOption = container.querySelector("li.country.active");
  return activeOption ? formatPinpointPhoneCountryOption(parsePinpointPhoneCountryOption(activeOption)) : "";
}
