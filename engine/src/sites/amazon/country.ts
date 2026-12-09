import { resolveAutofillCountry } from "../../fill/shared/autofill-country";
import { delay } from "../../utils/delay";
import { COUNTRY_ALIAS_GROUPS, COUNTRY_ID_INPUT_SELECTOR } from "../../constants/sites/amazon";
export function normalizeAmazonCountry(value) {
  return String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\p{P}\p{S}]+/gu, " ").replace(/\s+/g, " ").trim().toLowerCase();
}
function getCountryAliases(country) {
  const normalizedCountry = normalizeAmazonCountry(country);
  return normalizedCountry ? COUNTRY_ALIAS_GROUPS.find(aliasGroup => aliasGroup.has(normalizedCountry)) ?? new Set([normalizedCountry]) : new Set();
}
export function resolveAmazonCountryOption(options, country) {
  const aliases = getCountryAliases(country);
  if (aliases.size === 0) return null;
  const matches = Array.from(options).filter(option => {
    const optionText = normalizeAmazonCountry(option.text || option.textContent);
    const optionValue = normalizeAmazonCountry(option.value);
    return aliases.has(optionText) || aliases.has(optionValue);
  });
  return matches.length === 1 ? matches[0] : null;
}
export function isAmazonCountrySelected(select, country) {
  const options = Array.from(select.options);
  const matchedOption = resolveAmazonCountryOption(options, country);
  if (!matchedOption) return false;
  const optionIndex = options.indexOf(matchedOption);
  return optionIndex >= 0 && select.selectedIndex === optionIndex && select.value === options[optionIndex].value && options[optionIndex].selected;
}
export function selectAmazonCountryIfNeeded(select, country) {
  if (!select?.options?.length) return false;
  const options = Array.from(select.options);
  const matchedOption = resolveAmazonCountryOption(options, country);
  if (!matchedOption || !isCountryOptionSelectable(select, matchedOption)) return false;
  const optionIndex = options.indexOf(matchedOption);
  return !(optionIndex < 0 || isAmazonCountrySelected(select, country)) && (select.value = options[optionIndex].value, select.selectedIndex = optionIndex, options.forEach((option, index) => {
    option.selected = index === optionIndex;
  }), select.dispatchEvent(new Event("change", {
    bubbles: true
  })), true);
}
export function isMainAmazonCountrySelect(element) {
  if (!element || element.tagName !== "SELECT") return false;
  const select = element;
  if (!select.classList?.contains("country")) return false;
  const dropdown = select.closest(".country-dropdown");
  if (!dropdown) return false;
  const label = dropdown.querySelector("#addressCountry-label");
  const countryInput = dropdown.querySelector(COUNTRY_ID_INPUT_SELECTOR);
  const inputName = countryInput?.getAttribute("name") ?? "";
  return !!(label?.textContent?.trim() === "Country/Region" && /^applicant\[addresses\]\[\d+\]\[country_id\]$/.test(inputName));
}
export function findMainAmazonCountrySelect(root = document) {
  const selects = Array.from(root.querySelectorAll(".question-form.active .country-dropdown > select.country, .application-content .country-dropdown > select.country")).filter(isMainAmazonCountrySelect);
  return selects.length === 1 ? selects[0] : null;
}
function getCountryIdInput(select) {
  return select.closest(".country-dropdown")?.querySelector(COUNTRY_ID_INPUT_SELECTOR) ?? null;
}
function getSelect2RenderedText(select) {
  const rendered = select.closest(".country-dropdown")?.querySelector(".select2-selection__rendered");
  return rendered ? rendered.getAttribute("title") || rendered.textContent?.trim() || "" : null;
}
function isCountryOptionSelectable(select, option) {
  return !(select.isConnected === false || select.disabled || select.matches?.(":disabled") || select.getAttribute?.("aria-disabled") === "true" || option.disabled || option.closest?.("optgroup[disabled]"));
}
function isAmazonCountryCommitted(select, country) {
  if (!isAmazonCountrySelected(select, country)) return false;
  const matchedOption = resolveAmazonCountryOption(select.options, country);
  const countryInput = getCountryIdInput(select);
  const renderedText = getSelect2RenderedText(select);
  return !!(matchedOption && countryInput && renderedText !== null && isCountryOptionSelectable(select, matchedOption)) && countryInput.value === matchedOption.value && getCountryAliases(country).has(normalizeAmazonCountry(renderedText));
}
function restoreCountrySelection(select, previousSelection) {
  if (!select) return;
  const options = Array.from(select.options);
  const matchingIndexes = options.reduce((indexes, candidate, candidateIndex) => {
    if (candidate.value === previousSelection.value) indexes.push(candidateIndex);
    return indexes;
  }, []);
  const restoreIndex = matchingIndexes.length === 1 ? matchingIndexes[0] : options[previousSelection.selectedIndex] ? previousSelection.selectedIndex : -1;
  if (!(restoreIndex < 0) && isCountryOptionSelectable(select, options[restoreIndex])) {
    select.value = options[restoreIndex].value;
    select.selectedIndex = restoreIndex;
    options.forEach((option, index) => {
      option.selected = index === restoreIndex;
    });
    select.dispatchEvent(new Event("change", {
      bubbles: true
    }));
  }
}
export async function prefillAmazonCountry(country, root = document, pollOptions: Record<string, any> = {}) {
  const resolvedCountry = resolveAutofillCountry(country);
  const normalizedCountry = normalizeAmazonCountry(resolvedCountry);
  if (!normalizedCountry) {
    console.warn("[Amazon][Country] skipped: fresh AFI country is empty");
    return false;
  }
  const select = findMainAmazonCountrySelect(root) as HTMLSelectElement;
  if (!select) {
    console.warn("[Amazon][Country] skipped: main address Country select is not unique");
    return false;
  }
  const matchedOption = resolveAmazonCountryOption(select.options, resolvedCountry);
  if (!matchedOption) {
    console.warn("[Amazon][Country] skipped: no unique exact live option match");
    return false;
  }
  if (isAmazonCountryCommitted(select, resolvedCountry)) return true;
  const previousSelection = {
    selectedIndex: select.selectedIndex,
    value: select.value
  };
  if (!selectAmazonCountryIfNeeded(select, resolvedCountry)) return false;
  const maxAttempts = pollOptions.maxAttempts ?? 10;
  const pollMs = pollOptions.pollMs ?? 50;
  let stableCount = 0;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (attempt > 0 || pollMs > 0) await delay(pollMs);
    const currentSelect = findMainAmazonCountrySelect(root);
    if (currentSelect && isAmazonCountryCommitted(currentSelect, resolvedCountry)) {
      if (++stableCount >= Math.min(2, maxAttempts)) return true;
    } else stableCount = 0;
  }
  restoreCountrySelection(findMainAmazonCountrySelect(root) ?? select, previousSelection);
  console.warn("[Amazon][Country] failed: committed state did not stabilize");
  return false;
}
