// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
import { sendToBackground } from "../../platform/messaging";
import { fillCheckbox } from "../../fill/crawler/utils/checkbox";
import { fetchPdfAsBlob, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { checkpoint, cancellableDelay } from "../../fill/methods/cancellation";
import { triggerEvents, fillInputTextField, uploadFiles } from "../../fill/methods/dom";
import { waitForCondition } from "../../fill/methods/observer";
import { resolveGreenhouseDateInputValue } from "./answer";
import { getOrderedNodesSafe, getFirstOrderedNodeSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
import { describeGreenhouseAddAnotherButton, chooseGreenhouseAddAnotherButton } from "./add-another-button";
import { uploadGreenhouseAttachment } from "./attachment-upload";
import { getGreenhouseCityCountryOptionLabel } from "./location-operation";
import { isGreenhouseRaceLabel, findGreenhouseRaceContainer } from "./race";
import { getReactSelectMenuSearchState, isReactSelectMenuSearchSettled } from "./react-select-search";
import { phone, consent, upload, reactSelect, timing, extraction, optionLists, synth, sections, controls } from "./rules-contract";
export { fillGreenhouseGeographicCountry, isGreenhouseBuiltInGeographicCountryControl, isGreenhouseGeographicCountryLabel, isGreenhouseGeographicCountryRule, resolveGreenhouseCountryOption } from "./country";
import { REACT_SELECT_REQUEST_EVENT, REACT_SELECT_RESPONSE_EVENT, REACT_SELECT_CLICK_REQUEST_EVENT, REACT_SELECT_CLICK_RESPONSE_EVENT } from "../../constants/sites/greenhouse";
const getPhoneCountrySearchMap = phone.countrySearchMap;
const getPhoneCountrySearchDefault = phone.countrySearchDefault;
const getConsentLabelPrefix = consent.labelPrefix;
const getAcknowledgeKeyword = consent.acknowledgeKeyword;
const getCoverLetterKeyword = upload.coverLetterKeyword;
const getReactSelectWaitTimeoutMs = reactSelect.waitTimeoutMs;
const getReactSelectInjectTimeoutMs = reactSelect.injectTimeoutMs;
let isReactFiberScriptInjected = false;
let hasReactFiberInjectionFailed = false;
export function resetReactFiberInjectionStateForTests() {
  isReactFiberScriptInjected = false;
  hasReactFiberInjectionFailed = false;
}
async function ensureReactFiberScriptInjected() {
  if (isReactFiberScriptInjected) return true;
  if (hasReactFiberInjectionFailed) return false;
  try {
    const injectResponse = await new Promise((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        reject(Error("injectReactSelectFiber timed out"));
      }, getReactSelectInjectTimeoutMs());
      Promise.resolve(sendToBackground({
        name: "injectReactSelectFiber"
      })).then(response => {
        clearTimeout(timeoutId);
        resolve(response ?? {});
      }, injectError => {
        clearTimeout(timeoutId);
        reject(injectError);
      });
    });
    if (injectResponse?.success === false) throw Error("injectReactSelectFiber returned success=false");
    isReactFiberScriptInjected = true;
    return true;
  } catch (error) {
    hasReactFiberInjectionFailed = true;
    console.warn("[ReactFiber] failed to inject main world script:", error);
    return false;
  }
}
async function selectOptionViaReactFiber(container, candidates) {
  let anchorSelector;
  const isInjected = await ensureReactFiberScriptInjected();
  if (!isInjected) return false;
  const anchorElement = container.querySelector(reactSelect.inputPrimary()) || container.querySelector(reactSelect.control()) || container.querySelector(reactSelect.any());
  if (!anchorElement) return false;
  if (anchorElement.id) anchorSelector = `#${CSS.escape(anchorElement.id)}`;else {
    const fiberId = `__ti_fiber_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    anchorElement.setAttribute("data-ti-fiber-id", fiberId);
    anchorSelector = `[data-ti-fiber-id="${fiberId}"]`;
  }
  const requestId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  return new Promise(resolve => {
    const timeoutId = setTimeout(() => {
      document.removeEventListener(REACT_SELECT_RESPONSE_EVENT, handleResponse);
      resolve(false);
    }, timing.fiberResponseTimeoutMs());
    function handleResponse(event) {
      const detail = event.detail;
      if (detail?.requestId === requestId) {
        document.removeEventListener(REACT_SELECT_RESPONSE_EVENT, handleResponse);
        clearTimeout(timeoutId);
        anchorElement?.removeAttribute("data-ti-fiber-id");
        resolve(!!detail.success);
      }
    }
    document.addEventListener(REACT_SELECT_RESPONSE_EVENT, handleResponse);
    document.dispatchEvent(new CustomEvent(REACT_SELECT_REQUEST_EVENT, {
      detail: {
        anchorSelector,
        candidates,
        requestId
      }
    }));
  });
}
async function clickOptionViaReactFiber(optionElement, container) {
  const isInjected = await ensureReactFiberScriptInjected();
  if (!isInjected) return false;
  const optionMarkerId = `__ti_opt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  optionElement.setAttribute("data-ti-fiber-opt", optionMarkerId);
  const anchorElement = container.querySelector(reactSelect.inputPrimary()) || container.querySelector(reactSelect.control());
  let anchorSelector = "";
  if (anchorElement?.id) anchorSelector = `#${CSS.escape(anchorElement.id)}`;else if (anchorElement) {
    const anchorMarkerId = `__ti_anc_${Date.now()}`;
    anchorElement.setAttribute("data-ti-fiber-id", anchorMarkerId);
    anchorSelector = `[data-ti-fiber-id="${anchorMarkerId}"]`;
  }
  const optionSelector = `[data-ti-fiber-opt="${optionMarkerId}"]`;
  const requestId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  return new Promise(resolve => {
    const timeoutId = setTimeout(() => {
      document.removeEventListener(REACT_SELECT_CLICK_RESPONSE_EVENT, handleResponse);
      removeMarkerAttributes();
      resolve(false);
    }, timing.fiberResponseTimeoutMs());
    function removeMarkerAttributes() {
      optionElement.removeAttribute("data-ti-fiber-opt");
      anchorElement?.removeAttribute("data-ti-fiber-id");
    }
    function handleResponse(event) {
      const detail = event.detail;
      if (detail?.requestId === requestId) {
        document.removeEventListener(REACT_SELECT_CLICK_RESPONSE_EVENT, handleResponse);
        clearTimeout(timeoutId);
        removeMarkerAttributes();
        resolve(!!detail.success);
      }
    }
    document.addEventListener(REACT_SELECT_CLICK_RESPONSE_EVENT, handleResponse);
    document.dispatchEvent(new CustomEvent(REACT_SELECT_CLICK_REQUEST_EVENT, {
      detail: {
        optionSelector,
        anchorSelector,
        requestId
      }
    }));
  });
}
function setNativeInputValue(input, value) {
  const prototype = Object.getPrototypeOf(input);
  const valueDescriptor = Object.getOwnPropertyDescriptor(prototype, "value");
  const valueSetter = valueDescriptor?.set;
  if (valueSetter) {
    valueSetter.call(input, value);
    return;
  }
  input.value = value;
}
function findAddAnotherButton(sectionKind, sectionRoot) {
  const addAnotherButtonXpath = extraction.addAnotherButtonXp(sectionKind);
  const scopedCandidates = getOrderedNodesSafe(addAnotherButtonXpath, sectionRoot).map(button => describeGreenhouseAddAnotherButton(button));
  const scopedChoice = chooseGreenhouseAddAnotherButton(scopedCandidates, sectionKind);
  if (scopedChoice?.element) return scopedChoice.element;
  const globalCandidates = getOrderedNodesSafe(extraction.addAnotherButtonGlobalXp(sectionKind)).map(button => describeGreenhouseAddAnotherButton(button));
  const globalChoice = chooseGreenhouseAddAnotherButton(globalCandidates, sectionKind);
  return globalChoice?.element ?? null;
}
async function typeIntoInput(input, text) {
  triggerEvents(input, ["focus", "mousedown", "mouseup"]);
  if (input.value) {
    setNativeInputValue(input, "");
    triggerEvents(input, ["input"]);
    await delay(timing.inputClearDelayMs());
  }
  setNativeInputValue(input, text);
  triggerEvents(input, ["input", "change"]);
  await delay(timing.inputSettleDelayMs());
}
function normalizeOptionText(text) {
  return text.replace(/\s+/g, " ").replace(/\s*,\s*/g, ", ").trim();
}
function isExactMatchFieldLabel(label) {
  return optionLists.exactMatchFieldLabels().includes(label.trim().toLowerCase());
}
function findMatchingOption(options, candidates, allowPartialMatch = true, requireUniqueExactMatch = false) {
  const normalizedCandidates = candidates.map(candidate => normalizeOptionText(candidate).toLowerCase()).filter(Boolean);
  if (normalizedCandidates.length === 0 || options.length === 0) return null;
  const optionEntries = options.map(option => ({
    option,
    text: normalizeOptionText(option.textContent || "").toLowerCase()
  }));
  for (const exactCandidate of normalizedCandidates) {
    const exactMatches = optionEntries.filter(entry => entry.text === exactCandidate);
    if (exactMatches.length) return requireUniqueExactMatch && exactMatches.length !== 1 ? null : exactMatches[0].option;
  }
  if (!allowPartialMatch) return null;
  for (const prefixCandidate of normalizedCandidates) {
    const prefixMatch = optionEntries.find(entry => entry.text.startsWith(prefixCandidate));
    if (prefixMatch) return prefixMatch.option;
  }
  for (const partialCandidate of normalizedCandidates) {
    const partialMatch = optionEntries.find(entry => entry.text.includes(partialCandidate));
    if (partialMatch) return partialMatch.option;
  }
  return null;
}
function isElementVisible(element) {
  return !!element && element.offsetParent !== null;
}
export function findReactSelectInput(container) {
  return container.querySelector(reactSelect.inputByIdPrefix()) || container.querySelector(reactSelect.inputPlain());
}
function findReactSelectToggle(container) {
  for (const toggleSelector of reactSelect.toggleChain()) {
    const toggle = container.querySelector(toggleSelector);
    if (toggle) return toggle;
  }
  return null;
}
function findVisibleMenuByListboxId(listboxId) {
  const listbox = document.getElementById(listboxId);
  const menu = listbox?.closest(reactSelect.menu());
  return isElementVisible(menu) ? menu : null;
}
export function findVisibleReactSelectMenu(container, input) {
  const listboxId = input?.getAttribute("aria-controls") || (input?.id ? `react-select-${input.id}-listbox` : null);
  if (listboxId) {
    const controlledMenu = findVisibleMenuByListboxId(listboxId);
    if (controlledMenu) return controlledMenu;
  }
  const containerMenu = container.querySelector(reactSelect.menu());
  return isElementVisible(containerMenu) ? containerMenu : listboxId ? null : Array.from(document.querySelectorAll(reactSelect.menu())).filter(isElementVisible).at(-1) ?? null;
}
export function dismissAllReactSelectMenus() {
  const visibleMenus = Array.from(document.querySelectorAll(reactSelect.menu())).filter(isElementVisible);
  for (const visibleMenu of visibleMenus) {
    const selectContainer = visibleMenu.closest(reactSelect.control())?.parentElement;
    const selectInput = selectContainer?.querySelector(reactSelect.inputByIdPrefix()) || selectContainer?.querySelector(reactSelect.inputPlain());
    if (selectInput) {
      selectInput.dispatchEvent(new KeyboardEvent("keydown", {
        key: "Escape",
        code: "Escape",
        keyCode: 27,
        bubbles: true,
        cancelable: true
      }));
      selectInput.blur();
    }
  }
  const allMenus = document.querySelectorAll(reactSelect.menu());
  for (const menu of allMenus) if (isElementVisible(menu)) menu.style.display = "none";
}
function getMenuOptionsSnapshot(menu) {
  return Array.from(menu.querySelectorAll(reactSelect.option())).map(option => option.textContent?.trim() ?? "").join("\n");
}
function getReactSelectDisplayValue(container) {
  const valueContainer = container.querySelector(reactSelect.valueContainer());
  const singleValueText = valueContainer?.querySelector(reactSelect.singleValue())?.textContent?.replace(/\s+/g, " ").trim() ?? "";
  if (singleValueText) return singleValueText;
  const hiddenInputValue = Array.from(container.querySelectorAll("input")).find(input => input.value.trim() && (input.type === "hidden" || input.getAttribute("aria-hidden") === "true" || input.tabIndex === -1))?.value.trim() ?? "";
  if (hiddenInputValue) return hiddenInputValue;
  const placeholderText = valueContainer?.querySelector(reactSelect.placeholder())?.textContent?.replace(/\s+/g, " ").trim() ?? "";
  const valueContainerText = valueContainer?.textContent?.replace(/\s+/g, " ").trim() ?? "";
  return valueContainerText && valueContainerText !== placeholderText && !synth.reactSelectPlaceholderTexts().includes(valueContainerText) ? valueContainerText : "";
}
function hasReactSelectValue(container) {
  return getReactSelectDisplayValue(container).length > 0;
}
function normalizeComparableText(text) {
  return text.trim().toLowerCase().replace(/&/g, " and ").replace(/[^\p{L}\p{N}]+/gu, "");
}
function isOptionCommitted(container, optionText, optionValue) {
  if (container.isConnected === false) return false;
  const valueContainer = container.querySelector(reactSelect.valueContainer());
  const selectedLabels = [valueContainer?.querySelector(reactSelect.singleValue())?.textContent ?? "", ...getOrderedNodesSafe(reactSelect.multiValueLabelXp(), container).map(labelNode => labelNode.textContent ?? "")].map(normalizeComparableText).filter(Boolean);
  const normalizedOptionText = normalizeComparableText(optionText);
  const selectRoot = valueContainer?.closest?.(reactSelect.containerLoose()) ?? container;
  const hiddenInputs = Array.from(selectRoot.querySelectorAll('input[type="hidden"]')).filter(hiddenInput => (hiddenInput.closest?.(reactSelect.containerLoose()) ?? container) === selectRoot);
  const hasMatchingHiddenValue = !!optionValue && hiddenInputs.some(hiddenInput => hiddenInput.value === optionValue);
  const hasMatchingLabel = !!normalizedOptionText && (selectedLabels.length ? selectedLabels.includes(normalizedOptionText) : normalizeComparableText(getReactSelectDisplayValue(container)) === normalizedOptionText);
  return hasMatchingLabel ? !optionValue || hiddenInputs.length === 0 || hasMatchingHiddenValue : selectedLabels.length === 0 && hasMatchingHiddenValue;
}
export async function clearGreenhouseAutocompleteField(container) {
  if (!container || container.isConnected === false) return false;
  const clearIndicator = container.querySelector(reactSelect.clearIndicator());
  if (clearIndicator) {
    triggerEvents(clearIndicator, ["mousedown", "mouseup", "click"]);
    clearIndicator.click?.();
    await delay(timing.clearSettleDelayMs());
    if (!hasReactSelectValue(container)) return true;
  } else if (!hasReactSelectValue(container)) return true;
  const selectedValueCount = Math.max(1, getOrderedNodesSafe(reactSelect.multiValueLabelXp(), container).length);
  for (const key of ["Backspace", "Delete"]) for (let i = 0; i < selectedValueCount; i++) {
    const input = findReactSelectInput(container);
    if (!input || input.isConnected === false) return false;
    input.focus();
    setNativeInputValue(input, "");
    triggerEvents(input, ["input", "change"]);
    await delay(timing.inputClearDelayMs());
    const currentInput = findReactSelectInput(container);
    if (!currentInput || currentInput.isConnected === false) return false;
    const keyCode = key === "Backspace" ? 8 : 46;
    for (const eventType of ["keydown", "keyup"]) currentInput.dispatchEvent(new KeyboardEvent(eventType, {
      key,
      code: key,
      keyCode,
      bubbles: true,
      cancelable: true
    }));
    await delay(timing.clearSettleDelayMs());
    if (!hasReactSelectValue(container)) {
      triggerEvents(currentInput, ["blur"]);
      document.body?.click?.();
      await delay(timing.clearSettleDelayMs());
      return !hasReactSelectValue(container);
    }
  }
  return false;
}
async function waitForReactSelectValue(container) {
  let hasValue = await waitForCondition(() => hasReactSelectValue(container), {
    timeout: getReactSelectWaitTimeoutMs(),
    interval: timing.rsPollIntervalMs(),
    observeTarget: container
  });
  if (!hasValue) {
    await delay(timing.rsRecheckDelayMs());
    hasValue = hasReactSelectValue(container);
  }
  return hasValue;
}
function clickElement(element) {
  ["mousedown", "mouseup", "click"].forEach(eventType => {
    const MouseEventCtor = typeof MouseEvent === "function" ? MouseEvent : Event;
    element.dispatchEvent(new MouseEventCtor(eventType, {
      bubbles: true,
      cancelable: true
    }));
  });
  element.click();
}
async function commitReactSelectOption(container, input, option) {
  const optionText = option.textContent ?? "";
  const optionValue = option.getAttribute("data-value") || option.getAttribute("value");
  const isCommitted = () => isOptionCommitted(container, optionText, optionValue);
  if (isCommitted()) return true;
  clickElement(option);
  let committed = await waitForCondition(isCommitted, {
    timeout: getReactSelectWaitTimeoutMs(),
    interval: timing.rsPollIntervalMs()
  });
  if (!committed) {
    clickElement(option);
    await delay(timing.rsRecheckDelayMs());
    committed = isCommitted();
  }
  if (!committed) {
    const clickedViaFiber = await clickOptionViaReactFiber(option, container);
    if (clickedViaFiber) {
      await delay(timing.rsRecheckDelayMs());
      committed = isCommitted();
    }
  }
  return !!committed && (triggerEvents(input, ["change", "blur"]), document.body.click(), await delay(timing.rsCommitDelayMs()), isCommitted());
}
async function closeReactSelectMenu(container, input) {
  const menu = findVisibleReactSelectMenu(container, input);
  if (!menu) return;
  const KeyboardEventCtor = typeof KeyboardEvent === "function" ? KeyboardEvent : Event;
  input.dispatchEvent(new KeyboardEventCtor("keydown", {
    key: "Escape",
    code: "Escape",
    keyCode: 27,
    bubbles: true,
    cancelable: true
  }));
  input.blur();
  document.body.click();
  const isClosed = await waitForCondition(() => !findVisibleReactSelectMenu(container, input), {
    timeout: timing.rsCloseTimeoutMs(),
    interval: timing.rsPollIntervalMs()
  });
  if (!isClosed && "style" in menu) menu.style.display = "none";
}
function getMenuSearchState(menu, previousOptionsSnapshot) {
  return getReactSelectMenuSearchState({
    hasNoOptionsNotice: !!menu.querySelector(reactSelect.noOptionsNotice()),
    currentOptionsSnapshot: getMenuOptionsSnapshot(menu),
    previousOptionsSnapshot
  });
}
function isMenuSearchSettled(menu, previousOptionsSnapshot) {
  return isReactSelectMenuSearchSettled({
    hasLoadingNotice: !!menu.querySelector(reactSelect.loadingNotice()),
    hasNoOptionsNotice: !!menu.querySelector(reactSelect.noOptionsNotice()),
    currentOptionsSnapshot: getMenuOptionsSnapshot(menu),
    previousOptionsSnapshot
  });
}
async function openReactSelectMenu(container, input, toggle, openOptions?) {
  const visibleMenu = findVisibleReactSelectMenu(container, input);
  if (visibleMenu && !openOptions?.forceTrigger) return visibleMenu;
  const trigger = toggle ?? findReactSelectToggle(container);
  if (!trigger || typeof trigger.dispatchEvent !== "function") return null;
  triggerEvents(trigger, ["mousedown", "mouseup", "click"]);
  const isOpened = await waitForCondition(() => !!findVisibleReactSelectMenu(container, input), {
    timeout: getReactSelectWaitTimeoutMs(),
    interval: timing.rsMenuPollIntervalMs(),
    observeTarget: container
  });
  return isOpened ? findVisibleReactSelectMenu(container, input) : null;
}
function findMenuOptionByText(menu, text) {
  const options = Array.from(menu.querySelectorAll(reactSelect.option()));
  const normalizedText = text.trim().toLowerCase();
  for (const option of options) if (option.textContent?.trim().toLowerCase() === normalizedText) return option;
  for (const partialOption of options) if (partialOption.textContent?.trim().toLowerCase().includes(normalizedText)) return partialOption;
  return null;
}
export async function fillTextField(rule, answer, inputOverride) {
  const input = inputOverride ?? rule.$input;
  return !!input && (await fillInputTextField(input, resolveGreenhouseDateInputValue(rule.label, answer, input)), true);
}
export async function fillSelectField(rule, answer) {
  const candidates = Array.isArray(answer) ? answer : [answer];
  if (!rule.$input) {
    console.warn(`Cannot fill select field for label: "${rule.label}" - $input is undefined`);
    return false;
  }
  const container = rule.$input.closest("div, li, span") || rule.$input.parentElement || rule.$input;
  if (!container) {
    console.warn(`Cannot find container for select field with label: "${rule.label}"`);
    return false;
  }
  if (await selectOptionViaReactFiber(container, candidates)) {
    await delay(timing.rsCommitDelayMs());
    return true;
  }
  const input = findReactSelectInput(container);
  const toggle = findReactSelectToggle(container) || container.querySelector(reactSelect.indicators());
  if (input && toggle) {
    const menu = await openReactSelectMenu(container, input, toggle);
    const initialOptionsSnapshot = menu ? getMenuOptionsSnapshot(menu) : null;
    if (menu && getMenuSearchState(menu, null) === "options-ready") for (const candidate of candidates) {
      const option = findMenuOptionByText(menu, candidate);
      if (!option) continue;
      clickElement(option);
      let hasValue = await waitForCondition(() => hasReactSelectValue(container), {
        timeout: getReactSelectWaitTimeoutMs(),
        interval: timing.rsPollIntervalMs(),
        observeTarget: container
      });
      if (!hasValue) {
        const clickedViaFiber = await clickOptionViaReactFiber(option, container);
        if (clickedViaFiber) {
          await delay(timing.rsRecheckDelayMs());
          hasValue = hasReactSelectValue(container);
        }
      }
      if (hasValue) {
        await delay(timing.rsCommitDelayMs());
        return true;
      }
    }
    for (const searchCandidate of candidates) {
      const currentMenu = findVisibleReactSelectMenu(container, input);
      const previousOptionsSnapshot = currentMenu ? getMenuOptionsSnapshot(currentMenu) : initialOptionsSnapshot;
      await typeIntoInput(input, searchCandidate);
      let isMenuVisible = await waitForCondition(() => !!findVisibleReactSelectMenu(container, input), {
        timeout: timing.rsMenuAppearTimeoutMs(),
        interval: timing.rsMenuPollIntervalMs(),
        observeTarget: document.body
      });
      if (!isMenuVisible) isMenuVisible = !!(await openReactSelectMenu(container, input, toggle));
      if (!isMenuVisible) continue;
      let searchMenu = findVisibleReactSelectMenu(container, input);
      if (!searchMenu) continue;
      const isSearchResolved = await waitForCondition(() => {
        const visibleMenu = findVisibleReactSelectMenu(container, input);
        return !!visibleMenu && getMenuSearchState(visibleMenu, previousOptionsSnapshot) !== "pending";
      }, {
        timeout: getReactSelectWaitTimeoutMs(),
        interval: timing.rsMenuPollIntervalMs(),
        observeTarget: document.body
      });
      if (!isSearchResolved || getMenuSearchState(searchMenu = findVisibleReactSelectMenu(container, input) ?? searchMenu, previousOptionsSnapshot) === "no-options") continue;
      const matchedOption = findMenuOptionByText(searchMenu, searchCandidate);
      if (matchedOption) {
        clickElement(matchedOption);
        let isValueCommitted = await waitForCondition(() => hasReactSelectValue(container), {
          timeout: getReactSelectWaitTimeoutMs(),
          interval: timing.rsPollIntervalMs(),
          observeTarget: container
        });
        if (!isValueCommitted) {
          const isClickedViaFiber = await clickOptionViaReactFiber(matchedOption, container);
          if (isClickedViaFiber) {
            await delay(timing.rsRecheckDelayMs());
            isValueCommitted = hasReactSelectValue(container);
          }
        }
        if (isValueCommitted) {
          await delay(timing.rsCommitDelayMs());
          return true;
        }
      }
    }
    triggerEvents(toggle, ["mousedown", "click"]);
  }
  if (rule.$input.tagName === "SELECT") {
    const selectElement = rule.$input;
    let matchedNativeOption = null;
    for (const nativeOption of Array.from(selectElement.options)) if (nativeOption.text?.trim().toLowerCase() === candidates[0].toLowerCase()) {
      matchedNativeOption = nativeOption;
      break;
    }
    if (matchedNativeOption) {
      selectElement.value = matchedNativeOption.value;
      matchedNativeOption.selected = true;
      triggerEvents(selectElement, ["change", "blur"]);
      await delay(timing.nativeSelectCommitDelayMs());
      return true;
    }
  }
  return false;
}
export async function reinitializeEducationAndEmployment() {
  await deleteEmploymentSections();
  await deleteEducationSections();
}
export function countEducationSections() {
  return getOrderedNodesSafe(sections.educationItemXp()).length;
}
export function countEmploymentSections() {
  return getOrderedNodesSafe(sections.employmentItemXp()).length;
}
export async function deleteEducationSections() {
  const educationSection = getFirstOrderedNodeSafe(sections.educationXp());
  if (educationSection) {
    const removeButtons = getOrderedNodesSafe(sections.removeEducationXp(), educationSection);
    for (let i = 0; i < removeButtons.length; i++) {
      const currentSection = getFirstOrderedNodeSafe(sections.educationXp());
      if (!currentSection) break;
      const currentRemoveButtons = getOrderedNodesSafe(sections.removeEducationXp(), currentSection);
      const removeButton = currentRemoveButtons[0];
      if (!removeButton?.isConnected || removeButton.matches(":disabled")) break;
      removeButton.click();
      await delay(timing.sectionRemoveDelayMs());
      const updatedSection = getFirstOrderedNodeSafe(sections.educationXp());
      if (updatedSection && getOrderedNodesSafe(sections.removeEducationXp(), updatedSection).length >= currentRemoveButtons.length) break;
    }
    if (removeButtons.length > 0) await delay(timing.sectionRemoveSettleMs());
  }
}
export async function deleteEmploymentSections() {
  const employmentSection = getFirstOrderedNodeSafe(sections.employmentXp());
  if (employmentSection) {
    const removeButtons = getOrderedNodesSafe(sections.removeEmploymentXp(), employmentSection);
    for (let i = 0; i < removeButtons.length; i++) {
      const currentSection = getFirstOrderedNodeSafe(sections.employmentXp());
      if (!currentSection) break;
      const currentRemoveButtons = getOrderedNodesSafe(sections.removeEmploymentXp(), currentSection);
      const removeButton = currentRemoveButtons[0];
      if (!removeButton?.isConnected || removeButton.matches(":disabled")) break;
      removeButton.click();
      await delay(timing.sectionRemoveDelayMs());
      const updatedSection = getFirstOrderedNodeSafe(sections.employmentXp());
      if (updatedSection && getOrderedNodesSafe(sections.removeEmploymentXp(), updatedSection).length >= currentRemoveButtons.length) break;
    }
    if (removeButtons.length > 0) await delay(timing.sectionRemoveSettleMs());
  }
}
export async function addEducationSection(targetCount) {
  const educationSection = getFirstOrderedNodeSafe(sections.educationScopedXp(), document);
  if (!(targetCount <= 0) && educationSection) {
    const existingForms = getOrderedNodesSafe(extraction.educationFormNestedXp(), educationSection);
    const sectionsToAdd = targetCount - existingForms.length;
    if (sectionsToAdd <= 0) return;
    for (let i = 0; i < sectionsToAdd; i++) {
      const currentSection = getFirstOrderedNodeSafe(sections.educationScopedXp(), document);
      if (!currentSection?.isConnected) break;
      const currentCount = getOrderedNodesSafe(extraction.educationFormNestedXp(), currentSection).length;
      if (currentCount >= targetCount) break;
      const addButton = findAddAnotherButton("education", currentSection);
      if (!addButton?.isConnected || addButton.matches(":disabled")) break;
      addButton.click();
      await delay(timing.addSectionRenderDelayMs());
      const updatedSection = getFirstOrderedNodeSafe(sections.educationScopedXp(), document);
      if (!updatedSection || getOrderedNodesSafe(extraction.educationFormNestedXp(), updatedSection).length <= currentCount) break;
    }
    await delay(timing.addSectionSettleMs());
  }
}
export async function addEmploymentSection(targetCount) {
  if (targetCount <= 0) return;
  const employmentSection = getFirstOrderedNodeSafe(sections.employmentScopedXp(), document);
  if (employmentSection) {
    const existingForms = getOrderedNodesSafe(extraction.employmentFormFlatXp(), employmentSection);
    const sectionsToAdd = targetCount - (existingForms?.length || 0);
    if (sectionsToAdd <= 0) return;
    for (let i = 0; i < sectionsToAdd; i++) {
      const currentSection = getFirstOrderedNodeSafe(sections.employmentScopedXp(), document);
      if (!currentSection?.isConnected) break;
      const currentCount = getOrderedNodesSafe(extraction.employmentFormFlatXp(), currentSection).length;
      if (currentCount >= targetCount) break;
      const addButton = findAddAnotherButton("employment", currentSection);
      if (!addButton?.isConnected || addButton.matches(":disabled")) break;
      addButton.click();
      await delay(timing.addSectionRenderDelayMs());
      const updatedSection = getFirstOrderedNodeSafe(sections.employmentScopedXp(), document);
      if (!updatedSection || getOrderedNodesSafe(extraction.employmentFormFlatXp(), updatedSection).length <= currentCount) break;
    }
  }
}
function isTruthyFlag(value) {
  if (value === true || value === 1) return true;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    return normalized === "true" || normalized === "1" || normalized === "yes";
  }
  return false;
}
const getCurrentEmploymentCheckboxSelector = controls.currentEmploymentCheckbox;
function getCurrentEmploymentCheckboxes() {
  try {
    return Array.from(document.querySelectorAll(getCurrentEmploymentCheckboxSelector()));
  } catch (error) {
    console.warn("[greenhouse] CURRENT_EMPLOYMENT_CHECKBOX selector unavailable, skipping ticking current employment" /*zh*/, error);
    return [];
  }
}
function getCurrentEmploymentCheckbox(index) {
  const checkboxes = getCurrentEmploymentCheckboxes();
  return checkboxes[index] || null;
}
export async function fillCurrentEmploymentCheckboxes(workExperiences) {
  if (Array.isArray(workExperiences) && workExperiences.length !== 0 && getCurrentEmploymentCheckboxes().length !== 0) for (let i = 0; i < workExperiences.length; i++) {
    const workExperience = workExperiences[i];
    const isCurrent = workExperience?.isCurrent;
    const isExplicitlyNotCurrent = isCurrent === false || isCurrent === 0 || ["false", "0", "no"].includes(String(isCurrent ?? "").trim().toLowerCase());
    if (!workExperience || !isTruthyFlag(isCurrent) && !isExplicitlyNotCurrent) continue;
    const shouldBeChecked = isTruthyFlag(isCurrent);
    const checkbox = getCurrentEmploymentCheckbox(i);
    if (!(!checkbox || checkbox.disabled || checkbox.matches(":disabled") || checkbox.checked === shouldBeChecked)) {
      if (shouldBeChecked) await fillCheckbox(checkbox, true);else checkbox.click();
      await delay(timing.checkboxClickDelayMs());
    }
  }
}
export async function fillCountryFieldFirstOption(country, phoneCountryAnswer) {
  if (String(phoneCountryAnswer ?? "").trim()) return;
  const countryContainer = document.querySelector(phone.countryContainer());
  if (!countryContainer) return;
  const countryInput = countryContainer.querySelector(phone.countryInput());
  if (!countryInput) return;
  const searchText = getPhoneCountrySearchMap()[country] ?? getPhoneCountrySearchDefault();
  countryInput.focus();
  countryInput.value = "";
  await typeIntoInput(countryInput, searchText);
  let listbox = null;
  await waitForCondition(() => {
    if (listbox = document.getElementById(phone.countryListboxId())) return true;
    const menu = document.querySelector(reactSelect.menu());
    if (menu) {
      const listboxId = phone.countryListboxId();
      if (listbox = Array.from(menu.querySelectorAll("[id]")).find(node => node.id === listboxId) ?? null) return true;
    }
    return (listbox = document.querySelector('[role="listbox"]')) !== null;
  }, {
    timeout: getReactSelectWaitTimeoutMs(),
    interval: timing.phoneListboxPollIntervalMs(),
    observeTarget: document.body
  });
  if (!listbox) return;
  await waitForCondition(() => listbox.querySelectorAll(reactSelect.option()).length > 0, {
    timeout: getReactSelectWaitTimeoutMs(),
    interval: timing.phoneListboxPollIntervalMs(),
    observeTarget: listbox
  });
  const firstOption = listbox.querySelector(reactSelect.firstEnabledOption());
  if (firstOption) {
    firstOption.click();
    await delay(timing.phoneCountryCommitDelayMs());
    countryInput.blur();
  }
}
export async function fillAutocompleteField(rule, answer, options: Record<string, any> = {}) {
  const candidates = Array.isArray(answer) ? answer : [answer];
  const fillOptions = {
    ...options,
    allowPartialMatch: options.allowPartialMatch ?? !isExactMatchFieldLabel(rule.label)
  };
  let container = rule.$input;
  if (!container && isGreenhouseRaceLabel(rule.label)) {
    const raceContainer = findGreenhouseRaceContainer();
    if (!raceContainer) return false;
    container = raceContainer;
    rule.$input = raceContainer;
    rule.$label = getFirstOrderedNodeSafe(".//label", raceContainer);
  }
  return !!container && !!container.querySelector(reactSelect.control()) && (await fillReactSelectAutocomplete(container, candidates, fillOptions));
}
async function fillReactSelectAutocomplete(container, candidates, fillOptions) {
  const canSelectViaFiber = candidates.length === 1 && fillOptions.allowPartialMatch !== false;
  return canSelectViaFiber && (await selectOptionViaReactFiber(container, candidates)) && (await waitForReactSelectValue(container)) ? (await delay(timing.rsCommitDelayMs()), true) : fillReactSelectBySearch(container, candidates, fillOptions);
}
async function fillReactSelectBySearch(container, candidates, fillOptions) {
  const allowPartialMatch = fillOptions.allowPartialMatch !== false;
  const requireUniqueExactMatch = fillOptions.requireUniqueExactMatch === true;
  const control = container.querySelector(reactSelect.control());
  if (!control) return false;
  const input = getFirstOrderedNodeSafe(reactSelect.inputXp(), container) as HTMLInputElement;
  if (input) {
    const cityCountryFallback = fillOptions.locationCityCountryFallback;
    const searchTerms = [...candidates, ...(cityCountryFallback ? [cityCountryFallback.city] : [])];
    for (let termIndex = 0; termIndex < searchTerms.length; termIndex++) {
      const searchTerm = searchTerms[termIndex];
      const pickOption = (menuOptions, exactOnly = false) => {
        if (!cityCountryFallback || termIndex < candidates.length) return findMatchingOption(menuOptions, [searchTerm], !exactOnly && allowPartialMatch, requireUniqueExactMatch);
        const enabledOptions = menuOptions.filter(option => option.getAttribute?.("aria-disabled") !== "true");
        const cityCountryLabel = getGreenhouseCityCountryOptionLabel(enabledOptions.map(enabledOption => enabledOption.textContent?.trim() ?? ""), cityCountryFallback);
        return cityCountryLabel ? enabledOptions.find(labelledOption => labelledOption.textContent?.trim() === cityCountryLabel) ?? null : null;
      };
      let menu = null;
      if (termIndex > 0) {
        await closeReactSelectMenu(container, input);
        menu = await openReactSelectMenu(container, input, control, {
          forceTrigger: true
        });
      } else menu = findVisibleReactSelectMenu(container, input);
      const previousOptionsSnapshot = menu ? getMenuOptionsSnapshot(menu) : null;
      const preloadedOption = menu ? pickOption(Array.from(menu.querySelectorAll(reactSelect.option())), true) : null;
      if (preloadedOption) {
        if (await commitReactSelectOption(container, input, preloadedOption)) {
          fillOptions.onCommittedValue?.(preloadedOption.textContent?.trim() ?? "");
          return true;
        }
        triggerEvents(input, ["blur"]);
        document.body.click();
        continue;
      }
      if (menu) await closeReactSelectMenu(container, input);
      await typeIntoInput(input, searchTerm);
      let retryCount = 0;
      while (!input.value && retryCount < timing.inputRetryCount()) {
        await delay(timing.inputRetryDelayMs());
        await typeIntoInput(input, searchTerm);
        retryCount++;
      }
      let isMenuVisible = await waitForCondition(() => !!findVisibleReactSelectMenu(container, input), {
        timeout: getReactSelectWaitTimeoutMs(),
        interval: timing.rsMenuPollIntervalMs()
      });
      if (!isMenuVisible) isMenuVisible = !!(await openReactSelectMenu(container, input, control));
      if (!isMenuVisible) continue;
      let searchMenu = findVisibleReactSelectMenu(container, input);
      if (!searchMenu) continue;
      const isSearchSettled = await waitForCondition(() => {
        const visibleMenu = findVisibleReactSelectMenu(container, input);
        return !!visibleMenu && isMenuSearchSettled(visibleMenu, previousOptionsSnapshot);
      }, {
        timeout: getReactSelectWaitTimeoutMs(),
        interval: timing.rsMenuPollIntervalMs()
      });
      if (!isSearchSettled || getMenuSearchState(searchMenu = findVisibleReactSelectMenu(container, input) ?? searchMenu, previousOptionsSnapshot) === "no-options") continue;
      await delay(timing.rsCommitDelayMs());
      const optionElements = Array.from(searchMenu.querySelectorAll(reactSelect.option()));
      const matchedOption = pickOption(optionElements);
      if (matchedOption) {
        if (!(await commitReactSelectOption(container, input, matchedOption))) {
          triggerEvents(input, ["blur"]);
          document.body.click();
          continue;
        }
        fillOptions.onCommittedValue?.(matchedOption.textContent?.trim() ?? "");
        return true;
      }
    }
    document.body.click();
  }
  return false;
}
export function isResumeRequired() {
  const resumeGroup = document.querySelector(upload.resumeGroup());
  if (resumeGroup) return resumeGroup.getAttribute("aria-required") !== "false";
  const resumeFieldset = document.querySelector(upload.resumeFieldset());
  if (resumeFieldset) {
    const label = resumeFieldset.querySelector("label");
    if (label && /[*\uff0a]/.test(label.textContent || "")) return true; // \uff0a = full-width *
    const fileInput = resumeFieldset.querySelector('input[type="file"]');
    return !!fileInput?.hasAttribute("required") || fileInput?.getAttribute("aria-required") === "true";
  }
  return true;
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress, updateMissedProgress: (...args: any[]) => any = () => {}) {
  const isRequired = isResumeRequired();
  updateFieldRequiredStatus({
    label: "Resume/CV",
    required: isRequired
  });
  try {
    checkpoint();
    const initialUrl = window.location.href;
    const resumeContainer = document.querySelector(upload.resumeContainer());
    const initialFileInput = getFirstOrderedNodeSafe(upload.resumeFileInputXp()) as HTMLInputElement;
    const form = resumeContainer?.closest("form") ?? initialFileInput?.form ?? null;
    const dataTransfer = await fetchPdfAsBlob(resumeInfo);
    checkpoint();
    const currentContainer = document.querySelector(upload.resumeContainer());
    if (window.location.href !== initialUrl || resumeContainer && currentContainer?.closest("form") !== form || dataTransfer.files.length !== 1 || dataTransfer.files[0].size === 0) {
      updateMissedProgress("Resume/CV");
      return;
    }
    const removeFileButton = currentContainer?.querySelector(upload.removeFileButton());
    if (removeFileButton) removeFileButton.click();
    const attachButtonXpath = upload.resumeAttachButtonXp();
    if (removeFileButton) await waitForCondition(() => !!getFirstOrderedNodeSafe(attachButtonXpath), {
      timeout: timing.resumeAttachWaitTimeoutMs(),
      interval: timing.resumeAttachWaitIntervalMs()
    });
    checkpoint();
    const attachButton = getFirstOrderedNodeSafe(attachButtonXpath);
    if (attachButton) {
      const preventFileDialog = event => {
        const target = event.target;
        if (target?.tagName === "INPUT" && target.type === "file") event.preventDefault();
      };
      document.addEventListener("click", preventFileDialog, true);
      try {
        triggerEvents(attachButton, ["focus", "click"]);
        await cancellableDelay(timing.resumeAttachDelayMs());
      } finally {
        document.removeEventListener("click", preventFileDialog, true);
      }
    }
    const fileInput = (getFirstOrderedNodeSafe(upload.resumeFileInputXp()) ?? getFirstOrderedNodeSafe(upload.resumeFileInputFallbackXp())) as HTMLInputElement;
    if (!fileInput || fileInput.form !== form) {
      updateMissedProgress("Resume/CV");
      return;
    }
    const uploadResult = await uploadGreenhouseAttachment({
      kind: "resume",
      input: fileInput,
      files: dataTransfer,
      performUpload: () => uploadFiles(fileInput, dataTransfer, () => {}, () => {}, "Resume/CV", isRequired)
    });
    if (uploadResult.status === "accepted") updateFilledProgress("Resume/CV");else updateMissedProgress("Resume/CV");
  } catch (error) {
    updateMissedProgress("Resume/CV");
    throw error;
  }
}
const getCoverLetterFileInputXpath = upload.coverLetterFileInputXp;
const getFileUploadContainerSelector = controls.fileUploadContainer;
function findFileUploadContainer(input) {
  try {
    return input.closest(getFileUploadContainerSelector());
  } catch (error) {
    console.warn("[greenhouse] FILE_UPLOAD_CONTAINER selector unavailable, treating as container not found" /*zh*/, error);
    return null;
  }
}
function normalizeLabelText(text) {
  return String(text ?? "").replace(/\s+/g, " ").trim().toLowerCase();
}
function getFileUploadLabelText(input) {
  const uploadContainer = findFileUploadContainer(input);
  const labelledById = uploadContainer?.getAttribute("aria-labelledby");
  const labelledByText = labelledById ? document.getElementById(labelledById)?.textContent : "";
  const uploadLabelText = uploadContainer?.querySelector(upload.uploadLabel())?.textContent;
  return [labelledByText, uploadLabelText].filter(Boolean).join(" ");
}
function isCoverLetterFileInput(input) {
  return normalizeLabelText(getFileUploadLabelText(input)).includes(getCoverLetterKeyword());
}
export function getGreenhouseCoverLetterInput() {
  const input = getFirstOrderedNodeSafe(getCoverLetterFileInputXpath());
  return input || (Array.from(document.querySelectorAll('input[type="file"]')).find(isCoverLetterFileInput) ?? null);
}
export function isGreenhouseCoverLetterRequired(input) {
  const uploadContainer = findFileUploadContainer(input);
  const containerAriaRequired = uploadContainer?.getAttribute("aria-required");
  if (containerAriaRequired === "true") return true;
  if (containerAriaRequired === "false") return false;
  const inputAriaRequired = input.getAttribute("aria-required");
  return inputAriaRequired === "true" || inputAriaRequired !== "false" && (!!input.hasAttribute("required") || /[*\uff0a]/.test(getFileUploadLabelText(input))); // \uff0a = full-width *
}
export async function uploadCoverLetter(coverLetterInfo, updateFieldRequiredStatus, updateFilledProgress, updateMissedProgress: (...args: any[]) => any = () => {}) {
  const input = getGreenhouseCoverLetterInput() as HTMLInputElement;
  if (input) {
    const isRequired = isGreenhouseCoverLetterRequired(input);
    updateFieldRequiredStatus({
      label: "Cover Letter",
      required: isRequired,
      type: "file"
    });
    try {
      checkpoint();
      const form = input.form;
      const initialUrl = window.location.href;
      const dataTransfer = await fetchCoverLetterPdfAsBlob(coverLetterInfo);
      checkpoint();
      const currentInput = getGreenhouseCoverLetterInput() as HTMLInputElement;
      if (!currentInput || currentInput.form !== form || window.location.href !== initialUrl) {
        updateMissedProgress("Cover Letter");
        return;
      }
      const uploadResult = await uploadGreenhouseAttachment({
        kind: "cover_letter",
        input: currentInput,
        files: dataTransfer,
        performUpload: () => uploadFiles(currentInput, dataTransfer, () => {}, () => {}, "Cover Letter", isRequired)
      });
      if (uploadResult.status === "accepted") updateFilledProgress("Cover Letter");else updateMissedProgress("Cover Letter");
    } catch (error) {
      updateMissedProgress("Cover Letter");
      throw error;
    }
  }
}
export async function fillConsentCheckbox() {
  const labelPrefix = getConsentLabelPrefix();
  const consentLabels = getOrderedNodesSafe(consent.consentLabelXp(labelPrefix));
  if (consentLabels && consentLabels.length !== 0) for (let i = 0; i < consentLabels.length; i++) {
    const label = consentLabels[i];
    const checkbox = document.getElementById(label.htmlFor) || label.querySelector("input[type='checkbox']");
    if (checkbox && !checkbox.checked) {
      checkbox.click();
      await delay(timing.checkboxClickDelayMs());
    }
  }
}
export async function fillAcknowledgeCheckbox() {
  const acknowledgeLabels = getOrderedNodesSafe(consent.acknowledgeLabelXp());
  if (acknowledgeLabels && acknowledgeLabels.length !== 0) for (let i = 0; i < acknowledgeLabels.length; i++) {
    const label = acknowledgeLabels[i];
    let checkbox = null;
    if (label.htmlFor) checkbox = document.getElementById(label.htmlFor);
    if (!checkbox) {
      const fieldset = label.closest(consent.checkboxFieldset());
      if (fieldset) checkbox = fieldset.querySelector('input[type="checkbox"]');
    }
    if (!checkbox) checkbox = label.querySelector('input[type="checkbox"]');
    if (!checkbox) {
      const wrapper = label.closest(consent.checkboxWrapper());
      if (wrapper) checkbox = wrapper.querySelector('input[type="checkbox"]');
    }
    if (!checkbox) {
      const parentLabel = label.closest("label");
      if (parentLabel && parentLabel !== label) checkbox = parentLabel.querySelector('input[type="checkbox"]');
    }
    if (checkbox && !checkbox.checked) {
      checkbox.click();
      await delay(timing.acknowledgeClickDelayMs());
    }
  }
}
export async function fillNestedAcknowledgeCheckbox() {
  const nestedLabels = getOrderedNodesSafe(consent.nestedAcknowledgeLabelXp());
  if (nestedLabels && nestedLabels.length !== 0) for (let i = 0; i < nestedLabels.length; i++) {
    const label = nestedLabels[i];
    const checkbox = label.querySelector('input[type="checkbox"]');
    if (checkbox && !checkbox.checked) {
      const isAcknowledgeLabel = label.textContent?.toLowerCase().includes(getAcknowledgeKeyword()) || false;
      if (isAcknowledgeLabel) {
        checkbox.click();
        await delay(timing.acknowledgeClickDelayMs());
      }
    }
  }
}
