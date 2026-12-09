import { delay } from "../../utils/delay";
import { LOCAL_PHONE_DESCRIPTION } from "../../core/phone-country-code/index";
import { PHONE_COUNTRY_CODE_LABEL } from "../../constants/core";
import { PHONE_LABEL } from "../../constants/sites/shared";
export { PHONE_COUNTRY_CODE_LABEL as KULA_PHONE_COUNTRY_CODE_LABEL };
export { PHONE_LABEL as KULA_PHONE_LABEL };
export const KULA_LOCAL_PHONE_DESCRIPTION = LOCAL_PHONE_DESCRIPTION;
export function getKulaPhoneContainer(input) {
  return input.tagName.toLowerCase() !== "input" || input.type !== "tel" || input.id !== "phone" ? null : input.closest('[data-test-id="phone"]');
}
export function getKulaPhoneCountryButton(input) {
  return getKulaPhoneContainer(input)?.querySelector('button[aria-haspopup="listbox"]') ?? null;
}
export function normalizeKulaCountryOptionText(optionElement) {
  const spans = Array.from(optionElement.querySelectorAll("span"));
  const countryName = (spans.at(-2)?.textContent || "").replace(/\s+/g, " ").trim();
  const dialCode = (spans.at(-1)?.textContent || "").replace(/\s+/g, " ").trim();
  return countryName && /^\+\d/.test(dialCode) ? `${countryName} ${dialCode}` : (optionElement.textContent || "").replace(/\s+/g, " ").trim().replace(/^[^\p{L}\p{N}+]+/u, "");
}
function getCountriesListbox() {
  return document.querySelector('[role="listbox"][aria-label="Countries"]');
}
function closeCountryDropdown(countryButton) {
  if (countryButton.getAttribute("aria-expanded") === "true") countryButton.click();
}
export async function extractKulaPhoneCountryOptions(countryButton) {
  const wasExpanded = countryButton.getAttribute("aria-expanded") === "true";
  if (!wasExpanded) {
    countryButton.click();
    await delay(150);
  }
  const optionTexts = Array.from(getCountriesListbox()?.querySelectorAll('[role="option"]') || []).map(normalizeKulaCountryOptionText).filter(Boolean);
  if (!(wasExpanded || countryButton.getAttribute("aria-expanded") !== "true")) {
    closeCountryDropdown(countryButton);
    await delay(50);
  }
  return Array.from(new Set(optionTexts));
}
export function getKulaSelectedPhoneCountry(countryButton) {
  const countryName = (countryButton.getAttribute("aria-label") || "").match(/Currently\s+(.+)$/i)?.[1]?.trim();
  const dialCode = (countryButton.textContent || "").match(/\+\d[\d\s-]*/)?.[0]?.trim();
  return [countryName, dialCode].filter(Boolean).join(" ");
}
function parseCountryOptionText(text) {
  const normalizedText = text.replace(/\s+/g, " ").trim().replace(/^[^\p{L}\p{N}+]+/u, "");
  const dialCode = normalizedText.match(/\+\d+/)?.[0] || "";
  const country = normalizedText.replace(dialCode, "").replace(/[()]/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
  return {
    country,
    dialCode
  };
}
function findMatchingCountryOption(options, targetValue) {
  const target = parseCountryOptionText(targetValue);
  if (!target.country && !target.dialCode) return null;
  const parsedOptions = options.map(option => ({
    option,
    value: parseCountryOptionText(normalizeKulaCountryOptionText(option))
  }));
  if (target.country) return parsedOptions.find(({
    value: parsedValue
  }) => parsedValue.country === target.country && (!target.dialCode || parsedValue.dialCode === target.dialCode))?.option || null;
  const dialCodeMatches = parsedOptions.filter(({
    value: parsedValue
  }) => parsedValue.dialCode === target.dialCode);
  return dialCodeMatches.length === 1 ? dialCodeMatches[0].option : null;
}
export async function fillKulaPhoneCountryCode(countryButton, value) {
  if (!countryButton || !value.trim()) return false;
  if (countryButton.getAttribute("aria-expanded") !== "true") {
    countryButton.click();
    await delay(150);
  }
  const listbox = getCountriesListbox();
  const options = Array.from(listbox?.querySelectorAll('[role="option"]') || []);
  const matchedOption = findMatchingCountryOption(options, value);
  if (!matchedOption) {
    closeCountryDropdown(countryButton);
    return false;
  }
  const expectedCountry = parseCountryOptionText(normalizeKulaCountryOptionText(matchedOption));
  matchedOption.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true
  }));
  matchedOption.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true
  }));
  matchedOption.dispatchEvent(new MouseEvent("click", {
    bubbles: true,
    cancelable: true
  }));
  for (let attempt = 0; attempt < 10; attempt++) {
    const selectedCountry = parseCountryOptionText(getKulaSelectedPhoneCountry(countryButton));
    if (selectedCountry.country === expectedCountry.country && selectedCountry.dialCode === expectedCountry.dialCode) return true;
    await delay(50);
  }
  closeCountryDropdown(countryButton);
  return false;
}
