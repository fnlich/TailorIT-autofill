var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "resolveAshbyCountryOption", () => resolveAshbyCountryOption),
  parcelHelpers.export(exports, "fillAshbyCountryCombobox", () => fillAshbyCountryCombobox);
var _rulesContract = require("~contents/sites/ashby/rules-contract"),
  _delay = require("~utils/delay");
function normalizeCountryText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(
      /[^\p{L}\p{N}]+/gu,
      " "
    )
    .replace(
      /\s+/g,
      " "
    )
    .trim()
    .toLowerCase()
}
function getCountryAliases(country) {
  let normalized = normalizeCountryText(country);
  if (!normalized) return new Set;
  let aliasGroup = (0, _rulesContract.countryFill).aliasGroups().find(group => group.includes(normalized));
  return new Set(aliasGroup ?? [normalized])
}
function resolveAshbyCountryOption(country, options) {
  let aliases = getCountryAliases(country);
  if (0 === aliases.size) return null;
  let matches = options.filter(option => aliases.has(normalizeCountryText(option.textContent ?? "")));
  return 1 === matches.length ? matches[0] : null
}
function setNativeInputValue(input, value) {
  let prototype = Object.getPrototypeOf(input),
    valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  valueSetter ? valueSetter.call(input, value) : input.value = value,
    input.dispatchEvent(new Event("input", { bubbles: true }))
}
function pressEscape(input) {
  input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
    input.dispatchEvent(new KeyboardEvent("keyup", { key: "Escape", bubbles: true }))
}
async function typeIntoCombobox(input, text) {
  input.focus(),
    input.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })),
    input.value === text
      && (setNativeInputValue(input, ""),
        await (0, _delay.delay)((0, _rulesContract.countryFill).clearDelayMs())),
    setNativeInputValue(input, text),
    input.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true })),
    input.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true }))
}
function getExpandedOptions(input) {
  if ("true" !== input.getAttribute("aria-expanded")) return null;
  let listboxId = input.getAttribute("aria-controls"),
    listbox = listboxId ? document.getElementById(listboxId) : null;
  return listbox ? Array.from(listbox.querySelectorAll((0, _rulesContract.countryFill).controlledOptionCss())) : null
}
async function waitForCountryOption(input, country) {
  let pollCount = (0, _rulesContract.countryFill).optionPollCount();
  for (let i = 0; i < pollCount; i++) {
    let options = getExpandedOptions(input);
    if (options) {
      let option = resolveAshbyCountryOption(country, options);
      if (option) return option
    }
    await (0, _delay.delay)((0, _rulesContract.countryFill).pollIntervalMs())
  }
  return null
}
async function selectCountryOption(input, country) {
  await typeIntoCombobox(input, country);
  let option = await waitForCountryOption(input, country);
  if (!option) return false;
  option.click(),
    await (0, _delay.delay)((0, _rulesContract.countryFill).commitDelayMs());
  let commitPollCount = (0, _rulesContract.countryFill).commitPollCount();
  for (let i = 0; i < commitPollCount; i++) {
    let committedOption = resolveAshbyCountryOption(country, [{ textContent: input.value }]);
    if (committedOption && "true" !== input.getAttribute("aria-expanded")) return true;
    await (0, _delay.delay)((0, _rulesContract.countryFill).pollIntervalMs())
  }
  return false
}
function isCountryCommitted(input, country) {
  let committedOption = resolveAshbyCountryOption(country, [{ textContent: input.value }]);
  return !!(committedOption && "true" !== input.getAttribute("aria-expanded"))
}
async function restoreCountryValue(input, originalValue) {
  if (pressEscape(input), originalValue) {
    if (isCountryCommitted(input, originalValue)) return;
    let isReselected = await selectCountryOption(input, originalValue);
    if (isReselected) return;
    pressEscape(input),
      console.warn("[Ashby][Country] original option could not be reselected"),
      setNativeInputValue(input, originalValue),
      input.dispatchEvent(new Event("change", { bubbles: true })),
      pressEscape(input),
      input.blur();
    return
  }
  setNativeInputValue(input, ""),
    pressEscape(input),
    input.blur()
}
async function fillAshbyCountryCombobox(input, country) {
  let countryName = String(country ?? "").trim(),
    originalValue = input.value;
  if (!countryName) return false;
  let isFilled = await selectCountryOption(input, countryName);
  return !!isFilled || (await restoreCountryValue(input, originalValue), false)
}
