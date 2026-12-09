import { PHONE_COUNTRY_CODE_LABEL, LOCAL_PHONE_DESCRIPTION, resolvePhoneCountryCodeAnswer, parsePhoneCountryOptionLabel, formatPhoneCountryOptionLabel, dedupePhoneCountryOptions, findPhoneCountryOption, stripDialCodePrefix } from "../../core/phone-country-code/index";
export const WORKABLE_PHONE_COUNTRY_CODE_LABEL = PHONE_COUNTRY_CODE_LABEL;
export const WORKABLE_PHONE_WITH_COUNTRY_CODE_DESCRIPTION = LOCAL_PHONE_DESCRIPTION;
function toPhoneCountryOptionEntry(option) {
  return {
    countryName: option.countryName,
    dialCode: option.dialCode,
    iso2: option.countryCode,
    element: option
  };
}
export function resolveWorkablePhoneCountryCode(answer) {
  return resolvePhoneCountryCodeAnswer(answer, [WORKABLE_PHONE_COUNTRY_CODE_LABEL]);
}
export function parseWorkablePhoneCountryOption(optionElement) {
  const parsedLabel = parsePhoneCountryOptionLabel(optionElement.querySelector(".iti__country-name")?.textContent || "");
  return {
    countryCode: optionElement.getAttribute("data-country-code") || optionElement.getAttribute("data-iso2") || "",
    countryName: parsedLabel.countryName,
    dialCode: (optionElement.getAttribute("data-dial-code") || optionElement.querySelector(".iti__dial-code")?.textContent || "").replace(/\D/g, "")
  };
}
export function formatWorkablePhoneCountryOption(option) {
  return formatPhoneCountryOptionLabel(option);
}
export function getWorkablePhoneCountryOptionElements(container) {
  return Array.from(container.querySelectorAll("li.iti__country[data-country-code][data-dial-code], li.iti__country[data-iso2][data-dial-code]"));
}
export function getWorkablePhoneCountryDropdown(container) {
  const selectedCountryButton = container.querySelector("button.iti__selected-country, .iti__selected-flag[role='combobox']");
  const dropdownId = selectedCountryButton?.getAttribute("aria-controls");
  if (!dropdownId) return null;
  const dropdownList = Array.from(container.querySelectorAll("[id]")).find(candidate => candidate.id === dropdownId);
  if (!dropdownList) return null;
  const dropdownContent = dropdownList.closest?.(".iti__dropdown-content, .iti__country-selector");
  return dropdownContent && container.contains(dropdownContent) ? dropdownContent : dropdownList;
}
export function getWorkablePhoneCountryOptions(container) {
  const parsedOptions = getWorkablePhoneCountryOptionElements(container).map(parseWorkablePhoneCountryOption);
  return dedupePhoneCountryOptions(parsedOptions.map(toPhoneCountryOptionEntry)).map(entry => entry.element);
}
export function findWorkablePhoneCountryOption(query, options) {
  const matchedEntry = findPhoneCountryOption(query, options.map(toPhoneCountryOptionEntry));
  return matchedEntry ? matchedEntry.element : null;
}
export function getWorkablePhoneCountryContainer(element) {
  return element ? element.classList?.contains("iti") ? element : element.closest?.(".iti") || null : null;
}
export function readWorkableSelectedPhoneCountry(container) {
  const selectedOptionElement = getWorkablePhoneCountryOptionElements(container).find(optionElement => optionElement.getAttribute("aria-selected") === "true");
  if (selectedOptionElement) return formatWorkablePhoneCountryOption(parseWorkablePhoneCountryOption(selectedOptionElement));
  const selectedCountryButton = container.querySelector("button.iti__selected-country, .iti__selected-flag[role='combobox'], .iti__selected-flag");
  if (!selectedCountryButton) return "";
  const selectedTitle = selectedCountryButton.getAttribute("title") || "";
  const selectedDialCode = selectedCountryButton.querySelector(".iti__selected-dial-code")?.textContent || "";
  const countryOptions = getWorkablePhoneCountryOptions(container);
  const matchedOption = findWorkablePhoneCountryOption(selectedTitle, countryOptions) || findWorkablePhoneCountryOption(selectedDialCode, countryOptions);
  return matchedOption ? formatWorkablePhoneCountryOption(matchedOption) : "";
}
export function formatWorkablePhoneValue(phoneValue, countryOption) {
  return stripDialCodePrefix(phoneValue, countryOption);
}
