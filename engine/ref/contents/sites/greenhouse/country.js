var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "normalizeGreenhouseCountry", () => normalizeGreenhouseCountry),
  parcelHelpers.export(
    exports,
    "resolveGreenhouseCountryOption",
    () => resolveGreenhouseCountryOption
  ),
  parcelHelpers.export(
    exports,
    "isGreenhouseGeographicCountryLabel",
    () => isGreenhouseGeographicCountryLabel
  ),
  parcelHelpers.export(
    exports,
    "isGreenhouseBuiltInGeographicCountryControl",
    () => isGreenhouseBuiltInGeographicCountryControl
  ),
  parcelHelpers.export(
    exports,
    "isGreenhouseGeographicCountryRule",
    () => isGreenhouseGeographicCountryRule
  ),
  parcelHelpers.export(
    exports,
    "partitionGreenhouseCountryRules",
    () => partitionGreenhouseCountryRules
  ),
  parcelHelpers.export(
    exports,
    "reconcileGreenhouseCountryProgress",
    () => reconcileGreenhouseCountryProgress
  ),
  parcelHelpers.export(
    exports,
    "runGreenhouseCountryPrefill",
    () => runGreenhouseCountryPrefill
  ),
  parcelHelpers.export(
    exports,
    "fillGreenhouseGeographicCountry",
    () => fillGreenhouseGeographicCountry
  );
var _autofillCountry = require("~contents/shared/autofill-country"),
  _delay = require("~utils/delay"),
  _rulesContract = require("./rules-contract");
