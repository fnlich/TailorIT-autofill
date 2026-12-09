import { resolveAutofillCountry } from "../../fill/shared/autofill-country";
import { delay } from "../../utils/delay";
import { country as countryFromRulesContract, phone, reactSelect } from "./rules-contract";
const getCountryAliasGroups = countryFromRulesContract.aliasGroups;
export function normalizeGreenhouseCountry(value) {
  return String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").replace(/\s+/g, " ").trim().toLowerCase();
}
function getCountryAliasSet(country) {
  const normalizedCountry = normalizeGreenhouseCountry(country);
  if (!normalizedCountry) return new Set();
  const aliasGroup = getCountryAliasGroups().find(group => group.includes(normalizedCountry));
  return new Set(aliasGroup ?? [normalizedCountry]);
}
function findMatchingCountryOptions(country, options) {
  const aliasSet = getCountryAliasSet(country);
  return aliasSet.size === 0 ? [] : options.filter(option => aliasSet.has(normalizeGreenhouseCountry(option.textContent)));
}
export function resolveGreenhouseCountryOption(country, options) {
  const matchingOptions = findMatchingCountryOptions(country, options);
  return matchingOptions.length === 1 ? matchingOptions[0] : null;
}
function normalizeCountryLabel(label) {
  return String(label ?? "").trim().replace(countryFromRulesContract.labelRequiredMarkRegExp(), "").trim().toLowerCase().replace(/\s+/g, " ");
}
export function isGreenhouseGeographicCountryLabel(label) {
  return countryFromRulesContract.labelTexts().includes(normalizeCountryLabel(label));
}
function resolveCountryIdentityInput(control) {
  if (!control) return null;
  const identityInput = control.querySelector?.(countryFromRulesContract.identityInput());
  return identityInput ?? control;
}
export function isGreenhouseBuiltInGeographicCountryControl(control) {
  const identityInput = resolveCountryIdentityInput(control);
  if (!identityInput || control?.closest?.(phone.countryContainer()) || identityInput.closest?.(phone.countryContainer())) return false;
  const autocomplete = String(identityInput.getAttribute?.("autocomplete") ?? "").trim().toLowerCase();
  const inputName = String(identityInput.getAttribute?.("name") ?? "").trim().toLowerCase();
  const inputId = String(identityInput.getAttribute?.("id") ?? "").trim().toLowerCase();
  const identity = `${inputName} ${inputId}`;
  return !countryFromRulesContract.excludeIdentityRegExp().test(identity) && (!!(autocomplete === "country-name" || inputName === countryFromRulesContract.nameExact() || countryFromRulesContract.nameSuffixRegExp().test(inputName)) || countryFromRulesContract.idRegExp().test(inputId));
}
export function isGreenhouseGeographicCountryRule(rule) {
  return !!isGreenhouseGeographicCountryLabel(rule?.label) && isGreenhouseBuiltInGeographicCountryControl(rule?.$input);
}
export function partitionGreenhouseCountryRules(rules) {
  const geographicCountryRules = [];
  const regularRules = [];
  for (const rule of rules) if (isGreenhouseGeographicCountryRule(rule)) geographicCountryRules.push(rule);else regularRules.push(rule);
  return {
    geographicCountryRules,
    regularRules
  };
}
export function reconcileGreenhouseCountryProgress(rules, isCommitted, progressTracker) {
  const {
    geographicCountryRules
  } = partitionGreenhouseCountryRules(rules);
  for (const rule of geographicCountryRules) if (isCommitted) progressTracker.updateFilledProgress(rule.label);else progressTracker.updateMissedProgress(rule.label);
}
export async function runGreenhouseCountryPrefill(handlers) {
  await handlers.preFillForm();
  try {
    const autofillInfo = await handlers.fetchAutofillInfo();
    const country = resolveAutofillCountry(autofillInfo?.location?.country);
    return {
      country,
      committed: await handlers.fillCountry(country)
    };
  } catch {
    return {
      country: null,
      committed: false
    };
  }
}
const getOptionPollCount = countryFromRulesContract.optionPollCount;
const getCommitPollCount = countryFromRulesContract.commitPollCount;
const getPollIntervalMs = countryFromRulesContract.pollIntervalMs;
function setNativeInputValue(input, value) {
  const prototype = Object.getPrototypeOf(input);
  const valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  if (valueSetter) valueSetter.call(input, value);else input.value = value;
  input.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
}
function dismissMenu(input) {
  input.dispatchEvent(new KeyboardEvent("keydown", {
    key: "Escape",
    bubbles: true
  }));
  input.dispatchEvent(new KeyboardEvent("keyup", {
    key: "Escape",
    bubbles: true
  }));
  input.blur();
}
function readSelectedCountryText(container) {
  const singleValue = container.querySelector(reactSelect.singleValue());
  if (singleValue) return String(singleValue.textContent ?? "").trim();
  const control = container.querySelector(reactSelect.control());
  return String(control?.getAttribute?.("data-value") ?? control?.value ?? "").trim();
}
function findOpenCountryMenu(input, container) {
  if (input.getAttribute("aria-expanded") !== "true") return null;
  const menuId = input.getAttribute("aria-controls");
  const controlledMenu = menuId ? document.getElementById(menuId) : null;
  if (isElementVisible(controlledMenu)) return controlledMenu;
  const menuListbox = container.querySelector(countryFromRulesContract.menuListbox());
  return isElementVisible(menuListbox) ? menuListbox : null;
}
function isElementVisible(element) {
  if (!element || element.isConnected === false) return false;
  try {
    const computedStyle = typeof getComputedStyle === "function" ? getComputedStyle(element) : null;
    if (computedStyle?.display === "none" || computedStyle?.visibility === "hidden") return false;
  } catch {
    return false;
  }
  return element.offsetParent !== null || typeof element.getClientRects !== "function" || element.getClientRects().length !== 0;
}
function getEnabledOptions(menu) {
  return Array.from(menu.querySelectorAll(reactSelect.option())).filter(option => option.getAttribute("aria-disabled") !== "true" && !option.classList.contains(reactSelect.optionDisabledClass()));
}
async function openMenuAndTypeCountry(input, container, country) {
  container.querySelector(reactSelect.control())?.click();
  input.focus();
  setNativeInputValue(input, country);
}
async function waitForCountryOption(input, container, country) {
  for (let i = 0; i < getOptionPollCount(); i++) {
    const menu = findOpenCountryMenu(input, container);
    if (menu) {
      const options = getEnabledOptions(menu);
      const matchingOptions = findMatchingCountryOptions(country, options);
      if (matchingOptions.length === 1) return matchingOptions[0];
      if (matchingOptions.length > 1) break;
    }
    await delay(getPollIntervalMs());
  }
  return null;
}
async function waitForCountryCommit(container, expectedCountry) {
  for (let i = 0; i < getCommitPollCount(); i++) {
    const selectedText = readSelectedCountryText(container);
    if (expectedCountry ? resolveGreenhouseCountryOption(expectedCountry, [{
      textContent: selectedText
    }]) : !normalizeGreenhouseCountry(selectedText)) return true;
    await delay(getPollIntervalMs());
  }
  return false;
}
async function selectCountryOption(input, container, country) {
  await openMenuAndTypeCountry(input, container, country);
  const option = await waitForCountryOption(input, container, country);
  return !!option && (option.click(), await waitForCountryCommit(container, country));
}
async function restoreCountrySelection(input, container, previousCountry) {
  if (previousCountry) {
    setNativeInputValue(input, "");
    dismissMenu(input);
    if (await waitForCountryCommit(container, previousCountry)) return true;
    const isReselected = await selectCountryOption(input, container, previousCountry);
    if (isReselected) {
      setNativeInputValue(input, "");
      dismissMenu(input);
      return true;
    }
    setNativeInputValue(input, previousCountry);
    dismissMenu(input);
    const isRestored = await waitForCountryCommit(container, previousCountry);
    if (isRestored) {
      setNativeInputValue(input, "");
      dismissMenu(input);
    }
    return isRestored;
  }
  setNativeInputValue(input, "");
  dismissMenu(input);
  if (await waitForCountryCommit(container, "")) return true;
  const clearIndicator = container.querySelector(reactSelect.clearIndicator());
  clearIndicator?.click();
  setNativeInputValue(input, "");
  if (readSelectedCountryText(container)) {
    input.focus();
    input.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Backspace",
      bubbles: true
    }));
    input.dispatchEvent(new KeyboardEvent("keyup", {
      key: "Backspace",
      bubbles: true
    }));
  }
  dismissMenu(input);
  return await waitForCountryCommit(container, "");
}
function isGeographicCountryLabelElement(labelElement) {
  return isGreenhouseGeographicCountryLabel(labelElement.textContent);
}
function findGeographicCountryControls() {
  const controls = [];
  const seenInputs = new Set();
  const countryLabels = Array.from(document.querySelectorAll("label")).filter(isGeographicCountryLabelElement);
  for (const labelElement of countryLabels) {
    const container = labelElement.closest(reactSelect.container());
    const input = container?.querySelector(reactSelect.inputPrimary());
    if (!(!container || !input || !isGreenhouseBuiltInGeographicCountryControl(input) || seenInputs.has(input))) {
      seenInputs.add(input);
      controls.push({
        container,
        input
      });
    }
  }
  return controls;
}
export async function fillGreenhouseGeographicCountry(country) {
  const targetCountry = String(country ?? "").trim();
  if (!targetCountry) return false;
  const controls = findGeographicCountryControls();
  if (controls.length !== 1) return false;
  const {
    container,
    input
  } = controls[0];
  const previousCountry = readSelectedCountryText(container);
  const isCommitted = await selectCountryOption(input, container, targetCountry);
  if (isCommitted) return true;
  const isRestored = await restoreCountrySelection(input, container, previousCountry);
  if (!isRestored) console.warn("[Greenhouse][Country] rollback failed", {
    reason: "not_restored"
  });
  return false;
}
