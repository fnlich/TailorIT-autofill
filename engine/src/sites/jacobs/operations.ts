import { STATE_MAP } from "../../constants/general";
import { FillError } from "../../fill/shared/filler";
import { getFirstOrderedNodeSafe, escapeXPath, getOrderedNodesSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
import { normalizeTextLower, toMultiValueArray } from "./answer";
import { normalizeJacobsMonthValue } from "./date";
import { UPPERCASE_XPATH, LOWERCASE_XPATH, jacobsXpaths, isAutoCompleteSelect } from "./rules";
import * as answerModule from "../../fill/methods/answer";
import * as dom from "../../fill/methods/dom";
import { JACOBS_NAV_BUTTON_SELECTOR } from "../../constants/core";
import { REMOVE_TEXT_XPATH_CONDITION, FIELD_ENABLED_TIMEOUT_MS, FIELD_ENABLED_POLL_INTERVAL_MS, SELECT2_SEARCH_SETTLE_DELAY_MS, SELECT2_RESULTS_POLL_INTERVAL_MS, SELECT2_RESULTS_MAX_POLLS } from "../../constants/sites/jacobs";
function stripSpecialCharacters(text) {
  return text.replace(/[^a-zA-Z0-9\s]/g, "");
}
function isTextMatch(text, target) {
  if (!text || !target) return false;
  const normalizedText = stripSpecialCharacters(text).replace(/\s*\*\s*/g, "").toLowerCase().trim();
  const normalizedTarget = stripSpecialCharacters(target).replace(/\s*\*\s*/g, "").toLowerCase().trim();
  return !!normalizedText && !!normalizedTarget && normalizedText === normalizedTarget;
}
function isPlaceholderOptionText(text) {
  return /^(select an option|not required)$/i.test(text.trim());
}
function isStateOrProvinceRule(rule) {
  const normalizedLabel = normalizeTextLower(rule.label).replace(/[^a-z0-9]/g, "");
  return normalizedLabel.includes("state") || normalizedLabel.includes("province");
}
function getSelectAnswerCandidates(rule, answer) {
  const candidates = [answer];
  if (isStateOrProvinceRule(rule)) {
    const stateCode = answer.replace(/\./g, "").toUpperCase();
    const stateName = STATE_MAP[stateCode];
    if (stateName && !candidates.includes(stateName)) candidates.push(stateName);
  }
  return candidates;
}
function toAnswerList(answer) {
  if (Array.isArray(answer)) return answer.map(item => String(item ?? "").trim()).filter(item => item.length > 0);
  const text = String(answer ?? "").trim();
  return text ? [text] : [];
}
function isTruthyAnswer(answer) {
  const firstValue = Array.isArray(answer) ? answer[0] : answer;
  const normalizedValue = normalizeTextLower(String(firstValue ?? ""));
  return firstValue === true || normalizedValue === "true" || normalizedValue === "yes" || normalizedValue === "y" || normalizedValue === "1" || normalizedValue === "checked" || normalizedValue === "selected";
}
function dispatchInputAndChange(element) {
  element.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  }));
  element.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  }));
}
function isElementDisabled(element) {
  const disableableElement = element;
  return disableableElement.disabled === true || element.hasAttribute?.("disabled") || element.getAttribute?.("aria-disabled") === "true";
}
async function waitForFieldEnabled(element, timeoutMs = FIELD_ENABLED_TIMEOUT_MS) {
  const maxAttempts = Math.ceil(timeoutMs / FIELD_ENABLED_POLL_INTERVAL_MS);
  for (let attempt = 0; attempt < maxAttempts && isElementDisabled(element); attempt++) await delay(FIELD_ENABLED_POLL_INTERVAL_MS);
  return !isElementDisabled(element);
}
export async function waitForJacobsSelectFieldEnabled(selectElement) {
  return await waitForFieldEnabled(selectElement);
}
function dispatchKeyboardEvent(element, eventType) {
  element.dispatchEvent(new KeyboardEvent(eventType, {
    bubbles: true,
    cancelable: true,
    key: "a",
    keyCode: 65,
    which: 65
  }));
}
function setNativeValue(input, value) {
  const elementPrototype = Object.getPrototypeOf(input);
  const valueDescriptor = Object.getOwnPropertyDescriptor(elementPrototype, "value");
  if (valueDescriptor?.set) valueDescriptor.set.call(input, value);else input.value = value;
}
function getPageJQuery() {
  if (typeof window === "undefined") return null;
  const pageWindow = window;
  return pageWindow.jQuery || pageWindow.$;
}
async function dismissSelect2Dropdown() {
  const container = document.body || document.documentElement;
  if (!container) return;
  const overlay = document.createElement("div");
  overlay.setAttribute("aria-hidden", "true");
  overlay.style.position = "fixed";
  overlay.style.left = "0";
  overlay.style.top = "0";
  overlay.style.width = "1px";
  overlay.style.height = "1px";
  overlay.style.opacity = "0";
  overlay.style.pointerEvents = "auto";
  overlay.style.zIndex = "2147483647";
  container.appendChild(overlay);
  try {
    simulateClick(overlay);
    await delay(50);
  } finally {
    overlay.remove();
  }
}
function typeSearchText(input, text) {
  const jquery = getPageJQuery();
  setNativeValue(input, text);
  if (typeof jquery === "function") try {
    jquery(input).val(text).trigger("input").trigger("keyup");
    return;
  } catch {}
  if (typeof InputEvent !== "undefined") input.dispatchEvent(new InputEvent("input", {
    bubbles: true,
    cancelable: true,
    inputType: "insertText",
    data: text
  }));else dispatchInputAndChange(input);
  dispatchKeyboardEvent(input, "keydown");
  dispatchKeyboardEvent(input, "keyup");
}
function simulateClick(element) {
  element.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true
  }));
  element.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true
  }));
  element.click();
}
function findMatchingOption(selectElement, candidates) {
  return Array.from(selectElement.options).find(option => {
    const optionText = option.textContent?.trim() || "";
    return !isPlaceholderOptionText(optionText) && candidates.some(candidate => isTextMatch(optionText, candidate) || isTextMatch(option.value, candidate));
  }) || null;
}
async function waitForMatchingOption(selectElement, candidates) {
  for (let attempt = 0; attempt < 20; attempt++) {
    const option = findMatchingOption(selectElement, candidates);
    if (option) return option;
    await delay(150);
  }
  return null;
}
function getLabelForId(id) {
  return id ? getFirstOrderedNodeSafe(`//label[@for=${escapeXPath(id)}][1]`) : null;
}
function getChoiceLabel(input) {
  const label = getLabelForId(input.id);
  return (input.getAttribute("data-option-name") || label?.textContent?.trim() || input.value || "").trim();
}
function isChoiceChecked(input) {
  return input.checked || input.getAttribute("aria-checked") === "true";
}
function getSectionRows(sectionType) {
  return getOrderedNodesSafe(sectionType === "education" ? jacobsXpaths.educationRows : jacobsXpaths.experienceRows);
}
function getSectionAddButton(sectionType) {
  return getFirstOrderedNodeSafe(sectionType === "education" ? jacobsXpaths.educationAddButton : jacobsXpaths.experienceAddButton);
}
function getEmploymentRemoveButton(row) {
  return getFirstOrderedNodeSafe('.//div[contains(concat(" ", normalize-space(@class), " "), " datasetField__button--remove ")]//a[contains(concat(" ", normalize-space(@class), " "), " action--remove ") and @role="button"]', row);
}
function getEducationRemoveButton(row) {
  return getFirstOrderedNodeSafe('.//div[contains(concat(" ", normalize-space(@class), " "), " datasetField__button--remove ")]//a[contains(concat(" ", normalize-space(@class), " "), " action--remove ") and @role="button"]', row);
}
function getResumeFileInput() {
  return getFirstOrderedNodeSafe(jacobsXpaths.resumeFileInput) || getFirstOrderedNodeSafe(jacobsXpaths.additionalFileInput);
}
function getResumeFieldContainer() {
  const fileInput = getResumeFileInput();
  return fileInput ? getFieldSpecContainer(fileInput) : getFirstOrderedNodeSafe(jacobsXpaths.attachmentFileField);
}
function getFieldSpecContainer(element) {
  return getFirstOrderedNodeSafe('./ancestor::div[contains(concat(" ", normalize-space(@class), " "), " fieldSpec ")][1]', element);
}
export function getResumeRemoveButton() {
  const resumeField = getResumeFieldContainer();
  return resumeField ? getFirstOrderedNodeSafe(`.//*[self::button or self::a][${REMOVE_TEXT_XPATH_CONDITION}][not(ancestor::fieldset[contains(concat(" ", normalize-space(@class), " "), " datasetField__row ")])]`, resumeField) : null;
}
export function resolveJacobsSubmitButtonFromTarget(target) {
  const submitButton = target.closest?.(JACOBS_NAV_BUTTON_SELECTOR);
  return submitButton;
}
export function isEducationSchoolRule(rule) {
  const normalizedLabel = normalizeTextLower(rule.label);
  const input = rule.$input;
  const fieldSpec = (input ? getFieldSpecContainer(input) : null) as HTMLElement;
  const schemaFieldId = fieldSpec?.getAttribute("data-schema-field-id");
  const isSchoolLabel = normalizedLabel.startsWith("college/university name");
  const isSchoolSchemaField = schemaFieldId === "2021";
  return isSchoolLabel || isSchoolSchemaField;
}
function getSelect2Container(selectElement) {
  if (!selectElement.id) return null;
  const fieldSpec = getFieldSpecContainer(selectElement);
  const container = getFirstOrderedNodeSafe(`.//span[contains(concat(" ", normalize-space(@class), " "), " select2 ") and (.//*[@id=${escapeXPath(`select2-${selectElement.id}-container`)} or @aria-labelledby=${escapeXPath(`select2-${selectElement.id}-container`)}])]`, fieldSpec);
  return container || getFirstOrderedNodeSafe('./following-sibling::span[contains(concat(" ", normalize-space(@class), " "), " select2 ")][1]', selectElement);
}
function getSelect2ResultsId(selectElement) {
  return selectElement.id ? `select2-${selectElement.id}-results` : "";
}
function getSelect2Selection(container) {
  return getFirstOrderedNodeSafe('.//span[contains(concat(" ", normalize-space(@class), " "), " select2-selection ")][1]', container) || container;
}
function getSelect2SearchInput(selectElement) {
  const resultsId = getSelect2ResultsId(selectElement);
  if (resultsId) {
    const controlledSearchInput = getFirstOrderedNodeSafe(`//input[contains(concat(" ", normalize-space(@class), " "), " select2-search__field ") and (@aria-controls=${escapeXPath(resultsId)} or @aria-owns=${escapeXPath(resultsId)})][1]`);
    if (controlledSearchInput) return controlledSearchInput;
    const openSearchInput = getFirstOrderedNodeSafe(`//ul[@id=${escapeXPath(resultsId)}]/ancestor::*[contains(concat(" ", normalize-space(@class), " "), " select2-container--open ")][1]//input[contains(concat(" ", normalize-space(@class), " "), " select2-search__field ")][1]`);
    if (openSearchInput) return openSearchInput;
  }
  const container = getSelect2Container(selectElement);
  return container ? getFirstOrderedNodeSafe('.//input[contains(concat(" ", normalize-space(@class), " "), " select2-search__field ")][1]', container) : null;
}
async function waitForSelect2SearchInput(selectElement) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const searchInput = getSelect2SearchInput(selectElement);
    if (searchInput) return searchInput;
    await delay(50);
  }
  return null;
}
function getSelect2ResultItems(selectElement, itemCondition) {
  const resultsId = getSelect2ResultsId(selectElement);
  return resultsId ? getOrderedNodesSafe(`//ul[@id=${escapeXPath(resultsId)}]//li[${itemCondition}]`) : getOrderedNodesSafe(`//span[contains(concat(" ", normalize-space(@class), " "), " select2-container--open ")]//li[${itemCondition}]`);
}
function getSelect2OptionItems(selectElement) {
  return getSelect2ResultItems(selectElement, 'contains(concat(" ", normalize-space(@class), " "), " select2-results__option ") and not(@aria-disabled="true") and not(contains(concat(" ", normalize-space(@class), " "), " loading-results ")) and not(contains(concat(" ", normalize-space(@class), " "), " select2-results__message "))');
}
function normalizeWhitespace(text) {
  return String(text ?? "").replace(/\s+/g, " ").trim();
}
export function getJacobsSelect2Candidate(optionItem, index) {
  const value = optionItem.getAttribute("data-select2-id")?.trim() || optionItem.id?.trim() || "";
  const text = normalizeWhitespace(optionItem.textContent);
  return value && text ? {
    candidate_key: `candidate-${index + 1}`,
    value,
    text
  } : null;
}
function getSelect2Candidates(selectElement) {
  return getSelect2OptionItems(selectElement).map(getJacobsSelect2Candidate).filter(candidate => !!candidate);
}
export async function closeJacobsEducationSelect2Search() {
  await dismissSelect2Dropdown();
}
export async function captureJacobsEducationSelect2Candidates(selectElement, searchText, keepOpen = false) {
  try {
    const container = getSelect2Container(selectElement);
    if (!container) return {
      status: "failed",
      candidates: []
    };
    if (!isSelect2Open(selectElement)) {
      simulateClick(getSelect2Selection(container));
      await delay(200);
    }
    const searchInput = (getSelect2SearchInput(selectElement) ?? (await waitForSelect2SearchInput(selectElement))) as HTMLInputElement;
    if (!searchInput) return {
      status: "failed",
      candidates: []
    };
    searchInput.focus();
    searchInput.dispatchEvent(new FocusEvent("focusin", {
      bubbles: true
    }));
    typeSearchText(searchInput, searchText);
    await delay(SELECT2_SEARCH_SETTLE_DELAY_MS);
    let candidates = [];
    let previousSignature = "";
    let stableCount = 0;
    for (let attempt = 0; attempt < SELECT2_RESULTS_MAX_POLLS; attempt += 1) {
      const isLoading = isSelect2Loading(selectElement);
      const hasNoResults = hasSelect2NoResults(selectElement);
      candidates = getSelect2Candidates(selectElement);
      const signature = candidates.map(candidate => `${candidate.value}\u0000${candidate.text}`).join("\x01");
      stableCount = isLoading || signature !== previousSignature ? 0 : stableCount + 1;
      previousSignature = signature;
      if (!isLoading && (hasNoResults || stableCount >= 2)) return {
        status: hasNoResults ? "no-results" : "ready",
        candidates
      };
      await delay(SELECT2_RESULTS_POLL_INTERVAL_MS);
    }
    return {
      status: hasSelect2NoResults(selectElement) ? "no-results" : "ready",
      candidates
    };
  } catch {
    return {
      status: "failed",
      candidates: []
    };
  } finally {
    if (!keepOpen) await closeJacobsEducationSelect2Search();
  }
}
export async function fillResolvedJacobsEducationSelect2Candidate(selectElement, candidate, searchText) {
  try {
    const captureResult = await captureJacobsEducationSelect2Candidates(selectElement, searchText || candidate.text, true);
    if (captureResult.status === "failed") return false;
    const matchingCandidates = captureResult.candidates.filter(capturedCandidate => capturedCandidate.value === candidate.value && capturedCandidate.text === candidate.text);
    if (matchingCandidates.length !== 1) return false;
    const matchingItems = getSelect2OptionItems(selectElement).filter((optionItem, index) => {
      const itemCandidate = getJacobsSelect2Candidate(optionItem, index);
      return itemCandidate?.value === candidate.value && itemCandidate.text === candidate.text;
    });
    if (matchingItems.length !== 1) return false;
    simulateClick(matchingItems[0]);
    await delay(250);
    dispatchInputAndChange(selectElement);
    const selectedOption = selectElement.selectedOptions[0];
    const selectedText = normalizeWhitespace(selectedOption?.textContent);
    return !!selectedOption && selectedOption.value === candidate.value && selectedText === candidate.text;
  } catch {
    return false;
  } finally {
    await closeJacobsEducationSelect2Search();
  }
}
export function getOtherSchoolInputForSelect(selectElement) {
  const row = getFirstOrderedNodeSafe('./ancestor::fieldset[contains(concat(" ", normalize-space(@class), " "), " datasetField__row ")][1]', selectElement);
  return row ? getFirstOrderedNodeSafe('.//div[@data-schema-field-id="2104" and not(@hidden) and not(ancestor::*[@hidden])]//input[not(@type="hidden") and not(@hidden) and not(ancestor::*[@hidden])][1]', row) : null;
}
async function waitForOtherSchoolInput(selectElement) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const otherInput = getOtherSchoolInputForSelect(selectElement);
    if (otherInput) return otherInput;
    await delay(150);
  }
  return null;
}
function isSelect2Open(selectElement) {
  const container = getSelect2Container(selectElement) as HTMLElement;
  if (container?.classList.contains("select2-container--open")) return true;
  const resultsId = getSelect2ResultsId(selectElement);
  return !!resultsId && !!getFirstOrderedNodeSafe(`//span[contains(concat(" ", normalize-space(@class), " "), " select2-container--open ")][.//ul[@id=${escapeXPath(resultsId)}]]`);
}
function isSelect2Loading(selectElement) {
  const resultsId = getSelect2ResultsId(selectElement);
  return !!resultsId && !!getFirstOrderedNodeSafe(`//ul[@id=${escapeXPath(resultsId)}]//li[contains(concat(" ", normalize-space(@class), " "), " loading-results ")]`);
}
function hasSelect2NoResults(selectElement) {
  const messageItems = getSelect2ResultItems(selectElement, 'contains(concat(" ", normalize-space(@class), " "), " select2-results__message ")');
  return messageItems.some(item => normalizeTextLower(item.textContent) === "no results found");
}
async function waitForSelect2LoadingDone(selectElement, maxAttempts) {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (!isSelect2Loading(selectElement)) return;
    await delay(150);
  }
}
async function waitForSelect2MatchingOption(selectElement, text, isAutoComplete) {
  const maxAttempts = isAutoComplete ? 30 : 15;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const optionItems = getSelect2OptionItems(selectElement);
    const matchingItem = optionItems.find(item => isTextMatch(item.textContent?.trim() || "", text));
    if (matchingItem) return matchingItem;
    if (hasSelect2NoResults(selectElement)) break;
    await delay(150);
  }
  return null;
}
async function searchSelect2Option(selectElement, text) {
  const container = getSelect2Container(selectElement);
  if (!container) return null;
  const isAutoComplete = isAutoCompleteSelect(selectElement);
  if (!isSelect2Open(selectElement)) {
    simulateClick(getSelect2Selection(container));
    await delay(200);
  }
  if (isAutoComplete) await waitForSelect2LoadingDone(selectElement, 20);
  let searchInput: any = getSelect2SearchInput(selectElement);
  if (!searchInput) searchInput = await waitForSelect2SearchInput(selectElement);
  if (searchInput) {
    searchInput.focus();
    searchInput.dispatchEvent(new FocusEvent("focusin", {
      bubbles: true
    }));
    const jquery = getPageJQuery();
    if (typeof jquery === "function") try {
      jquery(searchInput).val("").trigger("input");
    } catch {} else {
      setNativeValue(searchInput, "");
      dispatchInputAndChange(searchInput);
    }
    await delay(50);
    typeSearchText(searchInput, text);
    if (isAutoComplete) {
      await delay(100);
      await waitForSelect2LoadingDone(selectElement, 30);
    } else await delay(300);
  }
  return await waitForSelect2MatchingOption(selectElement, text, isAutoComplete);
}
async function selectSelect2Option(selectElement, text) {
  const optionItem = await searchSelect2Option(selectElement, text);
  return optionItem ? (simulateClick(optionItem), await delay(250), dispatchInputAndChange(selectElement), await dismissSelect2Dropdown(), true) : (await dismissSelect2Dropdown(), false);
}
async function fillSelect2Field(selectElement, values) {
  if (!selectElement.multiple) {
    let isAnySelected = false;
    for (const value of values) if (await selectSelect2Option(selectElement, value)) isAnySelected = true;
    return isAnySelected;
  }
  const isSelectUsable = () => selectElement.isConnected && !isElementDisabled(selectElement) && !selectElement.matches(":disabled");
  if (!values.length || !isSelectUsable()) return false;
  const initialSelectedOptions = new Set(Array.from(selectElement.selectedOptions));
  const isOptionMatch = (option, value) => isTextMatch(option.textContent?.trim() || "", value) || isTextMatch(option.value, value);
  const restoreSelection = () => {
    for (const option of Array.from(selectElement.options)) option.selected = initialSelectedOptions.has(option);
    dispatchInputAndChange(selectElement);
  };
  try {
    for (const value of values) if (!Array.from(selectElement.selectedOptions).some(option => isOptionMatch(option, value)) && !(await selectSelect2Option(selectElement, value))) {
      restoreSelection();
      return false;
    }
    if (!isSelectUsable()) {
      restoreSelection();
      return false;
    }
    const selectedOptions = Array.from(selectElement.selectedOptions);
    const matchedOptionGroups = values.map(value => selectedOptions.filter(option => isOptionMatch(option, value)));
    if (matchedOptionGroups.some(matches => matches.length !== 1 || matches[0].disabled || matches[0].closest("optgroup")?.disabled)) {
      restoreSelection();
      return false;
    }
    const targetOptions = new Set(matchedOptionGroups.map(matches => matches[0]));
    for (const option of Array.from(selectElement.options)) option.selected = targetOptions.has(option);
    dispatchInputAndChange(selectElement);
    await delay(100);
    const finalSelectedOptions = Array.from(selectElement.selectedOptions);
    if (isSelectUsable() && selectElement.checkValidity() && finalSelectedOptions.length === targetOptions.size && finalSelectedOptions.every(option => targetOptions.has(option) && option.isConnected && selectElement.contains(option) && !option.disabled && !option.closest("optgroup")?.disabled)) return true;
    restoreSelection();
    return false;
  } catch {
    restoreSelection();
    return false;
  }
}
export async function fillSelect2FieldWithOtherFallback(selectElement, values) {
  const value = values[0];
  return !!value && (!!(await selectSelect2Option(selectElement, value)) || (await fillJacobsSchoolOtherFallback(selectElement, value)));
}
export async function fillJacobsSchoolOtherFallback(selectElement, schoolName) {
  if (!schoolName || !(await selectSelect2Option(selectElement, "Other"))) return false;
  const otherInput = await waitForOtherSchoolInput(selectElement);
  return !!otherInput && (await fillInputTextField(otherInput, schoolName));
}
export async function fillInputTextField(input, value) {
  if (!input?.isConnected || input.readOnly || !(await waitForFieldEnabled(input))) return false;
  const isInputUsable = () => input.isConnected && !input.readOnly && !isElementDisabled(input) && !input.matches(":disabled");
  if (!isInputUsable()) return false;
  const normalizedValue = input instanceof HTMLInputElement && input.type === "month" ? normalizeJacobsMonthValue(value) : value;
  return (!(input instanceof HTMLInputElement) || input.type !== "month" || value.trim() === "" || !!normalizedValue) && (input.focus(), input.dispatchEvent(new FocusEvent("focusin", {
    bubbles: true
  })), await delay(100), !!isInputUsable() && (setNativeValue(input, ""), dispatchInputAndChange(input), await delay(100), !!isInputUsable() && (setNativeValue(input, normalizedValue), dispatchInputAndChange(input), input.blur(), input.dispatchEvent(new FocusEvent("focusout", {
    bubbles: true
  })), await delay(100), isInputUsable() && input.value === normalizedValue && input.checkValidity())));
}
export async function fillSelectField(rule, answer) {
  const answers = toAnswerList(answer);
  if (!answers.length) return;
  const selectElement = rule.$input;
  if (!selectElement || !(await waitForFieldEnabled(selectElement))) return false;
  if (selectElement.classList.contains("select2-hidden-accessible")) {
    const isSchoolRule = isEducationSchoolRule(rule);
    return isSchoolRule ? await fillSelect2FieldWithOtherFallback(selectElement, [answers[0]]) : await fillSelect2Field(selectElement, [answers[0]]);
  }
  const answerValue = answers[0];
  if (isPlaceholderOptionText(answerValue)) return false;
  const candidates = getSelectAnswerCandidates(rule, answerValue);
  const matchedOption = await waitForMatchingOption(selectElement, candidates);
  if (!matchedOption) return false;
  selectElement.value = matchedOption.value;
  matchedOption.selected = true;
  dispatchInputAndChange(selectElement);
  await delay(100);
  const selectedOption = selectElement.selectedOptions[0];
  const selectedText = selectedOption?.textContent?.trim() || "";
  if (!selectedOption || isPlaceholderOptionText(selectedText) || !candidates.some(candidate => isTextMatch(selectedText, candidate) || isTextMatch(selectedOption.value, candidate))) return false;
}
function isElementInteractable(element) {
  return !!element?.isConnected && !element.disabled && !element.readOnly && !element.matches(":disabled") && element.getAttribute("aria-disabled") !== "true";
}
export async function fillMultiSelectField(rule, answer) {
  const values = toMultiValueArray(answer);
  if (!values.length) return false;
  const selectElement = rule.$input;
  if (!selectElement || !(await waitForFieldEnabled(selectElement))) return false;
  if (selectElement.classList.contains("select2-hidden-accessible")) return await fillSelect2Field(selectElement, values);
  if (!selectElement.multiple || !isElementInteractable(selectElement)) return false;
  const matchedOptions = values.map(value => {
    const matches = Array.from(selectElement.options).filter(option => !isPlaceholderOptionText(option.textContent?.trim() || "") && (isTextMatch(option.textContent || "", value) || isTextMatch(option.value, value)));
    return matches.length === 1 ? matches[0] : undefined;
  });
  if (matchedOptions.some(option => !option || option.disabled || option.closest("optgroup")?.disabled)) return false;
  const targetOptions = new Set(matchedOptions);
  for (const option of Array.from(selectElement.options)) option.selected = targetOptions.has(option);
  dispatchInputAndChange(selectElement);
  await delay(100);
  return isElementInteractable(selectElement) && selectElement.checkValidity() && matchedOptions.every(option => option.isConnected && selectElement.contains(option) && !option.disabled && !option.closest("optgroup")?.disabled) && Array.from(selectElement.options).every(option => option.selected === targetOptions.has(option));
}
export async function fillCheckboxField(rule, answer) {
  const checkboxes = Array.from(rule.$checkboxs || (rule.$input ? [rule.$input] : [])).filter(element => element instanceof HTMLInputElement);
  if (!checkboxes.length || checkboxes.some(checkbox => !isElementInteractable(checkbox))) return false;
  const answers = toAnswerList(answer);
  if (!answers.length) return false;
  const checkboxesToCheck = new Set();
  if (checkboxes.length === 1) {
    const normalizedAnswer = normalizeTextLower(String(Array.isArray(answer) ? answer[0] : answer));
    const isBooleanAnswer = ["true", "yes", "y", "1", "checked", "selected", "false", "no", "n", "0", "unchecked", "unselected"].includes(normalizedAnswer);
    const isLabelMatch = !isBooleanAnswer && answers.length === 1 && (isTextMatch(getChoiceLabel(checkboxes[0]), answers[0]) || isTextMatch(checkboxes[0].value, answers[0]));
    if (!isBooleanAnswer && !isLabelMatch) return false;
    if (isLabelMatch || isTruthyAnswer(answer)) checkboxesToCheck.add(checkboxes[0]);
  } else for (const answerValue of answers) {
    const matchingCheckboxes = checkboxes.filter(checkbox => isTextMatch(getChoiceLabel(checkbox), answerValue) || isTextMatch(checkbox.value, answerValue));
    if (matchingCheckboxes.length !== 1) return false;
    checkboxesToCheck.add(matchingCheckboxes[0]);
  }
  for (const checkbox of checkboxes) {
    if (!isElementInteractable(checkbox)) return false;
    if (checkbox.checked !== checkboxesToCheck.has(checkbox)) simulateClick(checkbox);
  }
  await delay(100);
  return checkboxes.every(checkbox => isElementInteractable(checkbox) && checkbox.checked === checkboxesToCheck.has(checkbox) && checkbox.checkValidity());
}
export async function fillRadioGroupFiled(rule, answer) {
  const answerValue = toAnswerList(answer)[0];
  if (!answerValue) return;
  const radios = Array.from(rule.$radios || (rule.$input ? [rule.$input] : [])).filter(element => element instanceof HTMLInputElement);
  if (!radios.length) return false;
  const matchedRadio = radios.find(radio => {
    const radioLabel = getChoiceLabel(radio);
    return isTextMatch(radio.value, answerValue) || isTextMatch(radioLabel, answerValue);
  });
  if (!matchedRadio) throw new FillError(`(RadioGroup) No option "${answerValue}" found for label: "${rule.label}"`);
  if (!isChoiceChecked(matchedRadio)) {
    if (!(await waitForFieldEnabled(matchedRadio))) return false;
    simulateClick(matchedRadio);
    await delay(100);
  }
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const fileInput = getResumeFileInput();
  if (!fileInput) return;
  const {
    fetchPdfAsBlob
  } = await answerModule;
  const {
    uploadFiles
  } = await dom;
  await uploadFiles(fileInput, await fetchPdfAsBlob(resumeInfo), updateFieldRequiredStatus, updateFilledProgress, "Resume/CV");
  await delay(500);
}
export async function removeResume() {
  const removeButton = getResumeRemoveButton();
  if (removeButton) {
    simulateClick(removeButton);
    await delay(500);
  }
  const fileInput = getResumeFileInput() as HTMLInputElement;
  if (fileInput?.value) {
    fileInput.value = "";
    fileInput.dispatchEvent(new Event("change", {
      bubbles: true
    }));
  }
}
export async function preFillForm() {
  const acceptButton = getFirstOrderedNodeSafe(`//*[self::button or self::a][contains(translate(normalize-space(.), '${UPPERCASE_XPATH}', '${LOWERCASE_XPATH}'), "accept")]`) as HTMLButtonElement;
  acceptButton?.click();
  const applyButton = getFirstOrderedNodeSafe(`//*[self::button or self::a or @role="button"][contains(translate(normalize-space(.), '${UPPERCASE_XPATH}', '${LOWERCASE_XPATH}'), "apply") and not(contains(translate(normalize-space(.), '${UPPERCASE_XPATH}', '${LOWERCASE_XPATH}'), "submit"))]`);
  if (applyButton && !getFirstOrderedNodeSafe(jacobsXpaths.form)) {
    simulateClick(applyButton);
    await delay(500);
  }
  await delay(500);
}
export async function addEducationSection(targetCount) {
  if (targetCount <= 0) return;
  let currentCount = getSectionRows("education").length;
  if (!(currentCount >= targetCount)) while (currentCount < targetCount) {
    const addButton = getSectionAddButton("education");
    if (!addButton) return;
    simulateClick(addButton);
    await delay(300);
    const newCount = getSectionRows("education").length;
    if (newCount <= currentCount) return;
    currentCount = newCount;
  }
}
export async function adaptEducationSectionCount(targetCount) {
  if (targetCount < 0) return;
  let rows = getSectionRows("education");
  while (rows.length > targetCount) {
    const lastRow = rows[rows.length - 1];
    const removeButton = getEducationRemoveButton(lastRow);
    if (!removeButton) return;
    simulateClick(removeButton);
    await delay(300);
    const updatedRows = getSectionRows("education");
    if (updatedRows.length >= rows.length) return;
    rows = updatedRows;
  }
  await addEducationSection(targetCount);
}
export async function addEmploymentSection(targetCount) {
  if (targetCount <= 0) return;
  let currentCount = getSectionRows("employment").length;
  if (!(currentCount >= targetCount)) while (currentCount < targetCount) {
    const addButton = getSectionAddButton("employment");
    if (!addButton) return;
    simulateClick(addButton);
    await delay(300);
    const newCount = getSectionRows("employment").length;
    if (newCount <= currentCount) return;
    currentCount = newCount;
  }
}
export async function adaptEmploymentSectionCount(targetCount) {
  if (targetCount < 0) return;
  let rows = getSectionRows("employment");
  while (rows.length > targetCount) {
    const lastRow = rows[rows.length - 1];
    const removeButton = getEmploymentRemoveButton(lastRow);
    if (!removeButton) return;
    simulateClick(removeButton);
    await delay(300);
    const updatedRows = getSectionRows("employment");
    if (updatedRows.length >= rows.length) return;
    rows = updatedRows;
  }
  await addEmploymentSection(targetCount);
}
