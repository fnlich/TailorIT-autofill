import { resolveIso2FromCountryName } from "../../core/phone-country-code/index";
import { COUNTRY_RECORDS } from "../../core/phone-country-code/data";
import { resolveAutofillCountry } from "../../fill/shared/autofill-country";
import { VERIFY_ATTEMPTS, VERIFY_INTERVAL_MS, COUNTRY_ALIASES } from "../../constants/sites/jobscore";
import { STATE_PROVINCE_MAX_ATTEMPTS, STATE_PROVINCE_POLL_MS } from "../../constants/sites/shared";
export function normalizeJobScoreCountry(country) {
  return String(country ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\p{P}\p{S}]+/gu, " ").replace(/\s+/g, " ").trim().toLowerCase();
}
function getCountryAliases(country) {
  const normalized = normalizeJobScoreCountry(country);
  for (const aliases of Object.values(COUNTRY_ALIASES)) if (aliases.has(normalized)) return aliases;
  return new Set(normalized ? [normalized] : []);
}
function resolveCountryIso2(country) {
  const trimmed = String(country ?? "").trim();
  const normalized = normalizeJobScoreCountry(trimmed);
  const record = COUNTRY_RECORDS.find(countryRecord => countryRecord.iso2 === normalized);
  return record ? record.iso2 : resolveIso2FromCountryName(trimmed);
}
function isElementVisible(element) {
  let current = element;
  while (current) {
    const style = window.getComputedStyle(current);
    if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") return false;
    current = current.parentElement;
  }
  return true;
}
export async function waitForJobScoreStateProvinceControl(country, root = document, options: Record<string, any> = {}) {
  const stateProvinceControl = root.querySelector("#state_us, #candidate_card_home_state_us, #region_international, #candidate_card_home_region_international");
  if (!stateProvinceControl) return true;
  const isUnitedStates = COUNTRY_ALIASES.us.has(normalizeJobScoreCountry(country));
  const expectedSelector = isUnitedStates ? "#state_us #candidate_card_home_state_us, #candidate_card_home_state_us" : '#region_international input[type="text"], #region_international input[autocomplete="address-level1"], #candidate_card_home_region_international';
  const otherSelector = isUnitedStates ? "#region_international" : "#state_us";
  const maxAttempts = options.maxAttempts ?? STATE_PROVINCE_MAX_ATTEMPTS;
  const pollMs = options.pollMs ?? STATE_PROVINCE_POLL_MS;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const expectedControl = root.querySelector(expectedSelector);
    const otherControl = root.querySelector(otherSelector);
    if (expectedControl && isElementVisible(expectedControl) && (!otherControl || !isElementVisible(otherControl))) return true;
    if (attempt + 1 < maxAttempts) await new Promise(resolve => setTimeout(resolve, pollMs));
  }
  return false;
}
export function resolveJobScoreCountryOption(options, country) {
  const aliases = getCountryAliases(String(country ?? ""));
  if (aliases.size === 0) return null;
  const targetIso2 = resolveCountryIso2(country);
  const matches = Array.from(options).filter(option => {
    const optionText = normalizeJobScoreCountry(option.textContent);
    const optionValue = normalizeJobScoreCountry(option.value);
    const textIso2 = resolveCountryIso2(option.textContent);
    const valueIso2 = resolveCountryIso2(option.value);
    return (!textIso2 || !valueIso2 || textIso2 === valueIso2) && (aliases.has(optionText) || aliases.has(optionValue) || !!targetIso2 && (textIso2 === targetIso2 || valueIso2 === targetIso2));
  });
  return matches.length === 1 ? matches[0] : null;
}
export async function fillJobScoreCountry(select, country, getSelect) {
  try {
    const options = Array.from(select.options);
    const targetOption = resolveJobScoreCountryOption(options, country);
    if (!targetOption) return false;
    const targetIndex = options.indexOf(targetOption);
    if (targetIndex < 0) return false;
    const previousOption = options[select.selectedIndex];
    const previousSelection = {
      selectedIndex: select.selectedIndex,
      value: previousOption?.value ?? select.value
    };
    const resolveSelect = getSelect ?? (() => select);
    try {
      select.selectedIndex = targetIndex;
      options.forEach((option, index) => {
        option.selected = index === targetIndex;
      });
      select.dispatchEvent(new Event("input", {
        bubbles: true
      }));
      select.dispatchEvent(new Event("change", {
        bubbles: true
      }));
      for (let attempt = 0; attempt < VERIFY_ATTEMPTS; attempt++) {
        await new Promise(resolve => setTimeout(resolve, VERIFY_INTERVAL_MS));
        const currentSelect = resolveSelect();
        if (!currentSelect || !isCountrySelected(currentSelect, country)) {
          restoreSelection(currentSelect, previousSelection);
          return false;
        }
      }
      return true;
    } catch {
      const fallbackSelect = safeGetSelect(resolveSelect);
      restoreSelection(fallbackSelect, previousSelection);
      return false;
    }
  } catch {
    return false;
  }
}
function safeGetSelect(getSelect) {
  try {
    return getSelect();
  } catch {
    return null;
  }
}
function isCountrySelected(select, country) {
  try {
    const options = Array.from(select.options);
    const targetOption = resolveJobScoreCountryOption(options, country);
    if (!targetOption) return false;
    const targetIndex = options.indexOf(targetOption);
    return targetIndex >= 0 && select.selectedIndex === targetIndex && select.value === options[targetIndex].value && options[targetIndex].selected;
  } catch {
    return false;
  }
}
function restoreSelection(select, previousSelection) {
  if (select) try {
    const options = Array.from(select.options);
    const matchingIndexes = options.reduce((indexes, option, index) => {
      if (option.value === previousSelection.value) indexes.push(index);
      return indexes;
    }, []);
    let restoreIndex = matchingIndexes.length === 1 ? matchingIndexes[0] : -1;
    if (restoreIndex < 0 && options[previousSelection.selectedIndex]) restoreIndex = previousSelection.selectedIndex;
    if (restoreIndex < 0) return;
    select.selectedIndex = restoreIndex;
    options.forEach((option, optionIndex) => {
      option.selected = optionIndex === restoreIndex;
    });
  } catch {}
}
export function isMainJobScoreCountrySelect(element) {
  if (!element || element.tagName !== "SELECT") return false;
  const select = element;
  const isHomeCountry = select.id === "candidate_card_home_country" || select.name === "candidate_card[home_country]";
  return !!(isHomeCountry && select.closest(".js-area-container.contact"));
}
export function findMainJobScoreCountrySelect(root = document) {
  const contactArea = root.querySelector(".js-area-container.contact");
  if (!contactArea) return null;
  const countrySelect = contactArea.querySelector('select#candidate_card_home_country, select[name="candidate_card[home_country]"]');
  return isMainJobScoreCountrySelect(countrySelect) ? countrySelect : null;
}
export async function prefillJobScoreCountry(country, root = document) {
  const countrySelect = findMainJobScoreCountrySelect(root);
  return !!countrySelect && fillJobScoreCountry(countrySelect, country, () => findMainJobScoreCountrySelect(root));
}
export async function runJobScoreCountryPrefill(deps) {
  await deps.preFillForm();
  try {
    const autofillInfo = await deps.fetchAutofillInfo();
    const country = resolveAutofillCountry(autofillInfo?.location?.country);
    const prefilled = await deps.prefillCountry(country);
    if (prefilled) await deps.waitForStateProvince?.(country);
    return {
      country,
      prefilled
    };
  } catch {
    return {
      country: null,
      prefilled: false
    };
  }
}
export function partitionJobScoreContactRules(rules) {
  const mainCountryRules = [];
  const regularRules = [];
  for (const rule of rules) if (isMainJobScoreCountrySelect(rule.$input)) mainCountryRules.push(rule);else regularRules.push(rule);
  return {
    mainCountryRules,
    regularRules
  };
}
