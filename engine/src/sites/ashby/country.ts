import { countryFill } from "./rules-contract";
import { delay } from "../../utils/delay";
function normalizeCountryText(value) {
  return String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").replace(/\s+/g, " ").trim().toLowerCase();
}
function getCountryAliases(country) {
  const normalized = normalizeCountryText(country);
  if (!normalized) return new Set();
  const aliasGroup = countryFill.aliasGroups().find(group => group.includes(normalized));
  return new Set(aliasGroup ?? [normalized]);
}
export function resolveAshbyCountryOption(country, options) {
  const aliases = getCountryAliases(country);
  if (aliases.size === 0) return null;
  const matches = options.filter(option => aliases.has(normalizeCountryText(option.textContent ?? "")));
  return matches.length === 1 ? matches[0] : null;
}
function setNativeInputValue(input, value) {
  const prototype = Object.getPrototypeOf(input);
  const valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  if (valueSetter) valueSetter.call(input, value);else input.value = value;
  input.dispatchEvent(new Event("input", {
    bubbles: true
  }));
}
function pressEscape(input) {
  input.dispatchEvent(new KeyboardEvent("keydown", {
    key: "Escape",
    bubbles: true
  }));
  input.dispatchEvent(new KeyboardEvent("keyup", {
    key: "Escape",
    bubbles: true
  }));
}
async function typeIntoCombobox(input, text) {
  input.focus();
  input.dispatchEvent(new MouseEvent("click", {
    bubbles: true,
    cancelable: true
  }));
  if (input.value === text) {
    setNativeInputValue(input, "");
    await delay(countryFill.clearDelayMs());
  }
  setNativeInputValue(input, text);
  input.dispatchEvent(new KeyboardEvent("keydown", {
    bubbles: true
  }));
  input.dispatchEvent(new KeyboardEvent("keyup", {
    bubbles: true
  }));
}
function getExpandedOptions(input) {
  if (input.getAttribute("aria-expanded") !== "true") return null;
  const listboxId = input.getAttribute("aria-controls");
  const listbox = listboxId ? document.getElementById(listboxId) : null;
  return listbox ? Array.from(listbox.querySelectorAll(countryFill.controlledOptionCss())) : null;
}
async function waitForCountryOption(input, country) {
  const pollCount = countryFill.optionPollCount();
  for (let i = 0; i < pollCount; i++) {
    const options = getExpandedOptions(input);
    if (options) {
      const option = resolveAshbyCountryOption(country, options);
      if (option) return option;
    }
    await delay(countryFill.pollIntervalMs());
  }
  return null;
}
async function selectCountryOption(input, country) {
  await typeIntoCombobox(input, country);
  const option = await waitForCountryOption(input, country);
  if (!option) return false;
  option.click();
  await delay(countryFill.commitDelayMs());
  const commitPollCount = countryFill.commitPollCount();
  for (let i = 0; i < commitPollCount; i++) {
    const committedOption = resolveAshbyCountryOption(country, [{
      textContent: input.value
    }]);
    if (committedOption && input.getAttribute("aria-expanded") !== "true") return true;
    await delay(countryFill.pollIntervalMs());
  }
  return false;
}
function isCountryCommitted(input, country) {
  const committedOption = resolveAshbyCountryOption(country, [{
    textContent: input.value
  }]);
  return !!(committedOption && input.getAttribute("aria-expanded") !== "true");
}
async function restoreCountryValue(input, originalValue) {
  pressEscape(input);
  if (originalValue) {
    if (isCountryCommitted(input, originalValue)) return;
    const isReselected = await selectCountryOption(input, originalValue);
    if (isReselected) return;
    pressEscape(input);
    console.warn("[Ashby][Country] original option could not be reselected");
    setNativeInputValue(input, originalValue);
    input.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    pressEscape(input);
    input.blur();
    return;
  }
  setNativeInputValue(input, "");
  pressEscape(input);
  input.blur();
}
export async function fillAshbyCountryCombobox(input, country) {
  const countryName = String(country ?? "").trim();
  const originalValue = input.value;
  if (!countryName) return false;
  const isFilled = await selectCountryOption(input, countryName);
  return !!isFilled || (await restoreCountryValue(input, originalValue), false);
}
