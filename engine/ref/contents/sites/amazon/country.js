var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "normalizeAmazonCountry", () => normalizeAmazonCountry),
  parcelHelpers.export(exports, "resolveAmazonCountryOption", () => resolveAmazonCountryOption),
  parcelHelpers.export(exports, "isAmazonCountrySelected", () => isAmazonCountrySelected),
  parcelHelpers.export(
    exports,
    "selectAmazonCountryIfNeeded",
    () => selectAmazonCountryIfNeeded
  ),
  parcelHelpers.export(exports, "isMainAmazonCountrySelect", () => isMainAmazonCountrySelect),
  parcelHelpers.export(
    exports,
    "findMainAmazonCountrySelect",
    () => findMainAmazonCountrySelect
  ),
  parcelHelpers.export(exports, "prefillAmazonCountry", () => prefillAmazonCountry);
var _autofillCountry = require("~contents/shared/autofill-country"),
  _delay = require("~utils/delay");
let COUNTRY_ALIAS_GROUPS = [
    new Set(["us", "usa", "united states", "united states of america"]),
    new Set(["ca", "canada"]),
    new Set(["uk", "gb", "gbr", "great britain", "united kingdom"])
  ],
  COUNTRY_ID_INPUT_SELECTOR = 'input.country-input[name^="applicant[addresses]"][name$="[country_id]"]';
