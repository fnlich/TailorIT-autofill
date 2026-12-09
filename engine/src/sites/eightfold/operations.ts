import { checkpoint, CancelledError, SkippedError } from "../../fill/methods/cancellation";
import { FIELD_TYPE } from "../../constants/core-enums";
import { findCareerHubElementById } from "./rules";
import { getCareerHubActiveStep } from "./steps";
import { PILL_VALUE_SELECTOR, OPERATIONS_MAX_POLL_ATTEMPTS, POLL_INTERVAL_MS, COMMITTED_VALUE_ATTRIBUTE } from "../../constants/sites/eightfold";
function normalizeText(text) {
  return text.normalize("NFKC").toLocaleLowerCase().replace(/\s+/g, " ").trim();
}
function getAriaControlsId(element) {
  const controlsId = element?.getAttribute("aria-controls")?.trim() ?? "";
  return controlsId && !/\s/.test(controlsId) ? controlsId : null;
}
function getElementText(element) {
  return ((typeof element.getAttribute === "function" ? element.getAttribute("title") : "") || element.textContent || "").replace(/\s+/g, " ").trim();
}
function setNativeValue(control, value) {
  const prototype = typeof HTMLInputElement !== "undefined" && control instanceof HTMLInputElement ? HTMLInputElement.prototype : typeof HTMLTextAreaElement !== "undefined" ? HTMLTextAreaElement.prototype : null;
  const valueSetter = prototype ? Object.getOwnPropertyDescriptor(prototype, "value")?.set : undefined;
  if (valueSetter) valueSetter.call(control, value);else control.value = value;
}
function dispatchInputEvents(control) {
  control.dispatchEvent(new Event("input", {
    bubbles: true,
    composed: true
  }));
  control.dispatchEvent(new Event("change", {
    bubbles: true,
    composed: true
  }));
}
function setControlValue(control, value) {
  control.removeAttribute?.(COMMITTED_VALUE_ATTRIBUTE);
  setNativeValue(control, value);
  dispatchInputEvents(control);
}
export function fillTextControl(control, value) {
  setControlValue(control, value);
  const actualValue = control.value;
  return {
    committed: actualValue === value,
    value: actualValue
  };
}
function warnNotCommitted(reason) {
  console.warn(`[CareerHub autofill] control not committed reason=${reason}`);
}
function findExactOptions(options, target) {
  const normalizedTarget = normalizeText(target);
  return normalizedTarget ? options.filter(option => normalizeText(getElementText(option)) === normalizedTarget) : [];
}
function isComboboxCommitted(surface) {
  const input = surface.input;
  return !!input && input.getAttribute("aria-expanded") !== "true" && !(surface.options.length > 0) && (input.getAttribute(COMMITTED_VALUE_ATTRIBUTE) === normalizeText(input.value) || input.getAttribute("aria-selected") === "true" || input.getAttribute("data-selected") === "true");
}
function clickOption(option) {
  option.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    composed: true
  }));
  option.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true,
    composed: true
  }));
  option.click();
}
async function waitForPoll() {
  checkpoint();
  await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL_MS));
  checkpoint();
}
async function waitForExactMatches(getSurface, target, isValid = () => true) {
  checkpoint();
  if (!isValid()) return {
    surface: {
      input: null,
      options: []
    },
    matches: [],
    valid: false
  };
  let surface = getSurface();
  let matches = findExactOptions(surface.options, target);
  for (let attempt = 1; attempt < OPERATIONS_MAX_POLL_ATTEMPTS && matches.length !== 1; attempt += 1) {
    await waitForPoll();
    if (!isValid()) return {
      surface,
      matches: [],
      valid: false
    };
    matches = findExactOptions((surface = getSurface()).options, target);
  }
  checkpoint();
  return {
    surface,
    matches,
    valid: isValid()
  };
}
async function restoreInputValue(getSurface, fallbackInput, previousValue, previousCommittedValue = null, isValid = () => true) {
  checkpoint();
  if (!isValid()) return previousValue;
  let currentInput = getSurface().input ?? fallbackInput;
  let lastWrittenInput = null;
  let stableCount = 0;
  for (let attempt = 0; attempt < OPERATIONS_MAX_POLL_ATTEMPTS; attempt += 1) {
    checkpoint();
    if (!isValid() || ((currentInput !== lastWrittenInput || currentInput.value !== previousValue) && (setControlValue(currentInput, previousValue), stableCount = 0, lastWrittenInput = currentInput), await waitForPoll(), !isValid())) return previousValue;
    const nextInput = getSurface().input ?? currentInput;
    if (nextInput === currentInput && nextInput.value === previousValue) {
      if ((stableCount += 1) >= 2) {
        if (previousCommittedValue === normalizeText(previousValue)) currentInput.setAttribute(COMMITTED_VALUE_ATTRIBUTE, previousCommittedValue);
        return previousValue;
      }
    } else stableCount = 0;
    currentInput = nextInput;
  }
  return currentInput.value;
}
function isCancellationError(error) {
  return error instanceof CancelledError || error instanceof SkippedError;
}
function dismissCombobox(input) {
  if (typeof KeyboardEvent !== "undefined") input.dispatchEvent(new KeyboardEvent("keydown", {
    key: "Escape",
    code: "Escape",
    bubbles: true,
    composed: true
  }));
  input.blur();
}
function restoreInputImmediately(getSurface, fallbackInput, previousValue, previousCommittedValue) {
  try {
    const input = getSurface().input ?? fallbackInput;
    if (input.value !== previousValue) setControlValue(input, previousValue);
    if (previousCommittedValue === null) input.removeAttribute?.(COMMITTED_VALUE_ATTRIBUTE);else input.setAttribute(COMMITTED_VALUE_ATTRIBUTE, previousCommittedValue);
    dismissCombobox(input);
  } catch {
    try {
      dismissCombobox(fallbackInput);
    } catch {}
  }
}
export async function fillExactCombobox(getSurface, targetValue, isValid = () => true) {
  checkpoint();
  if (!isValid()) return {
    committed: false,
    value: ""
  };
  const initialSurface = getSurface();
  const originalValue = initialSurface.input?.value ?? "";
  const originalCommittedValue = initialSurface.input?.getAttribute(COMMITTED_VALUE_ATTRIBUTE) ?? null;
  if (!initialSurface.input || !normalizeText(targetValue)) {
    warnNotCommitted("missing-control-or-target");
    return {
      committed: false,
      value: originalValue
    };
  }
  if (normalizeText(originalValue) === normalizeText(targetValue) && isComboboxCommitted(initialSurface)) return {
    committed: true,
    value: originalValue
  };
  let listenedInput = null;
  let handleInputChange = null;
  try {
    initialSurface.input.focus();
    setControlValue(initialSurface.input, targetValue);
    if (!isValid()) return {
      committed: false,
      value: originalValue
    };
    const {
      surface,
      matches,
      valid
    } = await waitForExactMatches(getSurface, targetValue, isValid);
    if (!valid || matches.length !== 1 || !surface.input) {
      const restoredValue = await restoreInputValue(getSurface, initialSurface.input, originalValue, originalCommittedValue, isValid);
      warnNotCommitted(matches.length > 1 ? "duplicate-exact-option" : "no-exact-option");
      return {
        committed: false,
        value: restoredValue
      };
    }
    const activeInput = surface.input;
    const wasAriaSelected = matches[0].getAttribute("aria-selected") === "true";
    const wasDataSelected = matches[0].getAttribute("data-selected") === "true";
    let hasInputChanged = false;
    handleInputChange = () => {
      hasInputChanged = true;
    };
    listenedInput = activeInput;
    activeInput.addEventListener?.("input", handleInputChange);
    activeInput.addEventListener?.("change", handleInputChange);
    checkpoint();
    clickOption(matches[0]);
    let currentInput = activeInput;
    let currentValue = activeInput.value;
    let stableCount = 0;
    let isCommitted = false;
    for (let attempt = 0; attempt < OPERATIONS_MAX_POLL_ATTEMPTS && (await waitForPoll(), isValid()); attempt += 1) {
      const latestSurface = getSurface();
      currentInput = latestSurface.input ?? currentInput;
      currentValue = currentInput?.value ?? "";
      const hasSelectionSignal = !wasAriaSelected && matches[0].getAttribute("aria-selected") === "true" || !wasDataSelected && matches[0].getAttribute("data-selected") === "true" || hasInputChanged;
      stableCount = normalizeText(currentValue) === normalizeText(targetValue) ? stableCount + 1 : 0;
      if (hasSelectionSignal && stableCount >= 2) {
        isCommitted = true;
        break;
      }
    }
    if (!isCommitted) {
      const revertedValue = await restoreInputValue(getSurface, initialSurface.input, originalValue, originalCommittedValue, isValid);
      warnNotCommitted("readback-mismatch");
      return {
        committed: false,
        value: revertedValue
      };
    }
    currentInput?.setAttribute?.(COMMITTED_VALUE_ATTRIBUTE, normalizeText(currentValue));
    currentInput?.blur();
    return {
      committed: true,
      value: currentValue
    };
  } catch (error) {
    if (isCancellationError(error)) restoreInputImmediately(getSurface, initialSurface.input, originalValue, originalCommittedValue);
    throw error;
  } finally {
    if (listenedInput && handleInputChange) {
      listenedInput.removeEventListener?.("input", handleInputChange);
      listenedInput.removeEventListener?.("change", handleInputChange);
    }
  }
}
function getPillValues(group) {
  const seenValues = new Set();
  const values = [];
  for (const pill of Array.from(group.querySelectorAll(PILL_VALUE_SELECTOR))) {
    const pillText = getElementText(pill);
    const normalizedPillText = normalizeText(pillText);
    if (!(!normalizedPillText || seenValues.has(normalizedPillText))) {
      seenValues.add(normalizedPillText);
      values.push(pillText);
    }
  }
  return values;
}
function findPreferenceGroup(rule, root = document) {
  const groupLabelId = rule.__careerHub?.groupLabelId;
  if (groupLabelId) {
    const group = root.querySelector(`.type-autocomplete-pill[role="group"][aria-labelledby="${groupLabelId}"]`);
    if (isUsableElement(group)) return group;
  }
  const fallbackGroup = rule.$input;
  return isUsableElement(fallbackGroup ?? null) ? fallbackGroup : null;
}
function isUsableElement(element) {
  const getAttribute = element?.getAttribute;
  const getClientRects = element?.getClientRects;
  return !!(element?.isConnected && !element.hidden && getAttribute?.call(element, "aria-hidden") !== "true" && (!getClientRects || getClientRects.call(element).length > 0));
}
function isVisibleElement(element) {
  return !!(element?.isConnected && !element.hidden && element.getAttribute("aria-hidden") !== "true" && element.getClientRects().length > 0);
}
function isRuleOnActiveStep(rule, root) {
  const step = rule.__careerHub?.step;
  return !!step && getCareerHubActiveStep(root) === step;
}
function getPreferenceSurface(group, root) {
  const searchInput = group.querySelector('.Select-input[role="combobox"]');
  const listboxId = getAriaControlsId(searchInput);
  const listbox = listboxId ? findCareerHubElementById(root, listboxId) : null;
  const options = isVisibleElement(listbox) ? Array.from(listbox.querySelectorAll('[role="option"]')) : [];
  return {
    input: isUsableElement(searchInput) ? searchInput : null,
    options
  };
}
export async function fillCareerHubPreference(rule, values, root = document) {
  checkpoint();
  const isValid = () => isRuleOnActiveStep(rule, root);
  if (!isValid()) return {
    committed: false,
    values: []
  };
  let group = findPreferenceGroup(rule, root);
  if (!group) {
    warnNotCommitted("missing-preference-group");
    return {
      committed: false,
      values: []
    };
  }
  let selectedValues = getPillValues(group);
  let allCommitted = true;
  let pendingInput = null;
  let pendingPreviousValue = "";
  let pendingCommittedValue = null;
  let pendingGetSurface = null;
  try {
    for (const value of values) {
      checkpoint();
      if (!isValid()) return {
        committed: false,
        values: getPillValues(group)
      };
      if (!normalizeText(value) || selectedValues.some(selectedValue => normalizeText(selectedValue) === normalizeText(value))) continue;
      const addButton = group.querySelector('a.add-pill-tag[role="button"][aria-label]');
      checkpoint();
      addButton?.click();
      if (!isValid()) return {
        committed: false,
        values: getPillValues(group)
      };
      group = findPreferenceGroup(rule, root) ?? group;
      const surface = getPreferenceSurface(group, root);
      if (!surface.input) {
        warnNotCommitted("missing-preference-search");
        allCommitted = false;
        continue;
      }
      if (!isValid()) return {
        committed: false,
        values: getPillValues(group)
      };
      const previousValue = surface.input.value;
      const previousCommittedValue = surface.input.getAttribute(COMMITTED_VALUE_ATTRIBUTE);
      const getSurface = () => isValid() ? (group = findPreferenceGroup(rule, root) ?? group, getPreferenceSurface(group, root)) : {
        input: null,
        options: []
      };
      pendingInput = surface.input;
      pendingPreviousValue = previousValue;
      pendingCommittedValue = previousCommittedValue;
      pendingGetSurface = getSurface;
      setControlValue(surface.input, value);
      const {
        matches,
        valid
      } = await waitForExactMatches(getSurface, value, isValid);
      if (!valid || matches.length !== 1) {
        await restoreInputValue(getSurface, surface.input, previousValue, previousCommittedValue, isValid);
        pendingInput = null;
        pendingGetSurface = null;
        warnNotCommitted(matches.length > 1 ? "duplicate-exact-option" : "no-exact-option");
        allCommitted = false;
        continue;
      }
      checkpoint();
      clickOption(matches[0]);
      let isAdded = false;
      for (let attempt = 0; attempt < OPERATIONS_MAX_POLL_ATTEMPTS && isValid() && (group = findPreferenceGroup(rule, root) ?? group, !(isAdded = (selectedValues = getPillValues(group)).some(pillValue => normalizeText(pillValue) === normalizeText(value)))); attempt += 1) await waitForPoll();
      if (!isAdded) {
        await restoreInputValue(getSurface, surface.input, previousValue, previousCommittedValue, isValid);
        warnNotCommitted("preference-readback-mismatch");
        allCommitted = false;
      }
      pendingInput = null;
      pendingGetSurface = null;
    }
  } catch (error) {
    if (isCancellationError(error) && pendingInput && pendingGetSurface) restoreInputImmediately(pendingGetSurface, pendingInput, pendingPreviousValue, pendingCommittedValue);
    throw error;
  }
  return {
    committed: allCommitted,
    values: getPillValues(group)
  };
}
function findRuleControl(rule, root) {
  const controlId = rule.__careerHub?.controlId;
  if (controlId) {
    const control = root.querySelector(`#${controlId}`);
    if (isUsableElement(control)) return control;
  }
  const fallbackControl = rule.$input;
  return isUsableElement(fallbackControl ?? null) ? fallbackControl : null;
}
function getLocationSurface(root) {
  const locationInput = root.querySelector("#location");
  const listboxId = getAriaControlsId(locationInput);
  const listbox = listboxId ? findCareerHubElementById(root, listboxId) : null;
  return {
    input: isUsableElement(locationInput) ? locationInput : null,
    options: isVisibleElement(listbox) ? Array.from(listbox.querySelectorAll('[role="option"]')) : []
  };
}
export async function fillCareerHubRule(rule, value, root = document) {
  checkpoint();
  const isValid = () => isRuleOnActiveStep(rule, root);
  if (!isValid()) return Array.isArray(value) ? {
    committed: false,
    values: []
  } : {
    committed: false,
    value: ""
  };
  if (rule.type === FIELD_TYPE.TEXT && typeof value === "string") {
    const control = findRuleControl(rule, root);
    if (!control) return {
      committed: false,
      value: ""
    };
    fillTextControl(control, value);
    const currentControl = isValid() ? findRuleControl(rule, root) : null;
    return currentControl ? {
      committed: currentControl.value === value,
      value: currentControl.value
    } : {
      committed: false,
      value: ""
    };
  }
  if (rule.type === FIELD_TYPE.SELECT && typeof value === "string") return fillExactCombobox(() => getLocationSurface(root), value, isValid);
  if (rule.type === FIELD_TYPE.MULTI_SELECT) {
    const values = Array.isArray(value) ? value : [value];
    return fillCareerHubPreference(rule, values, root);
  }
  return Array.isArray(value) ? {
    committed: false,
    values: []
  } : {
    committed: false,
    value: ""
  };
}
export function getCareerHubSnapshot(rules, root = document) {
  const snapshot = {};
  for (const rule of rules) if (isRuleOnActiveStep(rule, root)) {
    if (rule.type === FIELD_TYPE.TEXT || rule.type === FIELD_TYPE.SELECT) {
      const control = findRuleControl(rule, root);
      if (!control) continue;
      if (rule.type === FIELD_TYPE.SELECT) {
        const surface = getLocationSurface(root);
        if (surface.input !== control || !isComboboxCommitted(surface)) continue;
      }
      snapshot[rule.label] = control.value;
      continue;
    }
    if (rule.type === FIELD_TYPE.MULTI_SELECT) {
      const group = findPreferenceGroup(rule, root);
      if (group) snapshot[rule.label] = getPillValues(group);
    }
  }
  return snapshot;
}
