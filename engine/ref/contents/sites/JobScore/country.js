var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "normalizeJobScoreCountry", () => normalizeJobScoreCountry),
  parcelHelpers.export(
    exports,
    "waitForJobScoreStateProvinceControl",
    () => waitForJobScoreStateProvinceControl
  ),
  parcelHelpers.export(
    exports,
    "resolveJobScoreCountryOption",
    () => resolveJobScoreCountryOption
  ),
  parcelHelpers.export(exports, "fillJobScoreCountry", () => fillJobScoreCountry),
  parcelHelpers.export(
    exports,
    "isMainJobScoreCountrySelect",
    () => isMainJobScoreCountrySelect
  ),
  parcelHelpers.export(
    exports,
    "findMainJobScoreCountrySelect",
    () => findMainJobScoreCountrySelect
  ),
  parcelHelpers.export(exports, "prefillJobScoreCountry", () => prefillJobScoreCountry),
  parcelHelpers.export(exports, "runJobScoreCountryPrefill", () => runJobScoreCountryPrefill),
  parcelHelpers.export(
    exports,
    "partitionJobScoreContactRules",
    () => partitionJobScoreContactRules
  );
var _phoneCountryCode = require("~core/phone-country-code"),
  _data = require("~core/phone-country-code/data"),
  _autofillCountry = require("~contents/shared/autofill-country");
let VERIFY_ATTEMPTS = 6,
  VERIFY_INTERVAL_MS = 50,
  STATE_PROVINCE_MAX_ATTEMPTS = 20,
  STATE_PROVINCE_POLL_MS = 50,
  COUNTRY_ALIASES = {
    us: new Set(["us", "usa", "united states", "united states of america"]),
    ca: new Set(["ca", "canada"]),
    uk: new Set(["uk", "gb", "great britain", "united kingdom"])
  };