function normalizeAmazonCountry(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(
      /[\p{P}\p{S}]+/gu,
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
  let normalizedCountry = normalizeAmazonCountry(country);
  return normalizedCountry
    ? COUNTRY_ALIAS_GROUPS.find(aliasGroup => aliasGroup.has(normalizedCountry)) ?? new Set([normalizedCountry])
    : new Set
}
function resolveAmazonCountryOption(options, country) {
  let aliases = getCountryAliases(country);
  if (0 === aliases.size) return null;
  let matches = Array.from(options)
    .filter(option => {
      let optionText = normalizeAmazonCountry(option.text || option.textContent),
        optionValue = normalizeAmazonCountry(option.value);
      return aliases.has(optionText) || aliases.has(optionValue)
    });
  return 1 === matches.length ? matches[0] : null
}
function isAmazonCountrySelected(select, country) {
  let options = Array.from(select.options),
    matchedOption = resolveAmazonCountryOption(options, country);
  if (!matchedOption) return false;
  let optionIndex = options.indexOf(matchedOption);
  return optionIndex >= 0
    && select.selectedIndex === optionIndex
    && select.value === options[optionIndex].value
    && options[optionIndex].selected
}
function selectAmazonCountryIfNeeded(select, country) {
  if (!select?.options?.length) return false;
  let options = Array.from(select.options),
    matchedOption = resolveAmazonCountryOption(options, country);
  if (!matchedOption || !isCountryOptionSelectable(select, matchedOption)) return false;
  let optionIndex = options.indexOf(matchedOption);
  return !(optionIndex < 0 || isAmazonCountrySelected(select, country))
    && (select.value = options[optionIndex].value,
      select.selectedIndex = optionIndex,
      options.forEach((option, index) => {
        option.selected = index === optionIndex
      }),
      select.dispatchEvent(new Event("change", { bubbles: true })),
      true)
}
function isMainAmazonCountrySelect(element) {
  if (!element || "SELECT" !== element.tagName) return false;
  let select = element;
  if (!select.classList?.contains("country")) return false;
  let dropdown = select.closest(".country-dropdown");
  if (!dropdown) return false;
  let label = dropdown.querySelector("#addressCountry-label"),
    countryInput = dropdown.querySelector(COUNTRY_ID_INPUT_SELECTOR),
    inputName = countryInput?.getAttribute("name") ?? "";
  return !!(label?.textContent?.trim() === "Country/Region" && /^applicant\[addresses\]\[\d+\]\[country_id\]$/.test(inputName))
}
function findMainAmazonCountrySelect(root = document) {
  let selects = Array.from(root.querySelectorAll(".question-form.active .country-dropdown > select.country, .application-content .country-dropdown > select.country"))
    .filter(isMainAmazonCountrySelect);
  return 1 === selects.length ? selects[0] : null
}
function getCountryIdInput(select) {
  return select.closest(".country-dropdown")?.querySelector(COUNTRY_ID_INPUT_SELECTOR) ?? null
}
function getSelect2RenderedText(select) {
  let rendered = select.closest(".country-dropdown")?.querySelector(".select2-selection__rendered");
  return rendered ? rendered.getAttribute("title") || rendered.textContent?.trim() || "" : null
}
function isCountryOptionSelectable(select, option) {
  return !(false === select.isConnected
    || select.disabled
    || select.matches?.(":disabled")
    || select.getAttribute?.("aria-disabled") === "true"
    || option.disabled
    || option.closest?.("optgroup[disabled]"))
}
function isAmazonCountryCommitted(select, country) {
  if (!isAmazonCountrySelected(select, country)) return false;
  let matchedOption = resolveAmazonCountryOption(select.options, country),
    countryInput = getCountryIdInput(select),
    renderedText = getSelect2RenderedText(select);
  return !!(matchedOption && countryInput && null !== renderedText && isCountryOptionSelectable(select, matchedOption))
    && countryInput.value === matchedOption.value
    && getCountryAliases(country).has(normalizeAmazonCountry(renderedText))
}
function restoreCountrySelection(select, previousSelection) {
  if (!select) return;
  let options = Array.from(select.options),
    matchingIndexes = options.reduce(
      (indexes, candidate, candidateIndex) => (candidate.value === previousSelection.value && indexes.push(candidateIndex),
        indexes),
      []
    ),
    restoreIndex = 1 === matchingIndexes.length
      ? matchingIndexes[0]
      : options[previousSelection.selectedIndex] ? previousSelection.selectedIndex : -1;
  !(restoreIndex < 0)
    && isCountryOptionSelectable(select, options[restoreIndex])
    && (select.value = options[restoreIndex].value,
      select.selectedIndex = restoreIndex,
      options.forEach((option, index) => {
        option.selected = index === restoreIndex
      }),
      select.dispatchEvent(new Event("change", { bubbles: true })))
}
async function prefillAmazonCountry(country, root = document, pollOptions = {}) {
  let resolvedCountry = (0, _autofillCountry.resolveAutofillCountry)(country),
    normalizedCountry = normalizeAmazonCountry(resolvedCountry);
  if (!normalizedCountry) return console.warn("[Amazon][Country] skipped: fresh AFI country is empty"),
    false;
  let select = findMainAmazonCountrySelect(root);
  if (!select)
    return console.warn("[Amazon][Country] skipped: main address Country select is not unique"),
      false;
  let matchedOption = resolveAmazonCountryOption(select.options, resolvedCountry);
  if (!matchedOption)
    return console.warn("[Amazon][Country] skipped: no unique exact live option match"),
      false;
  if (isAmazonCountryCommitted(select, resolvedCountry)) return true;
  let previousSelection = { selectedIndex: select.selectedIndex, value: select.value };
  if (!selectAmazonCountryIfNeeded(select, resolvedCountry)) return false;
  let maxAttempts = pollOptions.maxAttempts ?? 10,
    pollMs = pollOptions.pollMs ?? 50,
    stableCount = 0;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    (attempt > 0 || pollMs > 0) && await (0, _delay.delay)(pollMs);
    let currentSelect = findMainAmazonCountrySelect(root);
    if (currentSelect && isAmazonCountryCommitted(currentSelect, resolvedCountry)) {
      if (++stableCount >= Math.min(2, maxAttempts)) return true
    } else stableCount = 0
  }
  return restoreCountrySelection(findMainAmazonCountrySelect(root) ?? select, previousSelection),
    console.warn("[Amazon][Country] failed: committed state did not stabilize"),
    false
}
