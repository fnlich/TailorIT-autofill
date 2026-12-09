import { isInsideHrmdirectReferenceSection } from "./reference-fields";
import { COUNTRY_OPTIONS } from "../../constants/country";
import { resolveAutofillCountry } from "../../fill/shared/autofill-country";
import { MIN_COUNTRY_OPTION_COUNT, COUNTRY_COMMIT_POLL_COUNT, COUNTRY_COMMIT_POLL_MS, STATE_PROVINCE_STABLE_POLLS, COUNTRY_ALIASES, SUPPLEMENTAL_COUNTRIES, LEGACY_ISO2_REPLACEMENTS } from "../../constants/sites/hrmdirect";
import { CANADIAN_PROVINCE_CODES, US_STATE_CODES, STATE_PROVINCE_MAX_ATTEMPTS, STATE_PROVINCE_POLL_MS } from "../../constants/sites/shared";
export function normalizeHrmdirectCountry(value) {
  return String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\p{P}\p{S}]+/gu, " ").replace(/\s+/g, " ").trim().toLowerCase();
}
function normalizeIso2(value) {
  const code = String(value ?? "").trim().toUpperCase();
  return /^[A-Z]{2}$/.test(code) ? code : null;
}
function resolveCountryIso2(country) {
  const normalized = normalizeHrmdirectCountry(country);
  if (!normalized) return null;
  for (const [iso2, aliases] of Object.entries(COUNTRY_ALIASES)) if (aliases.has(normalized)) return iso2;
  const candidateIso2s = new Set();
  for (const entry of SUPPLEMENTAL_COUNTRIES) if (normalized === entry.iso2.toLowerCase() || entry.names.some(name => normalizeHrmdirectCountry(name) === normalized)) candidateIso2s.add(entry.iso2);
  for (const option of COUNTRY_OPTIONS) {
    const optionIso2 = normalizeIso2(option.code);
    if (optionIso2 && (normalized === optionIso2.toLowerCase() || normalizeHrmdirectCountry(option.label) === normalized || normalizeHrmdirectCountry(option.value) === normalized)) candidateIso2s.add(LEGACY_ISO2_REPLACEMENTS[optionIso2] ?? optionIso2);
  }
  return candidateIso2s.size === 1 ? Array.from(candidateIso2s)[0] : null;
}
export function resolveHrmdirectCountryOption(options, country) {
  try {
    const targetIso2 = resolveCountryIso2(country);
    if (!targetIso2) return null;
    const matches = Array.from(options).filter(option => normalizeIso2(option.value) === targetIso2);
    return matches.length === 1 ? matches[0] : null;
  } catch {
    return null;
  }
}
function getFieldLabel(field) {
  const labelElement = field.querySelector(".control-label.field-title, [class='control-label field-title'], label");
  return String(labelElement?.textContent ?? "").replace(/\s*\*\s*$/, "").trim();
}
function findFieldByLabel(container, label) {
  const fields = Array.from(container.querySelectorAll(".form-field"));
  return fields.find(field => normalizeHrmdirectCountry(getFieldLabel(field)) === normalizeHrmdirectCountry(label)) ?? null;
}
function hasFullCountryOptions(select) {
  try {
    const iso2Codes = new Set(Array.from(select.options).map(option => normalizeIso2(option.value)).filter(code => !!code));
    return iso2Codes.size >= MIN_COUNTRY_OPTION_COUNT;
  } catch {
    return false;
  }
}
function hasStateProvinceSibling(select) {
  const formField = select.closest(".form-field");
  const section = formField?.closest(".section-container");
  return !!formField && !!section && Array.from(section.querySelectorAll(".form-field")).some(field => normalizeHrmdirectCountry(getFieldLabel(field)) === "state or province");
}
function getSectionContainer(element) {
  return element?.closest?.(".section-container") ?? null;
}
export function isHrmdirectMainCountrySelect(element) {
  if (!element || element.tagName !== "SELECT" || isInsideHrmdirectReferenceSection(element)) return false;
  const select = element;
  if (typeof select.closest !== "function" || typeof select.getAttribute !== "function") return false;
  const formField = select.closest(".form-field");
  const sectionForm = select.closest("form.section-form");
  return !!(formField && sectionForm && normalizeHrmdirectCountry(getFieldLabel(formField)) === "country" && select.classList?.contains("field-dropdown") && select.getAttribute("data-dynamic") === "true" && hasStateProvinceSibling(select) && hasFullCountryOptions(select));
}
export function findHrmdirectMainCountrySelect(root = document) {
  const form = root.querySelector("form.section-form");
  if (!form) return null;
  const candidates = Array.from(form.querySelectorAll('select.field-dropdown[data-dynamic="true"]')).filter(isHrmdirectMainCountrySelect);
  return candidates.length === 1 ? candidates[0] : null;
}
function setSelectedIndex(select, index) {
  select.selectedIndex = index;
  Array.from(select.options).forEach((option, optionIndex) => {
    option.selected = optionIndex === index;
  });
}
function dispatchInputAndChange(element) {
  element.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  element.dispatchEvent(new Event("change", {
    bubbles: true
  }));
}
function restoreSelection(select, originalSelection) {
  if (!select) return false;
  try {
    const options = Array.from(select.options);
    const matchingIndexes = options.reduce((indexes, option, optionIndex) => {
      if (option.value === originalSelection.value) indexes.push(optionIndex);
      return indexes;
    }, []);
    if (matchingIndexes.length !== 1) return false;
    const matchIndex = matchingIndexes[0];
    setSelectedIndex(select, matchIndex);
    dispatchInputAndChange(select);
    return getSelectedIso2(select) === normalizeIso2(originalSelection.value);
  } catch {
    return false;
  }
}
function restoreOriginalSelection(select, originalSelection) {
  const restored = restoreSelection(select, originalSelection);
  if (!restored) console.warn("[HRMDirect Country] unable to restore original semantic selection");
  return restored;
}
function getSelectedIso2(select) {
  try {
    const selectedOption = Array.from(select.options)[select.selectedIndex];
    if (!selectedOption || !selectedOption.selected || selectedOption.value !== select.value) return null;
    return normalizeIso2(selectedOption.value);
  } catch {
    return null;
  }
}
export async function fillHrmdirectCountry(select, country, getCurrentSelect = () => select, pollOptions: Record<string, any> = {}) {
  let options;
  try {
    options = Array.from(select.options);
  } catch {
    return {
      committed: false,
      countryIso2: null
    };
  }
  const targetOption = resolveHrmdirectCountryOption(options, country);
  const targetIso2 = targetOption ? normalizeIso2(targetOption.value) : null;
  if (!targetOption || !targetIso2) return {
    committed: false,
    countryIso2: null
  };
  const targetIndex = options.indexOf(targetOption);
  if (targetIndex < 0) return {
    committed: false,
    countryIso2: targetIso2
  };
  const originalOption = options[select.selectedIndex];
  const originalSelection = {
    value: originalOption?.value ?? select.value
  };
  const originalIso2 = normalizeIso2(originalSelection.value);
  try {
    if (getSelectedIso2(select) === targetIso2) {
      const latestSelect = getCurrentSelect();
      return {
        committed: !!(latestSelect && getSelectedIso2(latestSelect) === targetIso2),
        countryIso2: targetIso2,
        dependentCountryIso2: targetIso2
      };
    }
    setSelectedIndex(select, targetIndex);
    dispatchInputAndChange(select);
    const pollCount = pollOptions.pollCount ?? COUNTRY_COMMIT_POLL_COUNT;
    const pollMs = pollOptions.pollMs ?? COUNTRY_COMMIT_POLL_MS;
    const requiredStableCount = Math.min(2, Math.max(1, pollCount));
    let stableCount = 0;
    let currentSelect = null;
    for (let i = 0; i < pollCount; i++) {
      if (pollMs > 0) await new Promise(resolve => setTimeout(resolve, pollMs));
      if ((currentSelect = getCurrentSelect()) && getSelectedIso2(currentSelect) === targetIso2) {
        if (++stableCount >= requiredStableCount) return {
          committed: true,
          countryIso2: targetIso2,
          dependentCountryIso2: targetIso2
        };
      } else stableCount = 0;
    }
    const rolledBack = restoreOriginalSelection(currentSelect, originalSelection);
    return {
      committed: false,
      countryIso2: targetIso2,
      dependentCountryIso2: rolledBack ? originalIso2 : null,
      failureReason: rolledBack ? "commit-rejected" : "rollback-failed"
    };
  } catch {
    let fallbackSelect = null;
    try {
      fallbackSelect = getCurrentSelect();
    } catch {}
    const rolledBackAfterError = restoreOriginalSelection(fallbackSelect, originalSelection);
    return {
      committed: false,
      countryIso2: targetIso2,
      dependentCountryIso2: rolledBackAfterError ? originalIso2 : null,
      failureReason: rolledBackAfterError ? "commit-rejected" : "rollback-failed"
    };
  }
}
function findStateProvinceControl(root) {
  const countrySelect = findHrmdirectMainCountrySelect(root);
  const section = getSectionContainer(countrySelect);
  if (!section) return null;
  const stateField = findFieldByLabel(section, "State or Province");
  return stateField?.querySelector("select.field-dropdown, select, input[type='text'], input:not([type])") ?? null;
}
function getOptionCountryAttribute(option) {
  const countryAttribute = option.getAttribute?.("data-country") ?? option.getAttribute?.("data-country-code") ?? option.getAttribute?.("data-group");
  return normalizeIso2(countryAttribute);
}
function getOptionCountry(option) {
  const attributeCountry = getOptionCountryAttribute(option);
  if (attributeCountry === "US" || attributeCountry === "CA") return attributeCountry;
  const optionValue = String(option.value ?? "").trim().toUpperCase();
  const prefixCountry = /^(US|CA)[-_]/.exec(optionValue)?.[1];
  return prefixCountry === "US" || prefixCountry === "CA" ? prefixCountry : US_STATE_CODES.has(optionValue) ? "US" : CANADIAN_PROVINCE_CODES.has(optionValue) ? "CA" : null;
}
function areStateOptionsForCountry(select, countryIso2) {
  if (!select.isConnected) return false;
  const options = Array.from(select.options).filter(option => String(option.value ?? "").trim() !== "");
  return options.length !== 0 && options.every(option => getOptionCountry(option) === countryIso2);
}
function getControlSignature(control) {
  if (control.tagName === "SELECT") try {
    return `select:${Array.from(control.options).map(option => `${option.value}:${option.textContent ?? ""}`).join("|")}`;
  } catch {
    return "select:unreadable";
  }
  return `${control.tagName}:${control.type ?? ""}`;
}
export async function waitForHrmdirectStateProvince(country, previousControl = null, root = document, waitOptions: Record<string, any> = {}) {
  const countryIso2 = normalizeIso2(country);
  if (!countryIso2) return false;
  const maxAttempts = waitOptions.maxAttempts ?? STATE_PROVINCE_MAX_ATTEMPTS;
  const pollMs = waitOptions.pollMs ?? STATE_PROVINCE_POLL_MS;
  const stablePolls = Math.max(1, waitOptions.stablePolls ?? STATE_PROVINCE_STABLE_POLLS);
  let lastSignature = "";
  let stableCount = 0;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const control = findStateProvinceControl(root);
    const previousWasSelect = previousControl?.tagName === "SELECT";
    const isReady = countryIso2 === "US" || countryIso2 === "CA" ? control?.tagName === "SELECT" && areStateOptionsForCountry(control, countryIso2) : !!(control && (!previousWasSelect || control !== previousControl) && control.isConnected && control.tagName === "INPUT" && ["", "text"].includes(String(control.type ?? "").toLowerCase()));
    if (isReady && control) {
      const signature = getControlSignature(control);
      stableCount = signature === lastSignature ? stableCount + 1 : 1;
      lastSignature = signature;
      if (stableCount >= stablePolls) return true;
    } else {
      stableCount = 0;
      lastSignature = "";
    }
    if (attempt + 1 < maxAttempts && pollMs > 0) await new Promise(resolve => setTimeout(resolve, pollMs));
  }
  return false;
}
export function getHrmdirectStateProvinceControl(root = document) {
  return findStateProvinceControl(root);
}
export async function prefillHrmdirectCountry(country, root = document) {
  const countrySelect = findHrmdirectMainCountrySelect(root);
  return countrySelect ? fillHrmdirectCountry(countrySelect, country, () => findHrmdirectMainCountrySelect(root)) : {
    committed: false,
    countryIso2: null
  };
}
export async function runHrmdirectCountryPrefill(deps) {
  await deps.reinitialize();
  try {
    const autofillInfo = await deps.fetchAutofillInfo();
    const country = resolveAutofillCountry(autofillInfo?.location?.country);
    const initialStateControl = deps.getStateProvinceControl?.() ?? null;
    const prefillResult = await deps.prefillCountry(country);
    const dependentCountryIso2 = prefillResult.dependentCountryIso2 ?? (prefillResult.committed ? prefillResult.countryIso2 : null);
    const dependentsSettled = !!dependentCountryIso2 && ((await deps.waitForStateProvince?.(dependentCountryIso2, initialStateControl)) ?? true);
    return {
      country,
      countryIso2: prefillResult.countryIso2,
      committed: prefillResult.committed,
      dependentsSettled,
      dependentCountryIso2,
      failureReason: prefillResult.failureReason
    };
  } catch {
    return {
      country: null,
      countryIso2: null,
      committed: false,
      dependentsSettled: false
    };
  }
}
export function partitionHrmdirectCountryRules(rules, countryResult) {
  const countryRules = rules.filter(rule => isHrmdirectMainCountrySelect(rule.$input));
  if (countryRules.length === 0) return {
    discovery: "none",
    mainCountryRules: [],
    deferredDependentRules: [],
    regularRules: rules
  };
  if (countryRules.length > 1) return {
    discovery: "ambiguous",
    mainCountryRules: countryRules,
    deferredDependentRules: [],
    regularRules: rules.filter(rule => !countryRules.includes(rule))
  };
  const mainCountryRule = countryRules[0];
  const countrySection = getSectionContainer(mainCountryRule.$input);
  const dependentRules = countryResult.dependentsSettled ? [] : rules.filter(rule => rule !== mainCountryRule && normalizeHrmdirectCountry(rule.label) === "state or province" && getSectionContainer(rule.$input) === countrySection);
  return {
    discovery: "stable",
    mainCountryRules: [mainCountryRule],
    deferredDependentRules: dependentRules,
    regularRules: rules.filter(rule => rule !== mainCountryRule && !dependentRules.includes(rule))
  };
}
export function reconcileHrmdirectCountryProgress(countryRules, committed, progressTracker) {
  for (const rule of countryRules) if (committed) progressTracker.updateFilledProgress(rule.label);else progressTracker.updateMissedProgress(rule.label);
}
