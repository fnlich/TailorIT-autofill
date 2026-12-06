var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "fillTextControl", () => fillTextControl),
  parcelHelpers.export(exports, "fillExactCombobox", () => fillExactCombobox),
  parcelHelpers.export(exports, "fillCareerHubPreference", () => fillCareerHubPreference),
  parcelHelpers.export(exports, "fillCareerHubRule", () => fillCareerHubRule),
  parcelHelpers.export(exports, "getCareerHubSnapshot", () => getCareerHubSnapshot);
var _cancellation = require("~contents/methods/cancellation"),
  _enums = require("~core/enums"),
  _rules = require("./rules"),
  _steps = require("./steps");
let PILL_VALUE_SELECTOR = '[data-testid="pill-value"], .pill-tag:not(.add-pill-tag), .selected-pill, [role="listitem"]',
  MAX_POLL_ATTEMPTS = 8,
  POLL_INTERVAL_MS = 25,
  COMMITTED_VALUE_ATTRIBUTE = "data-tailorit-careerhub-committed-value";
function normalizeText(text) {
  return text.normalize("NFKC").toLocaleLowerCase().replace(/\s+/g, " ").trim()
}
function getAriaControlsId(element) {
  let controlsId = element?.getAttribute("aria-controls")?.trim() ?? "";
  return controlsId && !/\s/.test(controlsId) ? controlsId : null
}
function getElementText(element) {
  return (("function" == typeof element.getAttribute ? element.getAttribute("title") : "") || element.textContent || "").replace(
      /\s+/g,
      " "
    )
    .trim()
}
function setNativeValue(control, value) {
  let prototype = "undefined" != typeof HTMLInputElement && control instanceof HTMLInputElement
      ? HTMLInputElement.prototype
      : "undefined" != typeof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : null,
    valueSetter = prototype ? Object.getOwnPropertyDescriptor(prototype, "value")?.set : undefined;
  valueSetter ? valueSetter.call(control, value) : control.value = value
}
function dispatchInputEvents(control) {
  control.dispatchEvent(new Event("input", { bubbles: true, composed: true })),
    control.dispatchEvent(new Event("change", { bubbles: true, composed: true }))
}
function setControlValue(control, value) {
  control.removeAttribute?.(COMMITTED_VALUE_ATTRIBUTE),
    setNativeValue(control, value),
    dispatchInputEvents(control)
}
function fillTextControl(control, value) {
  setControlValue(control, value);
  let actualValue = control.value;
  return { committed: actualValue === value, value: actualValue }
}
function warnNotCommitted(reason) {
  console.warn(`[CareerHub autofill] control not committed reason=${reason}`)
}
function findExactOptions(options, target) {
  let normalizedTarget = normalizeText(target);
  return normalizedTarget ? options.filter(option => normalizeText(getElementText(option)) === normalizedTarget) : []
}
function isComboboxCommitted(surface) {
  let input = surface.input;
  return !!input
    && "true" !== input.getAttribute("aria-expanded")
    && !(surface.options.length > 0)
    && (input.getAttribute(COMMITTED_VALUE_ATTRIBUTE) === normalizeText(input.value)
      || "true" === input.getAttribute("aria-selected")
      || "true" === input.getAttribute("data-selected"))
}
function clickOption(option) {
  option.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, composed: true })),
    option.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, composed: true })),
    option.click()
}
async function waitForPoll() {
  (0, _cancellation.checkpoint)(),
    await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL_MS)),
    (0, _cancellation.checkpoint)()
}
async function waitForExactMatches(getSurface, target, isValid = () => true) {
  if ((0, _cancellation.checkpoint)(), !isValid()) return { surface: { input: null, options: [] }, matches: [], valid: false };
  let surface = getSurface(),
    matches = findExactOptions(surface.options, target);
  for (let attempt = 1; attempt < MAX_POLL_ATTEMPTS && 1 !== matches.length; attempt += 1) {
    if (await waitForPoll(), !isValid()) return { surface: surface, matches: [], valid: false };
    matches = findExactOptions((surface = getSurface()).options, target)
  }
  return (0, _cancellation.checkpoint)(),
    { surface: surface, matches: matches, valid: isValid() }
}
async function restoreInputValue(getSurface, fallbackInput, previousValue, previousCommittedValue = null, isValid = () => true) {
  if ((0, _cancellation.checkpoint)(), !isValid()) return previousValue;
  let currentInput = getSurface().input ?? fallbackInput,
    lastWrittenInput = null,
    stableCount = 0;
  for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt += 1) {
    if ((0, _cancellation.checkpoint)(),
      !isValid()
        || ((currentInput !== lastWrittenInput || currentInput.value !== previousValue)
          && (setControlValue(currentInput, previousValue),
            stableCount = 0,
            lastWrittenInput = currentInput),
          await waitForPoll(),
          !isValid()))
      return previousValue;
    let nextInput = getSurface().input ?? currentInput;
    if (nextInput === currentInput && nextInput.value === previousValue) {
      if ((stableCount += 1) >= 2) return previousCommittedValue === normalizeText(previousValue)
        && currentInput.setAttribute(COMMITTED_VALUE_ATTRIBUTE, previousCommittedValue),
        previousValue
    } else stableCount = 0;
    currentInput = nextInput
  }
  return currentInput.value
}
function isCancellationError(error) {
  return error instanceof _cancellation.CancelledError || error instanceof _cancellation.SkippedError
}
function dismissCombobox(input) {
  "undefined" != typeof KeyboardEvent
    && input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, composed: true })),
    input.blur()
}
function restoreInputImmediately(getSurface, fallbackInput, previousValue, previousCommittedValue) {
  try {
    let input = getSurface().input ?? fallbackInput;
    input.value !== previousValue && setControlValue(input, previousValue),
      null === previousCommittedValue
        ? input.removeAttribute?.(COMMITTED_VALUE_ATTRIBUTE)
        : input.setAttribute(COMMITTED_VALUE_ATTRIBUTE, previousCommittedValue),
      dismissCombobox(input)
  } catch {
    try {
      dismissCombobox(fallbackInput)
    } catch {}
  }
}
async function fillExactCombobox(getSurface, targetValue, isValid = () => true) {
  if ((0, _cancellation.checkpoint)(), !isValid()) return { committed: false, value: "" };
  let initialSurface = getSurface(),
    originalValue = initialSurface.input?.value ?? "",
    originalCommittedValue = initialSurface.input?.getAttribute(COMMITTED_VALUE_ATTRIBUTE) ?? null;
  if (!initialSurface.input || !normalizeText(targetValue)) return warnNotCommitted("missing-control-or-target"),
    { committed: false, value: originalValue };
  if (normalizeText(originalValue) === normalizeText(targetValue) && isComboboxCommitted(initialSurface)) return { committed: true, value: originalValue };
  let listenedInput = null, handleInputChange = null;
  try {
    if (initialSurface.input.focus(),
      setControlValue(initialSurface.input, targetValue),
      !isValid()) return { committed: false, value: originalValue };
    let{ surface: surface, matches: matches, valid: valid } = await waitForExactMatches(getSurface, targetValue, isValid);
    if (!valid || 1 !== matches.length || !surface.input) {
      let restoredValue = await restoreInputValue(
        getSurface,
        initialSurface.input,
        originalValue,
        originalCommittedValue,
        isValid
      );
      return warnNotCommitted(matches.length > 1 ? "duplicate-exact-option" : "no-exact-option"),
        { committed: false, value: restoredValue }
    }
    let activeInput = surface.input,
      wasAriaSelected = "true" === matches[0].getAttribute("aria-selected"),
      wasDataSelected = "true" === matches[0].getAttribute("data-selected"),
      hasInputChanged = false;
    handleInputChange = () => {
      hasInputChanged = true
    },
      listenedInput = activeInput,
      activeInput.addEventListener?.("input", handleInputChange),
      activeInput.addEventListener?.("change", handleInputChange),
      (0, _cancellation.checkpoint)(),
      clickOption(matches[0]);
    let currentInput = activeInput,
      currentValue = activeInput.value,
      stableCount = 0,
      isCommitted = false;
    for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS && (await waitForPoll(), isValid()); attempt += 1) {
      let latestSurface = getSurface();
      currentInput = latestSurface.input ?? currentInput,
        currentValue = currentInput?.value ?? "";
      let hasSelectionSignal = !wasAriaSelected && "true" === matches[0].getAttribute("aria-selected")
        || !wasDataSelected && "true" === matches[0].getAttribute("data-selected")
        || hasInputChanged;
      if (stableCount = normalizeText(currentValue) === normalizeText(targetValue) ? stableCount + 1 : 0,
        hasSelectionSignal && stableCount >= 2) {
        isCommitted = true;
        break
      }
    }
    if (!isCommitted) {
      let revertedValue = await restoreInputValue(
        getSurface,
        initialSurface.input,
        originalValue,
        originalCommittedValue,
        isValid
      );
      return warnNotCommitted("readback-mismatch"),
        { committed: false, value: revertedValue }
    }
    return currentInput?.setAttribute?.(COMMITTED_VALUE_ATTRIBUTE, normalizeText(currentValue)),
      currentInput?.blur(),
      { committed: true, value: currentValue }
  } catch (error) {
    throw isCancellationError(error)
      && restoreInputImmediately(
        getSurface,
        initialSurface.input,
        originalValue,
        originalCommittedValue
      ),
      error
  } finally {
    listenedInput
      && handleInputChange
      && (listenedInput.removeEventListener?.("input", handleInputChange),
        listenedInput.removeEventListener?.("change", handleInputChange))
  }
}
function getPillValues(group) {
  let seenValues = new Set, values = [];
  for (let pill of Array.from(group.querySelectorAll(PILL_VALUE_SELECTOR))) {
    let pillText = getElementText(pill),
      normalizedPillText = normalizeText(pillText);
    !normalizedPillText
      || seenValues.has(normalizedPillText)
      || (seenValues.add(normalizedPillText), values.push(pillText))
  }
  return values
}
function findPreferenceGroup(rule, root = document) {
  let groupLabelId = rule.__careerHub?.groupLabelId;
  if (groupLabelId) {
    let group = root.querySelector(`.type-autocomplete-pill[role="group"][aria-labelledby="${groupLabelId}"]`);
    if (isUsableElement(group)) return group
  }
  let fallbackGroup = rule.$input;
  return isUsableElement(fallbackGroup ?? null) ? fallbackGroup : null
}
function isUsableElement(element) {
  let getAttribute = element?.getAttribute,
    getClientRects = element?.getClientRects;
  return !!(element?.isConnected
    && !element.hidden
    && getAttribute?.call(element, "aria-hidden") !== "true"
    && (!getClientRects || getClientRects.call(element).length > 0))
}
function isVisibleElement(element) {
  return !!(element?.isConnected
    && !element.hidden
    && "true" !== element.getAttribute("aria-hidden")
    && element.getClientRects().length > 0)
}
function isRuleOnActiveStep(rule, root) {
  let step = rule.__careerHub?.step;
  return !!step && (0, _steps.getCareerHubActiveStep)(root) === step
}
function getPreferenceSurface(group, root) {
  let searchInput = group.querySelector('.Select-input[role="combobox"]'),
    listboxId = getAriaControlsId(searchInput),
    listbox = listboxId ? (0, _rules.findCareerHubElementById)(root, listboxId) : null,
    options = isVisibleElement(listbox) ? Array.from(listbox.querySelectorAll('[role="option"]')) : [];
  return { input: isUsableElement(searchInput) ? searchInput : null, options: options }
}
async function fillCareerHubPreference(rule, values, root = document) {
  (0, _cancellation.checkpoint)();
  let isValid = () => isRuleOnActiveStep(rule, root);
  if (!isValid()) return { committed: false, values: [] };
  let group = findPreferenceGroup(rule, root);
  if (!group) return warnNotCommitted("missing-preference-group"),
    { committed: false, values: [] };
  let selectedValues = getPillValues(group),
    allCommitted = true,
    pendingInput = null,
    pendingPreviousValue = "",
    pendingCommittedValue = null,
    pendingGetSurface = null;
  try {
    for (let value of values) {
      if ((0, _cancellation.checkpoint)(), !isValid()) return { committed: false, values: getPillValues(group) };
      if (!normalizeText(value) || selectedValues.some(selectedValue => normalizeText(selectedValue) === normalizeText(value))) continue;
      let addButton = group.querySelector('a.add-pill-tag[role="button"][aria-label]');
      if ((0, _cancellation.checkpoint)(), addButton?.click(), !isValid()) return { committed: false, values: getPillValues(group) };
      group = findPreferenceGroup(rule, root) ?? group;
      let surface = getPreferenceSurface(group, root);
      if (!surface.input) {
        warnNotCommitted("missing-preference-search"),
          allCommitted = false;
        continue
      }
      if (!isValid()) return { committed: false, values: getPillValues(group) };
      let previousValue = surface.input.value,
        previousCommittedValue = surface.input.getAttribute(COMMITTED_VALUE_ATTRIBUTE),
        getSurface = () => isValid()
          ? (group = findPreferenceGroup(rule, root) ?? group,
            getPreferenceSurface(group, root))
          : { input: null, options: [] };
      pendingInput = surface.input,
        pendingPreviousValue = previousValue,
        pendingCommittedValue = previousCommittedValue,
        pendingGetSurface = getSurface,
        setControlValue(surface.input, value);
      let{ matches: matches, valid: valid } = await waitForExactMatches(getSurface, value, isValid);
      if (!valid || 1 !== matches.length) {
        await restoreInputValue(getSurface, surface.input, previousValue, previousCommittedValue, isValid),
          pendingInput = null,
          pendingGetSurface = null,
          warnNotCommitted(matches.length > 1 ? "duplicate-exact-option" : "no-exact-option"),
          allCommitted = false;
        continue
      }
      (0, _cancellation.checkpoint)(), clickOption(matches[0]);
      let isAdded = false;
      for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS
        && isValid()
        && (group = findPreferenceGroup(rule, root) ?? group,
          !(isAdded = (selectedValues = getPillValues(group)).some(pillValue => normalizeText(pillValue) === normalizeText(value)))); attempt += 1)
        await waitForPoll();
      isAdded
        || (await restoreInputValue(getSurface, surface.input, previousValue, previousCommittedValue, isValid),
          warnNotCommitted("preference-readback-mismatch"),
          allCommitted = false),
        pendingInput = null,
        pendingGetSurface = null
    }
  } catch (error) {
    throw isCancellationError(error)
      && pendingInput
      && pendingGetSurface
      && restoreInputImmediately(
        pendingGetSurface,
        pendingInput,
        pendingPreviousValue,
        pendingCommittedValue
      ),
      error
  }
  return { committed: allCommitted, values: getPillValues(group) }
}
function findRuleControl(rule, root) {
  let controlId = rule.__careerHub?.controlId;
  if (controlId) {
    let control = root.querySelector(`#${controlId}`);
    if (isUsableElement(control)) return control
  }
  let fallbackControl = rule.$input;
  return isUsableElement(fallbackControl ?? null) ? fallbackControl : null
}
function getLocationSurface(root) {
  let locationInput = root.querySelector("#location"),
    listboxId = getAriaControlsId(locationInput),
    listbox = listboxId ? (0, _rules.findCareerHubElementById)(root, listboxId) : null;
  return {
    input: isUsableElement(locationInput) ? locationInput : null,
    options: isVisibleElement(listbox) ? Array.from(listbox.querySelectorAll('[role="option"]')) : []
  }
}
async function fillCareerHubRule(rule, value, root = document) {
  (0, _cancellation.checkpoint)();
  let isValid = () => isRuleOnActiveStep(rule, root);
  if (!isValid()) return Array.isArray(value) ? { committed: false, values: [] } : { committed: false, value: "" };
  if (rule.type === _enums.FIELD_TYPE.TEXT && "string" == typeof value) {
    let control = findRuleControl(rule, root);
    if (!control) return { committed: false, value: "" };
    fillTextControl(control, value);
    let currentControl = isValid() ? findRuleControl(rule, root) : null;
    return currentControl ? { committed: currentControl.value === value, value: currentControl.value } : { committed: false, value: "" }
  }
  if (rule.type === _enums.FIELD_TYPE.SELECT && "string" == typeof value) return fillExactCombobox(() => getLocationSurface(root), value, isValid);
  if (rule.type === _enums.FIELD_TYPE.MULTI_SELECT) {
    let values = Array.isArray(value) ? value : [value];
    return fillCareerHubPreference(rule, values, root)
  }
  return Array.isArray(value) ? { committed: false, values: [] } : { committed: false, value: "" }
}
function getCareerHubSnapshot(rules, root = document) {
  let snapshot = {};
  for (let rule of rules)
    if (isRuleOnActiveStep(rule, root)) {
      if (rule.type === _enums.FIELD_TYPE.TEXT || rule.type === _enums.FIELD_TYPE.SELECT) {
        let control = findRuleControl(rule, root);
        if (!control) continue;
        if (rule.type === _enums.FIELD_TYPE.SELECT) {
          let surface = getLocationSurface(root);
          if (surface.input !== control || !isComboboxCommitted(surface)) continue
        }
        snapshot[rule.label] = control.value;
        continue
      }
      if (rule.type === _enums.FIELD_TYPE.MULTI_SELECT) {
        let group = findPreferenceGroup(rule, root);
        group && (snapshot[rule.label] = getPillValues(group))
      }
    }
  return snapshot
}
