// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
import { isExactChoiceMatch, findExactChoice } from "../../fill/methods/choice-match";
import { sendToBackground } from "../../platform/messaging";
import { fetchPdfAsBlob } from "../../fill/methods/answer";
import { uploadFiles } from "../../fill/methods/dom";
import { sendAutofillAnswerPairEvent } from "../autofill-answer-pair-tracking";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNodeSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
import getTargetOrTimeout from "../../utils/get-target-or-timeout";
import { isGooglePhoneCountryCodeControl, getGooglePhoneCountryCodeScope, LISTBOX_UL_JSNAME, AUTOCOMPLETE_LISTBOX_JSNAME, isCountryLabel, findHigherEducationSection, getHigherEducationRules, findWorkExperienceSection, findMainForm, extractRules, getFormSnapshot, getStructuredEducationSnapshot, getStructuredWorkExperienceSnapshot, getCurrentStepFingerprint, getGoogleFormsSnapshot, getFormsPageFingerprint } from "./rules";
import { STATE_PROVINCE_NAME_TO_CODE, isPreferredWorkLocationLabel, findPreferredWorkLocationOptionIndex, resolveCountryDataValue } from "./answer";
import { useUrlStore } from "../../store/url";
import { MATERIAL_INPUT_JSNAME, MATERIAL_INPUT_CLASS, TEXT_FIELD_WRAPPER_SELECTOR, STATE_SELECT_RENDER_DELAY_MS, RESUME_FILE_INPUT_SELECTORS, TIMEOUT_MS, MAX_SCROLL_STEPS, SOURCE_INPUT_ID, MAX_CLICKS, REMOVE_BUTTON_SELECTOR, MAX_PASSES } from "../../constants/sites/google";
import { POLL_INTERVAL_MS, MOUSE_EVENT_TYPES, MAX_POLLS } from "../../constants/sites/shared";
function isElementVisible(element) {
  if (!element?.isConnected) return false;
  const computedStyle = window.getComputedStyle(element);
  if (computedStyle.display === "none" || computedStyle.visibility === "hidden") return false;
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}
function normalizeText(text) {
  return (text || "").toLowerCase().replace(/\s+/g, " ").trim();
}
function getComboboxLabel(combobox) {
  const selectWrapper = combobox.closest('[jsname="wSASue"]') || combobox.parentElement;
  return normalizeText((combobox.getAttribute("aria-label") ?? "").trim() || (selectWrapper?.querySelector('[jsname="V67aGc"]')?.textContent ?? ""));
}
function getComboboxSelectedText(combobox) {
  return (combobox.querySelector('[jsname="Fb0Bif"]')?.textContent ?? "").trim() || (combobox.closest('[jsname="wSASue"]')?.querySelector('[jsname="Fb0Bif"]')?.textContent ?? "").trim();
}
function isCountryCallingCodeLabel(label) {
  return normalizeText(label) === "country calling code";
}
function getPhoneCountryCodeTextForInput(phoneInput) {
  const countryCodeTriggers = Array.from(phoneInput.ownerDocument.querySelectorAll('[role="combobox"]')).filter(combobox => isElementVisible(combobox) && isGooglePhoneCountryCodeControl(combobox, getComboboxLabel(combobox)) && getGooglePhoneCountryCodeScope(combobox)?.contains(phoneInput));
  return countryCodeTriggers.length === 1 ? normalizeText(getComboboxSelectedText(countryCodeTriggers[0])) : "";
}
function extractDialCodePrefix(phoneValue) {
  return phoneValue.trim().match(/^(\+\d{1,4})\s*/)?.[1] ?? "";
}
function findRemountedPhoneInput(staleInput) {
  const candidateInputs = Array.from(document.querySelectorAll<HTMLInputElement>('input[aria-label="Phone number"]')).filter(input => input !== staleInput && input.isConnected && !input.disabled && isElementVisible(input));
  return candidateInputs.length === 1 ? candidateInputs[0] : null;
}
async function waitForRemountedPhoneInput(originalInput, dialCodePrefix, expectedCountryCodeText) {
  if (!dialCodePrefix || typeof originalInput.isConnected !== "boolean") return null;
  const startTime = Date.now();
  while (Date.now() - startTime < TIMEOUT_MS) {
    if (originalInput.isConnected) {
      await delay(80);
      continue;
    }
    const remountedInput = findRemountedPhoneInput(originalInput) as HTMLInputElement;
    if (!remountedInput) {
      await delay(80);
      continue;
    }
    const currentDialCode = extractDialCodePrefix(remountedInput.value ?? "");
    const isCountryCodeMatched = !expectedCountryCodeText || getPhoneCountryCodeTextForInput(remountedInput) === expectedCountryCodeText;
    return currentDialCode === dialCodePrefix && isCountryCodeMatched ? remountedInput : null;
  }
  return null;
}
export function resolveLiveGooglePhoneCountryCodeTrigger(trigger) {
  const isLiveCountryCodeTrigger = candidate => candidate.isConnected && isElementVisible(candidate) && isGooglePhoneCountryCodeControl(candidate, getComboboxLabel(candidate));
  if (isLiveCountryCodeTrigger(trigger)) return trigger;
  const liveTriggers = Array.from(document.querySelectorAll('[role="combobox"]')).filter(isLiveCountryCodeTrigger);
  return liveTriggers.length === 1 ? liveTriggers[0] : null;
}
export function hasSelectedGooglePhoneCountryCode(trigger, phoneInput, expectedText) {
  const liveTrigger = resolveLiveGooglePhoneCountryCodeTrigger(trigger);
  if (!liveTrigger || !phoneInput.isConnected) return false;
  const isPhoneInputInScope = getGooglePhoneCountryCodeScope(liveTrigger)?.contains(phoneInput);
  return !!isPhoneInputInScope && normalizeText(getComboboxSelectedText(liveTrigger)) === normalizeText(expectedText);
}
function findStateSelectNearInput(input) {
  const scopes = [input.closest("li.SQdjAf"), input.closest('div[jsname="rT1Nze"]'), input.closest(".rbgmcb"), input.closest('[jsname="wSASue"]'), input.parentElement];
  for (const scope of scopes) {
    if (!scope) continue;
    const comboboxes = Array.from(scope.querySelectorAll('[role="combobox"]'));
    for (const combobox of comboboxes) {
      if (!isElementVisible(combobox)) continue;
      const comboboxLabel = getComboboxLabel(combobox);
      if (comboboxLabel === "state / province" || comboboxLabel === "state") return combobox;
    }
  }
  return null;
}
function findStateSelectInScope(scope) {
  return scope ? Array.from(scope.querySelectorAll('[role="combobox"]')).find(combobox => {
    if (!isElementVisible(combobox)) return false;
    const comboboxLabel = getComboboxLabel(combobox);
    return comboboxLabel === "state / province" || comboboxLabel === "state";
  }) ?? null : null;
}
async function waitForStateSelectNearInput(input, timeoutMs = 1200) {
  await delay(STATE_SELECT_RENDER_DELAY_MS);
  const startTime = Date.now();
  while (Date.now() - startTime < timeoutMs) {
    const stateSelect = findStateSelectNearInput(input);
    if (stateSelect) return stateSelect;
    await delay(80);
  }
  return findStateSelectNearInput(input);
}
function isStateValueMatch(selectedText, expectedState) {
  const normalizedSelected = normalizeText(selectedText);
  const normalizedExpected = normalizeText(expectedState);
  if (!normalizedSelected || !normalizedExpected) return false;
  if (normalizedSelected === normalizedExpected) return true;
  const stateCode = normalizedExpected.length === 2 ? normalizedExpected : STATE_PROVINCE_NAME_TO_CODE[normalizedExpected] ?? "";
  return !!stateCode && (isExactChoiceMatch(normalizedSelected, stateCode) || isExactChoiceMatch(normalizedSelected, normalizedExpected));
}
async function waitForSelectListbox(trigger, expectedLabel) {
  const normalizeLabel = labelText => (labelText || "").replace(/\s+/g, " ").trim().toLowerCase();
  const normalizedExpectedLabel = expectedLabel ? normalizeLabel(expectedLabel) : "";
  const hasOptions = listboxElement => !!listboxElement && listboxElement.querySelectorAll('[role="option"]').length > 0;
  const findVisibleListboxIn = container => {
    if (!container) return null;
    const listboxes = container.querySelectorAll('[role="listbox"]');
    for (const listboxNode of listboxes) {
      const listbox = listboxNode;
      if (isElementVisible(listbox) && hasOptions(listbox)) {
        if (normalizedExpectedLabel) {
          const listboxLabel = normalizeLabel((listbox.getAttribute("aria-label") ?? "").trim());
          if (listboxLabel && listboxLabel !== normalizedExpectedLabel) continue;
        }
        return listbox;
      }
    }
    return null;
  };
  const findListbox = () => {
    if (normalizedExpectedLabel === "country / region") {
      const countrySelector = trigger.closest(".country-selector");
      const countrySelectorListbox = findVisibleListboxIn(countrySelector);
      if (countrySelectorListbox) return countrySelectorListbox;
      const countryWrapper = trigger.closest('[jsname="wSASue"]');
      if (countryWrapper) {
        const countryMenu = countryWrapper.querySelector('div[jsname="xl07Ob"]');
        const countryMenuListbox = countryMenu?.querySelector(`ul[jsname="${LISTBOX_UL_JSNAME}"][role="listbox"]`);
        if (countryMenuListbox && isElementVisible(countryMenuListbox) && countryMenuListbox.querySelectorAll('[role="option"]').length > 0) return countryMenuListbox;
      }
      const countryFieldContainer = trigger.closest(".rbgmcb");
      if (countryFieldContainer) {
        const countryContainerListbox = countryFieldContainer.querySelector(`ul[jsname="${LISTBOX_UL_JSNAME}"][role="listbox"]`);
        if (countryContainerListbox && isElementVisible(countryContainerListbox) && countryContainerListbox.querySelectorAll('[role="option"]').length > 0) return countryContainerListbox;
      }
      const countryNearbyListbox = findVisibleListboxIn(trigger.parentElement) || findVisibleListboxIn(trigger.parentElement?.parentElement ?? null);
      if (countryNearbyListbox) return countryNearbyListbox;
    }
    if (normalizedExpectedLabel === "state / province") {
      const stateWrapper = trigger.closest('[jsname="wSASue"]');
      if (stateWrapper) {
        const stateMenu = stateWrapper.querySelector('div[jsname="xl07Ob"]');
        const stateMenuListbox = stateMenu?.querySelector(`ul[jsname="${LISTBOX_UL_JSNAME}"][role="listbox"][aria-label="State / province"]`);
        if (stateMenuListbox && isElementVisible(stateMenuListbox) && stateMenuListbox.querySelectorAll('[role="option"]').length > 0) return stateMenuListbox;
      }
      const stateListItem = trigger.closest("li.SQdjAf") ?? trigger.closest(".rbgmcb");
      if (stateListItem) {
        const stateItemListbox = stateListItem.querySelector(`ul[jsname="${LISTBOX_UL_JSNAME}"][role="listbox"][aria-label="State / province"]`);
        if (stateItemListbox && isElementVisible(stateItemListbox) && stateItemListbox.querySelectorAll('[role="option"]').length > 0) return stateItemListbox;
      }
      const stateSection = trigger.closest('div[jsname="rT1Nze"]');
      if (stateSection) {
        const stateSectionListbox = stateSection.querySelector(`ul[jsname="${LISTBOX_UL_JSNAME}"][role="listbox"][aria-label="State / province"]`);
        if (stateSectionListbox && isElementVisible(stateSectionListbox) && stateSectionListbox.querySelectorAll('[role="option"]').length > 0) return stateSectionListbox;
      }
      const stateNearbyListbox = findVisibleListboxIn(trigger.parentElement) || findVisibleListboxIn(trigger.parentElement?.parentElement ?? null);
      if (stateNearbyListbox) return stateNearbyListbox;
    }
    const selectWrapper = trigger.closest('[jsname="wSASue"]');
    if (selectWrapper) {
      const menuSurface = selectWrapper.querySelector('div[jsname="xl07Ob"]');
      const menuListbox = menuSurface?.querySelector(`ul[jsname="${LISTBOX_UL_JSNAME}"][role="listbox"]`);
      if (menuListbox && isElementVisible(menuListbox) && menuListbox.querySelectorAll('[role="option"]').length > 0) return menuListbox;
    }
    const controlsId = trigger.getAttribute("aria-controls");
    if (controlsId) {
      const controlledListbox = document.getElementById(controlsId);
      if (controlledListbox?.getAttribute("role") === "listbox" && isElementVisible(controlledListbox) && hasOptions(controlledListbox)) return controlledListbox;
    }
    const selectRoot = trigger.closest('[jsname="QBGAS"]');
    if (selectRoot) {
      const rootListbox = selectRoot.querySelector(`ul[jsname="${LISTBOX_UL_JSNAME}"][role="listbox"]`) || selectRoot.querySelector('[role="listbox"]');
      if (rootListbox && isElementVisible(rootListbox) && rootListbox.querySelectorAll('[role="option"]').length > 0) return rootListbox;
    }
    const nearbyListbox = findVisibleListboxIn(trigger.parentElement) || findVisibleListboxIn(trigger.parentElement?.parentElement ?? null);
    if (nearbyListbox) return nearbyListbox;
    const allListboxes = document.querySelectorAll('[role="listbox"]');
    const labelMatchedListboxes = [];
    for (const candidateListbox of allListboxes) if (isElementVisible(candidateListbox) && candidateListbox.querySelectorAll('[role="option"]').length !== 0) {
      if (!normalizedExpectedLabel) return candidateListbox;
      {
        const candidateLabel = normalizeLabel((candidateListbox.getAttribute("aria-label") ?? "").trim());
        if (candidateLabel && candidateLabel === normalizedExpectedLabel) labelMatchedListboxes.push(candidateListbox);
      }
    }
    if (normalizedExpectedLabel && labelMatchedListboxes.length > 0) {
      const triggerWrapper = trigger.closest('[jsname="wSASue"]');
      const wrappedListbox = triggerWrapper ? labelMatchedListboxes.find(matchedListbox => triggerWrapper.contains(matchedListbox)) : null;
      if (wrappedListbox) return wrappedListbox;
      const triggerContainer = trigger.closest(".rbgmcb");
      const containerListboxes = triggerContainer ? labelMatchedListboxes.filter(scopedListbox => triggerContainer.contains(scopedListbox)) : [];
      const nearestCandidates = containerListboxes.length > 0 ? containerListboxes : labelMatchedListboxes;
      const triggerRect = trigger.getBoundingClientRect();
      const triggerCenterY = triggerRect.top + triggerRect.height / 2;
      let nearestListbox = nearestCandidates[0];
      let minDistance = 1 / 0;
      for (const candidate of nearestCandidates) {
        const candidateRect = candidate.getBoundingClientRect();
        const distance = Math.abs(candidateRect.top + candidateRect.height / 2 - triggerCenterY);
        if (distance < minDistance) {
          minDistance = distance;
          nearestListbox = candidate;
        }
      }
      return nearestListbox;
    }
    if (normalizedExpectedLabel) {
      for (const fallbackListbox of allListboxes) if (isElementVisible(fallbackListbox) && fallbackListbox.querySelectorAll('[role="option"]').length > 0) return fallbackListbox;
    }
    return null;
  };
  const foundListbox = await getTargetOrTimeout(findListbox, () => false, 8);
  if (foundListbox) return foundListbox;
  const isTriggerActive = trigger.isConnected && (trigger.getAttribute("aria-expanded") === "true" || document.activeElement === trigger);
  return isTriggerActive ? getTargetOrTimeout(findListbox, () => false, 17) : null;
}
async function waitForAutocompleteListbox(input) {
  const inputLabel = (input.getAttribute("aria-label") ?? "").trim();
  const normalizeLabel = labelText => (labelText || "").replace(/\s+/g, " ").trim().toLowerCase();
  const findListbox = () => {
    const controlsId = input.getAttribute("aria-controls");
    if (controlsId) {
      const controlledListbox = document.getElementById(controlsId);
      if (controlledListbox?.getAttribute("role") === "listbox" && isElementVisible(controlledListbox)) return controlledListbox;
    }
    const autocompleteListboxes = document.querySelectorAll(`ul[jsname="${AUTOCOMPLETE_LISTBOX_JSNAME}"][role="listbox"]`);
    for (const listboxNode of autocompleteListboxes) {
      const listbox = listboxNode;
      if (isElementVisible(listbox)) {
        if (inputLabel) {
          const listboxLabel = normalizeLabel((listbox.getAttribute("aria-label") ?? "").trim());
          const normalizedInputLabel = normalizeLabel(inputLabel);
          if (listboxLabel && normalizedInputLabel && !(listboxLabel === normalizedInputLabel || listboxLabel.includes(normalizedInputLabel) || normalizedInputLabel.includes(listboxLabel))) continue;
        }
        return listbox;
      }
    }
    return null;
  };
  const foundListbox = await getTargetOrTimeout(findListbox, () => false, 6);
  if (foundListbox) return foundListbox;
  const isInputActive = input.isConnected && ((input.value ?? "").trim() !== "" || input.getAttribute("aria-expanded") === "true" || document.activeElement === input);
  return isInputActive ? getTargetOrTimeout(findListbox, () => false, 19) : null;
}
function dispatchMouseEvent(target, eventType) {
  target.dispatchEvent(new MouseEvent(eventType, {
    bubbles: true,
    cancelable: true,
    view: window
  }));
}
function dispatchPointerEvent(target, eventType) {
  try {
    target.dispatchEvent(new PointerEvent(eventType, {
      bubbles: true,
      cancelable: true,
      view: window
    }));
  } catch (error) {}
}
async function wakeAutocompleteInput(input, options: Record<string, any> = {}) {
  const holdBeforeClickMs = options.holdBeforeClickMs ?? 100;
  const afterClickMs = options.afterClickMs ?? 220;
  dispatchPointerEvent(input, "pointerdown");
  dispatchMouseEvent(input, "mousedown");
  input.dispatchEvent(new FocusEvent("focus", {
    bubbles: true
  }));
  input.focus();
  await delay(holdBeforeClickMs);
  dispatchPointerEvent(input, "pointerup");
  dispatchMouseEvent(input, "mouseup");
  dispatchMouseEvent(input, "click");
  await delay(afterClickMs);
}
async function typeAutocompleteQuery(input, query, setInputValue, keydownDelayMs = 200) {
  setInputValue(query);
  input.dispatchEvent(new Event("input", {
    bubbles: true,
    composed: true
  }));
  await delay(keydownDelayMs);
  const keyChar = query?.trim()?.[0] || "a";
  input.dispatchEvent(new KeyboardEvent("keydown", {
    bubbles: true,
    key: keyChar
  }));
}
function getOptionText(option) {
  const optionElement = option;
  const optionText = (optionElement.textContent ?? "").replace(/\s+/g, " ").trim();
  return optionText;
}
async function waitForListboxOptions(listbox, timeoutMs = 2200) {
  const fastPhaseMs = Math.min(timeoutMs, 700);
  const fastAttempts = Math.max(1, Math.ceil(fastPhaseMs / POLL_INTERVAL_MS));
  for (let i = 0; i < fastAttempts; i++) {
    const options = Array.from(listbox.querySelectorAll('li[role="option"]'));
    if (options.length > 0) return options;
    await delay(POLL_INTERVAL_MS);
  }
  if (timeoutMs <= fastPhaseMs || !listbox.isConnected || !isElementVisible(listbox)) return [];
  const remainingMs = Math.max(0, timeoutMs - fastPhaseMs);
  const remainingAttempts = Math.max(1, Math.ceil(remainingMs / POLL_INTERVAL_MS));
  for (let j = 0; j < remainingAttempts; j++) {
    const lateOptions = Array.from(listbox.querySelectorAll('li[role="option"]'));
    if (lateOptions.length > 0) return lateOptions;
    await delay(POLL_INTERVAL_MS);
  }
  return [];
}
async function pickAutocompleteOption(input, value, optionWaitTimeoutMs = 2200, preferredLocationContext) {
  const listbox = await waitForAutocompleteListbox(input);
  if (!listbox) return false;
  const options = await waitForListboxOptions(listbox, optionWaitTimeoutMs);
  const optionTexts = options.map(option => getOptionText(option)).filter(Boolean);
  if (options.length === 0) return false;
  const isPreferredWorkLocation = isPreferredWorkLocationLabel(preferredLocationContext?.label ?? "") || isPreferredWorkLocationLabel(input.getAttribute("aria-label") ?? "");
  let matchedOption = null;
  if (isPreferredWorkLocation) {
    const matchResult = findPreferredWorkLocationOptionIndex(optionTexts, value);
    matchedOption = matchResult.index >= 0 ? options[matchResult.index] ?? null : null;
  } else {
    const normalizedValue = (value || "").replace(/\s+/g, " ").trim().toLowerCase();
    for (const optionElement of options) {
      const optionText = (getOptionText(optionElement) || "").replace(/\s+/g, " ").trim().toLowerCase();
      if (optionText && optionText === normalizedValue) {
        matchedOption = optionElement;
        break;
      }
    }
  }
  if (!matchedOption) return false;
  try {
    const targetOption = matchedOption;
    dispatchPointerEvent(targetOption, "pointerdown");
    dispatchMouseEvent(targetOption, "mousedown");
    await delay(50);
    dispatchPointerEvent(targetOption, "pointerup");
    dispatchMouseEvent(targetOption, "mouseup");
    dispatchMouseEvent(targetOption, "click");
    try {
      targetOption.click();
    } catch (clickError) {}
    await delay(120);
    return true;
  } catch (error) {
    return false;
  }
}
function scrollIntoViewCenter(element) {
  try {
    element.scrollIntoView({
      block: "center",
      inline: "nearest"
    });
  } catch {}
}
async function collapseCombobox(combobox) {
  if (combobox.getAttribute("aria-expanded") !== "true") return;
  combobox.setAttribute("aria-expanded", "false");
  const selectWrapper = combobox.closest('[jsname="wSASue"]');
  if (selectWrapper) selectWrapper.classList.remove("VfPpkd-O1htCb-OWXEXe-UJflGc");
  combobox.classList.remove("VfPpkd-ksKsZd-mWPk3d-OWXEXe-AHe6Kc-XpnDCe", "VfPpkd-ksKsZd-mWPk3d");
  const menuSurface = selectWrapper?.querySelector('div[jsname="xl07Ob"]');
  if (menuSurface) {
    menuSurface.classList.remove("VfPpkd-xl07Ob-XxIAqe-OWXEXe-FNFY6c");
    menuSurface.style.display = "none";
    restoreDisplayNextFrame(menuSurface);
  }
  try {
    combobox.blur();
  } catch {}
}
function restoreDisplayNextFrame(menuSurface) {
  requestAnimationFrame(() => {
    try {
      menuSurface.style.removeProperty("display");
    } catch {}
  });
}
export async function collapseOpenComboboxes() {
  try {
    const openComboboxes = document.querySelectorAll<HTMLElement>('[role="combobox"][aria-expanded="true"]');
    for (const combobox of openComboboxes) {
      combobox.setAttribute("aria-expanded", "false");
      const selectWrapper = combobox.closest('[jsname="wSASue"]');
      if (selectWrapper) selectWrapper.classList.remove("VfPpkd-O1htCb-OWXEXe-UJflGc");
      combobox.classList.remove("VfPpkd-ksKsZd-mWPk3d-OWXEXe-AHe6Kc-XpnDCe", "VfPpkd-ksKsZd-mWPk3d");
      const menuSurface = selectWrapper?.querySelector<HTMLElement>('div[jsname="xl07Ob"]');
      if (menuSurface) {
        menuSurface.classList.remove("VfPpkd-xl07Ob-XxIAqe-OWXEXe-FNFY6c");
        menuSurface.style.display = "none";
        restoreDisplayNextFrame(menuSurface);
      }
      try {
        combobox.blur();
      } catch {}
    }
  } catch {}
}
export async function fillInputTextField(input, value, field?, options: Record<string, any> = {}) {
  const text = value == null ? "" : String(value).trim();
  if (input.disabled || input.hasAttribute("readonly")) return false;
  const isStateField = (field?.label ?? "").trim().toLowerCase() === "state";
  const shouldPreferStateSelect = !!field?.__preferStateSelect;
  scrollIntoViewCenter(input);
  const textFieldWrapper = input.closest(TEXT_FIELD_WRAPPER_SELECTOR) || input.parentElement;
  const isMaterialTextField = input.getAttribute("jsname") === MATERIAL_INPUT_JSNAME || input.classList.contains(MATERIAL_INPUT_CLASS) || textFieldWrapper !== input.parentElement;
  const isAutocompleteCombobox = input instanceof HTMLInputElement && input.getAttribute("role") === "combobox" && (input.getAttribute("aria-autocomplete") === "list" || (field?.label ?? "").toLowerCase().includes("skill") || (input.getAttribute("aria-label") ?? "").toLowerCase().includes("skill"));
  const shouldClickAwayToBlur = isMaterialTextField && !isAutocompleteCombobox;
  let isStateSelectFilled = false;
  if (text !== "" && isStateField && shouldPreferStateSelect) {
    let stateSelect = findStateSelectNearInput(input);
    if (!stateSelect) stateSelect = await waitForStateSelectNearInput(input);
    if (stateSelect) {
      const stateSelectLabel = stateSelect.closest('[jsname="wSASue"]') || stateSelect.parentElement || stateSelect;
      await fillSelectField({
        ...field,
        label: "State / province",
        type: FIELD_TYPE.SELECT,
        $label: stateSelectLabel,
        $input: stateSelect,
        options: []
      }, text);
      const selectedStateText = getComboboxSelectedText(stateSelect);
      isStateSelectFilled = isStateValueMatch(selectedStateText, text);
    }
  }
  if (text === "") {
    try {
      const valueSetter = Object.getOwnPropertyDescriptor(input instanceof HTMLInputElement ? window.HTMLInputElement.prototype : window.HTMLTextAreaElement.prototype, "value")?.set;
      const applyValue = newValue => {
        try {
          if (valueSetter) valueSetter.call(input, newValue);else input.value = newValue;
        } catch {
          input.value = newValue;
        }
      };
      applyValue("");
      input.dispatchEvent(new Event("input", {
        bubbles: true,
        composed: true
      }));
      input.dispatchEvent(new Event("change", {
        bubbles: true,
        composed: true
      }));
      const tracker = input?._valueTracker;
      if (tracker?.setValue) tracker.setValue("");
      input.dispatchEvent(new FocusEvent("focusout", {
        bubbles: true
      }));
      input.blur();
      await delay(40);
      let focusedElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      let isFocusStillInside = isMaterialTextField && !!focusedElement && (focusedElement === input || !!textFieldWrapper && textFieldWrapper.contains(focusedElement));
      if (shouldClickAwayToBlur) try {
        dispatchPointerEvent(input, "pointerdown");
        dispatchMouseEvent(input, "mousedown");
        await delay(15);
        dispatchPointerEvent(input, "pointerup");
        dispatchMouseEvent(input, "mouseup");
        dispatchMouseEvent(input, "click");
        try {
          input.click();
        } catch {}
        await delay(20);
        const clickAwayTarget = document.body || document.documentElement;
        if (clickAwayTarget) {
          dispatchPointerEvent(clickAwayTarget, "pointerdown");
          dispatchMouseEvent(clickAwayTarget, "mousedown");
          await delay(15);
          dispatchPointerEvent(clickAwayTarget, "pointerup");
          dispatchMouseEvent(clickAwayTarget, "mouseup");
          dispatchMouseEvent(clickAwayTarget, "click");
          try {
            clickAwayTarget.click();
          } catch {}
        }
        await delay(30);
        focusedElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        isFocusStillInside = isMaterialTextField && !!focusedElement && (focusedElement === input || !!textFieldWrapper && textFieldWrapper.contains(focusedElement));
      } catch {}
      if (isFocusStillInside) {
        const blurSink = document.createElement("button");
        blurSink.type = "button";
        blurSink.tabIndex = -1;
        blurSink.setAttribute("aria-hidden", "true");
        blurSink.style.position = "fixed";
        blurSink.style.left = "-9999px";
        blurSink.style.top = "0";
        blurSink.style.width = "1px";
        blurSink.style.height = "1px";
        blurSink.style.opacity = "0";
        blurSink.style.pointerEvents = "none";
        document.body.appendChild(blurSink);
        try {
          blurSink.focus({
            preventScroll: true
          });
        } catch {
          blurSink.focus();
        }
        await delay(20);
        try {
          blurSink.blur();
        } catch {}
        blurSink.remove();
        await delay(20);
      }
    } catch {}
    return true;
  }
  const isPhoneNumberInput = input instanceof HTMLInputElement && (input.getAttribute("aria-label") ?? "").toLowerCase() === "phone number";
  let dialCodePrefix = "";
  if (isPhoneNumberInput) {
    const currentPhoneValue = (input.value ?? "").trim();
    const dialCodeMatch = currentPhoneValue.match(/^(\+\d{1,4})\s*/);
    if (dialCodeMatch) {
      dialCodePrefix = dialCodeMatch[1] + " ";
      if (text.startsWith(dialCodeMatch[1]) || text.startsWith("+")) dialCodePrefix = "";
    }
  }
  const countryCodeText = isPhoneNumberInput && dialCodePrefix ? getPhoneCountryCodeTextForInput(input) : "";
  try {
    input.focus();
    input.dispatchEvent(new FocusEvent("focusin", {
      bubbles: true
    }));
    await delay(50);
    const nativeValueSetter = Object.getOwnPropertyDescriptor(input instanceof HTMLInputElement ? window.HTMLInputElement.prototype : window.HTMLTextAreaElement.prototype, "value")?.set;
    const setNativeValue = nextValue => {
      try {
        if (nativeValueSetter) nativeValueSetter.call(input, nextValue);else input.value = nextValue;
      } catch {
        input.value = nextValue;
      }
    };
    const finalValue = dialCodePrefix ? dialCodePrefix + text : text;
    if (!isPhoneNumberInput) {
      setNativeValue("");
      input.dispatchEvent(new Event("input", {
        bubbles: true,
        composed: true
      }));
      input.dispatchEvent(new Event("change", {
        bubbles: true,
        composed: true
      }));
      await delay(30);
    }
    setNativeValue(finalValue);
    try {
      input.dispatchEvent(new InputEvent("input", {
        bubbles: true,
        composed: true,
        data: finalValue,
        inputType: "insertText"
      }));
    } catch {
      input.dispatchEvent(new Event("input", {
        bubbles: true,
        composed: true
      }));
    }
    input.dispatchEvent(new Event("change", {
      bubbles: true,
      composed: true
    }));
    const valueTracker = input?._valueTracker;
    if (valueTracker?.setValue) {
      if (!isPhoneNumberInput) valueTracker.setValue("");
      valueTracker.setValue(finalValue);
    }
    await delay(80);
    if (isPhoneNumberInput && options.recoverGooglePhoneRemount !== false) {
      const remountedInput = await waitForRemountedPhoneInput(input, dialCodePrefix.trim(), countryCodeText);
      if (remountedInput) return fillInputTextField(remountedInput, text, field, {
        recoverGooglePhoneRemount: false
      });
    }
    let hasPickedOption = false;
    if (isAutocompleteCombobox) {
      const comboboxInput = input;
      const fieldLabel = (field?.label ?? "").trim().toLowerCase();
      const isPreferredWorkLocation = isPreferredWorkLocationLabel(field?.label ?? "") || isPreferredWorkLocationLabel(comboboxInput.getAttribute("aria-label") ?? "");
      const autocompleteTimings = {
        wake: {
          holdBeforeClickMs: 100,
          afterClickMs: 220
        },
        keydownDelayMs: 200,
        beforePickDelayMs: 220,
        retryDelayMs: 300,
        optionWaitTimeoutMs: 2200,
        betweenItemsDelayMs: 150,
        clearInputDelayMs: 80
      };
      await wakeAutocompleteInput(comboboxInput, autocompleteTimings.wake);
      const isSingleLocationValue = fieldLabel.includes("location") && (fieldLabel.includes("prefer") || fieldLabel.includes("prefer working"));
      const splitItems = isSingleLocationValue ? [text] : text.split(",").map(part => part.trim()).filter(Boolean);
      const items = splitItems.length ? splitItems : [text];
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        await typeAutocompleteQuery(comboboxInput, item, setNativeValue, autocompleteTimings.keydownDelayMs);
        await delay(autocompleteTimings.beforePickDelayMs);
        let isPicked = await pickAutocompleteOption(comboboxInput, item, autocompleteTimings.optionWaitTimeoutMs, {
          enabled: isPreferredWorkLocation,
          label: field?.label ?? ""
        });
        if (!isPicked) {
          await wakeAutocompleteInput(comboboxInput, autocompleteTimings.wake);
          await typeAutocompleteQuery(comboboxInput, item, setNativeValue, autocompleteTimings.keydownDelayMs);
          await delay(autocompleteTimings.retryDelayMs);
          isPicked = await pickAutocompleteOption(comboboxInput, item, autocompleteTimings.optionWaitTimeoutMs, {
            enabled: isPreferredWorkLocation,
            label: field?.label ?? ""
          });
        }
        hasPickedOption = hasPickedOption || isPicked;
        const hasMoreItems = i < items.length - 1;
        if (hasMoreItems) {
          if (isPicked) await delay(autocompleteTimings.betweenItemsDelayMs);
          setNativeValue("");
          comboboxInput.dispatchEvent(new Event("input", {
            bubbles: true,
            composed: true
          }));
          await delay(autocompleteTimings.clearInputDelayMs);
        }
      }
    }
    await delay(60);
    input.dispatchEvent(new FocusEvent("focusout", {
      bubbles: true
    }));
    input.blur();
    await delay(40);
    let activeElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    let isFocusStuck = isMaterialTextField && !!activeElement && (activeElement === input || !!textFieldWrapper && textFieldWrapper.contains(activeElement));
    if (shouldClickAwayToBlur) try {
      dispatchPointerEvent(input, "pointerdown");
      dispatchMouseEvent(input, "mousedown");
      await delay(15);
      dispatchPointerEvent(input, "pointerup");
      dispatchMouseEvent(input, "mouseup");
      dispatchMouseEvent(input, "click");
      try {
        input.click();
      } catch {}
      await delay(20);
      const pageRoot = document.body || document.documentElement;
      if (pageRoot) {
        dispatchPointerEvent(pageRoot, "pointerdown");
        dispatchMouseEvent(pageRoot, "mousedown");
        await delay(15);
        dispatchPointerEvent(pageRoot, "pointerup");
        dispatchMouseEvent(pageRoot, "mouseup");
        dispatchMouseEvent(pageRoot, "click");
        try {
          pageRoot.click();
        } catch {}
      }
      await delay(30);
      activeElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      isFocusStuck = isMaterialTextField && !!activeElement && (activeElement === input || !!textFieldWrapper && textFieldWrapper.contains(activeElement));
    } catch {}
    if (isFocusStuck) {
      const focusSink = document.createElement("button");
      focusSink.type = "button";
      focusSink.tabIndex = -1;
      focusSink.setAttribute("aria-hidden", "true");
      focusSink.style.position = "fixed";
      focusSink.style.left = "-9999px";
      focusSink.style.top = "0";
      focusSink.style.width = "1px";
      focusSink.style.height = "1px";
      focusSink.style.opacity = "0";
      focusSink.style.pointerEvents = "none";
      document.body.appendChild(focusSink);
      try {
        focusSink.focus({
          preventScroll: true
        });
      } catch {
        focusSink.focus();
      }
      await delay(20);
      try {
        focusSink.blur();
      } catch {}
      focusSink.remove();
      await delay(20);
    } else await delay(20);
    if (isAutocompleteCombobox && input.value.trim() === "" && hasPickedOption) return true;
  } catch (error) {
    try {
      input.value = dialCodePrefix ? dialCodePrefix + text : text;
      await delay(100);
    } catch (fallbackError) {
      return isStateSelectFilled;
    }
  }
  if (isPhoneNumberInput && !input.isConnected) return false;
  const finalInputValue = (input.value ?? "").trim();
  return finalInputValue.length > 0 || isStateSelectFilled;
}
function isStateProvinceLabel(label) {
  const normalizedLabel = (label || "").toLowerCase();
  return normalizedLabel.includes("state") && (normalizedLabel.includes("province") || normalizedLabel === "state");
}
export async function fillGoogleCountryOption(field, value) {
  const countryDataValue = resolveCountryDataValue(value);
  return await clickGoogleListboxOption(field, value, countryDataValue ? [countryDataValue] : [], true);
}
async function fillGoogleStateOption(listbox, stateName) {
  const normalizedState = normalizeText(stateName);
  const stateCode = normalizedState.length === 2 ? normalizedState.toUpperCase() : STATE_PROVINCE_NAME_TO_CODE[normalizedState] ?? "";
  return await clickGoogleListboxOption(listbox, stateName, stateCode ? [stateCode] : []);
}
function getOptionLabelText(option) {
  const labelNode = option.querySelector('[jsname="K4r5Ff"]');
  return normalizeText((labelNode?.textContent ?? option.textContent ?? "").trim());
}
async function clickOptionWithPointerEvents(option) {
  try {
    option.scrollIntoView({
      block: "nearest",
      inline: "nearest"
    });
  } catch {}
  const rect = option.getBoundingClientRect();
  const mouseEventInit = {
    bubbles: true,
    cancelable: true,
    clientX: rect.left + Math.max(1, rect.width / 2),
    clientY: rect.top + Math.max(1, rect.height / 2),
    view: window
  };
  try {
    option.dispatchEvent(new PointerEvent("pointerdown", {
      ...mouseEventInit,
      pointerType: "mouse"
    }));
    option.dispatchEvent(new MouseEvent("mousedown", mouseEventInit));
    option.dispatchEvent(new PointerEvent("pointerup", {
      ...mouseEventInit,
      pointerType: "mouse"
    }));
    option.dispatchEvent(new MouseEvent("mouseup", mouseEventInit));
    option.dispatchEvent(new MouseEvent("click", mouseEventInit));
  } catch {}
  try {
    option.click();
  } catch {}
  await delay(120);
}
async function fillPhoneCountryCodeSelect(trigger, countryCodeLabel) {
  const liveTrigger = resolveLiveGooglePhoneCountryCodeTrigger(trigger);
  if (!liveTrigger) return false;
  scrollIntoViewCenter(liveTrigger);
  liveTrigger.focus();
  liveTrigger.click();
  const listbox = await waitForSelectListbox(liveTrigger, "Country calling code");
  if (!listbox) {
    await collapseCombobox(liveTrigger);
    return false;
  }
  const normalizedTarget = normalizeText(countryCodeLabel);
  const matchingOptions = Array.from(listbox.querySelectorAll('[role="option"], li[role="option"], [data-value]')).filter(option => getOptionLabelText(option) === normalizedTarget);
  if (matchingOptions.length !== 1) {
    await collapseCombobox(liveTrigger);
    return false;
  }
  const targetOption = matchingOptions[0];
  await clickOptionWithPointerEvents(targetOption);
  const refreshedTrigger = resolveLiveGooglePhoneCountryCodeTrigger(liveTrigger);
  const isOptionSelected = targetOption.getAttribute("aria-selected") === "true";
  const isTriggerUpdated = !!refreshedTrigger && normalizeText(getComboboxSelectedText(refreshedTrigger)) === normalizedTarget;
  const isSelected = isOptionSelected && isTriggerUpdated;
  await collapseCombobox(refreshedTrigger ?? liveTrigger);
  return isSelected;
}
async function clickGoogleListboxOption(listbox, optionText, dataValues, exactTextOnly = false) {
  if (!optionText.trim()) return null;
  const normalizedDataValues = dataValues.map(rawDataValue => String(rawDataValue ?? "").trim().toUpperCase()).filter(Boolean);
  let matchedOption = null;
  for (const dataValue of normalizedDataValues) if (matchedOption = listbox.querySelector(`li[data-value="${dataValue}"]`) || listbox.querySelector(`[role="option"][data-value="${dataValue}"]`) || null) break;
  if (!matchedOption) {
    const normalizedText = normalizeText(optionText);
    const options = Array.from(listbox.querySelectorAll('[role="option"], li[role="option"], [data-value]'));
    matchedOption = options.find(option => {
      const optionLabel = normalizeText(option.textContent || "");
      return optionLabel === normalizedText || !exactTextOnly && isExactChoiceMatch(optionLabel, normalizedText);
    }) || null;
  }
  if (!matchedOption) return null;
  const optionToClick = matchedOption;
  MOUSE_EVENT_TYPES.forEach(eventType => {
    const mouseEvent = new MouseEvent(eventType, {
      view: window,
      bubbles: true,
      cancelable: true,
      buttons: 1
    });
    optionToClick.dispatchEvent(mouseEvent);
  });
  await delay(120);
  return matchedOption;
}
async function waitForStateComboboxAfterCountry(countryCombobox, timeoutMs = 1200) {
  const addressContainer = countryCombobox.closest("li.SQdjAf") || countryCombobox.closest('div[jsname="rT1Nze"]') || countryCombobox.closest(".rbgmcb") || countryCombobox.closest('[jsname="wSASue"]');
  if (!addressContainer) return null;
  const countryDataValue = resolveCountryDataValue(getComboboxSelectedText(countryCombobox));
  if (!countryDataValue) return null;
  await delay(STATE_SELECT_RENDER_DELAY_MS);
  const startTime = Date.now();
  while (Date.now() - startTime < timeoutMs) {
    const stateCombobox = findStateSelectInScope(addressContainer);
    if (stateCombobox) return stateCombobox;
    await delay(80);
  }
  return findStateSelectInScope(addressContainer);
}
export async function fillSelectField(rule, answer) {
  const label = rule.label;
  const debugWorkCountry = rule?.__debugWorkCountry;
  const firstAnswer = Array.isArray(answer) ? answer?.[0] : answer;
  const answerText = firstAnswer == null ? "" : String(firstAnswer).trim();
  if (answerText === "" && isStateProvinceLabel(label) || answerText === "" && isCountryLabel(label)) return;
  const inputNode = rule.$input;
  if (!inputNode) return;
  const combobox = inputNode.getAttribute("role") === "combobox" ? inputNode : inputNode.querySelector('[role="combobox"]') || inputNode;
  if (combobox.disabled || combobox.getAttribute("aria-disabled") === "true") return;
  if (isCountryCallingCodeLabel(label)) return fillPhoneCountryCodeSelect(combobox, answerText);
  scrollIntoViewCenter(combobox);
  combobox.focus();
  combobox.click();
  const listbox = await waitForSelectListbox(combobox, label);
  if (!listbox) {
    await collapseCombobox(combobox);
    return;
  }
  if (isCountryLabel(label)) {
    const countryOption = await fillGoogleCountryOption(listbox, answerText);
    if (countryOption) {
      await collapseCombobox(combobox);
      const stateCombobox = await waitForStateComboboxAfterCountry(combobox);
      const stateAnswer = String(debugWorkCountry?.state ?? "").trim();
      if (stateCombobox && stateAnswer && !isStateValueMatch(getComboboxSelectedText(stateCombobox), stateAnswer)) {
        const stateLabelNode = stateCombobox.closest('[jsname="wSASue"]') || stateCombobox.parentElement || stateCombobox;
        await fillSelectField({
          label: "State / province",
          type: FIELD_TYPE.SELECT,
          $label: stateLabelNode,
          $input: stateCombobox,
          options: []
        }, stateAnswer);
      }
      await delay(80);
      return;
    }
  }
  if (isStateProvinceLabel(label)) {
    const stateOption = await fillGoogleStateOption(listbox, answerText);
    if (stateOption) {
      await collapseCombobox(combobox);
      await delay(80);
      return;
    }
  }
  const normalizedAnswer = normalizeText(answerText);
  const targetText = normalizedAnswer;
  const getNormalizedOptionText = option => {
    const labelNode = option.querySelector('[jsname="K4r5Ff"]');
    const labelText = (labelNode?.textContent ?? "").trim();
    const fullText = (option.textContent ?? "").replace(/\s+/g, " ").trim();
    const dataValue = (option.getAttribute("data-value") ?? "").trim();
    return normalizeText(labelText || fullText || dataValue);
  };
  const isOptionMatch = (option, target) => {
    const optionText = getNormalizedOptionText(option);
    const dataValue = (option.getAttribute("data-value") ?? "").trim().toLowerCase();
    return !!target && (!!dataValue && dataValue === target || !!optionText && (optionText === target || !isCountryLabel(label) && !!isExactChoiceMatch(optionText, target)));
  };
  const isStateAndProvinceLabel = fieldLabel => (fieldLabel || "").toLowerCase().includes("state") && (fieldLabel || "").toLowerCase().includes("province");
  const findMatchingOption = (candidates, fieldLabel) => {
    let found = null;
    for (const candidate of candidates) if (isOptionMatch(candidate, targetText)) {
      found = candidate;
      break;
    }
    if (!found && fieldLabel && isStateAndProvinceLabel(fieldLabel) && targetText) {
      const stateCode = STATE_PROVINCE_NAME_TO_CODE[targetText];
      if (stateCode) for (const stateCandidate of candidates) {
        const candidateText = getNormalizedOptionText(stateCandidate);
        if (candidateText === stateCode || candidateText === stateCode.toUpperCase()) {
          found = stateCandidate;
          break;
        }
      }
    }
    return found;
  };
  const getOptionNodes = () => Array.from(listbox.querySelectorAll('[role="option"], li[role="option"], [data-value]'));
  const findScrollContainer = node => {
    if (node.scrollHeight > node.clientHeight + 2) return node;
    let ancestor = node.parentElement;
    let depth = 0;
    while (ancestor && depth < 6) {
      if (ancestor.scrollHeight > ancestor.clientHeight + 2) return ancestor;
      ancestor = ancestor.parentElement;
      depth++;
    }
    return node;
  };
  const scrollContainer = findScrollContainer(listbox);
  const scrollContainerBy = async (container, deltaY) => {
    try {
      container.dispatchEvent(new WheelEvent("wheel", {
        bubbles: true,
        cancelable: true,
        deltaY
      }));
    } catch (error) {}
    container.scrollTop = Math.max(0, Math.min(container.scrollHeight, container.scrollTop + deltaY));
    await delay(80);
  };
  const clickOption = async option => {
    try {
      option.scrollIntoView({
        block: "nearest",
        inline: "nearest"
      });
    } catch (error) {}
    const rect = option.getBoundingClientRect();
    const clientX = rect.left + Math.max(1, rect.width / 2);
    const clientY = rect.top + Math.max(1, rect.height / 2);
    const mouseEventInit = {
      bubbles: true,
      cancelable: true,
      clientX,
      clientY,
      view: window
    };
    try {
      option.dispatchEvent(new PointerEvent("pointerdown", {
        ...mouseEventInit,
        pointerType: "mouse"
      }));
      option.dispatchEvent(new MouseEvent("mousedown", mouseEventInit));
      option.dispatchEvent(new PointerEvent("pointerup", {
        ...mouseEventInit,
        pointerType: "mouse"
      }));
      option.dispatchEvent(new MouseEvent("mouseup", mouseEventInit));
      option.dispatchEvent(new MouseEvent("click", mouseEventInit));
    } catch (error) {}
    try {
      option.click();
    } catch (error) {}
    await delay(120);
  };
  const scrollToEstimatedPosition = async (container, labels, target) => {
    if (!labels.length) return;
    const normalizedLabels = labels.map(rawLabel => normalizeText(String(rawLabel ?? ""))).filter(normalizedLabel => normalizedLabel !== "");
    if (!normalizedLabels.length) return;
    const exactIndex = normalizedLabels.findIndex(normalizedLabel => normalizedLabel === target);
    const targetIndex = exactIndex >= 0 ? exactIndex : normalizedLabels.findIndex(normalizedLabel => isExactChoiceMatch(normalizedLabel, target));
    if (targetIndex < 0 || container.scrollHeight <= container.clientHeight) return;
    const scrollRatio = normalizedLabels.length <= 1 ? 0 : targetIndex / (normalizedLabels.length - 1);
    const targetScrollTop = Math.max(0, (container.scrollHeight - container.clientHeight) * scrollRatio);
    const scrollDelta = targetScrollTop - container.scrollTop;
    if (Math.abs(scrollDelta) > 2) await scrollContainerBy(container, scrollDelta);
  };
  let optionNodes = getOptionNodes();
  let matchedOption = findMatchingOption(optionNodes, label);
  if (!matchedOption && answerText.trim() !== "") {
    const ruleOptions = Array.isArray(rule.options) ? rule.options.map(ruleOption => String(ruleOption ?? "").trim()).filter(Boolean) : [];
    const renderedOptionTexts = optionNodes.map(optionNode => getNormalizedOptionText(optionNode)).filter(Boolean);
    const optionLabels = ruleOptions.length ? ruleOptions : renderedOptionTexts;
    await scrollToEstimatedPosition(scrollContainer, optionLabels, targetText);
    matchedOption = findMatchingOption(optionNodes = getOptionNodes(), label);
  }
  if (!matchedOption && answerText.trim() !== "") {
    for (const direction of [1, -1]) {
      if (matchedOption) break;
      if (direction < 0) {
        scrollContainer.scrollTop = Math.max(0, scrollContainer.scrollHeight - scrollContainer.clientHeight);
        await delay(80);
      }
      for (let step = 0; step < MAX_SCROLL_STEPS; step++) {
        const previousScrollTop = scrollContainer.scrollTop;
        const scrollStep = direction * (0.85 * (scrollContainer.clientHeight || 280));
        await scrollContainerBy(scrollContainer, scrollStep);
        if (Math.abs(scrollContainer.scrollTop - previousScrollTop) < 1 || (matchedOption = findMatchingOption(optionNodes = getOptionNodes(), label))) break;
      }
    }
  }
  try {
    if (matchedOption) await clickOption(matchedOption);
  } catch {} finally {
    await collapseCombobox(combobox);
  }
  await delay(80);
}
export async function fillCheckboxField(rule, answer) {
  const checkboxes = Array.from(rule.$checkboxs || []);
  const options = rule.options;
  const isCheckboxUsable = checkbox => !!checkbox && checkbox.isConnected !== false && !checkbox.disabled && !checkbox.matches?.(":disabled");
  if (checkboxes.length > 1 && options?.length) {
    const answers = Array.isArray(answer) ? answer : answer == null ? [] : [answer];
    const normalizedAnswers = answers.map(answerItem => String(answerItem ?? "").trim().toLowerCase());
    if (!normalizedAnswers.length || normalizedAnswers.some(answerText => !answerText)) return false;
    const optionLabels = checkboxes.map((checkbox, index) => String(options[index] ?? checkbox.value ?? "").trim().toLowerCase());
    if (checkboxes.some(checkbox => !isCheckboxUsable(checkbox)) || normalizedAnswers.some(answerText => !optionLabels.some(optionLabel => isExactChoiceMatch(optionLabel, answerText)))) return false;
    const desiredStates = optionLabels.map(optionLabel => normalizedAnswers.some(answerText => isExactChoiceMatch(optionLabel, answerText)));
    for (let i = 0; i < checkboxes.length; i++) if (checkboxes[i].checked !== desiredStates[i]) {
      checkboxes[i].click();
      await delay(100);
    }
    return checkboxes.every((checkbox, index) => isCheckboxUsable(checkbox) && checkbox.checked === desiredStates[index]);
  }
  const singleCheckbox = checkboxes[0] || rule.$input;
  if (!isCheckboxUsable(singleCheckbox)) return false;
  const firstAnswer = Array.isArray(answer) ? answer[0] : answer;
  if (firstAnswer == null) return false;
  const normalizedAnswer = String(firstAnswer).trim().toLowerCase();
  if (!["yes", "true", "1", "y", "no", "false", "0", "n"].includes(normalizedAnswer)) return false;
  const shouldCheck = ["yes", "true", "1", "y"].includes(normalizedAnswer);
  if (singleCheckbox.checked !== shouldCheck) {
    singleCheckbox.click();
    await delay(120);
  }
  return isCheckboxUsable(singleCheckbox) && singleCheckbox.checked === shouldCheck;
}
export async function fillRadioGroupFiled(rule, answer) {
  const firstAnswer = Array.isArray(answer) ? answer?.[0] : answer;
  if (firstAnswer == null) return false;
  const normalizedAnswer = String(firstAnswer).trim().toLowerCase();
  if (!normalizedAnswer) return false;
  const label = rule.label?.trim?.() ?? "";
  let radioGroup = null;
  if (label) {
    const radioGroups = document.querySelectorAll('[role="radiogroup"]');
    for (const group of radioGroups) {
      const groupNode = group;
      const groupAriaLabel = (groupNode.getAttribute("aria-label") ?? "").replace(/\s+/g, " ").trim();
      if (groupAriaLabel.toLowerCase() === label.toLowerCase()) {
        radioGroup = groupNode;
        break;
      }
    }
  }
  if (!radioGroup) radioGroup = rule.$radioParent || document.body;
  const radios = Array.from(radioGroup.querySelectorAll('input[type="radio"]'));
  const getRadioLabelText = radio => {
    if (!radio.id) return "";
    try {
      const escapedId = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(radio.id) : radio.id.replace(/["\\]/g, "\\$&");
      const labelNode = document.querySelector(`label[for="${escapedId}"]`);
      return (labelNode?.textContent ?? "").trim().toLowerCase();
    } catch {
      return "";
    }
  };
  const isRadioUsable = radio => !!radio && radio.isConnected !== false && !radio.disabled && !radio.matches?.(":disabled") && radio.getAttribute?.("aria-disabled") !== "true" && !radio.closest?.('[aria-disabled="true"]');
  const selectRadio = async radio => {
    if (!isRadioUsable(radio)) return false;
    if (isRadioUsable(radio) && radio.checked) return true;
    try {
      const radioWrapper = radio.closest('div[jscontroller="SU9Rsf"]') || radio.closest(".VfPpkd-GCYh9b");
      if (radioWrapper) simulateMouseClick(radioWrapper);else {
        let labelNode = null;
        if (radio.id) {
          const escapedId = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(radio.id) : radio.id.replace(/["\\]/g, "\\$&");
          labelNode = document.querySelector(`label[for="${escapedId}"]`);
        }
        if (labelNode) simulateMouseClick(labelNode);else simulateMouseClick(radio);
      }
      for (let attempt = 0; attempt < 6; attempt++) {
        await delay(80);
        if (isRadioUsable(radio) && radio.checked) return true;
      }
      if (!isRadioUsable(radio)) return false;
      try {
        radio.checked = true;
        radio.dispatchEvent(new Event("change", {
          bubbles: true
        }));
      } catch {}
      await delay(80);
      return isRadioUsable(radio) && radio.checked;
    } catch (error) {
      return false;
    }
  };
  const matchedRadio = findExactChoice(radios, normalizedAnswer, getRadioLabelText, radio => radio.value);
  if (matchedRadio?.checked) return isRadioUsable(matchedRadio);
  if (await selectRadio(matchedRadio)) return isRadioUsable(matchedRadio) && matchedRadio.checked === true;
  const isYes = /^(yes|y|true|1)$/.test(normalizedAnswer);
  const isNo = /^(no|n|false|0)$/.test(normalizedAnswer);
  const isNotSure = /^(not sure|notsure|3)$/.test(normalizedAnswer);
  if (isYes) {
    const yesRadio = radios.find(radio => (radio.value ?? "").trim() === "1") ?? radios.find(radio => isExactChoiceMatch(getRadioLabelText(radio), "yes"));
    if (yesRadio?.checked) return isRadioUsable(yesRadio);
    if (await selectRadio(yesRadio)) return isRadioUsable(yesRadio) && yesRadio.checked === true;
  }
  if (isNo) {
    const noRadio = radios.find(radio => (radio.value ?? "").trim() === "2") ?? radios.find(radio => isExactChoiceMatch(getRadioLabelText(radio), "no"));
    if (noRadio?.checked) return isRadioUsable(noRadio);
    if (await selectRadio(noRadio)) return isRadioUsable(noRadio) && noRadio.checked === true;
  }
  if (isNotSure) {
    const notSureRadio = radios.find(radio => (radio.value ?? "").trim() === "3") ?? radios.find(radio => isExactChoiceMatch(getRadioLabelText(radio), "not sure"));
    if (notSureRadio?.checked) return isRadioUsable(notSureRadio);
    if (await selectRadio(notSureRadio)) return isRadioUsable(notSureRadio) && notSureRadio.checked === true;
  }
  return false;
}
export async function removeResume() {
  const removeButtonNode = document.querySelector('button[jsname="w2GZgc"]') || document.querySelector('button[aria-label="Remove resume"]');
  const removeButton = removeButtonNode as HTMLButtonElement;
  if (removeButton && isElementVisible(removeButton) && !removeButton.disabled) try {
    simulateMouseClick(removeButton);
    await delay(500);
  } catch {}
}
function findResumeSection() {
  const profileResumeSection = document.querySelector('div[data-qa="using-careers-profile-editor"] div[jsname="Fnp2gb"]') ?? document.querySelector('div[jsname="CNN6Ub"] div[jsname="Fnp2gb"]');
  if (profileResumeSection && isElementVisible(profileResumeSection)) return profileResumeSection;
  const sections = document.querySelectorAll(".PukFX");
  for (const section of sections) {
    const heading = section.querySelector("h2.yEACXb");
    if (heading && /r[e\u00e9]sum[e\u00e9]/i.test((heading.textContent ?? "").trim())) return section;
  }
  return document.querySelector("h2.yEACXb")?.closest(".PukFX") ?? null;
}
function findResumeAutofillCheckbox(root = null) {
  const scope = root ?? findResumeSection() ?? document.body;
  const autofillCheckbox = scope.querySelector('input[type="checkbox"][value="autofill"]');
  if (autofillCheckbox) return autofillCheckbox;
  const checkboxes = scope.querySelectorAll(`input[type="checkbox"][jsname="${MATERIAL_INPUT_JSNAME}"]`);
  for (const checkbox of checkboxes) {
    const containerText = (checkbox.closest("div")?.textContent ?? "").toLowerCase();
    if (containerText.includes("fill out your application") && (containerText.includes("résumé") || containerText.includes("resume"))) return checkbox;
  }
  return null;
}
async function setCheckboxChecked(checkbox, shouldCheck) {
  try {
    if (!!checkbox.checked === shouldCheck) return;
    try {
      const clickTarget = checkbox.closest('[jsname="ij0uRe"]') || checkbox.closest("label") || checkbox.parentElement || checkbox;
      simulateMouseClick(clickTarget);
      await delay(120);
      if (!!checkbox.checked === shouldCheck) return;
    } catch {}
    const nativeCheckedSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "checked")?.set;
    try {
      if (nativeCheckedSetter) nativeCheckedSetter.call(checkbox, shouldCheck);else checkbox.checked = shouldCheck;
    } catch {
      checkbox.checked = shouldCheck;
    }
    const valueTracker = checkbox?._valueTracker;
    if (valueTracker?.setValue) try {
      valueTracker.setValue(shouldCheck ? "true" : "false");
    } catch {}
    checkbox.dispatchEvent(new Event("input", {
      bubbles: true,
      composed: true
    }));
    checkbox.dispatchEvent(new Event("change", {
      bubbles: true,
      composed: true
    }));
    await delay(80);
  } catch {}
}
async function uncheckResumeAutofillCheckbox(root = null) {
  const autofillCheckbox = findResumeAutofillCheckbox(root);
  if (autofillCheckbox) await setCheckboxChecked(autofillCheckbox, false);
}
function collectFileInputs(root) {
  const fileInputs = [];
  for (const selector of RESUME_FILE_INPUT_SELECTORS) {
    const nodes = root.querySelectorAll?.(selector) ?? [];
    for (const node of nodes) {
      const input = node;
      if (input?.type === "file") fileInputs.push(input);
    }
  }
  return fileInputs;
}
function* walkFileInputsDeep(root) {
  for (const fileInput of collectFileInputs(root)) yield fileInput;
  const container = root === document ? document.body : root;
  const allNodes = container.querySelectorAll?.("*") ?? [];
  for (const node of allNodes) {
    const shadowRoot = node.shadowRoot;
    if (shadowRoot) yield* walkFileInputsDeep(shadowRoot);
  }
}
function findResumeFileInput(root = null) {
  const scope = root ?? findResumeSection() ?? document.body;
  for (const fileInput of walkFileInputsDeep(scope)) return fileInput;
  if (scope === document.body) return null;
  for (const documentFileInput of walkFileInputsDeep(document)) return documentFileInput;
  return null;
}
function simulateMouseClick(target) {
  scrollIntoViewCenter(target);
  target.focus();
  const rect = target.getBoundingClientRect();
  const clientX = rect.left + rect.width / 2;
  const clientY = rect.top + rect.height / 2;
  const mouseEventInit = {
    bubbles: true,
    cancelable: true,
    view: window,
    clientX,
    clientY
  };
  target.dispatchEvent(new MouseEvent("mousedown", mouseEventInit));
  target.dispatchEvent(new MouseEvent("mouseup", mouseEventInit));
  target.dispatchEvent(new MouseEvent("click", mouseEventInit));
}
async function clickResumeUploadButton(section) {
  const uploadButtonNode = section.querySelector('button[jsname="tyfiuf"]') ?? section.querySelector('button[aria-label*="Upload résumé"]') ?? section.querySelector('button[aria-label*="Browse for résumé"]');
  if (!uploadButtonNode || !isElementVisible(uploadButtonNode)) return;
  const uploadButton = uploadButtonNode;
  try {
    simulateMouseClick(uploadButton);
    await delay(500);
  } catch (error) {
    try {
      uploadButton.click();
      await delay(500);
    } catch (clickError) {}
  }
}
function findMyComputerMenuItem(root) {
  const computerItem = root.querySelector('li[data-action="nRnv8d"]');
  if (computerItem && isElementVisible(computerItem)) return computerItem;
  const menuItem = Array.from(root.querySelectorAll('[role="menuitem"]')).find(item => (item.textContent ?? "").trim() === "My computer");
  return menuItem && isElementVisible(menuItem) ? menuItem : null;
}
async function openResumeUploadFromComputer(section) {
  const uploadButton = section.querySelector('button[jsname="tyfiuf"]') ?? section.querySelector('button[aria-label*="Upload résumé"]') ?? section.querySelector('button[aria-label*="Browse for résumé"]');
  const clickUploadButton = async () => {
    if (uploadButton && isElementVisible(uploadButton)) try {
      simulateMouseClick(uploadButton);
    } catch (error) {
      uploadButton.click();
    }
    await delay(400);
  };
  await clickResumeUploadButton(section);
  await delay(300);
  let computerMenuItem = findMyComputerMenuItem(section) ?? findMyComputerMenuItem(document);
  if (!computerMenuItem && uploadButton) {
    await clickUploadButton();
    for (let attempt = 0; attempt < 10 && (await delay(150), !(computerMenuItem = findMyComputerMenuItem(section) ?? findMyComputerMenuItem(document))); attempt++);
  }
  if (computerMenuItem) try {
    simulateMouseClick(computerMenuItem);
    await delay(400);
  } catch (error) {
    try {
      computerMenuItem.click();
      await delay(400);
    } catch (clickError) {}
  }
}
async function waitForResumeUploaded() {
  const uploadedIndicator = await getTargetOrTimeout(() => {
    const removeButton = document.querySelector('button[jsname="w2GZgc"]');
    if (removeButton && isElementVisible(removeButton)) return removeButton;
    const uploadedFileNode = document.querySelector(".hTZttd") ?? document.querySelector(".MDVGcb");
    if (uploadedFileNode && isElementVisible(uploadedFileNode)) return uploadedFileNode;
    const resumePreviewNode = document.querySelector(".IPeaYc") ?? document.querySelector(".RvdIu");
    return resumePreviewNode && isElementVisible(resumePreviewNode) ? resumePreviewNode : null;
  }, () => false, 100);
  if (uploadedIndicator) await delay(200);
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  await removeResume();
  await delay(300);
  await uncheckResumeAutofillCheckbox();
  const resumeSection = findResumeSection();
  if (!resumeSection) return false;
  let dataTransfer = null;
  try {
    dataTransfer = await fetchPdfAsBlob(resumeInfo);
  } catch (error) {
    return false;
  }
  const fileInput = findResumeFileInput(resumeSection);
  if (fileInput) {
    await uploadFiles(fileInput, dataTransfer, updateFieldRequiredStatus, updateFilledProgress, "Resume/CV");
    dataTransfer = null;
    await waitForResumeUploaded();
    return true;
  }
  const dropZone = resumeSection.querySelector('[jsaction*="drop:"]');
  if (dropZone) {
    scrollIntoViewCenter(dropZone);
    const dragEventInit = {
      bubbles: true,
      cancelable: true,
      dataTransfer
    };
    dropZone.dispatchEvent(new DragEvent("dragenter", dragEventInit));
    dropZone.dispatchEvent(new DragEvent("dragover", dragEventInit));
    dropZone.dispatchEvent(new DragEvent("drop", dragEventInit));
    dataTransfer = null;
    updateFieldRequiredStatus({
      label: "Resume/CV",
      required: true
    });
    updateFilledProgress("Resume/CV");
  } else {
    const sourceInput = document.createElement("input");
    sourceInput.type = "file";
    sourceInput.id = SOURCE_INPUT_ID;
    sourceInput.style.display = "none";
    sourceInput.files = dataTransfer.files;
    document.body.appendChild(sourceInput);
    dataTransfer = null;
    try {
      await sendToBackground({
        name: "interceptFileInputClick"
      });
    } catch (error) {
      sourceInput.remove();
      return false;
    }
    await openResumeUploadFromComputer(resumeSection);
    await delay(1000);
    const leftoverInput = document.getElementById(SOURCE_INPUT_ID);
    if (leftoverInput) {
      leftoverInput.remove();
      return false;
    }
    updateFieldRequiredStatus({
      label: "Resume/CV",
      required: true
    });
    updateFilledProgress("Resume/CV");
  }
  await waitForResumeUploaded();
  return true;
}
export async function addHigherEducationDegreeSection(targetCount) {
  if (!targetCount || targetCount <= 0) return;
  const educationSection = findHigherEducationSection(document.body);
  if (!educationSection) return;
  const getDegreeCount = async () => (await getHigherEducationRules()).length;
  let currentCount = await getDegreeCount();
  for (let clickAttempt = 0; clickAttempt < MAX_CLICKS && currentCount < targetCount; clickAttempt++) {
    const addDegreeButton = educationSection.querySelector('button[jsname="nyYKid"]');
    if (!addDegreeButton || !isElementVisible(addDegreeButton)) break;
    try {
      simulateMouseClick(addDegreeButton);
    } catch (error) {
      break;
    }
    for (let pollAttempt = 0; pollAttempt < MAX_POLLS; pollAttempt++) {
      await delay(120);
      const newCount = await getDegreeCount();
      if (newCount > currentCount) {
        currentCount = newCount;
        break;
      }
    }
  }
}
export function getDefaultEmailFromPage(root) {
  const emailInputs = root.querySelectorAll('input[aria-label="Email address"]');
  for (let i = 0; i < emailInputs.length; i++) {
    const emailInput = emailInputs[i];
    if (emailInput && isElementVisible(emailInput)) {
      const email = (emailInput.value ?? "").trim();
      if (email) return email;
    }
  }
  return "";
}
function findAdditionalEmailList(root) {
  const lists = root.querySelectorAll("ul.ikelgc");
  for (let i = 0; i < lists.length; i++) {
    const list = lists[i];
    const container = list.closest("div.rbgmcb");
    const addEmailButton = container?.querySelector('button[aria-label="ADD ANOTHER EMAIL"]') || container?.querySelector('button[jsname="OE1plb"]');
    if (addEmailButton && isElementVisible(addEmailButton)) return list;
  }
  return null;
}
function findVisibleInputByAriaLabel(root, ariaLabel) {
  const inputs = root.querySelectorAll(`input[aria-label="${ariaLabel}"]`);
  for (let i = 0; i < inputs.length; i++) {
    const input = inputs[i];
    if (!input || input.disabled || input.hasAttribute("readonly")) continue;
    const rect = input.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0 || input.offsetParent !== null) return input;
  }
  return null;
}
export async function removeExcessAdditionalEmailSlots(root, keepCount) {
  const emailList = findAdditionalEmailList(root);
  if (!emailList) return;
  let slotCount = emailList.querySelectorAll("li.eaK5Pc").length;
  while (slotCount > keepCount) {
    const slots = emailList.querySelectorAll("li.eaK5Pc");
    const lastSlot = slots[slots.length - 1];
    const deleteButton = lastSlot.querySelector('button[jsname="O5Q14"]') || lastSlot.querySelector('button[aria-label="Delete email"]');
    if (!deleteButton) break;
    try {
      simulateMouseClick(deleteButton);
      await delay(280);
      slotCount = emailList.querySelectorAll("li.eaK5Pc").length;
    } catch (error) {
      break;
    }
  }
}
export async function removeExcessAdditionalPhoneSlots(root, additionalCount) {
  const phoneList = root.querySelector("ul.DGl2rc");
  if (!phoneList) return;
  const targetSlotCount = 1 + additionalCount;
  let slotCount = phoneList.querySelectorAll("li.TFPj6d").length;
  while (slotCount > targetSlotCount) {
    const slots = phoneList.querySelectorAll("li.TFPj6d");
    const lastSlot = slots[slots.length - 1];
    const deleteButton = lastSlot.querySelector('button[aria-label="Delete phone number"]') || lastSlot.querySelector('button[jsname="MSc2Zd"]');
    if (!deleteButton || !isElementVisible(deleteButton)) break;
    try {
      simulateMouseClick(deleteButton);
      await delay(200);
      slotCount = phoneList.querySelectorAll("li.TFPj6d").length;
    } catch (error) {
      break;
    }
  }
}
export async function ensureAdditionalEmailSlots(root, targetCount) {
  if (targetCount <= 0) return;
  const emailList = findAdditionalEmailList(root);
  if (!emailList) return;
  const container = emailList.closest("div.rbgmcb");
  const addEmailButton = container?.querySelector('button[aria-label="ADD ANOTHER EMAIL"]') || container?.querySelector('button[jsname="OE1plb"]') || root.querySelector('button[aria-label="ADD ANOTHER EMAIL"]') || root.querySelector('button[jsname="OE1plb"]');
  if (!addEmailButton || !isElementVisible(addEmailButton)) return;
  let slotCount = emailList.querySelectorAll("li.eaK5Pc").length;
  while (slotCount < targetCount) try {
    simulateMouseClick(addEmailButton);
    await delay(220);
    slotCount = emailList.querySelectorAll("li.eaK5Pc").length;
  } catch (error) {
    break;
  }
  emailList.querySelectorAll("li.eaK5Pc").length;
}
export async function waitForAdditionalEmailInputsReady(root, emailCount, timeoutMs = 1500) {
  if (!emailCount || emailCount <= 0) return;
  const deadline = Date.now() + timeoutMs;
  const isEmailInputReady = index => {
    const ariaLabel = `Additional email address ${index}`;
    return !!findVisibleInputByAriaLabel(root, ariaLabel);
  };
  while (Date.now() < deadline) {
    let areAllReady = true;
    for (let i = 1; i <= emailCount; i++) if (!isEmailInputReady(i)) {
      areAllReady = false;
      break;
    }
    if (areAllReady) return;
    await delay(80);
  }
}
export async function retryFillAdditionalEmailsIfNeeded(root, answers, emailCount) {
  if (emailCount && !(emailCount <= 0)) for (let i = 1; i <= emailCount; i++) {
    const ariaLabel = `Additional email address ${i}`;
    const expectedEmail = String(answers?.[ariaLabel] ?? "").trim();
    if (!expectedEmail) continue;
    const emailInput = findVisibleInputByAriaLabel(root, ariaLabel);
    if (!emailInput) continue;
    const currentValue = (emailInput.value ?? "").trim();
    if (!currentValue || currentValue.toLowerCase() !== expectedEmail.toLowerCase()) try {
      await delay(250);
      await fillInputTextField(emailInput, expectedEmail, undefined);
    } catch {}
  }
}
export async function ensureAdditionalPhoneSlots(root, additionalCount) {
  if (additionalCount <= 0) return;
  const phoneList = root.querySelector("ul.DGl2rc");
  if (!phoneList) return;
  const addPhoneButton = root.querySelector('button[aria-label="ADD ANOTHER PHONE"]') || root.querySelector('button[jsname="Avlt0d"]');
  if (!addPhoneButton || !isElementVisible(addPhoneButton)) return;
  const targetSlotCount = additionalCount + 1;
  let slotCount = phoneList.querySelectorAll("li.TFPj6d").length;
  while (slotCount < targetSlotCount) try {
    simulateMouseClick(addPhoneButton);
    await delay(180);
    slotCount = phoneList.querySelectorAll("li.TFPj6d").length;
  } catch (error) {
    break;
  }
}
async function clearInputByAriaLabel(root, ariaLabel) {
  try {
    const input = root.querySelector(`input[jsname="${MATERIAL_INPUT_JSNAME}"][aria-label="${ariaLabel}"]`);
    if (!input || (input.value ?? "").trim() === "") return;
    await fillInputTextField(input, "", undefined);
    await delay(80);
  } catch {}
}
export async function resetFormBaselineBeforeFetch(root) {
  await removeExcessAdditionalEmailSlots(root, 0);
  await delay(150);
  await removeExcessAdditionalPhoneSlots(root, 0);
  await delay(150);
  await uncheckResumeAutofillCheckbox(root);
  await clearInputByAriaLabel(root, "Middle name");
  await clearSelectedComboboxes(root);
}
async function clearSelectedComboboxes(root) {
  const comboboxes = Array.from(root.querySelectorAll('[role="combobox"][jsname="oYxtQd"]'));
  for (const combobox of comboboxes) {
    if (!isElementVisible(combobox) || combobox.disabled || combobox.getAttribute("aria-disabled") === "true") continue;
    const fieldWrapper = combobox.closest('[jsname="wSASue"]') || combobox.parentElement;
    if (!fieldWrapper) continue;
    const labelNode = fieldWrapper.querySelector('[jsname="V67aGc"]');
    const label = (labelNode?.textContent ?? "").replace(/\s+/g, " ").trim().toLowerCase();
    const selectedTextNode = fieldWrapper.querySelector('[jsname="Fb0Bif"]');
    const selectedText = (selectedTextNode?.textContent ?? "").trim();
    if (!selectedText) continue;
    const scope = combobox.closest("li.TFPj6d") || combobox.closest("div.rbgmcb") || combobox.closest('[jsname="wSASue"]') || fieldWrapper;
    const hasPhoneInput = Array.from(scope.querySelectorAll(`input[jsname="${MATERIAL_INPUT_JSNAME}"][aria-label]`)).some(input => {
      if (!isElementVisible(input)) return false;
      const ariaLabel = (input.getAttribute("aria-label") ?? "").toLowerCase();
      return ariaLabel.includes("phone");
    });
    if (!selectedText.includes("+") || !hasPhoneInput) try {
      scrollIntoViewCenter(combobox);
      combobox.focus();
      combobox.click();
      await delay(200);
      const listbox = await waitForSelectListbox(combobox, label);
      if (listbox) {
        const emptyOption = listbox.querySelector('[role="option"][data-value=""]');
        if (emptyOption) {
          emptyOption.click();
          await delay(100);
        }
      }
      await collapseCombobox(combobox);
      await delay(50);
    } catch {
      await collapseCombobox(combobox);
    }
  }
}
function findWorkExperienceList(section) {
  return section.querySelector('ul:has(input[debugid="work-experience-city-input"])');
}
function getWorkExperienceItems(section) {
  const list = findWorkExperienceList(section);
  return list ? Array.from(list.querySelectorAll(":scope > li")) : [];
}
export async function ensureWorkExperienceJobSlots(section, targetCount) {
  if (!targetCount || targetCount <= 0) return;
  const getJobCount = () => getWorkExperienceItems(section).length;
  const findAddJobButton = () => {
    const buttons = Array.from(section.querySelectorAll('button[jsname="fVz3ib"], button[aria-label="ADD ANOTHER JOB"]'));
    for (let i = buttons.length - 1; i >= 0; i--) {
      const button = buttons[i];
      if (!button?.isConnected || !isElementVisible(button)) continue;
      const isDisabled = button.disabled || button.getAttribute("aria-disabled") === "true";
      if (!isDisabled) return button;
    }
    return null;
  };
  let currentCount = getJobCount();
  let remaining = Math.max(0, targetCount - currentCount);
  const addJobButton = findAddJobButton();
  if (!addJobButton || !isElementVisible(addJobButton)) return;
  for (let clickAttempt = 0; clickAttempt < MAX_CLICKS && remaining > 0; clickAttempt++) {
    const currentAddButton = findAddJobButton();
    if (!currentAddButton) break;
    try {
      simulateMouseClick(currentAddButton);
    } catch (error) {
      break;
    }
    for (let pollAttempt = 0; pollAttempt < MAX_POLLS; pollAttempt++) {
      await delay(120);
      const newCount = getJobCount();
      if (newCount > currentCount) {
        remaining = Math.max(0, targetCount - (currentCount = newCount));
        break;
      }
    }
  }
}
export async function removeExcessWorkExperienceSlots(section, keepCount) {
  const getJobItems = () => getWorkExperienceItems(section);
  let jobCount = getJobItems().length;
  while (jobCount > keepCount) {
    const jobItems = getJobItems();
    const lastJob = jobItems[jobItems.length - 1];
    const removeButton = lastJob?.querySelector('button[jsname="ZDV2Ke"]') || lastJob?.querySelector('button[aria-label="REMOVE THIS JOB"]');
    if (!removeButton || !isElementVisible(removeButton)) break;
    try {
      simulateMouseClick(removeButton);
      await delay(200);
      jobCount = getJobItems().length;
    } catch (error) {
      break;
    }
  }
}
export async function syncWorkExperienceSlots(root, jobCount) {
  const workExperienceSection = findWorkExperienceSection(root);
  if (workExperienceSection) {
    await removeExcessWorkExperienceSlots(workExperienceSection, jobCount);
    await delay(150);
    if (jobCount > 0) {
      await ensureWorkExperienceJobSlots(workExperienceSection, jobCount);
      await delay(150);
    }
  }
}
export async function syncContactAdditionalSlots(root, emailCount, phoneCount) {
  await removeExcessAdditionalEmailSlots(root, 0);
  await delay(150);
  await removeExcessAdditionalPhoneSlots(root, 0);
  await delay(150);
  if (emailCount > 0) {
    await ensureAdditionalEmailSlots(root, emailCount);
    await delay(150);
  }
  if (phoneCount > 0) {
    await ensureAdditionalPhoneSlots(root, phoneCount);
    await delay(150);
  }
}
export async function preFillForm() {
  const mainForm = findMainForm();
  const root = mainForm || document.body;
  for (let pass = 0; pass < MAX_PASSES; pass++) {
    const removeButtons = Array.from(root.querySelectorAll(REMOVE_BUTTON_SELECTOR)).filter(node => {
      const button = node as HTMLButtonElement;
      return isElementVisible(button) && !button.disabled && button.getAttribute("aria-disabled") !== "true";
    });
    if (removeButtons.length === 0) break;
    for (let i = removeButtons.length - 1; i >= 0; i--) {
      const removeButton = removeButtons[i];
      if (removeButton?.isConnected) try {
        simulateMouseClick(removeButton);
        await delay(30);
      } catch {}
    }
    await delay(60);
  }
  try {
    root.scrollIntoView({
      block: "start",
      inline: "nearest"
    });
  } catch {}
  await delay(200);
  try {
    const scroller = document.scrollingElement || document.documentElement;
    const maxScrollTop = scroller.scrollHeight - scroller.clientHeight;
    for (let step = 0; step <= 4; step++) {
      scroller.scrollTop = Math.floor(maxScrollTop * step / 4);
      await delay(150);
    }
    for (let reverseStep = 4; reverseStep >= 0; reverseStep--) {
      scroller.scrollTop = Math.floor(maxScrollTop * reverseStep / 4);
      await delay(100);
    }
  } catch {}
  await delay(150);
}
export function clickSubmitButton(submitXpath) {
  if (!submitXpath) return;
  const submitButton = getFirstOrderedNodeSafe(submitXpath, document) as HTMLButtonElement;
  if (submitButton && !submitButton.disabled) submitButton.click();
}
async function blurFormsField(container) {
  if (container) {
    container.click();
    await delay(50);
  }
  document.body.click();
  await delay(150);
}
export async function fillFormsRadioGroup(rule, answer) {
  const firstAnswer = Array.isArray(answer) ? answer?.[0] : answer;
  if (firstAnswer == null) return;
  const answerText = String(firstAnswer).trim();
  const radioParent = rule.$radioParent || document.body;
  const radios = Array.from(radioParent.querySelectorAll('[role="radio"]'));
  if (!answerText) {
    const hasCheckedRadio = radios.some(radio => radio.getAttribute("aria-checked") === "true");
    if (hasCheckedRadio) {
      const clearSelectionButton = radioParent.querySelector('[jsname="CeL6Qc"]');
      if (clearSelectionButton) {
        scrollIntoViewCenter(clearSelectionButton);
        clearSelectionButton.click();
        await delay(120);
      }
    }
    return;
  }
  const normalizedAnswer = answerText.toLowerCase();
  const alreadySelectedRadio = radios.find(radio => radio.getAttribute("aria-checked") === "true" && (radio.getAttribute("data-value") || radio.getAttribute("aria-label") || "").trim().toLowerCase() === normalizedAnswer);
  if (alreadySelectedRadio) return;
  const clickRadio = async radio => {
    if (!radio) return false;
    const clickTarget = radio.closest("label") || radio;
    scrollIntoViewCenter(clickTarget);
    clickTarget.click();
    await delay(120);
    return true;
  };
  const exactRadio = radios.find(radio => {
    const dataValue = (radio.getAttribute("data-value") || "").trim().toLowerCase();
    const ariaLabel = (radio.getAttribute("aria-label") || "").trim().toLowerCase();
    return dataValue === normalizedAnswer || ariaLabel === normalizedAnswer;
  });
  if (await clickRadio(exactRadio)) return;
  const fuzzyRadio = radios.find(radio => {
    const dataValue = (radio.getAttribute("data-value") || "").trim().toLowerCase();
    const ariaLabel = (radio.getAttribute("aria-label") || "").trim().toLowerCase();
    return isExactChoiceMatch(dataValue, normalizedAnswer) || isExactChoiceMatch(ariaLabel, normalizedAnswer);
  });
  if (await clickRadio(fuzzyRadio)) return;
  const isYes = /^(yes|y|true|1)$/.test(normalizedAnswer);
  const isNo = /^(no|n|false|0)$/.test(normalizedAnswer);
  if (isYes) {
    const yesRadio = radios.find(radio => (radio.getAttribute("data-value") || "").trim().toLowerCase() === "yes" || (radio.getAttribute("aria-label") || "").trim().toLowerCase() === "yes");
    if (await clickRadio(yesRadio)) return;
  }
  if (isNo) {
    const noRadio = radios.find(radio => (radio.getAttribute("data-value") || "").trim().toLowerCase() === "no" || (radio.getAttribute("aria-label") || "").trim().toLowerCase() === "no");
    if (await clickRadio(noRadio)) return;
  }
  await blurFormsField(radioParent);
}
export async function fillFormsCheckbox(rule, answer) {
  const group = rule.$checkboxs && rule.$checkboxs[0]?.closest('[role="group"], [role="list"]') || document.body;
  const checkboxes = Array.from(group.querySelectorAll('[role="checkbox"]'));
  if (checkboxes.length === 0) return;
  const selectedValues = new Set();
  const answers = Array.isArray(answer) ? answer : answer == null ? [] : [answer];
  for (const answerItem of answers) {
    const answerText = String(answerItem ?? "").trim();
    if (answerText) selectedValues.add(answerText.toLowerCase());
  }
  for (const checkbox of checkboxes) {
    const optionValue = (checkbox.getAttribute("data-value") || checkbox.getAttribute("aria-label") || "").trim().toLowerCase();
    const isChecked = checkbox.getAttribute("aria-checked") === "true";
    const shouldCheck = selectedValues.has(optionValue);
    if (shouldCheck && !isChecked) {
      const clickTarget = checkbox.closest("label") || checkbox;
      scrollIntoViewCenter(clickTarget);
      clickTarget.click();
      await delay(100);
    } else if (!shouldCheck && isChecked) {
      const uncheckTarget = checkbox.closest("label") || checkbox;
      scrollIntoViewCenter(uncheckTarget);
      uncheckTarget.click();
      await delay(100);
    }
  }
  await blurFormsField(group);
}
export async function fillFormsSelect(rule, answer) {
  const firstAnswer = Array.isArray(answer) ? answer?.[0] : answer;
  if (firstAnswer == null) return;
  const answerText = String(firstAnswer).trim();
  if (!answerText) return;
  const normalizedAnswer = answerText.toLowerCase();
  const selectNode = rule.$input;
  if (!selectNode) return;
  scrollIntoViewCenter(selectNode);
  selectNode.click();
  await delay(300);
  const options = Array.from(selectNode.querySelectorAll('[role="option"], [data-value]'));
  const matchedOption = options.find(option => {
    const dataValue = (option.getAttribute("data-value") || "").trim().toLowerCase();
    const optionText = (option.textContent || "").trim().toLowerCase();
    return dataValue === normalizedAnswer || optionText === normalizedAnswer;
  }) || options.find(option => {
    const dataValue = (option.getAttribute("data-value") || "").trim().toLowerCase();
    const optionText = (option.textContent || "").trim().toLowerCase();
    return isExactChoiceMatch(dataValue, normalizedAnswer) || isExactChoiceMatch(optionText, normalizedAnswer);
  });
  if (matchedOption) {
    matchedOption.click();
    await delay(150);
  }
  await blurFormsField(selectNode);
}
function closeFormsPickerDialog() {
  const dialogs = document.querySelectorAll("div.picker-dialog");
  for (const node of dialogs) {
    const dialog = node as HTMLElement;
    if (dialog.style.display === "none") continue;
    try {
      const iframe = dialog.querySelector("iframe");
      const closeButton = iframe?.contentDocument?.querySelector<HTMLButtonElement>("button[jsname=\"IYtByb\"], button[aria-label*=\"Close\"]" /*zh*/);
      if (closeButton) {
        closeButton.click();
        return;
      }
    } catch {}
    dialog.style.display = "none";
    const backdrop = dialog.previousElementSibling as HTMLElement;
    if (backdrop?.classList.contains("XKSfm-Sx9Kwc-xJ5Hnf")) backdrop.style.display = "none";
    const backdropIframe = backdrop?.previousElementSibling as HTMLIFrameElement;
    if (backdropIframe?.tagName === "IFRAME") backdropIframe.style.display = "none";
  }
}
export async function uploadFormsResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress, updateMissedProgress) {
  let dataTransfer;
  const questionBlocks = document.querySelectorAll('div[jsname="WsjYwc"], div.geS5n');
  let uploadBlock = null;
  for (const block of questionBlocks) if (block.querySelector("div.bj084d")) {
    uploadBlock = block;
    break;
  }
  if (!uploadBlock) return false;
  updateFieldRequiredStatus({
    label: "Resume/CV",
    required: true
  });
  const reportMissed = () => {
    updateMissedProgress?.("Resume/CV");
    return false;
  };
  const fileList = uploadBlock.querySelector('div[role="list"][jsname="kTlJSc"]');
  if (fileList && fileList.children.length > 0) {
    const removeFileButtons = Array.from(fileList.querySelectorAll('div[role="button"][jsname="f8vM4b"]'));
    for (const removeFileButton of removeFileButtons) {
      scrollIntoViewCenter(removeFileButton);
      removeFileButton.click();
      await delay(300);
    }
    for (let attempt = 0; attempt < 20 && fileList.children.length !== 0; attempt++) await delay(300);
    if (fileList.children.length > 0) return reportMissed();
  }
  try {
    dataTransfer = await fetchPdfAsBlob(resumeInfo);
  } catch (error) {
    return reportMissed();
  }
  const addFileButton = uploadBlock.querySelector('div[role="button"][jsname="mWZCyf"]') ?? uploadBlock.querySelector('div[role="button"]');
  if (!addFileButton) return reportMissed();
  scrollIntoViewCenter(addFileButton);
  const rect = addFileButton.getBoundingClientRect();
  const clientX = rect.left + rect.width / 2;
  const clientY = rect.top + rect.height / 2;
  const mouseEventInit = {
    bubbles: true,
    cancelable: true,
    view: window,
    clientX,
    clientY
  };
  addFileButton.dispatchEvent(new MouseEvent("mousedown", mouseEventInit));
  addFileButton.dispatchEvent(new MouseEvent("mouseup", mouseEventInit));
  addFileButton.dispatchEvent(new MouseEvent("click", mouseEventInit));
  let pickerIframe = null;
  for (let attempt = 0; attempt < 20; attempt++) {
    await delay(500);
    const dialogs = document.querySelectorAll("div.picker-dialog");
    for (const node of dialogs) {
      const dialog = node as HTMLElement;
      if (dialog.style.display === "none" || dialog.getAttribute("aria-hidden") === "true") continue;
      const iframe = dialog.querySelector('iframe[src*="docs.google.com/picker"]');
      if (iframe) {
        pickerIframe = iframe;
        break;
      }
    }
    if (pickerIframe) break;
  }
  if (!pickerIframe) return reportMissed();
  let pickerDocument = null;
  let pickerFileInput = null;
  for (let attempt = 0; attempt < 30; attempt++) {
    await delay(500);
    try {
      if ((pickerDocument = pickerIframe.contentDocument) && (pickerFileInput = pickerDocument.querySelector('input[type="file"]'))) break;
    } catch (error) {
      break;
    }
  }
  if (!pickerFileInput || !pickerDocument) {
    closeFormsPickerDialog();
    return reportMissed();
  }
  try {
    pickerFileInput.files = dataTransfer.files;
    pickerFileInput.dispatchEvent(new Event("change", {
      bubbles: true
    }));
  } catch {}
  let isUploaded = false;
  for (let attempt = 0; attempt < 10; attempt++) {
    await delay(500);
    const uploadedList = uploadBlock.querySelector('div[role="list"][jsname="kTlJSc"]');
    if (uploadedList && uploadedList.children.length > 0) {
      isUploaded = true;
      break;
    }
  }
  if (!isUploaded) {
    try {
      pickerDocument.getElementById(SOURCE_INPUT_ID)?.remove();
      const sourceInput = pickerDocument.createElement("input");
      sourceInput.type = "file";
      sourceInput.id = SOURCE_INPUT_ID;
      sourceInput.style.display = "none";
      sourceInput.files = dataTransfer.files;
      pickerDocument.body.appendChild(sourceInput);
    } catch {}
    try {
      await sendToBackground({
        name: "interceptFileInputClick",
        body: {
          allFrames: true
        }
      });
    } catch {}
    await delay(300);
    const browseButton = pickerDocument.querySelector('button[jsname="PX1Pzd"]') ?? pickerDocument.querySelector(".EeNpqb button");
    if (browseButton) browseButton.click();
    for (let attempt = 0; attempt < 60; attempt++) {
      await delay(500);
      const uploadedList = uploadBlock.querySelector('div[role="list"][jsname="kTlJSc"]');
      if (uploadedList && uploadedList.children.length > 0) {
        isUploaded = true;
        break;
      }
    }
    try {
      pickerDocument.getElementById(SOURCE_INPUT_ID)?.remove();
    } catch {}
  }
  return (closeFormsPickerDialog(), isUploaded) ? (updateFilledProgress("Resume/CV"), true) : reportMissed();
}
export async function sendAdvanceTrackingEvent(tracking, getSiteName) {
  const rules = await extractRules({
    eagerSelectOptions: false,
    silentLog: true
  });
  const submitSnapshot = await getFormSnapshot(rules);
  const educationSnapshot = await getStructuredEducationSnapshot(false);
  const workExperienceSnapshot = getStructuredWorkExperienceSnapshot();
  const stepFingerprint = getCurrentStepFingerprint();
  const fingerprintKey = tracking.getFingerprintKey(stepFingerprint);
  const autofillSnapshot = tracking.getAutofillSnapshot(fingerprintKey, stepFingerprint, submitSnapshot);
  const autofillStructured = tracking.getAutofillStructured(fingerprintKey, stepFingerprint, {
    education: educationSnapshot,
    employment: workExperienceSnapshot
  });
  const additionalAutofillData: Record<string, any> = {};
  if (Array.isArray(autofillStructured.education) && autofillStructured.education.length > 0) additionalAutofillData.education = autofillStructured.education;
  if (Array.isArray(autofillStructured.employment) && autofillStructured.employment.length > 0) additionalAutofillData.employment = autofillStructured.employment;
  const additionalSubmitData: Record<string, any> = {};
  if (Array.isArray(educationSnapshot) && educationSnapshot.length > 0) additionalSubmitData.education = educationSnapshot;
  if (Array.isArray(workExperienceSnapshot) && workExperienceSnapshot.length > 0) additionalSubmitData.employment = workExperienceSnapshot;
  sendAutofillAnswerPairEvent({
    formUrl: useUrlStore.getState().currentTabUrl,
    autofillSnapshot,
    submitSnapshot,
    additionalAutofillData,
    additionalSubmitData,
    source: getSiteName()
  });
  await collapseOpenComboboxes();
}
export function sendFormsAdvanceSnapshot(tracking, getSiteName) {
  const submitSnapshot = getGoogleFormsSnapshot();
  const pageFingerprint = getFormsPageFingerprint();
  const fingerprintKey = tracking.getFingerprintKey(pageFingerprint);
  const autofillSnapshot = tracking.getAutofillSnapshot(fingerprintKey, pageFingerprint, submitSnapshot);
  sendAutofillAnswerPairEvent({
    formUrl: useUrlStore.getState().currentTabUrl,
    autofillSnapshot,
    submitSnapshot,
    source: getSiteName()
  });
}