function normalizeJobScoreCountry(country) {
  return String(country ?? "")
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
  let normalized = normalizeJobScoreCountry(country);
  for (let aliases of Object.values(COUNTRY_ALIASES))
    if (aliases.has(normalized)) return aliases;
  return new Set(normalized ? [normalized] : [])
}
function resolveCountryIso2(country) {
  let trimmed = String(country ?? "").trim(),
    normalized = normalizeJobScoreCountry(trimmed),
    record = (0, _data.COUNTRY_RECORDS).find(countryRecord => countryRecord.iso2 === normalized);
  return record ? record.iso2 : (0, _phoneCountryCode.resolveIso2FromCountryName)(trimmed)
}
function isElementVisible(element) {
  let current = element;
  for (; current;) {
    let style = window.getComputedStyle(current);
    if ("none" === style.display || "hidden" === style.visibility || "0" === style.opacity) return false;
    current = current.parentElement
  }
  return true
}
async function waitForJobScoreStateProvinceControl(country, root = document, options = {}) {
  let stateProvinceControl = root.querySelector("#state_us, #candidate_card_home_state_us, #region_international, #candidate_card_home_region_international");
  if (!stateProvinceControl) return true;
  let isUnitedStates = COUNTRY_ALIASES.us.has(normalizeJobScoreCountry(country)),
    expectedSelector = isUnitedStates
      ? "#state_us #candidate_card_home_state_us, #candidate_card_home_state_us"
      : '#region_international input[type="text"], #region_international input[autocomplete="address-level1"], #candidate_card_home_region_international',
    otherSelector = isUnitedStates ? "#region_international" : "#state_us",
    maxAttempts = options.maxAttempts ?? STATE_PROVINCE_MAX_ATTEMPTS,
    pollMs = options.pollMs ?? STATE_PROVINCE_POLL_MS;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    let expectedControl = root.querySelector(expectedSelector),
      otherControl = root.querySelector(otherSelector);
    if (expectedControl && isElementVisible(expectedControl) && (!otherControl || !isElementVisible(otherControl))) return true;
    attempt + 1 < maxAttempts && await new Promise(resolve => setTimeout(resolve, pollMs))
  }
  return false
}
function resolveJobScoreCountryOption(options, country) {
  let aliases = getCountryAliases(String(country ?? ""));
  if (0 === aliases.size) return null;
  let targetIso2 = resolveCountryIso2(country),
    matches = Array.from(options)
      .filter(option => {
        let optionText = normalizeJobScoreCountry(option.textContent),
          optionValue = normalizeJobScoreCountry(option.value),
          textIso2 = resolveCountryIso2(option.textContent),
          valueIso2 = resolveCountryIso2(option.value);
        return (!textIso2 || !valueIso2 || textIso2 === valueIso2)
          && (aliases.has(optionText)
            || aliases.has(optionValue)
            || !!targetIso2 && (textIso2 === targetIso2 || valueIso2 === targetIso2))
      });
  return 1 === matches.length ? matches[0] : null
}
async function fillJobScoreCountry(select, country, getSelect) {
  try {
    let options = Array.from(select.options),
      targetOption = resolveJobScoreCountryOption(options, country);
    if (!targetOption) return false;
    let targetIndex = options.indexOf(targetOption);
    if (targetIndex < 0) return false;
    let previousOption = options[select.selectedIndex],
      previousSelection = {
        selectedIndex: select.selectedIndex,
        value: previousOption?.value ?? select.value
      },
      resolveSelect = getSelect ?? (() => select);
    try {
      select.selectedIndex = targetIndex,
        options.forEach((option, index) => {
          option.selected = index === targetIndex
        }),
        select.dispatchEvent(new Event("input", { bubbles: true })),
        select.dispatchEvent(new Event("change", { bubbles: true }));
      for (let attempt = 0; attempt < VERIFY_ATTEMPTS; attempt++) {
        await new Promise(resolve => setTimeout(resolve, VERIFY_INTERVAL_MS));
        let currentSelect = resolveSelect();
        if (!currentSelect || !isCountrySelected(currentSelect, country)) return restoreSelection(currentSelect, previousSelection), false
      }
      return true
    } catch {
      let fallbackSelect = safeGetSelect(resolveSelect);
      return restoreSelection(fallbackSelect, previousSelection), false
    }
  } catch {
    return false
  }
}
function safeGetSelect(getSelect) {
  try {
    return getSelect()
  } catch {
    return null
  }
}
function isCountrySelected(select, country) {
  try {
    let options = Array.from(select.options),
      targetOption = resolveJobScoreCountryOption(options, country);
    if (!targetOption) return false;
    let targetIndex = options.indexOf(targetOption);
    return targetIndex >= 0
      && select.selectedIndex === targetIndex
      && select.value === options[targetIndex].value
      && options[targetIndex].selected
  } catch {
    return false
  }
}
function restoreSelection(select, previousSelection) {
  if (select)
    try {
      let options = Array.from(select.options),
        matchingIndexes = options.reduce(
          (indexes, option, index) => (option.value === previousSelection.value && indexes.push(index),
            indexes),
          []
        ),
        restoreIndex = 1 === matchingIndexes.length ? matchingIndexes[0] : -1;
      if (restoreIndex < 0 && options[previousSelection.selectedIndex] && (restoreIndex = previousSelection.selectedIndex),
        restoreIndex < 0) return;
      select.selectedIndex = restoreIndex,
        options.forEach((option, optionIndex) => {
          option.selected = optionIndex === restoreIndex
        })
    } catch {}
}
function isMainJobScoreCountrySelect(element) {
  if (!element || "SELECT" !== element.tagName) return false;
  let select = element,
    isHomeCountry = "candidate_card_home_country" === select.id || "candidate_card[home_country]" === select.name;
  return !!(isHomeCountry && select.closest(".js-area-container.contact"))
}
function findMainJobScoreCountrySelect(root = document) {
  let contactArea = root.querySelector(".js-area-container.contact");
  if (!contactArea) return null;
  let countrySelect = contactArea.querySelector('select#candidate_card_home_country, select[name="candidate_card[home_country]"]');
  return isMainJobScoreCountrySelect(countrySelect) ? countrySelect : null
}
async function prefillJobScoreCountry(country, root = document) {
  let countrySelect = findMainJobScoreCountrySelect(root);
  return !!countrySelect && fillJobScoreCountry(countrySelect, country, () => findMainJobScoreCountrySelect(root))
}
async function runJobScoreCountryPrefill(deps) {
  await deps.preFillForm();
  try {
    let autofillInfo = await deps.fetchAutofillInfo(),
      country = (0, _autofillCountry.resolveAutofillCountry)(autofillInfo?.location?.country),
      prefilled = await deps.prefillCountry(country);
    return prefilled && await deps.waitForStateProvince?.(country),
      { country: country, prefilled: prefilled }
  } catch {
    return { country: null, prefilled: false }
  }
}
function partitionJobScoreContactRules(rules) {
  let mainCountryRules = [], regularRules = [];
  for (let rule of rules)
    isMainJobScoreCountrySelect(rule.$input) ? mainCountryRules.push(rule) : regularRules.push(rule);
  return { mainCountryRules: mainCountryRules, regularRules: regularRules }
}
