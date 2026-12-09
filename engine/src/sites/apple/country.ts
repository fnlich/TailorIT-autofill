import { COUNTRY_OPTIONS } from "../../constants/country";
import { resolveAutofillCountry } from "../../fill/shared/autofill-country";
import { delay } from "../../utils/delay";
import { COUNTRY_ALIASES, MAIN_COUNTRY_SELECT_SELECTOR, DEPENDENT_CONTROL_SELECTOR, COUNTRY_DEPENDENT_FIELD_PATTERN, NON_DEPENDENT_FIELD_PATTERN } from "../../constants/sites/apple";
const APPLE_COUNTRY_DEFINITIONS = COUNTRY_OPTIONS.map(({
  code,
  label,
  value
}) => ({
  code: code.toLowerCase(),
  label,
  value,
  aliases: COUNTRY_ALIASES[code.toLowerCase()] ?? []
}));
const nodeIdentities = new WeakMap();
let nextNodeIdentity = 1;
export function normalizeAppleCountry(country) {
  return String(country ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\p{P}\p{S}]+/gu, " ").replace(/\s+/g, " ").trim().toLowerCase();
}
function getCountryTerms(definition) {
  return new Set([definition.code, definition.label, definition.value, ...definition.aliases].map(normalizeAppleCountry).filter(Boolean));
}
export function resolveAppleCountryDefinition(country) {
  const normalizedCountry = normalizeAppleCountry(country);
  if (!normalizedCountry) return null;
  const matchedDefinitions = APPLE_COUNTRY_DEFINITIONS.filter(definition => getCountryTerms(definition).has(normalizedCountry));
  return matchedDefinitions.length === 1 ? matchedDefinitions[0] : null;
}
function resolveAppleCountryTerms(country) {
  const definition = resolveAppleCountryDefinition(country);
  return definition ? getCountryTerms(definition) : new Set();
}
export function resolveAppleCountryOption(options, country) {
  const countryTerms = resolveAppleCountryTerms(country);
  if (countryTerms.size === 0) return null;
  const matchedOptions = Array.from(options).filter(option => {
    const normalizedText = normalizeAppleCountry(option.text || option.textContent);
    const normalizedValue = normalizeAppleCountry(option.value);
    return countryTerms.has(normalizedText) || countryTerms.has(normalizedValue);
  });
  return matchedOptions.length === 1 ? matchedOptions[0] : null;
}
function findAppleCountryOptions(options, country) {
  const countryTerms = resolveAppleCountryTerms(country);
  return countryTerms.size === 0 ? [] : Array.from(options).filter(option => {
    const normalizedText = normalizeAppleCountry(option.text || option.textContent);
    const normalizedValue = normalizeAppleCountry(option.value);
    return countryTerms.has(normalizedText) || countryTerms.has(normalizedValue);
  });
}
function getControlLabelText(control) {
  const ariaLabel = control.getAttribute("aria-label");
  if (ariaLabel) return ariaLabel;
  const labelledBy = control.getAttribute("aria-labelledby");
  if (labelledBy) {
    const labelledByText = labelledBy.split(/\s+/).map(labelId => document.getElementById(labelId)?.textContent ?? "").join(" ").trim();
    if (labelledByText) return labelledByText;
  }
  const labelsText = Array.from(control.labels ?? []).map(label => label.textContent ?? "").join(" ").trim();
  return labelsText || (control.closest(".form-dropdown, .form-textbox")?.querySelector(".form-dropdown-label, .form-textbox-label, label")?.textContent?.trim() ?? "");
}
export function isMainAppleCountrySelect(element) {
  if (!element || element.tagName !== "SELECT") return false;
  const select = element;
  return select.getAttribute("name") === "Country/Region" && normalizeAppleCountry(getControlLabelText(select)) === "country region";
}
function findMainAppleCountrySelects(root) {
  const profileForm = root.querySelector?.("#apply-profileInformation-form");
  return Array.from(root.querySelectorAll(MAIN_COUNTRY_SELECT_SELECTOR)).filter(select => isMainAppleCountrySelect(select) && isElementVisible(select) && (!profileForm || profileForm.contains(select)));
}
function isElementVisible(element) {
  if (element.isConnected === false) return false;
  let current = element;
  while (current) {
    const htmlElement = current;
    if (htmlElement.hidden || htmlElement.inert || current.getAttribute("hidden") !== null || current.getAttribute("aria-hidden") === "true" || current.getAttribute("inert") !== null) return false;
    const computedStyle = typeof window !== "undefined" && typeof window.getComputedStyle === "function" ? window.getComputedStyle(current) : null;
    if (computedStyle?.display === "none" || computedStyle?.visibility === "hidden" || htmlElement.style?.display === "none" || htmlElement.style?.visibility === "hidden") return false;
    current = current.parentElement;
  }
  return true;
}
export function findMainAppleCountrySelect(root = document) {
  const countrySelects = findMainAppleCountrySelects(root);
  return countrySelects.length === 1 ? countrySelects[0] : null;
}
export function isMainAppleCountryRule(rule) {
  return isMainAppleCountrySelect(rule?.$input);
}
function getControlIdentity(control) {
  const name = control.getAttribute("name") ?? "";
  const id = control.getAttribute("id") ?? "";
  const addressContainerId = control.closest?.("[data-address-type], [id*='address'], [class*='address']")?.getAttribute("id") ?? "";
  return [control.tagName, name, id, addressContainerId].join(":");
}
function isCountryDependentControl(control) {
  if (!control || typeof control.getAttribute !== "function") return false;
  const nameAndId = [control.getAttribute("name") ?? "", control.getAttribute("id") ?? ""].join(" ");
  return !NON_DEPENDENT_FIELD_PATTERN.test(nameAndId) && COUNTRY_DEPENDENT_FIELD_PATTERN.test(nameAndId);
}
export function isAppleCountryDependentRule(rule) {
  return isCountryDependentControl(rule?.$input);
}
function getNodeIdentity(node) {
  const existingIdentity = nodeIdentities.get(node);
  if (existingIdentity) return existingIdentity;
  const newIdentity = nextNodeIdentity++;
  nodeIdentities.set(node, newIdentity);
  return newIdentity;
}
function isControlShown(control) {
  return !(control.hidden || control.getAttribute("aria-hidden") === "true" || control.style?.display === "none" || control.style?.visibility === "hidden");
}
function hasNoCountryDependents(root) {
  const rootElement = root;
  if (rootElement.getAttribute?.("data-country-no-dependents") === "true") return true;
  const countrySelect = findMainAppleCountrySelect(root);
  return !(countrySelect?.getAttribute("data-country-no-dependents") !== "true" && countrySelect?.closest?.("form, [data-country-no-dependents]")?.getAttribute("data-country-no-dependents") !== "true");
}
export function captureAppleDependentSnapshot(root = document) {
  const controls = Array.from(root.querySelectorAll<any>(DEPENDENT_CONTROL_SELECTOR)).filter(isCountryDependentControl).map(control => {
    const formControl = control;
    const options = control.tagName === "SELECT" ? Array.from(control.options).map(option => ({
      value: option.value,
      normalizedText: normalizeAppleCountry(option.text || option.textContent),
      selected: option.selected
    })) : [];
    return {
      identity: getControlIdentity(control),
      nodeIdentity: getNodeIdentity(control),
      tagName: control.tagName,
      visible: isControlShown(control),
      disabled: !!formControl.disabled,
      options
    };
  }).sort((controlA, controlB) => controlA.identity.localeCompare(controlB.identity));
  return {
    controls,
    noDependentTerminal: controls.length === 0 && hasNoCountryDependents(root)
  };
}
function serializeSnapshot(snapshot) {
  return JSON.stringify(snapshot.controls.map(({
    identity,
    tagName,
    visible,
    disabled,
    options
  }) => ({
    identity,
    tagName,
    visible,
    disabled,
    options
  })));
}
function serializeSnapshotStructure(snapshot) {
  return JSON.stringify(snapshot.controls.map(({
    identity,
    tagName,
    visible,
    disabled,
    options
  }) => ({
    identity,
    tagName,
    visible,
    disabled,
    options: options.map(({
      value,
      normalizedText
    }) => ({
      value,
      normalizedText
    }))
  })));
}
function serializeFullSnapshot(snapshot) {
  return JSON.stringify(snapshot);
}
function hasNodeIdentityChanged(baseline, currentSnapshot) {
  return baseline.controls.length !== currentSnapshot.controls.length || currentSnapshot.controls.some((control, index) => control.nodeIdentity !== baseline.controls[index]?.nodeIdentity);
}
function serializeControlOptions(control) {
  return JSON.stringify(control.options.map(({
    value,
    normalizedText
  }) => ({
    value,
    normalizedText
  })));
}
function haveDependentsChanged(baseline, currentSnapshot) {
  const baselineSelects = baseline.controls.filter(control => control.tagName === "SELECT");
  return baselineSelects.length === 0 ? serializeSnapshotStructure(currentSnapshot) !== serializeSnapshotStructure(baseline) || hasNodeIdentityChanged(baseline, currentSnapshot) : baselineSelects.every(baselineSelect => {
    const matchingControls = currentSnapshot.controls.filter(candidate => candidate.identity === baselineSelect.identity);
    if (matchingControls.length !== 1) return false;
    const currentSelect = matchingControls[0];
    return serializeControlOptions(currentSelect) !== serializeControlOptions(baselineSelect);
  });
}
export async function waitForAppleCountryDependents(baseline, expectation, root = document, options: Record<string, any> = {}) {
  const maxAttempts = Math.max(1, options.maxAttempts ?? 10);
  const pollMs = Math.max(0, options.pollMs ?? 50);
  const baselineSignature = serializeSnapshot(baseline);
  let lastStableSignature = null;
  let stableCount = 0;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (attempt > 0 || pollMs > 0) await delay(pollMs);
    options.checkpoint?.();
    const snapshot = captureAppleDependentSnapshot(root);
    const signature = serializeSnapshot(snapshot);
    const isNoDependentTerminal = baseline.controls.length === 0 && snapshot.controls.length === 0 && snapshot.noDependentTerminal;
    const isExpectedState = isNoDependentTerminal || snapshot.controls.length > 0 && (expectation === "changed" ? haveDependentsChanged(baseline, snapshot) : signature === baselineSignature);
    if (!isExpectedState) {
      lastStableSignature = null;
      stableCount = 0;
      continue;
    }
    const fullSignature = serializeFullSnapshot(snapshot);
    if (fullSignature === lastStableSignature) {
      if (++stableCount >= 1) return true;
    } else {
      lastStableSignature = fullSignature;
      stableCount = 0;
    }
  }
  return false;
}
function isAppleCountrySelected(select, country) {
  const options = Array.from(select.options);
  const matchedOption = resolveAppleCountryOption(options, country);
  if (!matchedOption) return false;
  const optionIndex = options.indexOf(matchedOption);
  return optionIndex >= 0 && select.selectedIndex === optionIndex && select.value === options[optionIndex].value && options[optionIndex].selected;
}
function selectOptionByIndex(select, optionIndex) {
  const options = Array.from(select.options);
  select.value = options[optionIndex].value;
  select.selectedIndex = optionIndex;
  options.forEach((option, index) => {
    option.selected = index === optionIndex;
  });
  select.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  select.dispatchEvent(new Event("input", {
    bubbles: true
  }));
}
function captureSelectedOption(select) {
  const selectedOption = select.options[select.selectedIndex];
  return selectedOption ? {
    value: selectedOption.value,
    normalizedText: normalizeAppleCountry(selectedOption.text || selectedOption.textContent)
  } : null;
}
function findOptionIndex(select, optionSnapshot) {
  const options = Array.from(select.options);
  if (optionSnapshot.value) {
    const valueMatchIndexes = options.reduce((indexes, option, index) => {
      if (option.value === optionSnapshot.value) indexes.push(index);
      return indexes;
    }, []);
    if (valueMatchIndexes.length === 1) return valueMatchIndexes[0];
  }
  const textMatchIndexes = options.reduce((textIndexes, candidate, candidateIndex) => {
    if (normalizeAppleCountry(candidate.text || candidate.textContent) === optionSnapshot.normalizedText) textIndexes.push(candidateIndex);
    return textIndexes;
  }, []);
  return textMatchIndexes.length === 1 ? textMatchIndexes[0] : -1;
}
function isOptionSnapshotSelected(select, optionSnapshot) {
  const optionIndex = findOptionIndex(select, optionSnapshot);
  return !(optionIndex < 0) && select.selectedIndex === optionIndex && select.value === select.options[optionIndex].value && select.options[optionIndex].selected;
}
async function rollbackAppleCountry(previousSelection, root, fallbackSelect, maxAttempts, pollMs, checkpoint) {
  if (!previousSelection) return false;
  const select = findMainAppleCountrySelect(root) ?? fallbackSelect;
  const optionIndex = findOptionIndex(select, previousSelection);
  if (optionIndex < 0) return false;
  selectOptionByIndex(select, optionIndex);
  let stableCount = 0;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (attempt > 0 || pollMs > 0) await delay(pollMs);
    checkpoint?.();
    const currentSelect = findMainAppleCountrySelect(root);
    if (currentSelect && isOptionSnapshotSelected(currentSelect, previousSelection)) {
      if (++stableCount >= Math.min(2, maxAttempts)) return true;
    } else stableCount = 0;
  }
  return false;
}
function createPrefillResult(discovery, dependentBaseline, overrides = {}) {
  return {
    discovery,
    committed: false,
    dependentsSettled: false,
    dependentBaseline,
    dependentExpectation: "current",
    changed: false,
    ...overrides
  };
}
export async function prefillAppleCountry(autofillInfo, root = document, options: Record<string, any> = {}) {
  const countrySelects = findMainAppleCountrySelects(root);
  const discovery = countrySelects.length === 0 ? "missing" : countrySelects.length === 1 ? "unique" : "ambiguous";
  const dependentBaseline = options.dependentBaseline ?? captureAppleDependentSnapshot(root);
  const maxAttempts = Math.max(1, options.maxAttempts ?? 10);
  const pollMs = Math.max(0, options.pollMs ?? 50);
  if (discovery !== "unique") {
    console.warn(discovery === "missing" ? "[Apple][Country] skipped: main geographic Country select is missing" : "[Apple][Country] skipped: main geographic Country select is ambiguous");
    return createPrefillResult(discovery, dependentBaseline);
  }
  const countrySelect = countrySelects[0];
  const autofillCountry = resolveAutofillCountry(autofillInfo);
  const countryDefinition = resolveAppleCountryDefinition(autofillCountry);
  if (!normalizeAppleCountry(autofillCountry)) {
    console.warn("[Apple][Country] skipped: fresh AFI country is empty");
    return createPrefillResult(discovery, dependentBaseline, {
      failureReason: "country-empty",
      dependentsSettled: await waitForAppleCountryDependents(dependentBaseline, "current", root, {
        maxAttempts,
        pollMs,
        checkpoint: options.checkpoint
      })
    });
  }
  if (!countryDefinition) {
    console.warn("[Apple][Country] skipped: fresh AFI country is unresolved");
    return createPrefillResult(discovery, dependentBaseline, {
      failureReason: "country-unresolved",
      dependentsSettled: await waitForAppleCountryDependents(dependentBaseline, "current", root, {
        maxAttempts,
        pollMs,
        checkpoint: options.checkpoint
      })
    });
  }
  const selectOptions = Array.from(countrySelect.options);
  const matchedOptions = findAppleCountryOptions(selectOptions, countryDefinition.code);
  if (matchedOptions.length !== 1) {
    const isAmbiguous = matchedOptions.length > 1;
    console.warn(isAmbiguous ? "[Apple][Country] skipped: live option match is ambiguous" : "[Apple][Country] skipped: no exact live option match");
    return createPrefillResult(discovery, dependentBaseline, {
      failureReason: isAmbiguous ? "option-ambiguous" : "option-unmatched",
      dependentsSettled: await waitForAppleCountryDependents(dependentBaseline, "current", root, {
        maxAttempts,
        pollMs,
        checkpoint: options.checkpoint
      })
    });
  }
  const targetOption = matchedOptions[0];
  if (isAppleCountrySelected(countrySelect, countryDefinition.code)) return createPrefillResult(discovery, dependentBaseline, {
    committed: true,
    dependentsSettled: await waitForAppleCountryDependents(dependentBaseline, "current", root, {
      maxAttempts,
      pollMs,
      checkpoint: options.checkpoint
    })
  });
  const targetIndex = selectOptions.indexOf(targetOption);
  const previousSelection = captureSelectedOption(countrySelect);
  if (targetIndex < 0 || !previousSelection) return createPrefillResult(discovery, dependentBaseline, {
    failureReason: "option-unmatched"
  });
  options.checkpoint?.();
  selectOptionByIndex(countrySelect, targetIndex);
  let stableCount = 0;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (attempt > 0 || pollMs > 0) await delay(pollMs);
    options.checkpoint?.();
    const currentSelect = findMainAppleCountrySelect(root);
    if (currentSelect && isAppleCountrySelected(currentSelect, countryDefinition.code)) {
      if (++stableCount >= Math.min(2, maxAttempts)) return createPrefillResult(discovery, dependentBaseline, {
        committed: true,
        changed: true,
        dependentExpectation: "changed",
        dependentsSettled: await waitForAppleCountryDependents(dependentBaseline, "changed", root, {
          maxAttempts,
          pollMs,
          checkpoint: options.checkpoint
        })
      });
    } else stableCount = 0;
  }
  options.checkpoint?.();
  const rollbackSucceeded = await rollbackAppleCountry(previousSelection, root, countrySelect, maxAttempts, pollMs, options.checkpoint);
  if (!rollbackSucceeded) {
    console.warn("[Apple][Country] failed: committed state did not stabilize; rollback failed");
    return createPrefillResult(discovery, dependentBaseline, {
      changed: true,
      failureReason: "rollback-failed",
      rollbackSucceeded: false
    });
  }
  const dependentsSettled = await waitForAppleCountryDependents(dependentBaseline, "rollback", root, {
    maxAttempts,
    pollMs,
    checkpoint: options.checkpoint
  });
  console.warn("[Apple][Country] failed: committed state did not stabilize; selection restored");
  return createPrefillResult(discovery, dependentBaseline, {
    changed: true,
    dependentExpectation: "rollback",
    dependentsSettled,
    failureReason: "commit-rejected",
    rollbackSucceeded: true
  });
}
