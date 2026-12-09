import { findPhoneCountryOption, parsePhoneCountryOptionLabel } from "../../core/phone-country-code/index";
import { OPTION_SELECTOR } from "../../constants/sites/teamtailor";
function normalizeWhitespace(text) {
  return text.replace(/\s+/g, " ").trim();
}
function normalizeDialCode(text) {
  const digits = text.replace(/\D/g, "");
  return digits ? `+${digits}` : normalizeWhitespace(text);
}
export function getTeamtailorPhoneCountryOptionLabel(option) {
  const countryName = normalizeWhitespace(option.querySelector(".iti__country-name")?.textContent || "");
  const dialCode = normalizeDialCode(option.querySelector(".iti__dial-code")?.textContent || option.getAttribute("data-dial-code") || "");
  if (countryName && dialCode) return `${countryName} ${dialCode}`;
  const labelDiv = option.querySelector("div");
  return normalizeWhitespace(labelDiv?.textContent || option.textContent || "");
}
export function getTeamtailorPhoneCountryOptionElements(dropdown) {
  if (!dropdown) return [];
  const listOptions = Array.from(dropdown.querySelectorAll(OPTION_SELECTOR));
  return listOptions.length > 0 ? listOptions : Array.from(dropdown.querySelectorAll("button")).filter(button => !button.classList?.contains("iti__search-clear")).filter(button => getTeamtailorPhoneCountryOptionLabel(button));
}
export function getTeamtailorPhoneCountryOptions(dropdown) {
  return Array.from(new Set(getTeamtailorPhoneCountryOptionElements(dropdown).map(getTeamtailorPhoneCountryOptionLabel).filter(Boolean)));
}
export function findTeamtailorPhoneCountryOption(dropdown, targetCountry) {
  const optionElements = getTeamtailorPhoneCountryOptionElements(dropdown);
  if (!optionElements.length) return null;
  const matchedOption = findPhoneCountryOption(targetCountry, optionElements.map(element => parsePhoneCountryOptionLabel(getTeamtailorPhoneCountryOptionLabel(element), element)), {
    bareDialPolicy: "reject-shared"
  });
  return matchedOption?.element ?? null;
}
export function getSelectedTeamtailorPhoneCountryLabel(trigger) {
  const dropdown = trigger.nextElementSibling;
  const selectedOption = dropdown?.querySelector('li[role="option"][aria-selected="true"], li.iti__country.iti__active, button[aria-selected="true"], button.selected');
  const selectedLabel = selectedOption ? getTeamtailorPhoneCountryOptionLabel(selectedOption) : "";
  if (selectedLabel) return selectedLabel;
  const ariaLabel = trigger.getAttribute?.("aria-label") || "";
  const selectedText = ariaLabel.match(/selected\s+(.+)$/i)?.[1] || "";
  return selectedText ? normalizeWhitespace(selectedText).replace(/\s*\((\+\d+)\)$/, " $1") : normalizeWhitespace(trigger.textContent || "");
}