let getCountryAliasGroups = _rulesContract.country.aliasGroups;
function normalizeGreenhouseCountry(value) {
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
function getCountryAliasSet(country) {
  let normalizedCountry = normalizeGreenhouseCountry(country);
  if (!normalizedCountry) return new Set;
  let aliasGroup = getCountryAliasGroups().find(group => group.includes(normalizedCountry));
  return new Set(aliasGroup ?? [normalizedCountry])
}
function findMatchingCountryOptions(country, options) {
  let aliasSet = getCountryAliasSet(country);
  return 0 === aliasSet.size ? [] : options.filter(option => aliasSet.has(normalizeGreenhouseCountry(option.textContent)))
}
function resolveGreenhouseCountryOption(country, options) {
  let matchingOptions = findMatchingCountryOptions(country, options);
  return 1 === matchingOptions.length ? matchingOptions[0] : null
}
function normalizeCountryLabel(label) {
  return String(label ?? "")
    .trim()
    .replace((0, _rulesContract.country).labelRequiredMarkRegExp(), "")
    .trim()
    .toLowerCase()
    .replace(
      /\s+/g,
      " "
    )
}
function isGreenhouseGeographicCountryLabel(label) {
  return (0, _rulesContract.country).labelTexts().includes(normalizeCountryLabel(label))
}
function resolveCountryIdentityInput(control) {
  if (!control) return null;
  let identityInput = control.querySelector?.(_rulesContract.country.identityInput());
  return identityInput ?? control
}
function isGreenhouseBuiltInGeographicCountryControl(control) {
  let identityInput = resolveCountryIdentityInput(control);
  if (!identityInput
    || control?.closest?.(_rulesContract.phone.countryContainer())
    || identityInput.closest?.(_rulesContract.phone.countryContainer()))
    return false;
  let autocomplete = String(identityInput.getAttribute?.("autocomplete") ?? "").trim().toLowerCase(),
    inputName = String(identityInput.getAttribute?.("name") ?? "").trim().toLowerCase(),
    inputId = String(identityInput.getAttribute?.("id") ?? "").trim().toLowerCase(),
    identity = `${inputName} ${inputId}`;
  return !(0, _rulesContract.country).excludeIdentityRegExp().test(identity)
    && (!!("country-name" === autocomplete
        || inputName === (0, _rulesContract.country).nameExact()
        || (0, _rulesContract.country).nameSuffixRegExp().test(inputName))
      || (0, _rulesContract.country).idRegExp().test(inputId))
}
function isGreenhouseGeographicCountryRule(rule) {
  return !!isGreenhouseGeographicCountryLabel(rule?.label) && isGreenhouseBuiltInGeographicCountryControl(rule?.$input)
}
function partitionGreenhouseCountryRules(rules) {
  let geographicCountryRules = [], regularRules = [];
  for (let rule of rules)
    isGreenhouseGeographicCountryRule(rule) ? geographicCountryRules.push(rule) : regularRules.push(rule);
  return {
    geographicCountryRules: geographicCountryRules,
    regularRules: regularRules
  }
}
function reconcileGreenhouseCountryProgress(rules, isCommitted, progressTracker) {
  let{ geographicCountryRules: geographicCountryRules } = partitionGreenhouseCountryRules(rules);
  for (let rule of geographicCountryRules)
    isCommitted ? progressTracker.updateFilledProgress(rule.label) : progressTracker.updateMissedProgress(rule.label)
}
async function runGreenhouseCountryPrefill(handlers) {
  await handlers.preFillForm();
  try {
    let autofillInfo = await handlers.fetchAutofillInfo(),
      country = (0, _autofillCountry.resolveAutofillCountry)(autofillInfo?.location?.country);
    return { country: country, committed: await handlers.fillCountry(country) }
  } catch {
    return { country: null, committed: false }
  }
}
let getOptionPollCount = _rulesContract.country.optionPollCount,
  getCommitPollCount = _rulesContract.country.commitPollCount,
  getPollIntervalMs = _rulesContract.country.pollIntervalMs;
function setNativeInputValue(input, value) {
  let prototype = Object.getPrototypeOf(input),
    valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  valueSetter ? valueSetter.call(input, value) : input.value = value,
    input.dispatchEvent(new Event("input", { bubbles: true })),
    input.dispatchEvent(new Event("change", { bubbles: true }))
}
function dismissMenu(input) {
  input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
    input.dispatchEvent(new KeyboardEvent("keyup", { key: "Escape", bubbles: true })),
    input.blur()
}
function readSelectedCountryText(container) {
  let singleValue = container.querySelector((0, _rulesContract.reactSelect).singleValue());
  if (singleValue) return String(singleValue.textContent ?? "").trim();
  let control = container.querySelector((0, _rulesContract.reactSelect).control());
  return String(control?.getAttribute?.("data-value") ?? control?.value ?? "").trim()
}
function findOpenCountryMenu(input, container) {
  if ("true" !== input.getAttribute("aria-expanded")) return null;
  let menuId = input.getAttribute("aria-controls"),
    controlledMenu = menuId ? document.getElementById(menuId) : null;
  if (isElementVisible(controlledMenu)) return controlledMenu;
  let menuListbox = container.querySelector((0, _rulesContract.country).menuListbox());
  return isElementVisible(menuListbox) ? menuListbox : null
}
function isElementVisible(element) {
  if (!element || false === element.isConnected) return false;
  try {
    let computedStyle = "function" == typeof getComputedStyle ? getComputedStyle(element) : null;
    if (computedStyle?.display === "none" || computedStyle?.visibility === "hidden") return false
  } catch {
    return false
  }
  return null !== element.offsetParent || "function" != typeof element.getClientRects || 0 !== element.getClientRects().length
}
function getEnabledOptions(menu) {
  return Array.from(menu.querySelectorAll((0, _rulesContract.reactSelect).option()))
    .filter(option => "true" !== option.getAttribute("aria-disabled")
      && !option.classList.contains((0, _rulesContract.reactSelect).optionDisabledClass()))
}
async function openMenuAndTypeCountry(input, container, country) {
  container.querySelector(_rulesContract.reactSelect.control())?.click(),
    input.focus(),
    setNativeInputValue(input, country)
}
async function waitForCountryOption(input, container, country) {
  for (let i = 0; i < getOptionPollCount(); i++) {
    let menu = findOpenCountryMenu(input, container);
    if (menu) {
      let options = getEnabledOptions(menu),
        matchingOptions = findMatchingCountryOptions(country, options);
      if (1 === matchingOptions.length) return matchingOptions[0];
      if (matchingOptions.length > 1) break
    }
    await (0, _delay.delay)(getPollIntervalMs())
  }
  return null
}
async function waitForCountryCommit(container, expectedCountry) {
  for (let i = 0; i < getCommitPollCount(); i++) {
    let selectedText = readSelectedCountryText(container);
    if (expectedCountry
      ? resolveGreenhouseCountryOption(expectedCountry, [{ textContent: selectedText }])
      : !normalizeGreenhouseCountry(selectedText)) return true;
    await (0, _delay.delay)(getPollIntervalMs())
  }
  return false
}
async function selectCountryOption(input, container, country) {
  await openMenuAndTypeCountry(input, container, country);
  let option = await waitForCountryOption(input, container, country);
  return !!option && (option.click(), await waitForCountryCommit(container, country))
}
async function restoreCountrySelection(input, container, previousCountry) {
  if (previousCountry) {
    if (setNativeInputValue(input, ""),
      dismissMenu(input),
      await waitForCountryCommit(container, previousCountry)) return true;
    let isReselected = await selectCountryOption(input, container, previousCountry);
    if (isReselected) return setNativeInputValue(input, ""), dismissMenu(input), true;
    setNativeInputValue(input, previousCountry),
      dismissMenu(input);
    let isRestored = await waitForCountryCommit(container, previousCountry);
    return isRestored && (setNativeInputValue(input, ""), dismissMenu(input)),
      isRestored
  }
  if (setNativeInputValue(input, ""),
    dismissMenu(input),
    await waitForCountryCommit(container, "")) return true;
  let clearIndicator = container.querySelector((0, _rulesContract.reactSelect).clearIndicator());
  return clearIndicator?.click(),
    setNativeInputValue(input, ""),
    readSelectedCountryText(container)
      && (input.focus(),
        input.dispatchEvent(new KeyboardEvent("keydown", { key: "Backspace", bubbles: true })),
        input.dispatchEvent(new KeyboardEvent("keyup", { key: "Backspace", bubbles: true }))),
    dismissMenu(input),
    await waitForCountryCommit(container, "")
}
function isGeographicCountryLabelElement(labelElement) {
  return isGreenhouseGeographicCountryLabel(labelElement.textContent)
}
function findGeographicCountryControls() {
  let controls = [],
    seenInputs = new Set,
    countryLabels = Array.from(document.querySelectorAll("label")).filter(isGeographicCountryLabelElement);
  for (let labelElement of countryLabels) {
    let container = labelElement.closest((0, _rulesContract.reactSelect).container()),
      input = container?.querySelector(_rulesContract.reactSelect.inputPrimary());
    !container
      || !input
      || !isGreenhouseBuiltInGeographicCountryControl(input)
      || seenInputs.has(input)
      || (seenInputs.add(input),
        controls.push({ container: container, input: input }))
  }
  return controls
}
async function fillGreenhouseGeographicCountry(country) {
  let targetCountry = String(country ?? "").trim();
  if (!targetCountry) return false;
  let controls = findGeographicCountryControls();
  if (1 !== controls.length) return false;
  let{ container: container, input: input } = controls[0],
    previousCountry = readSelectedCountryText(container),
    isCommitted = await selectCountryOption(input, container, targetCountry);
  if (isCommitted) return true;
  let isRestored = await restoreCountrySelection(input, container, previousCountry);
  return isRestored || console.warn("[Greenhouse][Country] rollback failed", { reason: "not_restored" }),
    false
}
